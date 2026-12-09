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
  const total = (p: PersonStat) => p.balance + p.feeLa
  const people = Object.entries(st.people).sort((a, b) => total(b[1]) - total(a[1]))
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
          <Section title="Từng người" right="tổng lá = lá chơi + lá bàn">
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-hairline px-3.5 py-2 text-[0.7059rem] font-semibold text-muted">
                <span className="flex-1">Người chơi</span>
                <span className="w-9 text-right">Buổi</span>
                <span className="w-12 text-right">Lá chơi</span>
                <span className="w-11 text-right">Lá bàn</span>
                <span className="w-12 text-right">Tổng lá</span>
              </div>
              {people.map(([id, p]) => (
                <div key={id} className="border-b border-hairline px-3.5 py-2 last:border-b-0">
                <div className="flex items-center gap-2">
                  <Avatar p={name(id)} size={28} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.9412rem] font-medium">{name(id).name}</span>
                    <span className="text-[0.7059rem] text-muted">{p.games} ván</span>
                  </span>
                  <span className="w-9 text-right tabular-nums">{p.sessions}</span>
                  <span className="w-12 text-right tabular-nums text-[0.8824rem]">{signed(p.balance)}</span>
                  <span className="w-11 text-right tabular-nums text-[0.8824rem] text-muted">{signed(p.feeLa)}</span>
                  <span className={`w-12 text-right font-bold tabular-nums ${total(p) > 0 ? 'text-go' : total(p) < 0 ? 'text-amber-ink' : 'text-muted'}`}>{signed(total(p))}</span>
                </div>
                  <div className="mt-1 flex justify-between gap-2 pl-9 text-[0.7647rem] tabular-nums">
                    <span className="text-muted">Đã trả <b className="font-semibold text-ink">{p.paidLa} lá</b></span>
                    <span className="text-muted">Còn nợ <b className={`font-semibold ${p.owedLa > 0 ? 'text-amber-ink' : 'text-ink'}`}>{p.owedLa} lá</b></span>
                  </div>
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
