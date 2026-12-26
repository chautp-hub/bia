import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { signInGoogle, useAccount, useSuperAdmin } from '../data/account'
import { autoPush, disablePush, enablePush, testPush, usePushSettings, usePushState, type PushState } from '../data/push'
import { InstallSheet } from '../InstallGuide'
import { DEBT_HOUR_MAX, DEBT_HOUR_MIN, hoursText, MAX_DEBT_TIMES, PUSH_GROUPS } from '../lib/notify'
import { setTet, useTet } from '../theme'
import { Card, Row, Section } from '../ui'
import { FeltHeader } from './ClubParts'

/** Hướng dẫn khi máy này chưa nhận được thông báo; null khi không có gì để nói. */
function blockedText(state: PushState): string | null {
  switch (state) {
    case 'ios-install':
      return 'Muốn nhận thông báo trên iPhone, cài app lên màn hình chính trước (iOS 16.4 trở lên), rồi mở app từ màn hình chính.'
    case 'unsupported':
      return 'Trình duyệt này không nhận được thông báo. Mở app bằng Chrome hoặc Safari (không mở trong Zalo, Messenger).'
    case 'need-member':
      return 'Mở nhóm và chọn "Tôi là ai" để nhận thông báo của nhóm (hoặc đăng nhập Google).'
    case 'denied':
      return 'Điện thoại đang chặn thông báo của app. Mở Cài đặt › Thông báo › Sổ tay Bi-a (hoặc cài đặt trang web của trình duyệt) để bật lại.'
    default:
      return null
  }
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
  if (state === 'need-member')
    return (
      <button type="button" className="btn-secondary" onClick={() => void signInGoogle()}>
        Đăng nhập Google
      </button>
    )
  return null
}

/** Tự bật thông báo khi mở app đã cài (xem autoPush). Gắn một lần ở gốc app. */
export function AutoPush() {
  const acc = useAccount()
  useEffect(() => autoPush(!!acc?.google), [acc?.google])
  return null
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors ${on ? 'bg-go' : 'bg-field'}`}>
      <span className={`absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-[left] ${on ? 'left-[21px]' : 'left-[3px]'}`} />
    </button>
  )
}

/** Chọn giờ nhắc nợ trong ngày: mỗi giờ một lần nhắc. Bỏ được từng giờ (còn ít nhất 1), thêm giờ từ 6h tới 22h. */
function DebtHours({ hours, onChange }: { hours: number[]; onChange: (h: number[]) => void }) {
  const free = Array.from({ length: DEBT_HOUR_MAX - DEBT_HOUR_MIN + 1 }, (_, i) => DEBT_HOUR_MIN + i).filter((h) => !hours.includes(h))
  return (
    <div className="flex flex-col gap-2 border-b border-hairline px-4 py-3 last:border-b-0">
      <span className="text-[0.8235rem] text-muted">
        Nhắc {hours.length} lần mỗi ngày, lúc {hoursText(hours)}
      </span>
      <div className="flex flex-wrap gap-2">
        {hours.map((h) => (
          <span key={h} className="inline-flex h-9 items-center gap-1 rounded-full border border-edge bg-field pr-1 pl-3 text-[0.8824rem] font-semibold">
            {h}h
            {hours.length > 1 && (
              <button type="button" aria-label={`Bỏ giờ nhắc ${h}h`} className="flex size-7 items-center justify-center rounded-full text-muted" onClick={() => onChange(hours.filter((x) => x !== h))}>
                ✕
              </button>
            )}
          </span>
        ))}
        {hours.length < MAX_DEBT_TIMES && (
          <select
            aria-label="Thêm giờ nhắc"
            className="h-9 rounded-full border border-edge bg-card px-3 text-[0.8824rem] font-semibold text-felt"
            value=""
            onChange={(e) => e.target.value && onChange([...hours, Number(e.target.value)].sort((a, b) => a - b))}
          >
            <option value="">+ Thêm giờ</option>
            {free.map((h) => (
              <option key={h} value={h}>
                {h}h
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}

/** Tiêu đề lớn của trang Setting, trên các mục nhỏ (Buổi chơi, Thanh toán…). */
const H2 = 'display m-0 px-0.5 text-[1.4118rem] font-bold'

/** Trang Setting: phần Super Admin (theme Tết cho cả app, tất cả nhóm); thông báo: bật / tắt trên máy này, gửi thử, công tắc từng loại. */
export function ThongBaoScreen() {
  const state = usePushState()
  const { settings, save } = usePushSettings()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const blocked = blockedText(state)
  const tet = useTet()
  const superAdmin = useSuperAdmin()
  const [tetErr, setTetErr] = useState('')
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
      <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title="Setting" sub="Áp dụng cho mọi nhóm" />
      <main className="flex flex-col gap-4 px-5 pt-4 pb-10">
        {superAdmin && (
          <>
            <h2 className={H2}>Super Admin</h2>
            <Card>
              <Row>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>Theme Tết</span>
                  <span className="text-[0.7647rem] text-muted">Đỏ son, vàng và cành mai. Mọi người dùng app cùng thấy.</span>
                </span>
                <Switch
                  on={tet}
                  label="Theme Tết"
                  onChange={(v) => {
                    setTetErr('')
                    setTet(v).catch((e: Error) => setTetErr(e.message))
                  }}
                />
              </Row>
              <Link to="/tat-ca-nhom" className="flex min-h-[3.2rem] items-center justify-between px-4 text-ink no-underline">
                <span>Tất cả nhóm</span>
                <span className="text-muted">›</span>
              </Link>
            </Card>
            {tetErr && <p className="m-0 text-[0.8235rem] text-danger">Không đổi được theme: {tetErr}</p>}
          </>
        )}

        <h2 className={superAdmin ? `${H2} mt-3` : H2}>Thông báo</h2>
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
            {(state === 'ios-install' || state === 'need-member') && (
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
                  <Fragment key={it.kind}>
                    <Row>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span>{it.label}</span>
                        {it.hint && <span className="text-[0.7647rem] text-muted">{it.hint}</span>}
                      </span>
                      <Switch on={settings.prefs[it.kind]} label={it.label} onChange={(v) => void save({ ...settings, prefs: { ...settings.prefs, [it.kind]: v } })} />
                    </Row>
                    {it.kind === 'debt' && settings.prefs.debt && <DebtHours hours={settings.debtHours} onChange={(h) => void save({ ...settings, debtHours: h })} />}
                  </Fragment>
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
