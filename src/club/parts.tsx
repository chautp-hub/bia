import { Link, NavLink } from 'react-router'
import type { Club, Player, Session } from '../data/types'
import { payStatus, started } from '../lib/bia'
import { viDate } from '../lib/dates'
import { Card } from '../ui'

/** Số ván đã lưu của buổi. */
export const played = (s: Session) => s.groups.reduce((n, g) => n + g.games.filter((x) => x.res).length, 0)

/** Ngày đầu tháng, lùi `back` tháng từ tháng này (yyyy-mm-dd). */
export function monthStart(back = 0) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - back)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** Tên và màu của một người: thành viên hiện tại, không thì lấy theo lúc chơi. */
export function personOf(club: Club, sessions: Session[]) {
  return (id: string): Pick<Player, 'name' | 'color'> =>
    club.members.find((m) => m.id === id) ?? sessions.flatMap((s) => s.groups.flatMap((g) => g.players)).find((p) => p.id === id) ?? { name: '?', color: '#888' }
}

/** Buổi đã xong: còn ai chưa thanh toán không. */
export function PayBadge({ s }: { s: Session }) {
  const pay = payStatus(s)
  if (!pay.due.length) return null
  return pay.done ? (
    <span className="mt-1 self-start rounded-full bg-go-soft px-2 py-0.5 text-[0.7059rem] font-semibold text-go">✓ Đã thanh toán</span>
  ) : (
    <span className="mt-1 self-start rounded-full bg-amber-soft px-2 py-0.5 text-[0.7059rem] font-semibold text-amber-ink">Còn {pay.open.length} người chưa thanh toán</span>
  )
}

export function SessionList({ code, list }: { code: string; list: Session[] }) {
  return (
    <Card className="overflow-hidden">
      {list.map((s) => {
        const people = s.groups.flatMap((g) => g.players.map((p) => p.name))
        return (
          <Link key={s.id} to={`/g/${code}/b/${s.id}`} className="flex min-h-[3.8rem] items-center gap-3 border-b border-hairline px-4 py-2.5 text-ink no-underline last:border-b-0">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[0.9412rem] font-semibold">{s.title}</span>
              <span className="text-[0.7941rem] text-muted">
                {[s.title.includes(viDate(s.date)) ? '' : viDate(s.date), s.place, s.groups.some(started) ? `${played(s)} ván` : 'chưa có ván'].filter(Boolean).join(' · ')}
              </span>
              <span className="truncate text-[0.7941rem] text-muted">{people.join(', ')}</span>
              {s.ended && <PayBadge s={s} />}
            </span>
            <span className="text-muted">›</span>
          </Link>
        )
      })}
    </Card>
  )
}

/** Ô số liệu nhỏ. */
export function Stat({ label, value, sub, tone = '' }: { label?: string; value: string; sub?: string; tone?: string }) {
  return (
    <span className="flex flex-col rounded-xl bg-felt-soft px-3 py-2.5">
      {label && <span className="text-[0.7059rem] text-muted">{label}</span>}
      <span className={`text-[1.0588rem] leading-snug font-bold ${tone}`}>{value}</span>
      {sub && <span className="text-[0.7059rem] text-muted">{sub}</span>}
    </span>
  )
}

export const CLUB_TABS = [
  { to: '', label: 'Tổng quan', icon: <><path d="M4 11l8-6.5 8 6.5" /><path d="M6 10v9.5h12V10" /><path d="M10 19.5v-5h4v5" /></> },
  { to: 'buoi', label: 'Buổi chơi', icon: <><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></> },
  { to: 'luat', label: 'Luật nhóm', icon: <><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" /></> },
  { to: 'thanh-vien', label: 'Thành viên', icon: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.5a5 5 0 0 1 5 5" /></> },
  { to: 'thong-ke', label: 'Thống kê', icon: <path d="M5 20v-7M10 20V5M15 20v-10M20 20V8M3.5 20h17" /> },
] as const

export type ClubTab = (typeof CLUB_TABS)[number]['to']

/** Thanh tab ở đáy trang nhóm. */
export function ClubTabs({ code }: { code: string }) {
  const base = `/g/${code}`
  return (
    <nav aria-label="Điều hướng nhóm" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
      <div className="mx-auto grid max-w-md grid-cols-5 px-1">
        {CLUB_TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to ? `${base}/${t.to}` : base}
            end
            replace
            className={({ isActive }) => `-mt-px flex flex-col items-center gap-[2px] border-t-[3px] pt-[8px] pb-[4px] text-[0.7059rem] leading-[1.5] whitespace-nowrap no-underline ${isActive ? 'border-suit font-semibold text-ink' : 'border-transparent font-medium text-muted'}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.icon}
            </svg>
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
