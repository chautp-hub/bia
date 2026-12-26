import {
  getRedirectResult,
  GoogleAuthProvider,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth, firebaseEnabled } from '../lib/firebase'

/**
 * Tài khoản trên máy này. Ai mở app cũng có một tài khoản ẩn danh (vào nhóm bằng mã mời là đủ).
 * Đăng nhập Google thì gắn Google vào chính tài khoản ẩn danh đó, nên giữ nguyên các nhóm đã vào
 * và quyền chủ nhóm đã có. Chỉ tài khoản Google mới tạo được nhóm.
 */
export interface Account {
  uid: string
  google: boolean
  name: string
  email: string
}

const LOCAL = 'bia.localAccount'
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function fromUser(u: User | null): Account | null {
  if (!u) return null
  const google = !u.isAnonymous && u.providerData.some((p) => p.providerId === 'google.com')
  return { uid: u.uid, google, name: u.displayName ?? u.email ?? 'Tài khoản Google', email: u.email ?? '' }
}

function localAccount(): Account {
  try {
    const a = JSON.parse(localStorage.getItem(LOCAL) ?? 'null') as { name: string } | null
    if (a) return { uid: 'local', google: true, name: a.name, email: 'thu@may-nay' }
  } catch {
    /* hỏng thì coi như chưa đăng nhập */
  }
  return { uid: 'local', google: false, name: '', email: '' }
}

export function currentAccount(): Account | null {
  return firebaseEnabled ? fromUser(auth!.currentUser) : localAccount()
}

// Hoàn tất đăng nhập kiểu chuyển trang (khi trình duyệt chặn cửa sổ bật lên).
if (firebaseEnabled) {
  void getRedirectResult(auth!)
    .then((r) => r && r.user.getIdToken(true).then(emit))
    .catch(async (e) => {
      // Google này đã gắn với tài khoản khác: chuyển sang tài khoản đó.
      const code = (e as { code?: string }).code
      if (code !== 'auth/credential-already-in-use' && code !== 'auth/email-already-in-use') return
      const cred = GoogleAuthProvider.credentialFromError(e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0])
      if (cred) await signInWithCredential(auth!, cred).then(() => location.reload())
    })
}

/** App đã cài lên màn hình chính: cửa sổ bật lên không quay lại app được, nên chuyển trang luôn. */
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

async function redirect(provider: GoogleAuthProvider) {
  const cur = auth!.currentUser
  if (cur?.isAnonymous) await linkWithRedirect(cur, provider)
  else await signInWithRedirect(auth!, provider)
}

/**
 * Quyền với một buổi chơi (khớp firestore.rules):
 * - Chỉ có mã mời, chưa đăng nhập Google: chỉ xem.
 * - Đăng nhập Google và đã vào nhóm: tạo được buổi mới.
 * - Sửa, chơi, thanh toán, kết thúc, xoá: chỉ người tạo buổi đó. Người khác chỉ xem.
 */
export const canCreateSession = (acc: Account | null) => !!acc?.google
/**
 * Super Admin của cả app (khớp firestore.rules): làm được mọi việc với mọi nhóm, xem mọi nhóm,
 * khôi phục hoặc xoá hẳn nhóm đã xoá, bật tắt theme Tết cho cả app.
 */
export const SUPER_ADMIN_EMAIL = 'chautp@gmail.com'
export const isSuperAdmin = (acc: Account | null) => !!acc?.google && acc.email.toLowerCase() === SUPER_ADMIN_EMAIL
export function useSuperAdmin() {
  return isSuperAdmin(useAccount())
}

export const ownsSession = (acc: Account | null, s: { createdBy: string }) => (!!acc?.google && acc.uid === s.createdBy) || isSuperAdmin(acc)

/**
 * Sửa, xoá được một ván / bảng chơi giấy đã lưu không: người tạo buổi được hết; người khác chỉ cái do chính mình lưu (`by`).
 * Còn cần quyền chơi buổi (`useCanPlay`).
 */
export const ownsEntry = (acc: Account | null, s: { createdBy: string }, by: string | undefined) => ownsSession(acc, s) || (!!by && !!acc && acc.uid === by)

/** Tài khoản này là chủ nhóm (người tạo nhóm, đăng nhập Google) hoặc Super Admin: sửa, xoá được mọi ván, bảng giấy của mọi buổi, bất cứ lúc nào. */
export const ownsClub = (acc: Account | null, club: { createdBy: string }) => (!!acc?.google && acc.uid === club.createdBy) || isSuperAdmin(acc)

/** Máy này có phải chủ nhóm không (`ownsClub`). */
export function useOwnsClub(club: { createdBy: string }) {
  return ownsClub(useAccount(), club)
}

/** Máy này có được sửa / chơi buổi `s` không. */
export function useOwnsSession(s: { createdBy: string }) {
  return ownsSession(useAccount(), s)
}

export function useAccount() {
  const [acc, setAcc] = useState<Account | null>(currentAccount)
  useEffect(() => {
    const update = () => setAcc(currentAccount())
    listeners.add(update)
    const off = firebaseEnabled ? onAuthStateChanged(auth!, update) : () => {}
    return () => {
      listeners.delete(update)
      off()
    }
  }, [])
  return acc
}

/** Trình duyệt trong Zalo, Facebook, Messenger… bị Google chặn đăng nhập. */
export const inAppBrowser = () => /Zalo|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|musical_ly|BytedanceWebview|\bLine\//i.test(navigator.userAgent)

const MESSAGES: Record<string, string> = {
  'auth/operation-not-allowed': 'Firebase chưa bật đăng nhập Google (Authentication → Sign-in method → Google).',
  'auth/unauthorized-domain': 'Tên miền này chưa được cho phép đăng nhập (Authentication → Settings → Authorized domains).',
  'auth/network-request-failed': 'Mất mạng, thử lại nhé.',
  'auth/web-storage-unsupported': 'Trình duyệt đang chặn lưu dữ liệu, mở bằng Safari hoặc Chrome nhé.',
}

/**
 * Đăng nhập Google. Trả về false nếu người dùng tự đóng cửa sổ. Đổi sang tài khoản khác
 * (Google này đã dùng ở máy khác) thì tải lại trang để mọi màn dùng tài khoản mới.
 */
export async function signInGoogle(): Promise<boolean> {
  if (!firebaseEnabled) {
    localStorage.setItem(LOCAL, JSON.stringify({ name: 'Bạn (thử trên máy)' }))
    emit()
    return true
  }
  const a = auth!
  const before = a.currentUser?.uid
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const cur = a.currentUser
  if (standalone()) {
    await redirect(provider)
    return false
  }
  try {
    if (cur?.isAnonymous) await linkWithPopup(cur, provider)
    else await signInWithPopup(a, provider)
  } catch (e) {
    const code = (e as { code?: string }).code ?? ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
      // Google này đã gắn với tài khoản khác (ví dụ đã đăng nhập ở máy khác): chuyển sang tài khoản đó.
      const cred = GoogleAuthProvider.credentialFromError(e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0])
      if (!cred) throw e
      await signInWithCredential(a, cred)
    } else if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/network-request-failed') {
      // Cửa sổ bật lên bị chặn hoặc không trả kết quả về được: chuyển cả trang sang Google rồi quay lại.
      await redirect(provider)
      return false
    } else throw new Error(MESSAGES[code] ?? (e as Error).message)
  }
  // Lấy thẻ mới có email để luật Firestore nhận ra đã đăng nhập Google.
  await a.currentUser?.getIdToken(true)
  emit()
  if (a.currentUser?.uid !== before) location.reload()
  return true
}

/** Đăng xuất Google: quay về tài khoản ẩn danh mới, vẫn vào lại các nhóm bằng mã như thường. */
export async function signOutGoogle() {
  if (!firebaseEnabled) {
    localStorage.removeItem(LOCAL)
    emit()
    return
  }
  await signOut(auth!)
  await signInAnonymously(auth!)
  location.reload()
}
