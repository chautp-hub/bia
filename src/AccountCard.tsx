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

/**
 * Tài khoản ở góc trên màn đầu. Chưa đăng nhập: nút nhỏ "Đăng nhập". Đã đăng nhập: chữ cái đầu,
 * bấm vào mở thẻ nhỏ có email và nút đăng xuất.
 */
export function AccountPill() {
  const acc = useAccount()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pill = 'flex h-9 items-center gap-2 rounded-full bg-white/95 pr-3.5 pl-1.5 text-[0.8235rem] font-semibold text-ink shadow-sm'

  if (!acc?.google) {
    const login = () => {
      if (inAppBrowser()) return setErr('Google không cho đăng nhập trong Zalo / Facebook. Bấm ⋯ rồi mở bằng Safari hoặc Chrome.')
      setBusy(true)
      setErr('')
      signInGoogle()
        .catch((e: Error) => setErr(e.message))
        .finally(() => setBusy(false))
    }
    return (
      <div className="relative">
        <button type="button" className={pill} disabled={busy} onClick={login}>
          <span className="grid size-6 place-items-center rounded-full bg-white">
            <GoogleMark />
          </span>
          {busy ? 'Đang mở…' : 'Đăng nhập'}
        </button>
        {err && (
          <Card className="absolute top-11 right-0 z-20 w-64 p-3 text-[0.8235rem] text-danger">
            {err}
          </Card>
        )}
      </div>
    )
  }

  const first = (acc.name.trim()[0] ?? 'G').toUpperCase()
  return (
    <div className="relative">
      <button type="button" aria-label="Tài khoản" aria-expanded={open} className="grid size-9 place-items-center rounded-full bg-white/95 text-[0.9412rem] font-bold text-felt shadow-sm" onClick={() => setOpen(!open)}>
        {first}
      </button>
      {open && <button type="button" aria-label="Đóng" className="fixed inset-0 z-10 cursor-default bg-transparent" onClick={() => setOpen(false)} />}
      {open && (
        <Card className="absolute top-11 right-0 z-20 flex w-64 flex-col gap-2.5 p-3.5 text-ink">
          <span className="flex items-center gap-2">
            <GoogleMark />
            <span className="min-w-0 flex-1 truncate text-[0.8824rem] font-semibold">{acc.name}</span>
          </span>
          <span className="text-[0.7647rem] text-muted">Đã đăng nhập Google · tạo được nhóm mới</span>
          <button type="button" className="btn-secondary h-10! text-[0.8235rem]!" onClick={() => void signOutGoogle()}>
            Đăng xuất
          </button>
        </Card>
      )}
    </div>
  )
}
