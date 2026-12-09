import { Link } from 'react-router'
import { useSessions } from '../data/store'
import { InstallPill } from '../InstallGuide'
import type { Club, Session } from '../data/types'
import { clubTotals, payStatus, started } from '../lib/bia'
import { viDate } from '../lib/dates'
import { Avatar, Balance, Card, Empty, Row, Section } from '../ui'
import { ClubLoader, FeltHeader } from './ClubParts'

const played = (s: Session) => s.groups.reduce((n, g) => n + g.games.filter((x) => x.res).length, 0)

/** Buổi đã xong: còn ai chưa thanh toán không. */
function PayBadge({ s }: { s: Session }) {
  const pay = payStatus(s)
  if (!pay.due.length) return null
  return pay.done ? (
    <span className="mt-1 self-start rounded-full bg-go-soft px-2 py-0.5 text-[0.7059rem] font-semibold text-go">✓ Đã thanh toán</span>
  ) : (
    <span className="mt-1 self-start rounded-full bg-amber-soft px-2 py-0.5 text-[0.7059rem] font-semibold text-amber-ink">Còn {pay.open.length} người chưa thanh toán</span>
  )
}

function SessionList({ code, list }: { code: string; list: Session[] }) {
  return (
    <Card className="overflow-hidden">
      {list.map((s) => {
        const people = s.groups.flatMap((g) => g.players.map((p) => p.name))
        return (
          <Link key={s.id} to={`/g/${code}/b/${s.id}`} className="flex min-h-[3.8rem] items-center gap-3 border-b border-hairline px-4 py-2.5 text-ink no-underline last:border-b-0">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[0.9412rem] font-semibold">{s.title}</span>
              <span className="text-[0.7941rem] text-muted">
                {[s.title.includes(viDate(s.date)) ? '' : viDate(s.date), s.place, s.groups.some(started) ? `${played(s)} ván` : 'chưa có ván'].filter(Boolean).join(' · ')}
              </span>
              <span className="truncate text-[0.7941rem] text-muted">{people.join(', ')}</span>
              {s.ended && <PayBadge s={s} />}
            </span>
            <span className="text-muted">›</span>
          </Link>
        )
      })}
    </Card>
  )
}

function Body({ club, isAdmin }: { club: Club; isAdmin: boolean }) {
  const { sessions, loading, error } = useSessions(club.id, true)
  const playing = sessions.filter((s) => !s.ended)
  const done = sessions.filter((s) => s.ended)
  const unpaid = done.filter((s) => !payStatus(s).done).length
  const stats = clubTotals(sessions)
  const nameOf = (id: string) =>
    club.members.find((m) => m.id === id) ?? sessions.flatMap((s) => s.groups.flatMap((g) => g.players)).find((p) => p.id === id) ?? { name: '?', color: '#888' }
  const board = Object.entries(stats)
    .filter(([, v]) => v.sessions > 0)
    .sort((a, b) => b[1].balance - a[1].balance)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title={club.name} code={club.id} sub={`${club.members.length} thành viên · ${sessions.length} buổi chơi`} />
      <main className="flex flex-col gap-5 px-5 pt-4 pb-28">
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Link to={`/g/${club.id}/them`} className="btn-primary no-underline">
            + Thêm buổi chơi
          </Link>
          <Link to={`/g/${club.id}/quan-tri`} className="btn-secondary w-auto! px-4 no-underline">
            {isAdmin ? 'Quản trị' : 'Thành viên'}
          </Link>
        </div>

        {error && <Empty title="Không tải được các buổi">{error === 'denied' ? 'Máy này chưa vào được nhóm, mở lại link mời nhé.' : error}</Empty>}

        {!loading && (
          <>
            <Section title="Đang chơi" right={playing.length ? `${playing.length} buổi` : undefined}>
              {playing.length ? <SessionList code={club.id} list={playing} /> : <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Chưa có buổi nào đang chơi.</p>}
            </Section>

            {done.length > 0 && (
              <Section title="Đã chơi xong" right={`${done.length} buổi`}>
                <Link to={`/g/${club.id}/thanh-toan`} className={`flex min-h-[3.2rem] items-center gap-3 rounded-lg px-4 py-2.5 no-underline ${unpaid ? 'felt text-white' : 'border border-edge bg-card text-ink'}`}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">Thanh toán nhiều buổi</span>
                    <span className={`text-[0.7941rem] ${unpaid ? 'text-white/80' : 'text-muted'}`}>{unpaid ? `${unpaid} buổi còn người chưa thanh toán · gộp lại trả một lần` : 'Các buổi đã thanh toán xong'}</span>
                  </span>
                  <span className={unpaid ? 'text-white/80' : 'text-muted'}>›</span>
                </Link>
                <SessionList code={club.id} list={done} />
              </Section>
            )}

            {board.length > 0 && (
              <Section title="Tổng lá các buổi" right="cộng mọi bàn, mọi buổi">
                <Card className="overflow-hidden">
                  {board.map(([id, v]) => (
                    <Row key={id}>
                      <Avatar p={nameOf(id)} size={28} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">{nameOf(id).name}</span>
                        <span className="text-[0.7647rem] text-muted">
                          {v.sessions} buổi · thắng {v.wins} ván{v.moms ? ` · móm ${v.moms}` : ''}
                        </span>
                      </span>
                      <Balance v={v.balance} />
                    </Row>
                  ))}
                </Card>
              </Section>
            )}
          </>
        )}
      </main>
      <InstallPill />
    </div>
  )
}

export function ClubHome() {
  return <ClubLoader>{(ctx) => <Body {...ctx} />}</ClubLoader>
}
