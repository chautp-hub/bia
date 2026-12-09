import type { Group, Session } from '../data/types'
import { settle, totals } from '../lib/bia'
import { Avatar, Balance, Card, Empty, Row, Section, Title } from '../ui'

export function BangLa({ s, g }: { s: Session; g: Group }) {
  const { balance, wins, moms, played } = totals(g, s.rules)
  if (!played) return <Empty title="Chưa có ván nào">Kết thúc ván 1 để bắt đầu cộng lá.</Empty>
  const ids = Object.keys(balance).sort((a, b) => balance[b] - balance[a])
  const transfers = settle(balance)
  const p = (id: string) => g.players.find((x) => x.id === id)!
  return (
    <>
      <Title no={played} title="Bảng lá" sub={`Cộng dồn ${played} ván của ${g.name}`} />
      <Card className="flex items-center justify-between px-4 py-3">
        <span className="text-[0.7647rem] text-muted">
          {g.players.length} người · {played} ván
        </span>
        <span className="text-[0.7647rem] font-semibold text-chalk">{transfers.length ? `${transfers.length} lượt gộp nợ` : 'Không ai nợ ai'}</span>
      </Card>
      <Section title="Số dư từng người">
        <Card className="overflow-hidden">
          {ids.map((id) => (
            <Row key={id}>
              <Avatar p={p(id)} size={28} />
              <span className="flex flex-1 flex-col">
                <span className="text-[0.8824rem] font-medium">{p(id).name}</span>
                <span className="text-[0.7059rem] text-muted">
                  thắng {wins[id]} ván{moms[id] ? ` · móm ${moms[id]} lần` : ''}
                </span>
              </span>
              <Balance v={balance[id]} />
            </Row>
          ))}
        </Card>
      </Section>
      {transfers.length > 0 && (
        <Section title="Gộp nợ gọn nhất" right="người âm trả người dương">
          <Card className="overflow-hidden">
            {transfers.map((t) => (
              <Row key={t.from + t.to}>
                <span className="flex-1 text-[0.8824rem] font-semibold">
                  {p(t.from).name} → {p(t.to).name}
                </span>
                <span className="font-bold">{t.amount} lá</span>
              </Row>
            ))}
          </Card>
        </Section>
      )}
    </>
  )
}
