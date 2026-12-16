import { createContext, useContext, useState } from 'react'
import { Link } from 'react-router'
import { currentAccount } from '../data/account'
import { firebaseEnabled } from '../lib/firebase'
import { backend, newId, useJoins } from '../data/store'
import type { Club, Join, Player } from '../data/types'
import { guessMember, newMember } from '../lib/bia'
import { Avatar, Card, inputCls, Row, Section } from '../ui'

/** "Để sau": trong phiên trình duyệt này không hỏi lại; mở lại app thì hỏi tiếp. */
const laterKey = (code: string) => `bia.later.${code}`
export function askedLater(code: string) {
  try {
    return sessionStorage.getItem(laterKey(code)) === '1'
  } catch {
    return false
  }
}
function setLater(code: string) {
  try {
    sessionStorage.setItem(laterKey(code), '1')
  } catch {
    // Trình duyệt chặn bộ nhớ phiên: lần sau mở nhóm hỏi lại, không sao.
  }
}

/** Tab Thành viên cần biết máy này là ai và mở lại câu hỏi "Bạn là ai". */
export const NguoiVaoNhomCtx = createContext<{ uid: string | null; join: Join | null; choose: () => void }>({ uid: null, join: null, choose: () => {} })
export const useNguoiVaoNhom = () => useContext(NguoiVaoNhomCtx)

const errMsg = (e: Error) => (e.message === 'denied' || /permission/i.test(e.message) ? 'Không lưu được, mở lại nhóm thử nhé.' : e.message)

function Radio({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-felt' : 'border-field'}`}>
      {on && <span className="size-[11px] rounded-full bg-felt" />}
    </span>
  )
}

const plus: Pick<Player, 'name' | 'color'> = { name: '+', color: '#9aa39e' }

/** Hỏi máy vừa vào nhóm: "Bạn là ai trong nhóm?" Chọn một thành viên, hoặc tự thêm tên mình. */
export function WhoAmI({ club, onDone }: { club: Club; onDone: () => void }) {
  const acc = currentAccount()
  const claimed = new Set(club.claimed ?? [])
  const [pick, setPick] = useState<string | null>(() => guessMember(club.members.filter((m) => !claimed.has(m.id)), acc?.google ? acc.name : undefined))
  const [name, setName] = useState(acc?.google ? acc.name.slice(0, 30) : '')
  const [step, setStep] = useState<'list' | 'new'>('list')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const chosen = club.members.find((m) => m.id === pick)

  const save = async (m: string | Player) => {
    setBusy(true)
    setErr('')
    try {
      await backend.chooseMember(club.id, m)
      onDone()
    } catch (e) {
      setErr(errMsg(e as Error))
      setBusy(false)
    }
  }
  const later = () => {
    setLater(club.id)
    onDone()
  }
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const dup = club.members.find((m) => m.name.toLowerCase() === trimmed.toLowerCase())

  if (step === 'new')
    return (
      <section className="flex flex-col gap-3" aria-labelledby="who-title">
        <h2 id="who-title" className="display m-0 text-[1.4118rem] font-semibold">
          Bạn là ai trong nhóm?
        </h2>
        <Card className="flex flex-col gap-2 p-4">
          <label htmlFor="who-name" className="text-[0.8235rem] text-muted">
            Tên hiển thị trong nhóm
          </label>
          <input id="who-name" className={inputCls} value={name} maxLength={30} autoFocus placeholder="Ví dụ: Hùng Béo" onChange={(e) => setName(e.target.value)} />
          <p className="m-0 text-[0.7647rem] text-muted">Tên được thêm vào danh sách thành viên. Chủ nhóm sửa, xoá được.</p>
          {dup && <p className="m-0 text-[0.8235rem] text-amber-ink">Nhóm đã có “{dup.name}”. {claimed.has(dup.id) ? 'Tên này đã có máy khác chọn: nếu đúng là bạn thì bấm Để sau rồi nhờ chủ nhóm gán cho máy này.' : 'Nếu đúng là bạn thì quay lại chọn tên đó.'}</p>}
          {club.members.length >= 60 && <p className="m-0 text-[0.8235rem] text-danger">Nhóm đã đủ 60 thành viên, nhờ chủ nhóm bỏ bớt người.</p>}
          {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
        </Card>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary w-32! shrink-0" onClick={() => setStep('list')} disabled={busy}>
            ‹ Quay lại
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            disabled={busy || !trimmed || !!dup || club.members.length >= 60}
            onClick={() => void save(newMember(club.members, trimmed, newId()))}
          >
            {busy ? 'Đang lưu…' : 'Thêm tôi vào nhóm'}
          </button>
        </div>
      </section>
    )

  return (
    <section className="flex flex-col gap-3" aria-labelledby="who-title">
      <div className="flex flex-col gap-1">
        <h2 id="who-title" className="display m-0 text-[1.4118rem] font-semibold">
          Bạn là ai trong nhóm?
        </h2>
        <p className="m-0 text-[0.8235rem] text-muted">Chọn tên của bạn để app biết bạn là ai. Chọn nhầm thì nhờ chủ nhóm đổi lại.{!acc?.google && claimed.size > 0 ? ' Đã chọn tên ở máy khác bằng tài khoản Google thì đăng nhập Google đó ở Trang chủ là xong.' : ''}</p>
      </div>
      <Card>
        <div role="radiogroup" aria-labelledby="who-title">
          {club.members.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={pick === m.id} disabled={claimed.has(m.id)} className="block w-full text-left disabled:opacity-60" onClick={() => setPick(m.id)}>
              <Row>
                <Radio on={pick === m.id} />
                <Avatar p={m} size={30} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{m.name}</span>
                  {claimed.has(m.id) && <span className="text-[0.7647rem] text-muted">đã có máy khác chọn · nhờ chủ nhóm gán cho máy này</span>}
                </span>
              </Row>
            </button>
          ))}
          <button type="button" role="radio" aria-checked={false} className="block w-full text-left" onClick={() => setStep('new')}>
            <Row>
              <Radio on={false} />
              <Avatar p={plus} size={30} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">Chưa có tên tôi</span>
                <span className="text-[0.7647rem] text-muted">Tự thêm mình vào danh sách thành viên</span>
              </span>
            </Row>
          </button>
        </div>
      </Card>
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-secondary w-32! shrink-0" onClick={later} disabled={busy}>
          Để sau
        </button>
        <button type="button" className="btn-primary flex-1 truncate" disabled={busy || !chosen} onClick={() => chosen && void save(chosen.id)}>
          {busy ? 'Đang lưu…' : chosen ? `Tôi là ${chosen.name}` : 'Chọn tên của bạn'}
        </button>
      </div>
    </section>
  )
}

/** Đầu tab Thành viên: máy này đã chọn là ai. */
export function MeCard({ club, join, onChoose }: { club: Club; join: Join | null; onChoose: () => void }) {
  const m = club.members.find((x) => x.id === join?.member)
  if (!join) return null
  if (!m)
    return (
      <Card className="flex items-center gap-3 p-4 text-[0.8235rem]">
        <span className="flex-1 text-muted">Bạn chưa chọn mình là ai trong nhóm.</span>
        <button type="button" className="btn-primary h-10! w-auto! px-4" onClick={onChoose}>
          Chọn tên
        </button>
      </Card>
    )
  return (
    <Card className="flex items-center gap-3 p-4 text-[0.8235rem]">
      <Avatar p={m} size={36} />
      <span className="flex min-w-0 flex-col">
        <span>
          Bạn là: <b className="text-ink">{m.name}</b>
          {join.google && join.gname ? <span className="text-muted"> · Google · {join.gname}</span> : null}
        </span>
        <span className="text-muted">Chọn nhầm? Nhờ chủ nhóm đổi lại ở mục Người đã vào nhóm.</span>
        {firebaseEnabled && (
          <Link to="/thong-bao" className="mt-1 self-start font-semibold text-felt">
            Cài đặt thông báo ›
          </Link>
        )}
      </span>
    </Card>
  )
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** Giờ:phút theo giờ máy, vd. 20:15. */
const hm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`
/** Ngày kèm giờ, vd. 11/12 20:15. */
const day = (t: number) => {
  const d = new Date(t)
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${hm(d)}`
}
function seen(t: number) {
  const d = new Date(t)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return `mở hôm nay ${hm(d)}`
  return `mở ${day(t)}`
}

function Tag({ google }: { google: boolean }) {
  return (
    <span className={`self-start rounded px-1.5 py-px text-[0.7059rem] font-semibold ${google ? 'bg-felt-soft text-felt' : 'bg-paper text-muted'}`}>
      {google ? 'Google' : 'Không đăng nhập'}
    </span>
  )
}

const unknown: Pick<Player, 'name' | 'color'> = { name: '?', color: '#9aa39e' }

type Entry = { uid: string; join?: Join; remove?: boolean }

/** Chủ nhóm: các tài khoản đã vào nhóm bằng mã mời, đổi "là ai", xoá (chặn), bỏ chặn. */
export function JoinsSection({ club, myUid }: { club: Club; myUid: string | null }) {
  const { joins, error } = useJoins(club.id, true)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [err, setErr] = useState('')
  const byUid = new Map(joins.map((j) => [j.uid, j]))
  const blocked = new Set(club.blocked ?? [])
  const rank = (e: Entry) => (club.admins.includes(e.uid) ? 0 : e.join ? 1 : 2)
  const active: Entry[] = club.uids
    .filter((u) => !blocked.has(u))
    .map((uid) => ({ uid, join: byUid.get(uid) }))
    .sort((a, b) => rank(a) - rank(b) || (a.join?.joinedAt ?? 0) - (b.join?.joinedAt ?? 0))
  const blockedList: Entry[] = [...blocked].map((uid) => ({ uid, join: byUid.get(uid) }))
  const run = (p: Promise<void>) => {
    setErr('')
    p.catch((e: Error) => setErr(errMsg(e)))
  }

  const row = (e: Entry, isBlocked: boolean) => {
    const j = e.join
    const m = club.members.find((x) => x.id === j?.member)
    const admin = club.admins.includes(e.uid)
    const title = m ? m.name : j ? 'Chưa chọn là ai' : 'Chưa rõ'
    const detail = j
      ? [j.google && j.gname, j.device, admin ? 'chủ nhóm' : `vào ${day(j.joinedAt)}`, e.uid === myUid ? 'máy này' : isBlocked && j.removedAt ? `chặn ${day(j.removedAt)}` : seen(j.seenAt)]
          .filter(Boolean)
          .join(' · ')
      : isBlocked
        ? 'không có thông tin máy'
        : 'vào trước khi có tính năng này, chưa mở lại app'
    return (
      <Row key={e.uid}>
        <Avatar p={m ?? unknown} size={34} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate">{title}</span>
          {j && <Tag google={j.google} />}
          <span className="text-[0.7647rem] text-muted">{detail}</span>
        </span>
        {isBlocked ? (
          <button type="button" className="shrink-0 px-2 py-2 text-[0.8235rem] font-semibold text-felt" onClick={() => run(backend.unblockJoin(club.id, e.uid))}>
            Bỏ chặn
          </button>
        ) : (
          <>
            {j && (
              <button type="button" className="shrink-0 px-2 py-2 text-[0.8235rem] font-semibold text-felt" onClick={() => setEditing(e)}>
                {m ? 'Đổi' : 'Chọn'}
              </button>
            )}
            {!admin && (
              <button type="button" className="shrink-0 px-2 py-2 text-[0.8235rem] font-semibold text-danger" onClick={() => setEditing({ ...e, remove: true })}>
                Xoá
              </button>
            )}
          </>
        )}
      </Row>
    )
  }

  return (
    <>
      <Section title="Người đã vào nhóm" right={`${active.length} tài khoản`}>
        <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Ai mở link hoặc nhập mã mời là vào nhóm. Bấm “Đổi” nếu họ chọn nhầm tên, “Xoá” để mời ra khỏi nhóm.</p>
        {error && <p className="m-0 text-[0.8235rem] text-danger">Không tải được danh sách: {error === 'denied' ? 'không có quyền' : error}</p>}
        <Card>{active.map((e) => row(e, false))}</Card>
        {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
      </Section>
      {blockedList.length > 0 && (
        <Section title="Đã chặn" right={`${blockedList.length} tài khoản`}>
          <Card>{blockedList.map((e) => row(e, true))}</Card>
        </Section>
      )}
      {editing && <JoinSheet club={club} entry={editing} onClose={() => setEditing(null)} onError={setErr} />}
    </>
  )
}

/** Bảng dưới: "Tài khoản này là ai?" và xoá khỏi nhóm. */
function JoinSheet({ club, entry, onClose, onError }: { club: Club; entry: Entry; onClose: () => void; onError: (s: string) => void }) {
  const j = entry.join
  const [pick, setPick] = useState<string | null>(j?.member ?? null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const admin = club.admins.includes(entry.uid)
  const act = async (p: Promise<void>) => {
    setBusy(true)
    try {
      await p
      onClose()
    } catch (e) {
      onError(errMsg(e as Error))
      onClose()
    }
  }
  const options: { id: string | null; p: Pick<Player, 'name' | 'color'>; label: string }[] = [
    ...club.members.map((m) => ({ id: m.id as string | null, p: m, label: m.name })),
    { id: null, p: { name: '–', color: '#9aa39e' }, label: 'Chưa chọn (để người đó tự chọn lại)' },
  ]
  const who = [j ? (j.google ? 'Google' + (j.gname ? ` · ${j.gname}` : '') : 'Không đăng nhập') : 'Chưa rõ', j?.device, j && `vào ${day(j.joinedAt)}`].filter(Boolean).join(' · ')
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-xl bg-card px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.1765rem)] text-ink"
      >
        <div className="flex flex-col">
          <h2 id="join-title" className="display m-0 text-[1.4118rem] font-semibold">
            {j && !entry.remove ? 'Tài khoản này là ai?' : `Xoá ${club.members.find((m) => m.id === j?.member)?.name ?? 'tài khoản này'} khỏi nhóm?`}
          </h2>
          <span className="text-[0.8235rem] text-muted">{who}</span>
        </div>
        {j && !entry.remove && (
          <>
            <Card>
              <div role="radiogroup" aria-labelledby="join-title">
                {options.map((o) => (
                  <button key={o.id ?? 'none'} type="button" role="radio" aria-checked={pick === o.id} className="block w-full text-left" onClick={() => setPick(o.id)}>
                    <Row>
                      <Radio on={pick === o.id} />
                      <Avatar p={o.p} size={28} />
                      <span className="flex-1">{o.label}</span>
                    </Row>
                  </button>
                ))}
              </div>
            </Card>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary w-32! shrink-0" onClick={onClose} disabled={busy}>
                Huỷ
              </button>
              <button type="button" className="btn-primary flex-1" disabled={busy || pick === j.member} onClick={() => void act(backend.setJoinMember(club.id, entry.uid, pick))}>
                Lưu
              </button>
            </div>
          </>
        )}
        {!admin && (
          <div className="flex flex-col gap-2 rounded-lg bg-amber-soft p-3 text-[0.8235rem]">
            <span>
              <b className="text-amber-ink">Xoá khỏi nhóm?</b> Tài khoản này không xem nhóm được nữa và bị chặn vào lại bằng mã mời. Bỏ chặn ở mục Đã chặn.
              {j && !j.google ? ' Người không đăng nhập mà xoá dữ liệu trình duyệt thì vẫn vào lại được như máy mới.' : ''}
            </span>
            {confirm || entry.remove ? (
              <div className="flex gap-2">
                <button type="button" className="btn-secondary flex-1" onClick={() => (entry.remove ? onClose() : setConfirm(false))} disabled={busy}>
                  Huỷ
                </button>
                <button type="button" className="btn-primary flex-1 bg-danger!" onClick={() => void act(backend.removeJoin(club.id, entry.uid))} disabled={busy}>
                  Xoá và chặn
                </button>
              </div>
            ) : (
              <button type="button" className="btn-secondary text-danger!" onClick={() => setConfirm(true)} disabled={busy}>
                Xoá khỏi nhóm
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
