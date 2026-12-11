import { Link } from 'react-router'
import type { Club, Session } from '../data/types'
import { payStatus } from '../lib/bia'
import { Section } from '../ui'
import { AddSessionButton, SessionList } from './parts'

export function BuoiChoi({ club, sessions }: { club: Club; sessions: Session[] }) {
  const byDate = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const playing = byDate.filter((s) => !s.ended)
  const done = byDate.filter((s) => s.ended)
  const unpaid = done.filter((s) => !payStatus(s).done).length

  return (
    <>
      <AddSessionButton code={club.id} />

      <Section title="Đang chơi" right={playing.length ? `${playing.length} buổi` : undefined}>
        {playing.length ? <SessionList code={club.id} list={playing} /> : <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Chưa có buổi nào đang chơi.</p>}
      </Section>

      {done.length > 0 && (
        <Section title="Đã chơi xong" right={`${done.length} buổi`}>
          {/* Chỉ hiện khi còn buổi chưa thanh toán xong: buổi xong rồi không đưa vào trang thanh toán nữa. */}
          {unpaid > 0 && (
            <Link to={`/g/${club.id}/thanh-toan`} className="felt flex min-h-[3.2rem] items-center gap-3 rounded-lg px-4 py-2.5 text-white no-underline">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.9412rem] font-semibold">Thanh toán nhiều buổi</span>
                <span className="text-[0.7941rem] text-white/80">{unpaid} buổi còn người chưa thanh toán · gộp lại trả một lần</span>
              </span>
              <span className="text-white/80">›</span>
            </Link>
          )}
          <SessionList code={club.id} list={done} />
        </Section>
      )}
    </>
  )
}
