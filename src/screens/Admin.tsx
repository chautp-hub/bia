import { useState } from 'react'
import { backend, newId } from '../data/store'
import type { Club } from '../data/types'
import { newMember } from '../lib/bia'
import { Avatar, Card, Empty, inputCls, Row, Section } from '../ui'
import { ClubLoader, FeltHeader } from './ClubParts'

function Body({ club, isAdmin }: { club: Club; isAdmin: boolean }) {
  const [add, setAdd] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [clubName, setClubName] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const save = (fn: (c: Club) => Club) => backend.mutateClub(club.id, fn).catch((e: Error) => setErr(e.message === 'denied' || /permission/i.test(e.message) ? 'Máy này không có quyền quản trị nhóm.' : e.message))
  const taken = (name: string, except?: string) => club.members.some((m) => m.id !== except && m.name.toLowerCase() === name.toLowerCase())

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: `/g/${club.id}`, label: club.name }} title={isAdmin ? 'Quản trị nhóm' : 'Thành viên nhóm'} code={club.id} sub={isAdmin ? 'Bạn là chủ nhóm' : club.ownerName ? `Chủ nhóm: ${club.ownerName}` : undefined} />
      <main className="flex flex-col gap-5 px-5 pt-4 pb-10">
        {!isAdmin && <Empty title="Chỉ xem">Chỉ chủ nhóm (người tạo nhóm) sửa được tên nhóm và danh sách thành viên.</Empty>}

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
              <button className="btn-primary w-24! shrink-0" disabled={clubName === null || !clubName.trim() || clubName.trim() === club.name}>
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
                    className="flex items-center gap-2 border-b border-hairline px-3 py-2 last:border-b-0"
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
                    <button className="btn-primary w-20! shrink-0">Lưu</button>
                    <button type="button" className="shrink-0 px-1 text-[0.8235rem] font-semibold text-muted" onClick={() => setEditing(null)}>
                      Huỷ
                    </button>
                  </form>
                ) : (
                  <Row key={m.id}>
                    <Avatar p={m} size={28} />
                    <span className="flex-1 font-medium">{m.name}</span>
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
                              void save((c) => ({ ...c, members: c.members.filter((x) => x.id !== m.id) }))
                            }}
                          >
                            Bỏ thật
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="px-1 text-[0.8235rem] font-semibold text-chalk" onClick={() => setEditing({ id: m.id, name: m.name })}>
                            Sửa
                          </button>
                          <button className="px-1 text-[0.8235rem] font-semibold text-danger" onClick={() => setRemoving(m.id)}>
                            Bỏ
                          </button>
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
              <button className="btn-primary w-24! shrink-0">Thêm</button>
            </form>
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
      </main>
    </div>
  )
}

export function Admin() {
  return <ClubLoader>{(ctx) => <Body {...ctx} />}</ClubLoader>
}
