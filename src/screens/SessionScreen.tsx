import { useState } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { useSession } from '../data/store'
import { describeRules } from '../lib/bia'
import { BangLa } from '../session/BangLa'
import { LichSu } from '../session/LichSu'
import { Nhom } from '../session/Nhom'
import { Van } from '../session/Van'
import { Empty } from '../ui'

const TABS = [
  // Ván: viên bi có chấm số; Bảng lá: hai lá bài xoè.
  { to: '', label: 'Ván', icon: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /><path d="M7.5 7.8a6 6 0 0 1 2.6-1.6" /></> },
  { to: 'bang-la', label: 'Bảng lá', icon: <><rect x="3.5" y="5" width="10" height="14" rx="1.6" transform="rotate(-10 8.5 12)" /><rect x="10.5" y="5" width="10" height="14" rx="1.6" transform="rotate(8 15.5 12)" /><path d="M15.6 10.2l-1.6 2 1.6 2 1.6-2z" /></> },
  { to: 'lich-su', label: 'Lịch sử', icon: <path d="M4 6h16M4 12h16M4 18h10" /> },
  { to: 'nhom', label: 'Nhóm & luật', icon: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.5a5 5 0 0 1 5 5" /></> },
]

export function SessionScreen() {
  const { id = '', tab = '' } = useParams()
  const { session, loading, error } = useSession(id)
  const [groupId, setGroupId] = useState('A')
  const [copied, setCopied] = useState(false)

  if (loading) return null
  if (!session)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5">
        <Empty title={error === 'missing' ? `Không có buổi mã ${id}` : 'Không mở được buổi này'}>{error === 'missing' ? 'Kiểm tra lại mã mời nhé.' : error}</Empty>
        <Link to="/" className="btn-secondary no-underline">
          Về trang đầu
        </Link>
      </main>
    )

  const group = session.groups.find((g) => g.id === groupId) ?? session.groups[0]
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/b/${session.id}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* trình duyệt không cho chép: mã vẫn hiện trên màn */
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="felt px-5 pt-[max(env(safe-area-inset-top),1.1765rem)] pb-3.5 text-white">
        <div className="flex items-center justify-between gap-2 text-[0.7647rem] text-[#b3cfbf]">
          <Link to="/" className="text-[#b3cfbf] no-underline">
            ‹ Các buổi
          </Link>
          <button onClick={share} className="rounded-md bg-felt-2 px-2.5 py-1 text-[0.7647rem] font-semibold text-white">
            {copied ? 'Đã chép link' : `Mã mời ${session.id}`}
          </button>
        </div>
        <h1 className="display m-0 mt-1 text-[1.6471rem] leading-tight font-bold">{session.title}</h1>
        <p className="m-0 text-[0.7647rem] text-[#b3cfbf]">
          {[session.place, describeRules(session.rules)].filter(Boolean).join(' · ')}
        </p>
        {session.groups.length > 1 && (
          <div role="radiogroup" className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-felt-2 p-1">
            {session.groups.map((g) => (
              <button
                key={g.id}
                role="radio"
                aria-checked={g.id === group.id}
                onClick={() => setGroupId(g.id)}
                className={`h-10 rounded-md text-[0.8235rem] font-semibold ${g.id === group.id ? 'bg-card text-ink' : 'text-[#c4dccf]'}`}
              >
                {g.name} · {g.players.length} người
              </button>
            ))}
          </div>
        )}
      </header>
      <div className="rail" />

      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-24">
        {tab === 'bang-la' ? (
          <BangLa s={session} g={group} />
        ) : tab === 'lich-su' ? (
          <LichSu s={session} g={group} />
        ) : tab === 'nhom' ? (
          <Nhom s={session} g={group} onGroup={setGroupId} />
        ) : (
          <Van key={group.id} s={session} g={group} />
        )}
      </main>

      <nav aria-label="Điều hướng buổi" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
        <div className="mx-auto grid max-w-md grid-cols-4 px-1">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to ? `/b/${session.id}/${t.to}` : `/b/${session.id}`}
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
