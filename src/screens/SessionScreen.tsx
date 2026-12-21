import { Link, NavLink, useParams } from 'react-router'
import { useSession } from '../data/store'
import type { Club } from '../data/types'
import { describeRules } from '../lib/bia'
import { titleHasDate, viDate } from '../lib/dates'
import { BangLa } from '../session/BangLa'
import { Giay } from '../session/Giay'
import { Logs } from '../session/Logs'
import { Nhom } from '../session/Nhom'
import { Van } from '../session/Van'
import { Empty, Loading } from '../ui'
import { clubBack, ClubLoader, FeltHeader } from './ClubParts'

const TABS = [
  // Chơi Live: viên bi có chấm số; Ghi giấy: tờ giấy có dòng kẻ; Kết quả: hai lá bài xoè; Logs: đồng hồ có danh sách.
  { to: '', label: 'Chơi Live', icon: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /><path d="M7.5 7.8a6 6 0 0 1 2.6-1.6" /></> },
  { to: 'giay', label: 'Ghi giấy', icon: <><rect x="5" y="3.5" width="14" height="17" rx="1.6" /><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" /></> },
  { to: 'bang-la', label: 'Kết quả', icon: <><rect x="3.5" y="5" width="10" height="14" rx="1.6" transform="rotate(-10 8.5 12)" /><rect x="10.5" y="5" width="10" height="14" rx="1.6" transform="rotate(8 15.5 12)" /><path d="M15.6 10.2l-1.6 2 1.6 2 1.6-2z" /></> },
  { to: 'ban', label: 'Người & luật', icon: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.5a5 5 0 0 1 5 5" /></> },
  { to: 'logs', label: 'Logs', icon: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /><path d="M12 8v4.5l3 1.8" /></> },
]

function Body({ club, invite }: { club: Club; invite: string | null }) {
  const { sid = '', tab = '' } = useParams()
  const { session, loading, error } = useSession(club.id, sid, true)

  if (loading) return <Loading />
  if (!session)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5">
        <Empty title="Không mở được buổi này">{error === 'denied' ? 'Máy này chưa vào nhóm.' : error ?? 'Buổi chơi không còn.'}</Empty>
        <Link to={clubBack(club.id)} className="btn-secondary no-underline">
          Về nhóm {club.name}
        </Link>
      </main>
    )

  // Mỗi buổi một bàn.
  const group = session.groups[0]
  const base = `/g/${club.id}/b/${session.id}`

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader
        back={{ to: clubBack(club.id), label: club.name }}
        code={invite ?? undefined}
        title={session.title}
        sub={[titleHasDate(session.title, session.date) ? '' : viDate(session.date), session.place, describeRules(session.rules), session.ended ? 'đã chơi xong' : ''].filter(Boolean).join(' · ')}
      />

      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-24">
        {tab === 'bang-la' ? (
          <BangLa s={session} g={group} club={club} />
        ) : tab === 'giay' ? (
          <Giay key={group.id} s={session} g={group} club={club} />
        ) : tab === 'logs' ? (
          <Logs s={session} clubName={club.name} />
        ) : tab === 'ban' ? (
          <Nhom s={session} g={group} club={club} />
        ) : (
          <Van key={group.id} s={session} g={group} club={club} />
        )}
      </main>

      <nav aria-label="Điều hướng buổi" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
        <div className="mx-auto grid max-w-md grid-cols-5 px-0.5">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to ? `${base}/${t.to}` : base}
              end
              replace
              className={({ isActive }) => `-mt-px flex flex-col items-center gap-[2px] border-t-[3px] pt-[8px] pb-[4px] text-[11.5px] leading-[1.5] whitespace-nowrap no-underline ${isActive ? 'border-suit font-semibold text-ink' : 'border-transparent font-medium text-muted'}`}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {t.icon}
              </svg>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function SessionScreen() {
  return <ClubLoader>{({ club, invite }) => <Body club={club} invite={invite} />}</ClubLoader>
}
