import { Link, NavLink, useParams } from 'react-router'
import { ownsSession, useAccount } from '../data/account'
import { useCanPlay, useSession } from '../data/store'
import type { Club, Session } from '../data/types'
import { describeRules } from '../lib/bia'
import { viDate } from '../lib/dates'
import { BangLa } from '../session/BangLa'
import { Giay } from '../session/Giay'
import { Nhom } from '../session/Nhom'
import { Van } from '../session/Van'
import { Empty } from '../ui'
import { clubBack, ClubLoader, FeltHeader } from './ClubParts'

const TABS = [
  // Chơi Live: viên bi có chấm số; Chơi giấy: tờ giấy có dòng kẻ; Kết quả: hai lá bài xoè.
  { to: '', label: 'Chơi Live', icon: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /><path d="M7.5 7.8a6 6 0 0 1 2.6-1.6" /></> },
  { to: 'giay', label: 'Chơi giấy', icon: <><rect x="5" y="3.5" width="14" height="17" rx="1.6" /><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" /></> },
  { to: 'bang-la', label: 'Kết quả', icon: <><rect x="3.5" y="5" width="10" height="14" rx="1.6" transform="rotate(-10 8.5 12)" /><rect x="10.5" y="5" width="10" height="14" rx="1.6" transform="rotate(8 15.5 12)" /><path d="M15.6 10.2l-1.6 2 1.6 2 1.6-2z" /></> },
  { to: 'ban', label: 'Người & luật', icon: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.5a5 5 0 0 1 5 5" /></> },
]

/** Buổi người khác tạo: nói rõ máy này chỉ xem, hay đang chơi trong buổi (ghi ván được, không sửa luật). */
function PlayNote({ s }: { s: Session }) {
  const acc = useAccount()
  const play = useCanPlay(s)
  if (!acc?.google || ownsSession(acc, s)) return null
  if (!play)
    return (
      <p role="status" className="m-0 rounded-lg bg-amber-soft px-3.5 py-2.5 text-[0.8235rem] text-amber-ink">
        <b>Chỉ xem.</b> Chỉ người tạo buổi và người đang chơi trong buổi (đã chọn "Tôi là ai" ở trang nhóm) mới ghi ván được.
      </p>
    )
  if (s.ended) return null
  return (
    <p role="status" className="m-0 rounded-lg bg-felt-soft px-3.5 py-2.5 text-[0.8235rem] text-ink">
      Bạn đang chơi buổi này: ghi ván, thêm bớt người, tiền bàn, thanh toán, kết thúc buổi được. Luật buổi và xoá buổi chỉ người tạo.
    </p>
  )
}

function Body({ club }: { club: Club }) {
  const { sid = '', tab = '' } = useParams()
  const { session, loading, error } = useSession(club.id, sid, true)

  if (loading) return null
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
        code={club.id}
        title={session.title}
        sub={[session.title.includes(viDate(session.date)) ? '' : viDate(session.date), session.place, describeRules(session.rules), session.ended ? 'đã chơi xong' : ''].filter(Boolean).join(' · ')}
      />

      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-24">
        {/* Chưa đăng nhập thì chỉ xem, không cần nhắc; đã đăng nhập mà là buổi của người khác thì nói rõ vì sao không ghi được. */}
        <PlayNote s={session} />
        {tab === 'bang-la' ? (
          <BangLa s={session} g={group} />
        ) : tab === 'giay' ? (
          <Giay key={group.id} s={session} g={group} club={club} />
        ) : tab === 'ban' ? (
          <Nhom s={session} g={group} club={club} />
        ) : (
          <Van key={group.id} s={session} g={group} />
        )}
      </main>

      <nav aria-label="Điều hướng buổi" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
        <div className="mx-auto grid max-w-md grid-cols-4 px-1">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to ? `${base}/${t.to}` : base}
              end
              replace
              className={({ isActive }) => `-mt-px flex flex-col items-center gap-[2px] border-t-[3px] pt-[8px] pb-[4px] text-[12.5px] leading-[1.5] whitespace-nowrap no-underline ${isActive ? 'border-suit font-semibold text-ink' : 'border-transparent font-medium text-muted'}`}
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
  return <ClubLoader>{({ club }) => <Body club={club} />}</ClubLoader>
}
