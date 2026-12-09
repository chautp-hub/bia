import { useState } from 'react'
import { inAppBrowser, signInGoogle, signOutGoogle, useAccount } from './data/account'
import { Card } from './ui'

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/** Nút đăng nhập Google; dùng ở màn đầu và màn tạo nhóm. */
export function GoogleButton({ label = 'Đăng nhập bằng Google' }: { label?: string }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (inAppBrowser())
    return (
      <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">
        Google không cho đăng nhập trong Zalo / Facebook. Bấm ⋯ rồi chọn mở bằng Safari hoặc Chrome để đăng nhập.
      </p>
    )
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={busy}
        className="btn-secondary flex items-center justify-center gap-2"
        onClick={() => {
          setBusy(true)
          setErr('')
          signInGoogle()
            .catch((e: Error) => setErr(e.message))
            .finally(() => setBusy(false))
        }}
      >
        <GoogleMark />
        {busy ? 'Đang mở Google…' : label}
      </button>
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
    </div>
  )
}

/** Thẻ tài khoản ở màn đầu: đã đăng nhập thì hiện tên, chưa thì có nút đăng nhập. */
export function AccountCard() {
  const acc = useAccount()
  if (acc?.google)
    return (
      <Card className="flex items-center gap-3 px-4 py-3">
        <GoogleMark />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[0.9412rem] font-semibold">{acc.name}</span>
          <span className="text-[0.7647rem] text-muted">Đã đăng nhập · tạo được nhóm mới</span>
        </span>
        <button type="button" className="text-[0.8235rem] font-semibold text-muted underline" onClick={() => void signOutGoogle()}>
          Đăng xuất
        </button>
      </Card>
    )
  return (
    <div className="flex flex-col gap-1.5">
      <GoogleButton />
      <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Chỉ cần đăng nhập nếu muốn tạo nhóm. Vào nhóm của người khác thì chỉ cần mã mời.</p>
    </div>
  )
}
