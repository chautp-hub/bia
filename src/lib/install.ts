/**
 * Hướng dẫn cài app (PWA) lên màn hình chính.
 * Phần phát hiện môi trường là hàm thuần để test được; phần còn lại giữ sự kiện
 * `beforeinstallprompt` (Android, Chrome máy tính) để bấm một lần là cài.
 */

export type InstallEnv =
  /** Đang chạy như app đã cài: không hiện gì. */
  | 'standalone'
  /** Trình duyệt trong Facebook, Zalo, Messenger, Instagram…: không cài được, phải mở bằng trình duyệt. */
  | 'in-app'
  /** iPhone/iPad, Safari hoặc Chrome/Edge/Firefox iOS: Chia sẻ → Thêm vào MH chính. */
  | 'ios'
  /** Android: menu ⋮ → Cài đặt ứng dụng (hoặc bấm một lần nếu trình duyệt cho phép). */
  | 'android'
  /** Máy tính: chỉ hiện khi trình duyệt cho cài một lần. */
  | 'desktop'

export type InAppName = 'Facebook' | 'Messenger' | 'Instagram' | 'Zalo' | 'TikTok' | 'Line' | null

export function inAppName(ua: string): InAppName {
  if (/Zalo/i.test(ua)) return 'Zalo'
  if (/Messenger|FB_IAB\/MESSENGER|FBAN\/Messenger/i.test(ua)) return 'Messenger'
  if (/Instagram/i.test(ua)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'Facebook'
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'TikTok'
  if (/\bLine\//i.test(ua)) return 'Line'
  return null
}

export function isIOS(ua: string, maxTouchPoints = 0): boolean {
  // iPad đời mới báo là Macintosh, phân biệt bằng màn hình cảm ứng.
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)
}

export function detectEnv(ua: string, opts: { standalone: boolean; maxTouchPoints?: number }): InstallEnv {
  if (opts.standalone) return 'standalone'
  if (inAppName(ua)) return 'in-app'
  if (isIOS(ua, opts.maxTouchPoints)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

// ---- Phần chạy trên trình duyệt ----

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

// Đăng ký ngay khi tải module: sự kiện có thể đến trước khi React vẽ xong.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
}

export function currentEnv(): InstallEnv {
  if (installed) return 'standalone'
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return detectEnv(navigator.userAgent, { standalone, maxTouchPoints: navigator.maxTouchPoints })
}

export const canPromptInstall = () => deferred !== null

/** Mở hộp thoại cài của trình duyệt. Trả về true nếu người dùng đồng ý. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred
  if (!e) return false
  deferred = null
  await e.prompt()
  const { outcome } = await e.userChoice
  emit()
  return outcome === 'accepted'
}

export function subscribeInstall(fn: () => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

const DISMISS_KEY = 'bia.installDismissedAt'
const DISMISS_DAYS = 7

export function dismissedRecently(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY))
    return Boolean(at) && now - at < DISMISS_DAYS * 86_400_000
  } catch {
    return false
  }
}

export function rememberDismiss(now = Date.now()) {
  try {
    localStorage.setItem(DISMISS_KEY, String(now))
  } catch {
    // Trình duyệt chặn lưu trữ: lần sau hiện lại, không sao.
  }
}
