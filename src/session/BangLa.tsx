import type { Group, Session } from '../data/types'
import { currentGame, settle, totals } from '../lib/bia'
import { Avatar, Balance, Card, Empty, Row, Section, Title } from '../ui'

/** Bảng lá của buổi; khi buổi đã kết thúc thì là bảng tổng kết. Người vào giữa buổi hay nghỉ giữa chừng vẫn đủ kết quả các ván đã chơi. */
export function BangLa({ s, g }: { s: Session; g: Group }) {
  const { balance, wins, moms, games, played } = totals(g, s.rules)
  if (!played) return <Empty title="Chưa có ván nào">Kết thúc ván 1 để bắt đầu cộng lá.</Empty>
  const ids = g.players.map((p) => p.id).filter((id) => games[id]).sort((a, b) => balance[b] - balance[a])
  const transfers = settle(balance)
  const p = (id: string) => g.players.find((x) => x.id === id) ?? { id, name: '?', color: '#888' }
  const resting = new Set(s.ended ? [] : g.players.map((x) => x.id).filter((id) => !currentGame(g).order.includes(id)))
  return (
    <>
      <Title no={played} title={s.ended ? 'Tổng kết buổi' : 'Bảng lá'} sub={`Cộng dồn ${played} ván đã lưu`} />
      <Card className="flex items-center justify-between px-4 py-3">
        <span className="text-[0.7647rem] text-muted">
          {ids.length} người · {played} ván
        </span>
        <span className="text-[0.7647rem] font-semibold text-chalk">{transfers.length ? `${transfers.length} lượt gộp nợ` : 'Không ai nợ ai'}</span>
      </Card>
      <Section title="Số dư từng người">
        <Card className="overflow-hidden">
          {ids.map((id) => (
            <Row key={id}>
              <Avatar p={p(id)} size={28} />
              <span className="flex flex-1 flex-col">
                <span className="text-[0.8824rem] font-medium">
                  {p(id).name}
                  {resting.has(id) && <span className="ml-1.5 text-[0.7059rem] font-normal text-muted">đang nghỉ</span>}
                </span>
                <span className="text-[0.7059rem] text-muted">
                  chơi {games[id]}/{played} ván · thắng {wins[id]}
                  {moms[id] ? ` · móm ${moms[id]} lần` : ''}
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
