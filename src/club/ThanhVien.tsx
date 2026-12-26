import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useOwnsClub } from '../data/account'
import { backend, forget, newId } from '../data/store'
import type { Club, Session } from '../data/types'
import { backupFileName, makeBackup, parseBackup, planRestore, type Backup, type RestorePlan } from '../lib/backup'
import { clubTotals, memberInUse, newMember } from '../lib/bia'
import { today } from '../lib/dates'
import { inviteText } from '../lib/invite'
import { Avatar, Card, inputCls, Row, Section } from '../ui'
import { JoinsSection, MeCard, useNguoiVaoNhom } from './NguoiVaoNhom'

/**
 * Xoá nhóm (chủ nhóm hoặc Super Admin): chỉ đánh dấu đã xoá, nhóm ẩn với mọi thành viên.
 * Super Admin quyết định xoá hẳn hay khôi phục ở trang Tất cả nhóm.
 */
function DeleteClubSection({ club }: { club: Club }) {
  const nav = useNavigate()
  const [ask, setAsk] = useState(false)
  const [err, setErr] = useState('')
  const remove = () => {
    setErr('')
    backend
      .deleteClub(club.id)
      .then(() => {
        forget(club.id)
        void nav('/', { replace: true })
      })
      .catch((e: Error) => setErr(e.message))
  }
  return (
    <Section title="Xoá nhóm">
      {ask ? (
        <div className="flex flex-col gap-2.5 rounded-lg bg-amber-soft p-3">
          <span className="text-[0.8235rem] text-amber-ink">Xoá nhóm {club.name}? Nhóm sẽ bị ẩn với mọi thành viên, kể cả bạn. Muốn lấy lại thì nhờ Super Admin của app khôi phục.</span>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setAsk(false)}>
              Không xoá
            </button>
            <button type="button" className="btn-primary flex-1 bg-danger!" onClick={remove}>
              Xoá nhóm
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn-secondary text-danger!" onClick={() => setAsk(true)}>
          Xoá nhóm
        </button>
      )}
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
    </Section>
  )
}

/**
 * Sao lưu (Backup): tải file JSON gồm thông tin nhóm, thành viên và mọi buổi chơi.
 * Khôi phục (Restore): chọn file JSON; chỉ thêm buổi và thành viên còn thiếu, không ghi đè cái đang có.
 */
function BackupSection({ club, sessions }: { club: Club; sessions: Session[] }) {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ b: Backup; plan: RestorePlan } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const download = () => {
    const blob = new Blob([JSON.stringify(makeBackup(club, sessions), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName(club, today())
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg({ ok: true, text: `Đã tạo file sao lưu: ${sessions.length} buổi, ${club.members.length} thành viên.` })
  }

  const pick = async (f: File | undefined) => {
    setMsg(null)
    setPending(null)
    if (!f) return
    try {
      const b = parseBackup(await f.text())
      setPending({ b, plan: planRestore(b, club, sessions) })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  const restore = async () => {
    if (!pending) return
    const { plan } = pending
    setBusy(true)
    setMsg(null)
    let ok = 0
    const failed: string[] = []
    try {
      if (plan.members.length) {
        await backend.mutateClub(club.id, (c) => ({ ...c, members: [...c.members, ...plan.members.filter((m) => !c.members.some((x) => x.id === m.id))] }))
      }
      for (const s of plan.sessions) {
        try {
          await backend.restoreSession(club.id, s)
          ok++
        } catch {
          failed.push(s.title)
        }
      }
      setMsg({
        ok: !failed.length,
        text: `Đã khôi phục ${ok} buổi${plan.members.length ? `, ${plan.members.length} thành viên` : ''}.${failed.length ? ` Không ghi được ${failed.length} buổi: ${failed.slice(0, 3).join(', ')}${failed.length > 3 ? '…' : ''}.` : ''}`,
      })
    } catch (e) {
      setMsg({ ok: false, text: `Không khôi phục được: ${(e as Error).message}` })
    }
    setPending(null)
    setBusy(false)
    if (file.current) file.current.value = ''
  }

  const nothing = pending && !pending.plan.sessions.length && !pending.plan.members.length
  return (
    <Section title="Sao lưu dữ liệu" right="chỉ chủ nhóm">
      <Card className="flex flex-col gap-3 p-4">
        <p className="m-0 text-[0.8235rem] text-muted">Backup tải về một file JSON gồm thành viên và mọi buổi chơi của nhóm. Restore đọc file đó: chỉ thêm buổi và thành viên còn thiếu, không ghi đè dữ liệu đang có.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary" onClick={download} disabled={busy}>
            Backup
          </button>
          <button type="button" className="btn-secondary" onClick={() => file.current?.click()} disabled={busy}>
            Restore
          </button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
        {pending && (
          <div className="flex flex-col gap-2.5 rounded-lg bg-paper p-3 text-[0.8235rem]">
            <span>
              File của nhóm <b>{pending.b.club.name}</b> (mã {pending.b.club.id}), sao lưu lúc {new Date(pending.b.exportedAt).toLocaleString('vi-VN')}: {pending.b.sessions.length} buổi, {pending.b.club.members.length} thành viên.
            </span>
            {pending.plan.otherClub && <span className="text-amber-ink">File này của nhóm khác: các buổi sẽ được thêm vào nhóm đang mở.</span>}
            <span className="font-semibold">
              {nothing ? 'Nhóm đã có đủ dữ liệu trong file, không có gì để thêm.' : `Sẽ thêm ${pending.plan.sessions.length} buổi, ${pending.plan.members.length} thành viên.`}
              {pending.plan.skipped ? ` ${pending.plan.skipped} buổi đã có giữ nguyên.` : ''}
            </span>
            {!nothing && <span className="text-muted">Buổi khôi phục ghi bạn là người tạo buổi.</span>}
            <div className="flex gap-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setPending(null)} disabled={busy}>
                Huỷ
              </button>
              {!nothing && (
                <button type="button" className="btn-primary flex-1" onClick={() => void restore()} disabled={busy}>
                  {busy ? 'Đang khôi phục…' : 'Khôi phục'}
                </button>
              )}
            </div>
          </div>
        )}
        {msg && (
          <p role="status" className={`m-0 text-[0.8235rem] ${msg.ok ? 'text-go' : 'text-danger'}`}>
            {msg.text}
          </p>
        )}
      </Card>
    </Section>
  )
}

/** Chủ nhóm: xem mã mời, tạo mã mời riêng cho nhóm cũ, đổi mã khi mã đã lộ. */
function InviteSection({ club, invite }: { club: Club; invite: string | null }) {
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')
  const change = () => {
    setConfirm(false)
    setErr('')
    backend.newInvite(club.id).catch(() => setErr('Không đổi được mã mời, thử lại nhé.'))
  }
  return (
    <Section title="Mời vào nhóm" right="chỉ chủ nhóm">
      <Card className="flex flex-col gap-3 p-4 text-[0.8235rem] text-muted">
        <span>
          Bấm nút <b className="text-ink">Chép link mời</b> ở trên rồi gửi link cho người cần vào. Ai có link là vào được nhóm. Mã mời hiện tại: <b className="text-ink">{invite ? inviteText(invite) : '…'}</b>.
        </span>
        {!club.locked && <span className="text-amber-ink">Mã 6 số dễ bị người lạ đoán trúng. Nên tạo mã mời mới, dài hơn.</span>}
        {confirm ? (
          <div className="flex flex-col gap-2.5 rounded-lg bg-amber-soft p-3">
            <span className="text-ink">
              Mã và link mời cũ sẽ không vào nhóm được nữa. Người đang trong nhóm vẫn dùng bình thường.
              Ai chưa đăng nhập Google mà đổi máy, cài lại app thì phải mở link mời mới.
            </span>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setConfirm(false)}>
                Huỷ
              </button>
              <button type="button" className="btn-primary flex-1" onClick={change}>
                {club.locked ? 'Đổi mã' : 'Tạo mã mới'}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => setConfirm(true)}>
            {club.locked ? 'Đổi mã mời' : 'Tạo mã mời mới'}
          </button>
        )}
        {err && <span className="text-danger">{err}</span>}
      </Card>
    </Section>
  )
}

/** Thành viên nhóm: ai cũng xem; chủ nhóm sửa tên nhóm, thêm, sửa, bỏ người. */
export function ThanhVien({ club, isAdmin, invite, sessions }: { club: Club; isAdmin: boolean; invite: string | null; sessions: Session[] }) {
  const me = useNguoiVaoNhom()
  const owns = useOwnsClub(club)
  const [add, setAdd] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [clubName, setClubName] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const save = (fn: (c: Club) => Club) => backend.mutateClub(club.id, fn).catch((e: Error) => setErr(e.message === 'denied' || /permission/i.test(e.message) ? 'Máy này không có quyền quản trị nhóm.' : e.message))
  const stats = clubTotals(sessions)
  // Đã có ván chơi hoặc công nợ thì không bỏ khỏi nhóm được.
  const locked = (id: string) => memberInUse(sessions, id)
  const taken = (name: string, except?: string) => club.members.some((m) => m.id !== except && m.name.toLowerCase() === name.toLowerCase())

  return (
    <>
        <MeCard club={club} join={me.join} onChoose={me.choose} />
        {isAdmin && <InviteSection club={club} invite={invite} />}

      <p className="m-0 px-0.5 text-[0.8235rem] text-muted">{isAdmin ? 'Bạn là chủ nhóm: sửa tên nhóm, thêm, sửa, bỏ thành viên.' : `${club.ownerName ? `Chủ nhóm: ${club.ownerName}. ` : ''}Chỉ chủ nhóm mời được người mới, sửa được tên nhóm và danh sách thành viên.`}</p>

        {isAdmin && (
          <Section title="Tên nhóm">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const n = (clubName ?? '').trim()
                if (n && n !== club.name) void save((c) => ({ ...c, name: n.slice(0, 60) }))
                setClubName(null)
              }}
            >
              <input className={inputCls} aria-label="Tên nhóm" maxLength={60} value={clubName ?? club.name} onChange={(e) => setClubName(e.target.value)} />
              <button className="btn-primary h-auto! w-24! shrink-0" disabled={clubName === null || !clubName.trim() || clubName.trim() === club.name}>
                Lưu
              </button>
            </form>
          </Section>
        )}

        <Section title="Thành viên" right={`${club.members.length} người`}>
          {club.members.length > 0 && (
            <Card className="overflow-hidden">
              {club.members.map((m) =>
                editing?.id === m.id ? (
                  <form
                    key={m.id}
                    className="flex items-stretch gap-2 border-b border-hairline px-3 py-2 last:border-b-0"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const n = editing.name.trim().slice(0, 30)
                      if (!n) return
                      if (taken(n, m.id)) return setErr(`Đã có thành viên tên ${n}.`)
                      setErr('')
                      setEditing(null)
                      void save((c) => ({ ...c, members: c.members.map((x) => (x.id === m.id ? { ...x, name: n } : x)) }))
                    }}
                  >
                    <input autoFocus className={inputCls} aria-label={`Tên mới của ${m.name}`} value={editing.name} onChange={(e) => setEditing({ id: m.id, name: e.target.value })} />
                    <button className="btn-primary h-auto! w-20! shrink-0">Lưu</button>
                    <button type="button" className="shrink-0 px-1 text-[0.8235rem] font-semibold text-muted" onClick={() => setEditing(null)}>
                      Huỷ
                    </button>
                  </form>
                ) : (
                  <Row key={m.id}>
                    <Link to={`/g/${club.id}/thanh-vien/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3 text-ink no-underline">
                      <Avatar p={m} size={28} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">{m.name}</span>
                        <span className="text-[0.7647rem] text-muted">{stats[m.id]?.sessions ? `${stats[m.id].sessions} buổi · tổng ${stats[m.id].balance > 0 ? '+' : ''}${stats[m.id].balance} lá` : 'chưa chơi buổi nào'}</span>
                      </span>
                      <span aria-hidden="true" className="text-muted">›</span>
                    </Link>
                    {isAdmin &&
                      (removing === m.id ? (
                        <>
                          <button className="px-1 text-[0.8235rem] font-semibold text-muted" onClick={() => setRemoving(null)}>
                            Huỷ
                          </button>
                          <button
                            className="px-1 text-[0.8235rem] font-semibold text-danger"
                            onClick={() => {
                              setRemoving(null)
                              if (locked(m.id)) return setErr(`${m.name} đã có ván chơi hoặc công nợ nên không bỏ khỏi nhóm được.`)
                              void save((c) => ({ ...c, members: c.members.filter((x) => x.id !== m.id) }))
                            }}
                          >
                            Bỏ thật
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="h-11 min-w-11 px-2 text-[0.8235rem] font-semibold text-chalk" onClick={() => setEditing({ id: m.id, name: m.name })}>
                            Sửa
                          </button>
                          {/* Cách xa nút Sửa để khỏi bấm nhầm. */}
                          {locked(m.id) ? (
                            <span className="ml-3 flex h-11 min-w-11 items-center justify-center px-2" title="Đã có ván chơi hoặc công nợ, không bỏ được">
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-muted" aria-label="Không bỏ được">
                                <rect x="5" y="11" width="14" height="9" rx="2" />
                                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                              </svg>
                            </span>
                          ) : (
                            <button className="ml-3 h-11 min-w-11 px-2 text-[0.8235rem] font-semibold text-danger" onClick={() => setRemoving(m.id)}>
                              Bỏ
                            </button>
                          )}
                        </>
                      ))}
                  </Row>
                ),
              )}
            </Card>
          )}
          {isAdmin && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const n = add.trim().slice(0, 30)
                if (!n) return
                if (taken(n)) return setErr(`Đã có thành viên tên ${n}.`)
                setErr('')
                setAdd('')
                void save((c) => ({ ...c, members: [...c.members, newMember(c.members, n, newId())] }))
              }}
            >
              <input className={inputCls} value={add} maxLength={30} placeholder="Tên thành viên mới" aria-label="Tên thành viên mới" onChange={(e) => setAdd(e.target.value)} />
              <button className="btn-primary h-auto! w-24! shrink-0">Thêm</button>
            </form>
          )}
          {isAdmin && club.members.some((m) => locked(m.id)) && (
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Người có dấu khoá đã có ván chơi hoặc công nợ trong nhóm nên không bỏ khỏi nhóm được, chỉ sửa tên được.</p>
          )}
          {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
        </Section>

        {isAdmin && <JoinsSection club={club} myUid={me.uid} />}
        {isAdmin && <BackupSection club={club} sessions={sessions} />}
        {owns && !club.deletedAt && <DeleteClubSection club={club} />}
    </>
  )
}
