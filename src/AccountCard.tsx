import { useState } from 'react'
import { inAppBrowser, signInGoogle, signOutGoogle, useAccount } from './data/account'
import { Link } from 'react-router'
import { firebaseEnabled } from './lib/firebase'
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
  const pill = 'hit flex h-8 items-center gap-2 rounded-full bg-white/15 pr-3 pl-1 text-[0.8235rem] font-medium text-white'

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
          <Card className="absolute top-11 left-0 z-20 w-64 p-3 text-[0.8235rem] text-danger">
            {err}
          </Card>
        )}
      </div>
    )
  }

  const first = (acc.name.trim()[0] ?? 'G').toUpperCase()
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Tài khoản ${acc.name}`}
        aria-expanded={open}
        className="hit flex h-8 max-w-[15rem] items-center gap-2 rounded-full bg-white/15 pr-3 pl-1 text-[0.8235rem] font-medium text-white"
        onClick={() => setOpen(!open)}
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-[0.7647rem] font-bold text-felt">{first}</span>
        <span className="min-w-0 truncate">{acc.name}</span>
        <span aria-hidden="true" className="text-[0.6471rem] opacity-80">▼</span>
      </button>
      {open && <button type="button" aria-label="Đóng" className="fixed inset-0 z-10 cursor-default bg-transparent" onClick={() => setOpen(false)} />}
      {open && (
        <Card className="absolute top-10 left-0 z-20 overflow-hidden p-0">
          {firebaseEnabled && (
            <Link to="/thong-bao" className="flex w-full items-center gap-2 border-b border-hairline px-4 py-2.5 text-left text-[0.8824rem] font-medium whitespace-nowrap text-ink no-underline" onClick={() => setOpen(false)}>
              Thông báo
            </Link>
          )}
          <button type="button" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[0.8824rem] font-medium whitespace-nowrap text-danger" onClick={() => void signOutGoogle()}>
            Đăng xuất
          </button>
        </Card>
      )}
    </div>
  )
}
