import { useState } from 'react'
import type { Club, Session } from '../data/types'
import { clubStats, type PersonStat } from '../lib/bia'
import { viDate } from '../lib/dates'
import { Card, Empty, Section, Segmented } from '../ui'
import { monthStart, personOf, Stat } from './parts'

type Range = 'month' | '3m' | 'all'

const money = (v: number) => (v >= 1000 ? `${Math.round(v / 1000).toLocaleString('vi-VN')}k` : `${v}đ`)
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'))

type Col = { h: string; v: (p: PersonStat) => number; sign?: boolean; strong?: boolean }

/** Bảng từng người: tên (và số ván) rồi các cột số; cột `strong` tô xanh / cam theo dấu. */
function PeopleTable({ rows, cols, name }: { rows: [string, PersonStat][]; cols: Col[]; name: (id: string) => { name: string } }) {
  const cell = 'w-[2.65rem] shrink-0 text-right'
  return (
    <Card className="overflow-hidden">
      <div className="flex items-end gap-1.5 border-b border-hairline px-3 py-2 text-[0.6471rem] leading-tight font-semibold text-muted">
        <span className="flex-1">Người chơi</span>
        {cols.map((c) => (
          <span key={c.h} className={cell}>
            {c.h}
          </span>
        ))}
      </div>
      {rows.map(([id, p]) => (
        <div key={id} className="flex items-center gap-1.5 border-b border-hairline px-3 py-2 last:border-b-0">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[0.9412rem] font-medium">{name(id).name}</span>
            <span className="text-[0.7059rem] text-muted">{p.games} ván</span>
          </span>
          {cols.map((c) => {
            const v = c.v(p)
            const tone = !c.strong ? '' : v > 0 ? 'font-bold text-go' : v < 0 ? 'font-bold text-amber-ink' : 'font-bold text-muted'
            return (
              <span key={c.h} className={`${cell} text-[0.8824rem] tabular-nums ${tone}`}>
                {c.sign ? signed(v) : v}
              </span>
            )
          })}
        </div>
      ))}
    </Card>
  )
}

/** Thống kê nhóm theo khoảng thời gian: tổng buổi, ván, tiền bàn; bảng phong độ, danh hiệu, bảng tài chính. */
export function ThongKe({ club, sessions }: { club: Club; sessions: Session[] }) {
  const [range, setRange] = useState<Range>('month')
  const st = clubStats(sessions, range === 'month' ? monthStart() : range === '3m' ? monthStart(2) : '')
  const name = personOf(club, sessions)
  const total = (p: PersonStat) => p.balance + p.feeLa
  const people = Object.entries(st.people)
  const byPlay = [...people].sort((a, b) => b[1].balance - a[1].balance)
  const byTotal = [...people].sort((a, b) => total(b[1]) - total(a[1]))
  const top = (k: keyof PersonStat) => {
    const best = [...people].sort((a, b) => b[1][k] - a[1][k])[0]
    return best && best[1][k] > 0 ? best : null
  }
  const wins = top('wins')
  const moms = top('moms')
  const tens = top('tens')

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
          <Section title="Danh hiệu">
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Thắng nhiều nhất" value={wins ? `${name(wins[0]).name} · ${wins[1].wins} ván` : '—'} />
              <Stat label="Móm nhiều nhất" value={moms ? `${name(moms[0]).name} · ${moms[1].moms} lần` : '—'} />
              <Stat label="Ăn lỗ 10 nhiều nhất" value={tens ? `${name(tens[0]).name} · ${tens[1].tens} lỗ` : '—'} />
              <Stat label="Buổi thắng đậm nhất" value={st.best ? `${name(st.best.id).name} +${st.best.la}` : '—'} sub={st.best ? viDate(st.best.date) : undefined} />
            </div>
          </Section>

          <Section title="Tài chính" right="tính bằng lá">
            <PeopleTable
              rows={byTotal}
              name={name}
              cols={[
                { h: 'Lá chơi', v: (p) => p.balance, sign: true },
                { h: 'Lá bàn', v: (p) => p.feeLa, sign: true },
                { h: 'Tổng', v: total, sign: true, strong: true },
                { h: 'Đã thanh toán', v: (p) => p.settledLa, sign: true },
                { h: 'Còn lại', v: (p) => total(p) - p.settledLa, sign: true, strong: true },
              ]}
            />
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
              Tổng = lá chơi + lá bàn. Đã thanh toán: các buổi đã kết thúc và đã đánh dấu trả (âm) hoặc nhận (dương). Còn lại = tổng − đã thanh toán, gồm cả buổi đang chơi. Tiền bàn góp tiền mặt không nằm trong bảng này.
            </p>
          </Section>        </>
      )}
    </>
  )
}
