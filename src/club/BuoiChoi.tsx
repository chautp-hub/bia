import { Link } from 'react-router'
import type { Club, Session } from '../data/types'
import { payStatus } from '../lib/bia'
import { Section } from '../ui'
import { SessionList } from './parts'

export function BuoiChoi({ club, sessions }: { club: Club; sessions: Session[] }) {
  const byDate = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const playing = byDate.filter((s) => !s.ended)
  const done = byDate.filter((s) => s.ended)
  const unpaid = done.filter((s) => !payStatus(s).done).length

  return (
    <>
      <Link to={`/g/${club.id}/them`} className="btn-primary no-underline">
        + Thêm buổi chơi
      </Link>

      <Section title="Đang chơi" right={playing.length ? `${playing.length} buổi` : undefined}>
        {playing.length ? <SessionList code={club.id} list={playing} /> : <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Chưa có buổi nào đang chơi.</p>}
      </Section>

      {done.length > 0 && (
        <Section title="Đã chơi xong" right={`${done.length} buổi`}>
          <Link to={`/g/${club.id}/thanh-toan`} className={`flex min-h-[3.2rem] items-center gap-3 rounded-lg px-4 py-2.5 no-underline ${unpaid ? 'felt text-white' : 'border border-edge bg-card text-ink'}`}>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[0.9412rem] font-semibold">Thanh toán nhiều buổi</span>
              <span className={`text-[0.7941rem] ${unpaid ? 'text-white/80' : 'text-muted'}`}>{unpaid ? `${unpaid} buổi còn người chưa thanh toán · gộp lại trả một lần` : 'Các buổi đã thanh toán xong'}</span>
            </span>
            <span className={unpaid ? 'text-white/80' : 'text-muted'}>›</span>
          </Link>
          <SessionList code={club.id} list={done} />
        </Section>
      )}
    </>
  )
}
