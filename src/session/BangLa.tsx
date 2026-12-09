import { useState } from 'react'
import { updateSession } from '../data/store'
import type { Group, Player, Session, TableFee } from '../data/types'
import { currentGame, feeShares, formatMoney, payStatus, settle, togglePaid, totals } from '../lib/bia'
import { Avatar, Balance, Card, Chip, Empty, Field, inputCls, Row, Section, Segmented, Title } from '../ui'

type Who = (id: string) => Pick<Player, 'name' | 'color'>

/** Phần lá và tiền một người phải trả / được nhận, ví dụ "phải trả 4 lá · 50.000đ tiền bàn". */
export function owesText(la: number, money: number) {
  if (!la && !money) return 'không phải trả gì'
  // Lá và tiền ngược chiều nhau thì ghi rõ từng phần.
  if (la && money && Math.sign(la) !== Math.sign(money)) return `${la < 0 ? 'trả' : 'nhận'} ${Math.abs(la)} lá · ${money < 0 ? 'trả' : 'nhận'} ${formatMoney(money)} tiền bàn`
  const parts = [la ? `${Math.abs(la)} lá` : '', money ? `${formatMoney(money)} tiền bàn` : ''].filter(Boolean)
  return `${la < 0 || (!la && money < 0) ? 'phải trả' : 'được nhận'} ${parts.join(' · ')}`
}

/** Chữ trên nút: trả, nhận, hoặc "xong" khi vừa nhận lá vừa trả tiền (hay ngược lại). */
export function payVerb(la: number, money: number) {
  if (la && money && Math.sign(la) !== Math.sign(money)) return 'xong'
  return la < 0 || (!la && money < 0) ? 'trả' : 'nhận'
}

/** Nút đánh dấu một người đã trả / đã nhận. */
export function PaidButton({ ok, verb, onClick }: { ok: boolean; verb: string; onClick: () => void }) {
  return (
    <button
      aria-pressed={ok}
      className={`min-h-9 min-w-[6.2rem] shrink-0 rounded-full border px-3 text-[0.8235rem] font-semibold ${ok ? 'border-go bg-go text-white' : 'border-edge-strong bg-card text-ink'}`}
      onClick={onClick}
    >
      {ok ? `✓ Đã ${verb}` : `Chưa ${verb}`}
    </button>
  )
}

const NO_FEE: TableFee = { amount: 0, payer: null, split: 'equal' }

/** Tiền bàn của buổi: số tiền, ai đã trả cho quán, chia đều hay theo số ván. Sửa được lúc nào cũng được. */
function TienBan({ s, g, p }: { s: Session; g: Group; p: Who }) {
  const fee = s.fee ?? NO_FEE
  const [text, setText] = useState(fee.amount ? String(fee.amount) : '')
  const [err, setErr] = useState('')
  const save = (next: Partial<TableFee>) => updateSession(s, (x) => ({ ...x, fee: { ...(x.fee ?? NO_FEE), ...next } })).catch((e: Error) => setErr(e.message))
  const typed = Number(text) || 0
  const commit = () => {
    if (typed !== fee.amount) void save({ amount: typed })
  }
  const shares = feeShares(s)
  const ids = Object.keys(shares)

  return (
    <Section title="Tiền bàn" right={fee.amount ? formatMoney(fee.amount) : 'chưa nhập'}>
      <Card className="flex flex-col gap-3.5 p-4">
        <Field label="Tổng tiền bàn (đồng)" hint={typed ? `= ${formatMoney(typed)}${typed !== fee.amount ? ' · chưa lưu' : ''}` : 'Ví dụ 240000'}>
          <div className="flex gap-2">
            <input
              className={inputCls}
              inputMode="numeric"
              placeholder="0"
              aria-label="Tổng tiền bàn"
              value={text}
              onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 9))}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
            {typed !== fee.amount && (
              <button type="button" className="btn-primary w-20! shrink-0" onClick={commit}>
                Lưu
              </button>
            )}
          </div>
        </Field>
        <Field label="Ai đã trả tiền bàn cho quán" group>
          <div className="flex flex-wrap gap-1.5">
            <Chip active={!fee.payer} onClick={() => void save({ payer: null })}>
              Chưa ai trả
            </Chip>
            {g.players.map((x) => (
              <Chip key={x.id} active={fee.payer === x.id} onClick={() => void save({ payer: x.id })}>
                {x.name}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Cách chia" group>
          <Segmented
            value={fee.split}
            onChange={(split) => void save({ split })}
            options={[
              { value: 'equal', label: 'Chia đều' },
              { value: 'games', label: 'Theo số ván' },
            ]}
          />
        </Field>
      </Card>
      {fee.amount > 0 && ids.length > 0 && (
        <Card className="overflow-hidden">
          {ids.map((id) => (
            <Row key={id}>
              <Avatar p={p(id)} size={28} />
              <span className="flex flex-1 flex-col">
                <span className="text-[0.8824rem] font-medium">{p(id).name}</span>
                {fee.payer === id && <span className="text-[0.7059rem] text-go">đã trả quán {formatMoney(fee.amount)}, nhận lại {formatMoney(fee.amount - shares[id])}</span>}
              </span>
              <span className="font-bold">{formatMoney(shares[id])}</span>
            </Row>
          ))}
        </Card>
      )}
      {fee.amount > 0 && !fee.payer && <p className="m-0 px-0.5 text-[0.7647rem] text-amber-ink">Chọn người đã trả tiền bàn để biết ai nhận lại tiền góp.</p>}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </Section>
  )
}

/** Buổi đã kết thúc: đánh dấu từng người đã trả (người âm) hoặc đã nhận (người dương), gồm cả lá và tiền bàn. */
function ThanhToan({ s, p }: { s: Session; p: Who }) {
  const [err, setErr] = useState('')
  const pay = payStatus(s)
  if (!pay.due.length) return null
  const ids = [...pay.due].sort((a, b) => pay.balance[a] - pay.balance[b] || pay.money[a] - pay.money[b])
  const doneCount = pay.due.length - pay.open.length
  const left = [pay.owedLeft ? `${pay.owedLeft} lá` : '', pay.moneyLeft ? formatMoney(pay.moneyLeft) : ''].filter(Boolean).join(' · ')
  return (
    <Section title="Thanh toán" right={pay.done ? 'đã xong hết' : `xong ${doneCount}/${pay.due.length} người`}>
      <Card className={`px-4 py-3 text-[0.8235rem] font-semibold ${pay.done ? 'bg-go-soft text-go' : 'bg-amber-soft text-amber-ink'}`}>
        {pay.done ? '✓ Buổi này đã thanh toán xong' : left ? `Còn ${pay.open.length} người chưa xong · còn nợ ${left}` : `Còn ${pay.open.length} người chưa nhận`}
      </Card>
      <Card className="overflow-hidden">
        {ids.map((id) => (
          <Row key={id}>
            <Avatar p={p(id)} size={28} />
            <span className="flex flex-1 flex-col">
              <span className="text-[0.8824rem] font-medium">{p(id).name}</span>
              <span className="text-[0.7059rem] text-muted">{owesText(pay.balance[id], pay.money[id])}</span>
            </span>
            <PaidButton
              ok={pay.paid.has(id)}
              verb={payVerb(pay.balance[id], pay.money[id])}
              onClick={() => updateSession(s, (x) => togglePaid(x, id)).catch((e: Error) => setErr(e.message))}
            />
          </Row>
        ))}
      </Card>
      <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Bấm vào nút để đánh dấu, bấm lại để bỏ. Muốn trả gộp nhiều buổi một lần thì vào trang nhóm, mục Thanh toán nhiều buổi.</p>
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </Section>
  )
}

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
      {s.ended && <ThanhToan s={s} p={p} />}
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
      <TienBan s={s} g={g} p={p} />
    </>
  )
}
