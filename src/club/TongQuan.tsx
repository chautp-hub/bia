import { Link } from 'react-router'
import type { Club, Session } from '../data/types'
import { clubStats, payStatus, totals } from '../lib/bia'
import { today, viDate } from '../lib/dates'
import { Avatar, Balance, Card, Empty, Row, Section } from '../ui'
import { monthStart, PayBadge, personOf, played, Stat } from './parts'

/** Buổi đang chơi: ván thứ mấy, ai đang dẫn, nút vào bàn. */
function Playing({ club, s, name }: { club: Club; s: Session; name: (id: string) => { name: string } }) {
  const g = s.groups[0]
  const bal = totals(g, s.rules).balance
  const lead = Object.entries(bal).sort((a, b) => b[1] - a[1])[0]
  return (
    <Card className="flex flex-col gap-1 border-2 border-[#f2c21b] bg-[#fffaf0] p-4">
      <span className="flex items-start gap-2">
        <span className="flex-1 text-[0.9412rem] font-bold">● Đang chơi: {s.title}</span>
        <span className="text-[0.7647rem] text-muted">ván {played(s) + 1}</span>
      </span>
      <span className="text-[0.7941rem] text-muted">
        {g.players.map((p) => p.name).join(', ')}
        {lead && lead[1] > 0 ? ` · ${name(lead[0]).name} đang dẫn +${lead[1]} lá` : ''}
      </span>
      <Link to={`/g/${club.id}/b/${s.id}`} className="btn-primary mt-2.5 no-underline">
        Vào bàn
      </Link>
    </Card>
  )
}

export function TongQuan({ club, sessions }: { club: Club; sessions: Session[] }) {
  const name = personOf(club, sessions)
  const playing = sessions.filter((s) => !s.ended)
  const done = sessions.filter((s) => s.ended).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const unpaid = done.filter((s) => !payStatus(s).done)
  const owed = unpaid.reduce((n, s) => n + payStatus(s).owedLeft, 0)
  const month = clubStats(sessions, monthStart())
  const board = Object.entries(month.people)
    .sort((a, b) => b[1].balance - a[1].balance)
    .slice(0, 3)
  const last = done[0]
  const lastWinner = last && Object.entries(totals(last.groups[0], last.rules).wins).sort((a, b) => b[1] - a[1])[0]

  if (!sessions.length)
    return (
      <>
        <Empty title="Nhóm chưa có buổi chơi nào">Thêm buổi chơi đầu tiên, chọn người chơi rồi ghi từng ván.</Empty>
        <Link to={`/g/${club.id}/them`} className="btn-primary no-underline">
          + Thêm buổi chơi
        </Link>
      </>
    )

  return (
    <>
      {playing.map((s) => (
        <Playing key={s.id} club={club} s={s} name={name} />
      ))}
      {!playing.length && (
        <Link to={`/g/${club.id}/them`} className="btn-primary no-underline">
          + Thêm buổi chơi
        </Link>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link to={`/g/${club.id}/thanh-toan`} className="flex no-underline text-ink">
          <span className="flex flex-1 flex-col rounded-xl bg-felt-soft px-3 py-2.5">
            <span className="text-[0.7059rem] text-muted">Chưa thanh toán</span>
            <span className={`text-[1.0588rem] leading-snug font-bold ${unpaid.length ? 'text-amber-ink' : 'text-go'}`}>{unpaid.length ? `${unpaid.length} buổi` : '✓ Xong hết'}</span>
            <span className="text-[0.7059rem] text-muted">{unpaid.length ? `còn ${owed} lá chưa trả ›` : 'không ai nợ lá'}</span>
          </span>
        </Link>
        <Stat label="Tháng này" value={`${month.sessions} buổi`} sub={`${month.games} ván`} />
      </div>

      {board.length > 0 && (
        <Section title={`Xếp hạng tháng ${Number(today().slice(5, 7))}`} right={<Link to={`/g/${club.id}/thong-ke`}>Xem thống kê ›</Link>}>
          <Card className="overflow-hidden">
            {board.map(([id, v], i) => (
              <Row key={id}>
                <b className="w-4 text-center">{i + 1}</b>
                <Avatar p={name(id)} size={28} />
                <span className="flex-1 font-medium">{name(id).name}</span>
                <Balance v={v.balance} />
              </Row>
            ))}
          </Card>
        </Section>
      )}

      {last && (
        <Section title="Buổi gần nhất">
          <Link to={`/g/${club.id}/b/${last.id}`} className="no-underline text-ink">
            <Card className="flex items-center gap-3 px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.9412rem] font-semibold">{last.title}</span>
                <span className="text-[0.7941rem] text-muted">
                  {[last.title.includes(viDate(last.date)) ? '' : viDate(last.date), `${played(last)} ván`, lastWinner && lastWinner[1] ? `thắng nhiều nhất: ${name(lastWinner[0]).name}` : ''].filter(Boolean).join(' · ')}
                </span>
                <PayBadge s={last} />
              </span>
              <span className="text-muted">›</span>
            </Card>
          </Link>
        </Section>
      )}
    </>
  )
}
