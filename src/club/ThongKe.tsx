import { useState } from 'react'
import type { Club, Session } from '../data/types'
import { clubStats, type PersonStat } from '../lib/bia'
import { viDate } from '../lib/dates'
import { Avatar, Card, Empty, Section, Segmented } from '../ui'
import { monthStart, personOf, Stat } from './parts'

type Range = 'month' | '3m' | 'all'

const money = (v: number) => (v >= 1000 ? `${Math.round(v / 1000).toLocaleString('vi-VN')}k` : `${v}đ`)
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'))

/** Thống kê nhóm theo khoảng thời gian: tổng buổi, ván, tiền bàn; bảng từng người; danh hiệu. */
export function ThongKe({ club, sessions }: { club: Club; sessions: Session[] }) {
  const [range, setRange] = useState<Range>('month')
  const st = clubStats(sessions, range === 'month' ? monthStart() : range === '3m' ? monthStart(2) : '')
  const name = personOf(club, sessions)
  const people = Object.entries(st.people).sort((a, b) => b[1].balance - a[1].balance)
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
          <Section title="Từng người" right="lá từ các ván">
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-hairline px-3.5 py-2 text-[0.7059rem] font-semibold text-muted">
                <span className="flex-1">Người chơi</span>
                <span className="w-11 text-right">Thắng</span>
                <span className="w-10 text-right">Móm</span>
                <span className="w-14 text-right">Tổng lá</span>
              </div>
              {people.map(([id, p]) => (
                <div key={id} className="flex items-center gap-2 border-b border-hairline px-3.5 py-2 last:border-b-0">
                  <Avatar p={name(id)} size={28} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.9412rem] font-medium">{name(id).name}</span>
                    <span className="text-[0.7059rem] text-muted">{p.games} ván</span>
                  </span>
                  <span className="w-11 text-right tabular-nums">{p.wins}</span>
                  <span className="w-10 text-right tabular-nums">{p.moms}</span>
                  <span className={`w-14 text-right font-bold tabular-nums ${p.balance > 0 ? 'text-go' : p.balance < 0 ? 'text-amber-ink' : 'text-muted'}`}>{signed(p.balance)}</span>
                </div>
              ))}
            </Card>
          </Section>

          <Section title="Danh hiệu">
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Thắng nhiều nhất" value={wins ? `${name(wins[0]).name} · ${wins[1].wins} ván` : '—'} />
              <Stat label="Móm nhiều nhất" value={moms ? `${name(moms[0]).name} · ${moms[1].moms} lần` : '—'} />
              <Stat label="Ăn lỗ 10 nhiều nhất" value={tens ? `${name(tens[0]).name} · ${tens[1].tens} lỗ` : '—'} />
              <Stat label="Buổi thắng đậm nhất" value={st.best ? `${name(st.best.id).name} +${st.best.la}` : '—'} sub={st.best ? viDate(st.best.date) : undefined} />
            </div>
          </Section>
        </>
      )}
    </>
  )
}
