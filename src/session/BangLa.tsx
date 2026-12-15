import { useState, type ReactNode } from 'react'
import { useOwnsClub } from '../data/account'
import { updateSession, useCanPlay } from '../data/store'
import type { Club, Group, Player, Session, TableFee } from '../data/types'
import { accountantMoves, currentGame, feeInLa, feeLa, feePeople, feeShares, feeSplit, formatMoney, paperCount, paperOf, payStatus, playBalance, togglePaid, totals } from '../lib/bia'
import { Avatar, Balance, Card, Empty, Field, Row, Section, Segmented, Title } from '../ui'
import { MoneyInput } from './RulesForm'

type Who = (id: string) => Pick<Player, 'name' | 'color'>

/** Số lá / tiền in đậm: phải trả thì đỏ, được nhận thì xanh. */
function Amt({ v, children }: { v: number; children: ReactNode }) {
  return <b className={`font-bold ${v < 0 ? 'text-suit' : 'text-go'}`}>{children}</b>
}

/**
 * Phần lá và tiền một người phải trả / được nhận, ví dụ "phải trả **4 lá** · **50.000đ** tiền bàn".
 * Số in đậm, đỏ khi phải trả, xanh khi được nhận. `extra` nối thêm sau (ví dụ "2 buổi").
 */
export function Owes({ la, money, extra }: { la: number; money: number; extra?: string }) {
  const tail = extra ? ` · ${extra}` : ''
  if (!la && !money) return <span className="text-[0.8235rem] text-muted">không phải trả gì{tail}</span>
  const laPart = la ? <Amt v={la}>{Math.abs(la)} lá</Amt> : null
  const moneyPart = money ? <><Amt v={money}>{formatMoney(money)}</Amt> tiền bàn</> : null
  // Lá và tiền ngược chiều nhau thì ghi rõ từng phần.
  const split = la && money && Math.sign(la) !== Math.sign(money)
  return (
    <span className="text-[0.8235rem] text-muted">
      {split ? (
        <>
          {la < 0 ? 'trả' : 'nhận'} {laPart} · {money < 0 ? 'trả' : 'nhận'} {moneyPart}
        </>
      ) : (
        <>
          {la < 0 || (!la && money < 0) ? 'phải trả' : 'được nhận'} {laPart}
          {laPart && moneyPart ? ' · ' : ''}
          {moneyPart}
        </>
      )}
      {tail}
    </span>
  )
}

/** Chữ trên nút: trả, nhận, hoặc "xong" khi vừa nhận lá vừa trả tiền (hay ngược lại). */
export function payVerb(la: number, money: number) {
  if (la && money && Math.sign(la) !== Math.sign(money)) return 'xong'
  return la < 0 || (!la && money < 0) ? 'trả' : 'nhận'
}

/** Nút đánh dấu một người đã trả / đã nhận. */
export function PaidButton({ ok, verb, onClick, disabled }: { ok: boolean; verb: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      aria-pressed={ok}
      disabled={disabled}
      className={`min-h-11 min-w-[6.2rem] shrink-0 rounded-full border px-3 disabled:cursor-default text-[0.8235rem] font-semibold ${ok ? 'border-go bg-go text-white' : 'border-edge-strong bg-card text-ink'}`}
      onClick={onClick}
    >
      {ok ? `✓ Đã ${verb}` : `Chưa ${verb}`}
    </button>
  )
}

/** Ô chọn một người chơi, đầu danh sách là lựa chọn "chưa ai". */
export function PersonSelect({ value, people, none, label, onChange }: { value: string | null | undefined; people: Player[]; none: string; label: string; onChange: (id: string | null) => void }) {
  return (
    <select
      aria-label={label}
      className="h-[2.7059rem] w-full min-w-0 rounded-lg border border-field bg-card px-2.5 text-[1rem] text-ink outline-none focus:border-felt focus:ring-2 focus:ring-felt-soft"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{none}</option>
      {people.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
  )
}

const NO_FEE: TableFee = { amount: 0, payer: null, split: 'equal' }
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`)

/** Buổi đã kết thúc thì khoá tiền bàn và kế toán; muốn sửa phải mở lại buổi. */
function LockedNote({ settled }: { settled: boolean }) {
  return (
    <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
      {settled
        ? 'Buổi đã kết thúc nên không sửa được. Muốn sửa thì bỏ đánh dấu một người ở mục Thanh toán, rồi bấm "Mở lại buổi để chơi tiếp" ở cuối trang.'
        : 'Buổi đã kết thúc nên không sửa được. Muốn sửa thì bấm "Mở lại buổi để chơi tiếp" ở cuối trang.'}
    </p>
  )
}

/** Tiền bàn của buổi: số tiền, ai đã trả cho quán, góp tiền mặt hay quy ra lá, chia đều hay theo số ván. */
function TienBan({ s, g, p, own, locked }: { s: Session; g: Group; p: Who; own: boolean; locked: boolean }) {
  const fee = s.fee ?? NO_FEE
  const [err, setErr] = useState('')
  const save = (next: Partial<TableFee>) => updateSession(s, (x) => ({ ...x, fee: { ...(x.fee ?? NO_FEE), ...next } })).catch((e: Error) => setErr(e.message))
  const inLa = feeInLa(s)
  const rate = s.rate ?? 0
  const shares = feeShares(s)
  const la = feeLa(s)
  const people = feePeople(s)
  const ids = Object.keys(shares)
  const skip = fee.skip ?? []
  // Bỏ chọn / chọn lại một người; luôn phải còn ít nhất một người góp.
  const toggle = (id: string) => {
    const next = skip.includes(id) ? skip.filter((x) => x !== id) : [...skip, id]
    if (people.every((x) => next.includes(x))) return
    void save({ skip: next })
  }
  const totalLa = inLa ? Math.round(fee.amount / rate) : 0
  const extra = Object.entries((inLa ? feeSplit({ ...s, fee: { ...fee, amount: totalLa } }, 1) : feeSplit(s)).extra)

  return (
    <Section title="Tiền bàn" right={fee.amount ? formatMoney(fee.amount) + (inLa ? ` = ${totalLa} lá` : '') : 'chưa nhập'}>
      {/* Người chỉ xem, hoặc buổi đã thanh toán xong: vẫn thấy số liệu, mọi ô bị khoá. */}
      {own && locked && <LockedNote settled={payStatus(s).done && (s.paid?.length ?? 0) > 0} />}
      <fieldset disabled={!own || locked} className={`min-w-0 ${own && locked ? 'opacity-60' : ''}`}>
      <Card className="flex flex-col gap-3.5 p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field group label="Tổng tiền bàn">
            <MoneyInput label="Tổng tiền bàn" value={fee.amount} onSave={(amount) => void save({ amount })} />
          </Field>
          <Field group label="Ai trả tiền bàn">
            <PersonSelect label="Ai trả tiền bàn" none="Chưa ai trả" value={fee.payer} people={g.players} onChange={(payer) => void save({ payer })} />
          </Field>
        </div>
        <Field
          label="Góp tiền bàn bằng"
          group
          hint={
            fee.mode === 'la' && !rate
              ? 'Chưa đặt "1 lá bằng" ở tab Người & luật nên vẫn tính tiền mặt.'
              : inLa
                ? `1 lá = ${formatMoney(rate)}: ${formatMoney(fee.amount)} thành ${totalLa} lá, cộng vào số dư của từng người.`
                : undefined
          }
        >
          <Segmented
            value={fee.mode ?? 'cash'}
            onChange={(mode) => void save({ mode })}
            options={[
              { value: 'cash', label: 'Tiền mặt' },
              { value: 'la', label: 'Quy ra lá' },
            ]}
          />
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
      </fieldset>
      {fee.amount > 0 && people.length > 0 && (
        <>
        <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
          {own && !locked ? 'Bỏ chọn người không góp tiền bàn; phần của họ chia cho người còn lại.' : 'Người góp tiền bàn:'}
        </p>
        <Card className="overflow-hidden">
          {people.map((id) => {
            const on = id in shares
            const share = shares[id] ?? 0
            return (
              <Row key={id}>
                <label className={`flex min-w-0 flex-1 items-center gap-3 ${own && !locked && (!on || ids.length > 1) ? 'cursor-pointer' : ''}`}>
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[var(--color-felt)]"
                    aria-label={`${p(id).name} góp tiền bàn`}
                    checked={on}
                    disabled={!own || locked || (on && ids.length <= 1)}
                    onChange={() => toggle(id)}
                  />
                  <Avatar p={p(id)} size={28} />
                  <span className={`flex min-w-0 flex-1 flex-col ${on ? '' : 'opacity-60'}`}>
                    <span className="text-[0.8824rem] font-medium">{p(id).name}</span>
                    {fee.payer === id && (
                      <span className="text-[0.7059rem] text-go">
                        {inLa ? `đã trả quán, nhận lại ${la[id]} lá` : `đã trả quán ${formatMoney(fee.amount)}, nhận lại ${formatMoney(fee.amount - share)}`}
                      </span>
                    )}
                    {!on && fee.payer !== id && <span className="text-[0.7059rem] text-muted">không góp</span>}
                  </span>
                </label>
                <span className={`font-bold ${on ? '' : 'text-muted'}`}>
                  {inLa ? `${on ? -((la[id] ?? 0) - (fee.payer === id ? totalLa : 0)) : 0} lá` : formatMoney(share)}
                </span>
              </Row>
            )
          })}
        </Card>
        </>
      )}
      {fee.amount > 0 && extra.length > 0 && (
        <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
          {extra.some(([, v]) => v > 0)
            ? 'Chia làm tròn còn dư nên người thắng nhiều nhất buổi trả thêm: '
            : 'Chia làm tròn bị thừa nên người thua nhiều nhất buổi được bớt: '}
          {extra.map(([id, v]) => `${p(id).name} ${v > 0 ? 'trả thêm' : 'bớt'} ${inLa ? `${Math.abs(v)} lá` : formatMoney(v)}`).join(', ')}.
        </p>
      )}
      {fee.amount > 0 && !fee.payer && <p className="m-0 px-0.5 text-[0.7647rem] text-amber-ink">Chọn người đã trả tiền bàn để biết ai nhận lại phần góp.</p>}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </Section>
  )
}

/** Kế toán buổi chơi: người âm chuyển cho kế toán, kế toán chuyển cho người dương; gồm cả lá bàn (và tiền bàn nếu góp tiền mặt). */
function KeToan({ s, g, p, own, locked }: { s: Session; g: Group; p: Who; own: boolean; locked: boolean }) {
  const [err, setErr] = useState('')
  const pay = payStatus(s)
  const acc = s.accountant && pay.balance[s.accountant] !== undefined ? s.accountant : null
  const moves = acc ? accountantMoves(pay.balance, pay.money, acc) : []
  const people = g.players.filter((x) => pay.balance[x.id] !== undefined)
  const inSum = moves.reduce((n, m) => n + Math.max(0, -m.la), 0)
  const outSum = moves.reduce((n, m) => n + Math.max(0, m.la), 0)
  const part = (la: number, money: number) => [la ? `${Math.abs(la)} lá` : '', money ? formatMoney(money) : ''].filter(Boolean).join(' · ')
  return (
    <Section title="Kế toán buổi chơi" right="gồm cả lá bàn">
      {own && locked && <LockedNote settled={payStatus(s).done && (s.paid?.length ?? 0) > 0} />}
      <fieldset disabled={!own || locked} className={`min-w-0 ${own && locked ? 'opacity-60' : ''}`}>
      <Card className="flex flex-col gap-2 p-4">
        <Field label="Kế toán là" group>
          <PersonSelect
            label="Kế toán buổi chơi"
            none="Chưa chọn"
            value={acc}
            people={people}
            onChange={(accountant) => updateSession(s, (x) => ({ ...x, accountant })).catch((e: Error) => setErr(e.message))}
          />
        </Field>
        {acc && (
          <span className="text-[0.7647rem] text-muted">
            {p(acc).name} thu {inSum} lá, trả ra {outSum} lá
            {pay.balance[acc] ? `, phần của mình ${signed(pay.balance[acc])} lá` : ''}
            {pay.money[acc] ? ` · tiền bàn của mình ${pay.money[acc] > 0 ? 'nhận' : 'trả'} ${formatMoney(pay.money[acc])}` : ''}.
          </span>
        )}
      </Card>
      </fieldset>
      {acc && moves.length > 0 && (
        <Card className="overflow-hidden">
          {moves.map((m) => {
            const give = { la: Math.max(0, -m.la), money: Math.max(0, -m.money) }
            const get = { la: Math.max(0, m.la), money: Math.max(0, m.money) }
            return (
              <Row key={m.id}>
                <Avatar p={p(m.id)} size={28} />
                <span className="flex flex-1 flex-col text-[0.8824rem]">
                  {(give.la > 0 || give.money > 0) && (
                    <span>
                      <b>{p(m.id).name}</b> → {p(acc).name}: <b>{part(give.la, give.money)}</b>
                    </span>
                  )}
                  {(get.la > 0 || get.money > 0) && (
                    <span>
                      {p(acc).name} → <b>{p(m.id).name}</b>: <b>{part(get.la, get.money)}</b>
                    </span>
                  )}
                </span>
              </Row>
            )
          })}
        </Card>
      )}
      {!acc && own && <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Chọn một người làm kế toán: app tính mỗi người phải đưa kế toán bao nhiêu, kế toán phải trả ai bao nhiêu (đã gồm lá bàn).</p>}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </Section>
  )
}

/** Buổi đã kết thúc: đánh dấu từng người đã trả (người âm) hoặc đã nhận (người dương), gồm cả lá và tiền bàn. */
function ThanhToan({ s, p, own }: { s: Session; p: Who; own: boolean }) {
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
      <fieldset disabled={!own} className="min-w-0">
      <Card className="overflow-hidden">
        {ids.map((id) => (
          <Row key={id}>
            <Avatar p={p(id)} size={28} />
            <span className="flex flex-1 flex-col">
              <span className="text-[0.8824rem] font-medium">{p(id).name}</span>
              <Owes la={pay.balance[id]} money={pay.money[id]} />
            </span>
            <PaidButton
              ok={pay.paid.has(id)}
              verb={payVerb(pay.balance[id], pay.money[id])}
              onClick={() => updateSession(s, (x) => togglePaid(x, id)).catch((e: Error) => setErr(e.message))}
            />
          </Row>
        ))}
      </Card>
      </fieldset>
      {own && <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Bấm vào nút để đánh dấu, bấm lại để bỏ. Muốn trả gộp nhiều buổi một lần thì vào trang nhóm, mục Thanh toán nhiều buổi.</p>}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </Section>
  )
}

/** Kết thúc buổi (có hỏi lại), hoặc mở lại buổi đã kết thúc khi chưa thanh toán xong. */
function EndSession({ s }: { s: Session }) {
  const [ending, setEnding] = useState(false)
  const [err, setErr] = useState('')
  // Đã thanh toán xong (có người phải trả / nhận và ai cũng xong) thì không mở lại được.
  const pay = payStatus(s)
  const settled = pay.due.length > 0 && pay.done
  const set = (ended: boolean) => {
    setEnding(false)
    setErr('')
    updateSession(s, (x) => ({ ...x, ended }))
      .then(() => scrollTo(0, 0))
      .catch((e: Error) => setErr(e.message))
  }
  return (
    <div className="flex flex-col gap-2">
      {s.ended ? (
        settled ? (
          <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Buổi đã thanh toán xong nên không mở lại được. Bỏ đánh dấu một người ở trên thì mở lại được.</p>
        ) : (
          <button className="btn-secondary" onClick={() => set(false)}>
            Mở lại buổi để chơi tiếp
          </button>
        )
      ) : ending ? (
        // Xác nhận ngay trong app: hộp confirm() của trình duyệt bị chặn trong Zalo, Messenger và một số app trên điện thoại.
        <div ref={(el) => el?.scrollIntoView({ block: 'center' })}>
          <Card className="flex flex-col gap-3 p-4">
            <span className="text-[0.8824rem] font-semibold">Kết thúc buổi?</span>
            <span className="text-[0.8235rem] text-muted">Buổi chuyển sang mục "Đã chơi xong", ván đang dở không được tính. Sau đó không sửa, xoá ván, tiền bàn, kế toán được nữa; muốn sửa thì mở lại buổi (khi chưa thanh toán xong).</span>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => setEnding(false)}>
                Chơi tiếp
              </button>
              <button className="btn-primary flex-1 bg-danger!" onClick={() => set(true)}>
                Kết thúc
              </button>
            </div>
          </Card>
        </div>
      ) : (
        <button className="btn-secondary text-danger!" onClick={() => setEnding(true)}>
          Kết thúc buổi chơi
        </button>
      )}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </div>
  )
}

/** Tab Kết quả của buổi; khi buổi đã kết thúc thì là bảng tổng kết. Người vào giữa buổi hay nghỉ giữa chừng vẫn đủ kết quả các ván đã chơi. */
export function BangLa({ s, g, club }: { s: Session; g: Group; club: Club }) {
  // Tiền bàn, kế toán, thanh toán, kết thúc / mở lại buổi: người tạo buổi, người đang chơi trong buổi và chủ nhóm.
  const boss = useOwnsClub(club)
  const own = useCanPlay(s) || boss
  const play = own
  const { wins, moms, games, played } = totals(g, s.rules)
  const balance = playBalance(s)
  const paper = paperOf(s)
  const tables = paperCount(s)
  if (!played && !Object.keys(paper).length)
    return (
      <>
        <Empty title="Chưa có ván nào">Kết thúc ván 1 để bắt đầu cộng lá.</Empty>
        {play && <EndSession s={s} />}
      </>
    )
  const la = feeLa(s)
  const withFee = Object.keys(la).length > 0
  const total = (id: string) => (balance[id] ?? 0) + (la[id] ?? 0)
  const ids = g.players.map((p) => p.id).filter((id) => games[id] || paper[id]).sort((a, b) => total(b) - total(a))
  const p = (id: string) => g.players.find((x) => x.id === id) ?? { id, name: '?', color: '#888' }
  const resting = new Set(s.ended ? [] : g.players.map((x) => x.id).filter((id) => !currentGame(g).order.includes(id)))
  const acc = s.accountant ? g.players.find((x) => x.id === s.accountant) : undefined
  const col = 'w-12 shrink-0 text-right'
  // Buổi đã kết thúc thì khoá tiền bàn và kế toán; mở lại buổi mới sửa được. Chủ nhóm sửa lúc nào cũng được.
  const locked = !!s.ended && !boss
  return (
    <>
      <Title no={played} title={s.ended ? 'Tổng kết buổi' : 'Kết quả'} sub={`Cộng dồn ${played} ván đã lưu`} />
      <Card className="flex items-center justify-between px-4 py-3">
        <span className="text-[0.7647rem] text-muted">
          {ids.length} người · {played} ván
        </span>
        <span className="text-[0.7647rem] font-semibold text-chalk">{acc ? `Kế toán: ${acc.name}` : 'Chưa chọn kế toán'}</span>
      </Card>
      {s.ended && <ThanhToan s={s} p={p} own={own} />}
      <Section title="Số dư từng người" right={withFee ? 'đã cộng lá bàn' : undefined}>
        <Card className="overflow-hidden">
          {withFee && (
            <div className="flex items-center gap-3 border-b border-hairline px-4 py-2 text-[0.7059rem] font-semibold text-muted">
              <span className="flex-1">Người chơi</span>
              <span className={col}>Số dư</span>
              <span className={col}>Lá bàn</span>
              <span className={col}>Tổng</span>
            </div>
          )}
          {ids.map((id) => (
            <Row key={id}>
              <Avatar p={p(id)} size={28} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8824rem] font-medium">
                  {p(id).name}
                  {resting.has(id) && !!games[id] && <span className="ml-1.5 text-[0.7059rem] font-normal text-muted">đang nghỉ</span>}
                </span>
                <span className="text-[0.7059rem] text-muted">
                  {games[id] ? `chơi ${games[id]}/${played} ván · thắng ${wins[id]}` : 'chỉ ghi giấy'}
                  {moms[id] ? ` · móm ${moms[id]} lần` : ''}
                  {paper[id] ? (
                    <span className="whitespace-nowrap">
                      {' '}
                      · giấy {signed(paper[id])}
                      {tables[id] > 1 ? ` (${tables[id]} bảng)` : ''}
                    </span>
                  ) : (
                    ''
                  )}
                </span>
              </span>
              {withFee ? (
                <>
                  <span className={`${col} text-[0.8824rem] text-muted`}>{signed(balance[id] ?? 0)}</span>
                  <span className={`${col} text-[0.8824rem] text-muted`}>{signed(la[id] ?? 0)}</span>
                  <span className={col}>
                    <Balance v={total(id)} />
                  </span>
                </>
              ) : (
                <Balance v={balance[id] ?? 0} />
              )}
            </Row>
          ))}
        </Card>
      </Section>
      <TienBan s={s} g={g} p={p} own={own} locked={locked} />
      <KeToan s={s} g={g} p={p} own={own} locked={locked} />
      {play && <EndSession s={s} />}
    </>
  )
}
