import { useState } from 'react'
import { Link } from 'react-router'
import type { Club, Session } from '../data/types'
import { clubStats, formatMoney, type PersonStat } from '../lib/bia'
import { Card, Empty, Section, Segmented } from '../ui'
import { monthStart, personOf, Stat } from './parts'

type Range = 'month' | '3m' | 'all'

const money = (v: number) => (v >= 1000 ? `${Math.round(v / 1000).toLocaleString('vi-VN')}k` : `${v}đ`)
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'))

/** `w`: độ rộng cột khác mặc định, cho tiêu đề dài mà vẫn nằm trên một dòng. */
/** `fmt`: cách hiện số khác mặc định (ví dụ tiền). */
type Col = { h: string; v: (p: PersonStat) => number; sign?: boolean; strong?: boolean; w?: string; fmt?: (v: number) => string }

/** Bảng từng người: tên (và số ván) rồi các cột số; cột `strong` tô xanh / cam theo dấu. `sum`: thêm dòng cộng cả bảng ở cuối, tên dòng là `sum`. */
function PeopleTable({ rows, cols, name, sum }: { rows: [string, PersonStat][]; cols: Col[]; name: (id: string) => { name: string }; sum?: string }) {
  const cell = (c: Col) => `${c.w ?? 'w-[2.5rem]'} shrink-0 text-right`
  return (
    <Card className="overflow-hidden">
      <div className="flex items-end gap-1.5 border-b border-hairline px-3 py-2 text-[0.6471rem] leading-tight font-semibold text-muted">
        <span className="flex-1 whitespace-nowrap">Người chơi</span>
        {cols.map((c) => (
          <span key={c.h} className={`${cell(c)} whitespace-nowrap`}>
            {c.h}
          </span>
        ))}
      </div>
      {rows.map(([id, p]) => (
        <div key={id} className="flex items-center gap-1.5 border-b border-hairline px-3 py-2 last:border-b-0">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.9412rem] leading-snug font-medium">{name(id).name}</span>
            <span className="text-[0.7059rem] text-muted">{p.games} ván</span>
          </span>
          {cols.map((c) => {
            const v = c.v(p)
            const tone = !c.strong ? '' : v > 0 ? 'font-bold text-go' : v < 0 ? 'font-bold text-amber-ink' : 'font-bold text-muted'
            return (
              <span key={c.h} className={`${cell(c)} text-[0.8824rem] tabular-nums ${tone}`}>
                {c.fmt ? c.fmt(v) : c.sign ? signed(v) : v}
              </span>
            )
          })}
        </div>
      ))}
      {sum && (
        <div className="flex items-center gap-1.5 border-t-2 border-edge bg-paper/60 px-3 py-2.5">
          <span className="flex-1 text-[0.9412rem] font-bold">{sum}</span>
          {cols.map((c) => {
            const v = rows.reduce((n, [, p]) => n + c.v(p), 0)
            return (
              <span key={c.h} className={`${cell(c)} text-[0.8824rem] font-bold tabular-nums`}>
                {c.fmt ? c.fmt(v) : c.sign ? signed(v) : v}
              </span>
            )
          })}
        </div>
      )}
    </Card>
  )
}

/** Lá còn phải trả (âm) hoặc còn được nhận (dương) ở các buổi chưa thanh toán xong. */
const remain = (p: PersonStat) => p.balance + p.feeLa - p.settledLa
/** Lãi lỗ: lá chơi trừ phần tiền bàn mình phải chịu. */
const profit = (p: PersonStat) => p.balance - p.serviceLa

/** Một dòng trong phần chi tiết công nợ. */
function Line({ label, sub, v, strong, text }: { label: string; sub?: string; v?: number; strong?: boolean; text?: string }) {
  const tone = v === undefined ? 'text-muted' : v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : ''
  return (
    <div className={`flex items-start justify-between gap-3 border-b border-dashed border-edge py-1.5 text-[0.8235rem] last:border-b-0 ${strong ? 'font-bold' : ''}`}>
      <span className="min-w-0">
        {label}
        {sub && <span className="block text-[0.7059rem] font-normal text-muted">{sub}</span>}
      </span>
      <span className={`shrink-0 tabular-nums ${tone}`}>{text ?? signed(v ?? 0)}</span>
    </div>
  )
}

/**
 * Công nợ từng người: lá còn phải trả / còn được nhận. Bấm tên để xem từng khoản cộng lại ra số đó:
 * lãi lỗ, lá được trả lại vì ứng tiền trả quán, phần tiền bàn đã góp bằng tiền mặt, phần đã thanh toán.
 */
function DebtList({ rows, name }: { rows: [string, PersonStat][]; name: (id: string) => { name: string } }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Card className="overflow-hidden">
      <div className="flex items-end border-b border-hairline px-3 py-2 text-[0.6471rem] font-semibold text-muted">
        <span className="flex-1">Người chơi</span>
        <span>Còn lại</span>
      </div>
      {rows.map(([id, p]) => {
        const r = remain(p)
        const shown = open === id
        return (
          <div key={id} className="border-b border-hairline last:border-b-0">
            <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : id)} className="flex w-full items-center gap-2 px-3 py-2 text-left">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.9412rem] leading-snug font-medium">
                  {name(id).name} <span className="text-[0.7rem] text-muted">{shown ? '▴' : '▾'}</span>
                </span>
                <span className="text-[0.7059rem] text-muted">{r < 0 ? 'còn phải trả' : r > 0 ? 'còn được nhận' : 'đã xong'}</span>
              </span>
              <span className={`text-[0.8824rem] font-bold tabular-nums ${r > 0 ? 'text-go' : r < 0 ? 'text-amber-ink' : 'text-muted'}`}>{signed(r)}</span>
            </button>
            {shown && (
              <div className="bg-paper/60 px-3 pt-1 pb-2.5">
                <Line label="Lãi / lỗ" sub="lá chơi trừ tiền bàn phải chịu" v={profit(p)} />
                {p.payerLa !== 0 && <Line label="Đã ứng tiền trả quán thay người khác" sub={`${p.payerN} buổi quy ra lá, người khác trả lại bằng lá`} v={p.payerLa} />}
                {p.cashLa !== 0 && <Line label="Tiền bàn đã góp bằng tiền mặt" sub={`${p.cashN} buổi, không trừ vào lá`} v={p.cashLa} />}
                {p.settledLa !== 0 && <Line label={p.settledLa > 0 ? 'Đã nhận khi thanh toán' : 'Đã trả khi thanh toán'} sub={`${p.settledN} buổi đã đánh dấu thanh toán`} v={-p.settledLa} />}
                <Line strong label={r < 0 ? '= Còn phải trả' : r > 0 ? '= Còn được nhận' : '= Đã xong'} v={r} text={`${Math.abs(r)} lá`} />
                {p.serviceMoney > 0 && <Line label="Tiền bàn phải chịu, quy ra tiền" text={formatMoney(p.serviceMoney)} />}
              </div>
            )}
          </div>
        )
      })}
    </Card>
  )
}

/** Thống kê nhóm theo khoảng thời gian: tổng buổi, ván, tiền bàn; bảng phong độ, bảng tài chính. */
export function ThongKe({ club, sessions }: { club: Club; sessions: Session[] }) {
  const [range, setRange] = useState<Range>('month')
  const st = clubStats(sessions, range === 'month' ? monthStart() : range === '3m' ? monthStart(2) : '')
  const name = personOf(club, sessions)
  const people = Object.entries(st.people)
  const byPlay = [...people].sort((a, b) => b[1].balance - a[1].balance)
  const byProfit = [...people].sort((a, b) => profit(b[1]) - profit(a[1]))
  const byRemain = [...people].sort((a, b) => remain(b[1]) - remain(a[1]))
  const lost = st.noPayer.reduce((n, x) => n + x.la, 0)

  return (
    <>
      <Segmented
        value={range}
        options={[
          { value: 'month', label: 'Tháng này' },
          { value: '3m', label: '3 tháng' },
          { value: 'all', label: 'Tất cả' },
        ]}
        onChange={setRange}
      />

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat value={String(st.sessions)} sub="buổi" />
        <Stat value={String(st.games)} sub="ván" />
        <Stat value={money(st.fee)} sub="tiền bàn" />
      </div>

      {!people.length ? (
        <Empty title="Chưa có ván nào trong khoảng này">Chọn khoảng thời gian dài hơn ở trên.</Empty>
      ) : (
        <>
          <Section title="Phong độ" right="không tính tiền bàn">
            <PeopleTable
              rows={byPlay}
              name={name}
              cols={[
                { h: 'Buổi', v: (p) => p.sessions },
                { h: 'Dọn bàn', v: (p) => p.clears },
                { h: 'Thắng', v: (p) => p.wins },
                { h: 'Móm', v: (p) => p.moms },
                { h: 'Tổng lá', v: (p) => p.balance, sign: true, strong: true },
              ]}
            />
          </Section>
          <Section title="Lãi lỗ" right="đã trừ tiền bàn phải chịu">
            <PeopleTable
              rows={byProfit}
              name={name}
              sum="Cả nhóm"
              cols={[
                { h: 'Lá chơi', v: (p) => p.balance, sign: true, w: 'w-[3.4rem]' },
                { h: 'Tiền bàn', v: (p) => -p.serviceLa, sign: true, w: 'w-[3.4rem]' },
                { h: 'Lãi / lỗ', v: profit, sign: true, strong: true, w: 'w-[3.6rem]' },
              ]}
            />
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
              Tiền bàn: phần tiền bàn mỗi người phải chịu ở mọi buổi, kể cả buổi góp tiền mặt, quy ra lá theo giá lá của buổi. Ai đứng ra trả quán thì vẫn chỉ tính phần của mình. Cả nhóm lỗ đúng bằng tiền bàn đã trả quán. Buổi chưa đặt giá lá thì tiền bàn không quy được ra lá.
            </p>
          </Section>
          <Section title="Công nợ" right="bấm tên để xem chi tiết">
            <DebtList rows={byRemain} name={name} />
            {st.noPayer.length > 0 && (
              <div className="flex flex-col gap-1 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">
                <span>
                  ⚠ {st.noPayer.length} buổi quy tiền bàn ra lá nhưng chưa chọn người trả quán: {lost} lá bàn chưa có ai nhận. Mở buổi, vào tab Kết quả để chọn người trả:
                </span>
                {st.noPayer.map((x) => (
                  <Link key={x.id} to={`/g/${club.id}/b/${x.id}/bang-la`} className="font-semibold text-amber-ink">
                    {x.title} · {x.la} lá ›
                  </Link>
                ))}
              </div>
            )}
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Còn lại: lá còn phải trả (âm) hoặc còn được nhận (dương) ở các buổi chưa thanh toán xong, kể cả buổi đang chơi.</p>
          </Section>
        </>
      )}
    </>
  )
}
