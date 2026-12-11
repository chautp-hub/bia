import { useState } from 'react'
import { signInGoogle } from '../data/account'
import { disablePush, enablePush, pushLater, setPushLater, testPush, usePushSettings, usePushState, type PushState } from '../data/push'
import { InstallSheet } from '../InstallGuide'
import { DEBT_EVERY, PUSH_GROUPS, type DebtEvery } from '../lib/notify'
import { Card, Row, Section } from '../ui'
import { FeltHeader } from './ClubParts'

/** Hướng dẫn khi máy này chưa nhận được thông báo; null khi không có gì để nói. */
function blockedText(state: PushState): string | null {
  switch (state) {
    case 'ios-install':
      return 'Muốn nhận thông báo trên iPhone, cài app lên màn hình chính trước (iOS 16.4 trở lên), rồi mở app từ màn hình chính.'
    case 'unsupported':
      return 'Trình duyệt này không nhận được thông báo. Mở app bằng Chrome hoặc Safari (không mở trong Zalo, Messenger).'
    case 'need-google':
      return 'Đăng nhập Google để nhận thông báo.'
    case 'denied':
      return 'Điện thoại đang chặn thông báo của app. Mở Cài đặt › Thông báo › Sổ tay Bi-a (hoặc cài đặt trang web của trình duyệt) để bật lại.'
    default:
      return null
  }
}

function BellIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-felt">
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </svg>
  )
}

/** Nút sửa lỗi theo trạng thái: cài app, đăng nhập. */
function FixButton({ state }: { state: PushState }) {
  const [install, setInstall] = useState(false)
  if (state === 'ios-install')
    return (
      <>
        <button type="button" className="btn-secondary" onClick={() => setInstall(true)}>
          Xem cách cài
        </button>
        {install && <InstallSheet onClose={() => setInstall(false)} />}
      </>
    )
  if (state === 'need-google')
    return (
      <button type="button" className="btn-secondary" onClick={() => void signInGoogle()}>
        Đăng nhập Google
      </button>
    )
  return null
}

/** Thẻ "Nhận thông báo" ở Trang đầu: hiện khi máy này bật được mà chưa bật. */
export function NotifyCard() {
  const state = usePushState()
  const [later, setLater] = useState(pushLater)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (state === 'off-app' || state === 'on' || state === 'unsupported' || later) return null
  const blocked = blockedText(state)
  const on = async () => {
    setBusy(true)
    setErr((await enablePush()) ?? '')
    setBusy(false)
  }
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <BellIcon />
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold">Nhận thông báo</span>
          <span className="text-[0.8235rem] text-muted">Buổi mới, kết quả buổi, ai đã trả, nhắc nợ… hiện cả khi app đang đóng.</span>
        </div>
      </div>
      {blocked && <p className="m-0 rounded-lg bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{blocked}</p>}
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          className="btn-secondary w-32! shrink-0"
          onClick={() => {
            setPushLater()
            setLater(true)
          }}
        >
          Để sau
        </button>
        {state === 'ready' ? (
          <button type="button" className="btn-primary flex-1" disabled={busy} onClick={() => void on()}>
            {busy ? 'Đang bật…' : 'Bật thông báo'}
          </button>
        ) : (
          <div className="flex flex-1 flex-col">
            <FixButton state={state} />
          </div>
        )}
      </div>
    </Card>
  )
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors ${on ? 'bg-go' : 'bg-field'}`}>
      <span className={`absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-[left] ${on ? 'left-[21px]' : 'left-[3px]'}`} />
    </button>
  )
}

const everyLabel = (n: DebtEvery) => (n === 1 ? 'Mỗi ngày' : n === 7 ? 'Mỗi tuần' : `${n} ngày/lần`)

/** Trang Thông báo: bật / tắt trên máy này, gửi thử, công tắc từng loại. */
export function ThongBaoScreen() {
  const state = usePushState()
  const { settings, save } = usePushSettings()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const blocked = blockedText(state)
  const run = async (work: () => Promise<string | null>) => {
    setBusy(true)
    setMsg(null)
    try {
      const err = await work()
      if (err) setMsg({ ok: false, text: err })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
    setBusy(false)
  }
  const test = () =>
    run(async () => {
      const n = await testPush()
      setMsg(n ? { ok: true, text: `Đã gửi tới ${n} máy. Không thấy thông báo thì kiểm tra cài đặt thông báo của điện thoại.` } : { ok: false, text: 'Chưa có máy nào nhận được. Tắt rồi bật lại thông báo thử nhé.' })
      return null
    })

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title="Thông báo" sub="Áp dụng cho mọi nhóm" />
      <main className="flex flex-col gap-4 px-5 pt-4 pb-10">
        {state === 'off-app' ? (
          <p className="m-0 text-[0.8235rem] text-muted">Bản chạy thử trên máy này không có thông báo đẩy.</p>
        ) : (
          <Card>
            <Row>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{state === 'on' ? 'Máy này đang nhận thông báo' : 'Máy này chưa nhận thông báo'}</span>
                {blocked && <span className="text-[0.7647rem] text-muted">{blocked}</span>}
              </span>
              {state === 'on' && (
                <button type="button" className="shrink-0 px-2 py-2 text-[0.8235rem] font-semibold text-felt" disabled={busy} onClick={() => void test()}>
                  Gửi thử
                </button>
              )}
              {state === 'ready' && (
                <button type="button" className="btn-primary h-10! w-auto! shrink-0 px-4" disabled={busy} onClick={() => void run(enablePush)}>
                  Bật
                </button>
              )}
            </Row>
            {(state === 'ios-install' || state === 'need-google') && (
              <div className="flex flex-col px-4 pb-3">
                <FixButton state={state} />
              </div>
            )}
          </Card>
        )}
        {msg && (
          <p role="status" className={`m-0 text-[0.8235rem] ${msg.ok ? 'text-go' : 'text-danger'}`}>
            {msg.text}
          </p>
        )}

        {settings &&
          PUSH_GROUPS.map((g) => (
            <Section key={g.title} title={g.title}>
              <Card>
                {g.items.map((it) => (
                  <Row key={it.kind}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span>{it.label}</span>
                      {it.hint && <span className="text-[0.7647rem] text-muted">{it.hint}</span>}
                    </span>
                    {it.kind === 'debt' && (
                      <select
                        aria-label="Nhắc nợ bao lâu một lần"
                        className="h-9 shrink-0 rounded-lg border border-edge bg-card px-2 text-[0.8235rem] font-semibold text-felt"
                        value={settings.debtEvery}
                        disabled={!settings.prefs.debt}
                        onChange={(e) => void save({ ...settings, debtEvery: Number(e.target.value) as DebtEvery })}
                      >
                        {DEBT_EVERY.map((n) => (
                          <option key={n} value={n}>
                            {everyLabel(n)}
                          </option>
                        ))}
                      </select>
                    )}
                    <Switch on={settings.prefs[it.kind]} label={it.label} onChange={(v) => void save({ ...settings, prefs: { ...settings.prefs, [it.kind]: v } })} />
                  </Row>
                ))}
              </Card>
            </Section>
          ))}
        {settings && <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Chỉ nhận thông báo ở nhóm mà bạn đã chọn "tôi là ai". Công tắc áp dụng cho mọi máy của tài khoản này.</p>}

        {state === 'on' && (
          <button type="button" className="btn-secondary text-danger!" disabled={busy} onClick={() => void run(async () => (await disablePush(), null))}>
            Tắt thông báo trên máy này
          </button>
        )}
      </main>
    </div>
  )
}
