import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { backend, type Recent } from '../data/store'
import type { Club, Session } from '../data/types'
import { payStatus, totals } from '../lib/bia'
import { today, viDate } from '../lib/dates'
import { Avatar } from '../ui'

/** Tóm tắt một nhóm cho màn đầu: thông tin nhóm và các buổi. */
export interface ClubSummary {
  recent: Recent
  club: Club | null
  sessions: Session[]
  loading: boolean
  /** Lúc có hoạt động gần nhất, để xếp nhóm. */
  last: number
}

/** Theo dõi các nhóm đã vào trên máy này (thường chỉ 1–2 nhóm), nhóm có hoạt động gần nhất đứng đầu. */
export function useClubSummaries(list: Recent[]): ClubSummary[] {
  const key = list.map((r) => r.id).join(',')
  const [data, setData] = useState<Record<string, { club?: Club | null; sessions?: Session[] }>>({})
  useEffect(() => {
    const offs = list.flatMap((r) => [
      backend.watchClub(r.id, (club) => setData((d) => ({ ...d, [r.id]: { ...d[r.id], club } }))),
      backend.watchSessions(r.id, (sessions) => setData((d) => ({ ...d, [r.id]: { ...d[r.id], sessions } }))),
    ])
    return () => offs.forEach((off) => off())
  }, [key]) // theo danh sách mã nhóm, không theo mảng mới mỗi lần vẽ
  return list
    .map((recent, i) => {
      const d = data[recent.id] ?? {}
      const sessions = d.sessions ?? []
      const last = Math.max(d.club?.updatedAt ?? 0, ...sessions.map((s) => s.updatedAt)) || -i
      return { recent, club: d.club ?? null, sessions, loading: d.club === undefined, last }
    })
    .sort((a, b) => b.last - a.last)
}

function lastText(s: Session) {
  const played = s.groups.reduce((n, g) => n + totals(g, s.rules).played, 0)
  const day = s.date === today() ? 'Hôm nay' : viDate(s.date).slice(0, 5)
  return `${day} · ${played} ván`
}

/** Thẻ nhóm lớn: nhóm đầu tiên nền xanh nỉ cho nổi, các nhóm sau nền trắng. */
export function ClubCard({ sum, uid, featured }: { sum: ClubSummary; uid: string | null; featured: boolean }) {
  const { recent, club, sessions, loading } = sum
  const name = club?.name ?? recent.name
  const isAdmin = !!club && !!uid && club.admins.includes(uid)
  const owner = isAdmin ? 'Bạn là chủ nhóm' : club?.ownerName ? `Chủ nhóm: ${club.ownerName}` : ''
  const members = club?.members ?? []
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const latest = sorted[0]
  const playing = sessions.some((s) => !s.ended)
  const unpaid = sessions.filter((s) => s.ended && !payStatus(s).done).length
  const sub = featured ? 'text-[#cfe3d7]' : 'text-muted'

  return (
    <Link
      to={`/g/${recent.id}`}
      className={`flex flex-col gap-3 rounded-2xl px-4 py-4 no-underline ${featured ? 'felt text-white' : 'border border-edge bg-card text-ink'}`}
    >
      <span className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="display text-[1.3rem] leading-tight font-bold">{name}</span>
          <span className={`text-[0.7647rem] ${sub}`}>{[owner, isAdmin && !club?.locked ? `mã ${recent.id}` : ''].filter(Boolean).join(' · ')}</span>
        </span>
        {playing && <span className="shrink-0 rounded-full bg-[#f2c21b] px-2.5 py-1 text-[0.7059rem] font-bold whitespace-nowrap text-[#4a3500]">● Đang chơi</span>}
      </span>

      {members.length > 0 && (
        <span className="flex items-center">
          {members.slice(0, 5).map((m, i) => (
            <span key={m.id} className={`rounded-full ${featured ? 'ring-2 ring-[#155a3e]' : 'ring-2 ring-card'}`} style={{ marginLeft: i ? -8 : 0 }}>
              <Avatar p={m} size={26} />
            </span>
          ))}
          <span className={`ml-2 text-[0.7647rem] ${sub}`}>
            {members.length > 5 ? `+${members.length - 5} · ` : ''}
            {members.length} thành viên
          </span>
        </span>
      )}

      <span className="grid grid-cols-2 gap-2">
        <span className={`flex flex-col rounded-xl px-3 py-2 ${featured ? 'bg-white/10' : 'bg-felt-soft'}`}>
          <span className={`text-[0.7059rem] ${sub}`}>Buổi gần nhất</span>
          <span className="text-[0.9412rem] font-bold">{loading ? '…' : latest ? lastText(latest) : 'Chưa có'}</span>
        </span>
        <span className={`flex flex-col rounded-xl px-3 py-2 ${featured ? 'bg-white/10' : 'bg-felt-soft'}`}>
          <span className={`text-[0.7059rem] ${sub}`}>Đã chơi</span>
          <span className="text-[0.9412rem] font-bold">{loading ? '…' : `${sessions.length} buổi`}</span>
        </span>
      </span>

      <span className={`flex items-center justify-between border-t pt-2.5 text-[0.7647rem] ${featured ? 'border-white/15' : 'border-hairline'}`}>
        <span className={unpaid ? (featured ? 'text-[#f6d77a]' : 'text-amber-ink') : featured || !sessions.some((s) => s.ended) ? sub : 'text-go'}>
          {loading ? ' ' : unpaid ? `${unpaid} buổi chưa thanh toán` : sessions.some((s) => s.ended) ? '✓ Đã thanh toán hết' : 'Chưa có buổi nào xong'}
        </span>
        <span className="font-semibold">Mở nhóm ›</span>
      </span>
    </Link>
  )
}
