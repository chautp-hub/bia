import type { Group, Session } from '../data/types'
import { totals } from '../lib/bia'
import { Avatar, Balance, Card, Row, Section } from '../ui'

/** Thẻ "Tổng hợp chơi live": cộng dồn lá các ván live của từng người (chưa tính chơi giấy, lá bàn). */
export function LiveTotal({ s, g }: { s: Session; g: Group }) {
  const { balance, wins, moms, games, played } = totals(g, s.rules)
  if (!played) return null
  const ids = g.players.map((p) => p.id).filter((id) => games[id]).sort((a, b) => (balance[b] ?? 0) - (balance[a] ?? 0))
  return (
    <Section title="Tổng hợp chơi live" right={`${played} ván · chưa tính giấy`}>
      <Card className="overflow-hidden">
        {ids.map((id) => {
          const p = g.players.find((x) => x.id === id)!
          return (
            <Row key={id}>
              <Avatar p={p} size={28} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8824rem] font-medium">{p.name}</span>
                <span className="text-[0.7059rem] text-muted">
                  chơi {games[id]}/{played} ván · thắng {wins[id] ?? 0}
                  {moms[id] ? ` · móm ${moms[id]} lần` : ''}
                </span>
              </span>
              <Balance v={balance[id] ?? 0} />
            </Row>
          )
        })}
      </Card>
    </Section>
  )
}
