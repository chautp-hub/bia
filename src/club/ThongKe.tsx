import { useState } from 'react'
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

/** Bảng từng người: tên (và số ván) rồi các cột số; cột `strong` tô xanh / cam theo dấu. `sum`: thêm dòng Tổng cộng ở cuối. */
function PeopleTable({ rows, cols, name, sum }: { rows: [string, PersonStat][]; cols: Col[]; name: (id: string) => { name: string }; sum?: boolean }) {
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
          <span className="flex-1 text-[0.9412rem] font-bold">Tổng cộng</span>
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

/** Thống kê nhóm theo khoảng thời gian: tổng buổi, ván, tiền bàn; bảng phong độ, bảng tài chính. */
export function ThongKe({ club, sessions }: { club: Club; sessions: Session[] }) {
  const [range, setRange] = useState<Range>('month')
  const st = clubStats(sessions, range === 'month' ? monthStart() : range === '3m' ? monthStart(2) : '')
  const name = personOf(club, sessions)
  const total = (p: PersonStat) => p.balance + p.feeLa
  const people = Object.entries(st.people)
  const byPlay = [...people].sort((a, b) => b[1].balance - a[1].balance)
  const byTotal = [...people].sort((a, b) => total(b[1]) - total(a[1]))
  const byService = [...people].sort((a, b) => b[1].serviceMoney - a[1].serviceMoney)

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
          <Section title="Tài chính" right="bao gồm cả phân bổ tiền bàn">
            <PeopleTable
              rows={byTotal}
              name={name}
              cols={[
                { h: 'Chơi', v: (p) => p.balance, sign: true },
                { h: 'Bàn', v: (p) => p.feeLa, sign: true },
                { h: 'Tổng', v: total, sign: true, strong: true },
                { h: 'TT', v: (p) => p.settledLa, sign: true },
                { h: 'Dư nợ', v: (p) => total(p) - p.settledLa, sign: true, strong: true },
              ]}
            />
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
              Chơi: lá chơi. Bàn: lá bàn. Tổng = Chơi + Bàn. TT (thanh toán): lá ở các buổi đã kết thúc và đã đánh dấu trả (âm) hoặc nhận (dương). Dư nợ = Tổng − TT, gồm cả buổi đang chơi. Tiền bàn góp tiền mặt không nằm trong bảng này.
            </p>
          </Section>
          <Section title="Phí sử dụng dịch vụ" right="tiền bàn trả quán">
            <PeopleTable
              rows={byService}
              name={name}
              sum
              cols={[
                { h: 'Số lá', v: (p) => p.serviceLa },
                { h: 'Tiền quy đổi', v: (p) => p.serviceMoney, w: 'w-[5.6rem]', fmt: formatMoney },
              ]}
            />
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">
              Phần tiền bàn mỗi người phải chịu, theo cách chia của từng buổi; người trả quán cũng tính đúng phần của mình, không tính lá nhận lại. Mọi buổi đều quy ra lá theo quy đổi của buổi đó, kể cả buổi góp tiền mặt; tiền quy đổi = số lá × quy đổi. Buổi chưa đặt quy đổi thì chỉ cộng tiền, không có lá.
            </p>
          </Section>
        </>
      )}
    </>
  )
}
