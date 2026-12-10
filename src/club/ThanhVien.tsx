import { useState } from 'react'
import { backend, newId } from '../data/store'
import type { Club, Session } from '../data/types'
import { clubTotals, memberInUse, newMember } from '../lib/bia'
import { Avatar, Card, inputCls, Row, Section } from '../ui'

/** Thành viên nhóm: ai cũng xem; chủ nhóm sửa tên nhóm, thêm, sửa, bỏ người. */
export function ThanhVien({ club, isAdmin, sessions }: { club: Club; isAdmin: boolean; sessions: Session[] }) {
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
      <p className="m-0 px-0.5 text-[0.8235rem] text-muted">{isAdmin ? 'Bạn là chủ nhóm: sửa tên nhóm, thêm, sửa, bỏ thành viên.' : `${club.ownerName ? `Chủ nhóm: ${club.ownerName}. ` : ''}Chỉ chủ nhóm sửa được tên nhóm và danh sách thành viên.`}</p>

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
                    <Avatar p={m} size={28} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{m.name}</span>
                      <span className="text-[0.7647rem] text-muted">{stats[m.id]?.sessions ? `${stats[m.id].sessions} buổi · tổng ${stats[m.id].balance > 0 ? '+' : ''}${stats[m.id].balance} lá` : 'chưa chơi buổi nào'}</span>
                    </span>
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

        <Section title="Mời vào nhóm">
          <Card className="flex flex-col gap-1 p-4 text-[0.8235rem] text-muted">
            <span>
              Gửi mã <b className="text-ink">{club.id}</b> hoặc bấm nút mã mời ở trên để chép link. Ai có mã là xem và ghi được các buổi chơi của nhóm.
            </span>
          </Card>
        </Section>
    </>
  )
}
