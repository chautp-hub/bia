import { Link, NavLink } from 'react-router'
import type { Club, Player, Session } from '../data/types'
import { payStatus, totals } from '../lib/bia'
import { viDate } from '../lib/dates'
import { Avatar } from '../ui'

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

/** Hàng bi người chơi xếp chồng nhau, quá `max` người thì ghi +N. */
function Balls({ people, max = 6, ring }: { people: Pick<Player, 'name' | 'color'>[]; max?: number; ring: string }) {
  const shown = people.slice(0, max)
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <span key={i} className={`-ml-1.5 rounded-full first:ml-0 ${ring}`} style={{ zIndex: shown.length - i }}>
          <Avatar p={p} size={26} />
        </span>
      ))}
      {people.length > max && <span className="ml-1.5 text-[0.7647rem] font-semibold opacity-80">+{people.length - max}</span>}
    </span>
  )
}

/** Người đang dẫn (nhiều lá nhất) của buổi, nếu đã có ván. */
function leader(s: Session) {
  const bal: Record<string, number> = {}
  for (const g of s.groups) for (const [id, v] of Object.entries(totals(g, s.rules).balance)) bal[id] = (bal[id] ?? 0) + v
  const top = Object.entries(bal).sort((a, b) => b[1] - a[1])[0]
  if (!top || top[1] <= 0) return null
  const p = s.groups.flatMap((g) => g.players).find((x) => x.id === top[0])
  return p ? { name: p.name, la: top[1] } : null
}

/** Buổi đang chơi: thẻ nỉ xanh, nổi bật, bấm vào là vào bàn. */
function PlayingCard({ code, s }: { code: string; s: Session }) {
  const people = s.groups.flatMap((g) => g.players)
  const n = played(s)
  const lead = leader(s)
  const sub = [viDate(s.date), s.place].filter(Boolean).join(' · ')
  return (
    <Link to={`/g/${code}/b/${s.id}`} className="felt flex flex-col gap-2.5 rounded-2xl p-4 text-white no-underline shadow-md">
      <span className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[0.7059rem] font-semibold tracking-wide uppercase">
          <span className="size-2 animate-pulse rounded-full bg-[#8ef0b4]" aria-hidden />
          Đang chơi
        </span>
        <span className="ml-auto text-[0.8235rem] text-white/80">{n ? `đã xong ${n} ván` : 'chưa có ván'}</span>
      </span>
      <span className="flex flex-col">
        <span className="display text-[1.4118rem] leading-tight font-bold">{s.title}</span>
        {sub && !s.title.includes(viDate(s.date)) && <span className="text-[0.8235rem] text-white/75">{sub}</span>}
      </span>
      <span className="flex items-center gap-2">
        <Balls people={people} ring="ring-2 ring-felt" />
        <span className="truncate text-[0.7941rem] text-white/80">{people.length} người</span>
      </span>
      <span className="flex items-center justify-between gap-2 border-t border-white/15 pt-2.5">
        <span className="truncate text-[0.8235rem] text-white/85">{lead ? `Dẫn đầu: ${lead.name} +${lead.la} lá` : 'Chưa ai dẫn đầu'}</span>
        <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[0.8235rem] font-bold text-felt">Vào bàn ›</span>
      </span>
    </Link>
  )
}

/** Buổi đã xong: thẻ riêng, ô ngày bên trái, người thắng nhiều nhất và tình trạng thanh toán. */
function DoneCard({ code, s }: { code: string; s: Session }) {
  const people = s.groups.flatMap((g) => g.players)
  const [, m, d] = s.date.split('-')
  const lead = leader(s)
  return (
    <Link to={`/g/${code}/b/${s.id}`} className="flex items-center gap-3 rounded-2xl border border-edge bg-card p-3 text-ink no-underline shadow-sm">
      <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-felt-soft py-1.5 text-felt">
        <span className="display text-[1.4118rem] leading-none font-bold">{d}</span>
        <span className="text-[0.6471rem] font-semibold">Th {Number(m)}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[0.9412rem] font-semibold">{s.title}</span>
        <span className="flex items-center gap-2">
          <Balls people={people} max={5} ring="ring-2 ring-card" />
          <span className="truncate text-[0.7647rem] text-muted">{[`${played(s)} ván`, s.place].filter(Boolean).join(' · ')}</span>
        </span>
        {lead && <span className="truncate text-[0.7647rem] text-go">Nhất: {lead.name} +{lead.la} lá</span>}
        <PayBadge s={s} />
      </span>
      <span className="text-muted">›</span>
    </Link>
  )
}

export function SessionList({ code, list }: { code: string; list: Session[] }) {
  return (
    <div className="flex flex-col gap-2.5">
      {list.map((s) => (s.ended ? <DoneCard key={s.id} code={code} s={s} /> : <PlayingCard key={s.id} code={code} s={s} />))}
    </div>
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
