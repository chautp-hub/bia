import { Navigate, useParams } from 'react-router'
import { BuoiChoi } from '../club/BuoiChoi'
import { Luat } from '../club/Luat'
import { CLUB_TABS, ClubTabs } from '../club/parts'
import { ThanhVien } from '../club/ThanhVien'
import { ThongKe } from '../club/ThongKe'
import { TongQuan } from '../club/TongQuan'
import { NguoiVaoNhomCtx } from '../club/NguoiVaoNhom'
import { useMyJoin, useSessions } from '../data/store'
import type { Club } from '../data/types'
import { InstallPill } from '../InstallGuide'
import { askedLater, WhoAmI } from '../club/NguoiVaoNhom'
import { useState } from 'react'
import { Empty } from '../ui'
import { ClubLoader, FeltHeader, rememberClubTab } from './ClubParts'

/** Trang nhóm: 5 tab ở đáy (Tổng quan, Buổi chơi, Luật, Thành viên, Thống kê). */
function Body({ club, isAdmin, uid }: { club: Club; isAdmin: boolean; uid: string | null }) {
  const { tab = '' } = useParams()
  const { sessions, loading, error } = useSessions(club.id, true)
  const me = useMyJoin(club.id, true)
  // Máy chưa chọn "tôi là ai" thì hỏi trước (trừ khi đã bấm "Để sau" trong phiên này, hoặc tự mở lại từ tab Thành viên).
  const [asking, setAsking] = useState<boolean | null>(null)
  const ask = asking ?? (me.loaded && !!me.join && !me.join.member && !askedLater(club.id))
  const current = CLUB_TABS.find((t) => t.to === tab)
  if (!current) return <Navigate to={`/g/${club.id}`} replace />
  rememberClubTab(club.id, current.to)

  const owner = isAdmin ? 'Bạn là chủ nhóm' : club.ownerName ? `Chủ nhóm: ${club.ownerName}` : ''
  const header =
    current.to === ''
      ? { title: club.name, sub: [owner, `${club.members.length} thành viên`, `${sessions.length} buổi`].filter(Boolean).join(' · ') }
      : { title: current.to === 'thong-ke' ? 'Thống kê nhóm' : current.label, sub: club.name }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title={header.title} code={isAdmin ? club.id : undefined} sub={header.sub} />
      <main className="flex flex-col gap-4 px-5 pt-4 pb-32">
        {error && <Empty title="Không tải được các buổi">{error === 'denied' ? 'Máy này chưa vào được nhóm, mở lại link mời nhé.' : error}</Empty>}
        {ask && me.join && !me.join.member ? (
          <WhoAmI club={club} onDone={() => setAsking(false)} />
        ) : !loading &&
          (current.to === 'buoi' ? (
            <BuoiChoi club={club} sessions={sessions} />
          ) : current.to === 'luat' ? (
            <Luat key={club.updatedAt} club={club} isAdmin={isAdmin} />
          ) : current.to === 'thanh-vien' ? (
            <NguoiVaoNhomCtx.Provider value={{ uid, join: me.join, choose: () => setAsking(true) }}>
              <ThanhVien club={club} isAdmin={isAdmin} sessions={sessions} />
            </NguoiVaoNhomCtx.Provider>
          ) : current.to === 'thong-ke' ? (
            <ThongKe club={club} sessions={sessions} />
          ) : (
            <TongQuan club={club} sessions={sessions} />
          ))}
      </main>
      <InstallPill bottom="calc(max(env(safe-area-inset-bottom),6.4px) + 4.4rem)" />
      <ClubTabs code={club.id} />
    </div>
  )
}

export function ClubHome() {
  return <ClubLoader>{(ctx) => <Body {...ctx} />}</ClubLoader>
}
