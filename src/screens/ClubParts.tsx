import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { GoogleButton } from '../AccountCard'
import { isSuperAdmin, useAccount } from '../data/account'
import { useClub, useInvite, useUid } from '../data/store'
import type { Club } from '../data/types'
import { invitePath } from '../lib/invite'
import { useScreen } from '../navHistory'
import { Empty, Loading } from '../ui'

/** Nhớ tab đang xem ở trang nhóm (trong phiên trình duyệt) để các trang con quay lại đúng tab đó. */
const tabKey = (code: string) => `bia.tab.${code}`
export function rememberClubTab(code: string, tab: string) {
  try {
    sessionStorage.setItem(tabKey(code), tab)
  } catch {
    // Trình duyệt chặn bộ nhớ phiên thì quay về Tổng quan như cũ.
  }
}
/** Đường quay lại trang nhóm, đúng tab vừa xem trước khi mở trang con (mặc định Tổng quan). */
export function clubBack(code: string): string {
  let tab = ''
  try {
    tab = sessionStorage.getItem(tabKey(code)) ?? ''
  } catch {
    tab = ''
  }
  return tab ? `/g/${code}/${tab}` : `/g/${code}`
}

export interface ClubCtx {
  club: Club
  /** Máy này có quyền quản trị nhóm. */
  isAdmin: boolean
  uid: string | null
  /** Mã mời, chỉ có khi máy này là chủ nhóm. */
  invite: string | null
}

/** Nạp nhóm theo `:code` trên đường dẫn (tự vào nhóm bằng mã), báo lỗi nếu mã sai. */
export function ClubLoader({ children }: { children: (ctx: ClubCtx) => ReactNode }) {
  const { code = '' } = useParams()
  const { club, loading, error } = useClub(code)
  const uid = useUid()
  const acc = useAccount()
  // Super Admin có quyền như chủ nhóm ở mọi nhóm.
  const isAdmin = (!!uid && !!club?.admins.includes(uid)) || (!!club && isSuperAdmin(acc))
  const invite = useInvite(club, isAdmin)
  if (loading) return <Loading />
  // Nhóm có mã mời riêng mà máy này chưa vào (hoặc đã bị xoá khỏi nhóm): không đọc được gì.
  if (!club && (error === 'locked' || error === 'denied'))
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5">
        <Empty title="Cần link mời để vào nhóm này">
          Nhờ chủ nhóm gửi link mời.{acc?.google ? '' : ' Nếu trước đây vào nhóm bằng tài khoản Google thì đăng nhập lại tài khoản đó là vào được.'}
        </Empty>
        {!acc?.google && <GoogleButton />}
        <Link to="/" className="btn-secondary no-underline">
          Về trang đầu
        </Link>
      </main>
    )
  if (!club)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5">
        <Empty title={error === 'missing' ? `Không có nhóm mã ${code}` : error === 'blocked' ? 'Bạn đã bị xoá khỏi nhóm này' : 'Không mở được nhóm này'}>
          {error === 'missing' ? 'Kiểm tra lại link mời nhé.' : error === 'blocked' ? 'Chủ nhóm đã xoá máy này khỏi nhóm. Nếu nhầm, nhờ chủ nhóm bỏ chặn.' : error}
        </Empty>
        <Link to="/" className="btn-secondary no-underline">
          Về trang đầu
        </Link>
      </main>
    )
  return <>{children({ club, isAdmin, uid, invite })}</>
}

/** Nút chép link mời vào nhóm. Chỉ chủ nhóm được thấy mã mời. */
export function InviteButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${invitePath(code)}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* trình duyệt không cho chép: mã vẫn hiện trên nút */
    }
  }
  return (
    <button onClick={share} className="hit rounded-md bg-felt-2 px-2.5 py-1 text-[0.7647rem] font-semibold text-white">
      {copied ? 'Đã chép link mời' : 'Chép link mời'}
    </button>
  )
}

/** Đầu trang mặt nỉ của các màn trong nhóm. */
/** `code`: mã mời, chỉ truyền khi máy này là chủ nhóm. */
/** `lead`: hình nhỏ đứng trước tên (ví dụ bi của thành viên). */
/**
 * Nút quay lại ở góc trái luôn về màn ngay trước đó (lùi lịch sử, kèm tên màn đó).
 * Mở thẳng bằng link, chưa có màn trước trong app, thì về `back`: màn cha mặc định (ví dụ tab nhóm vừa xem).
 */
export function FeltHeader({ back: parent, title, sub, code, lead, children }: { back?: { to: string; label: string }; title: string; sub?: ReactNode; code?: string; lead?: ReactNode; children?: ReactNode }) {
  const nav = useNavigate()
  const prev = useScreen(title)
  const back = parent ? (prev ?? parent) : undefined
  const goBack = (e: { preventDefault: () => void }) => {
    if (prev) {
      e.preventDefault()
      void nav(-1)
    }
  }
  return (
    <>
      <header className="felt px-5 pt-[max(env(safe-area-inset-top),1.1765rem)] pb-3.5 text-white">
        <div className="flex min-h-7 items-center justify-between gap-2 text-[0.7647rem] text-[#b3cfbf]">
          {back ? (
            // Link quay lại: chữ to, sáng và gạch chân để dễ nhận ra là bấm được.
            // Về màn cha (không có màn trước): thay màn này trong lịch sử, để màn cha không coi màn này là "màn trước" của nó.
            <Link to={back.to} replace={!prev} onClick={goBack} className="hit flex min-w-0 items-center gap-1 text-[0.9412rem] font-medium text-[#e6f2ea]">
              <span aria-hidden="true" className="text-[1.2rem] leading-none">‹</span>
              <span className="truncate underline decoration-[#e6f2ea]/70 underline-offset-[3px]">{back.label}</span>
            </Link>
          ) : (
            <span />
          )}
          {code && <InviteButton code={code} />}
        </div>
        {lead ? (
          <div className="mt-2 flex items-center gap-3">
            {lead}
            <div className="min-w-0">
              <h1 className="display m-0 truncate text-[1.6471rem] leading-tight font-bold">{title}</h1>
              {sub && <p className="m-0 text-[0.7647rem] text-[#b3cfbf]">{sub}</p>}
            </div>
          </div>
        ) : (
          <>
            <h1 className="display m-0 mt-1 text-[1.6471rem] leading-tight font-bold">{title}</h1>
            {sub && <p className="m-0 text-[0.7647rem] text-[#b3cfbf]">{sub}</p>}
          </>
        )}
        {children}
      </header>
      <div className="rail" />
    </>
  )
}
