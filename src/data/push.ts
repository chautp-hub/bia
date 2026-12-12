import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { deviceLabel } from '../lib/bia'
import { app, auth, db, firebaseEnabled } from '../lib/firebase'
import { currentEnv } from '../lib/install'
import { DEFAULT_PREFS, debtHours, type PushPrefs } from '../lib/notify'
import { useAccount } from './account'

/**
 * Thông báo đẩy trên máy này. Bật: xin quyền của điện thoại → lấy "địa chỉ nhận" (token FCM) → lưu vào
 * users/{uid}/devices/{mã máy}. Máy chủ (functions/) đọc chỗ này để gửi. Cài đặt từng loại ở users/{uid}.
 */
const VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined
const DEVICE_KEY = 'bia.pushDevice'
/** Người dùng đã tự tắt thông báo trên máy này (trang Thông báo): không tự bật lại nữa. */
const OFF_KEY = 'bia.pushOff'

export type PushState =
  /** Chưa cấu hình (chạy thử trên máy, hoặc chưa có khoá VAPID): ẩn hẳn. */
  | 'off-app'
  /** Trình duyệt không hỗ trợ (ví dụ mở trong Zalo, Messenger). */
  | 'unsupported'
  /** iPhone/iPad chưa cài app lên màn hình chính. */
  | 'ios-install'
  /** Chưa đăng nhập Google và chưa chọn "Tôi là ai" ở nhóm nào: máy chủ không biết gửi cho ai. */
  | 'need-member'
  /** Người dùng đã bấm "Không cho phép". */
  | 'denied'
  /** Bật được, chưa bật. */
  | 'ready'
  | 'on'

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
let supported: boolean | null = null
if (firebaseEnabled && VAPID) void isSupported().then((ok) => ((supported = ok), emit()))

function deviceId(): string | null {
  try {
    return localStorage.getItem(DEVICE_KEY)
  } catch {
    return null
  }
}

/** Máy này đã chọn "Tôi là ai" ở ít nhất một nhóm (ghi khi đọc thấy lựa chọn của máy trong nhóm). */
const CHOSEN_KEY = 'bia.chosen'
function chosen(): boolean {
  try {
    return localStorage.getItem(CHOSEN_KEY) === '1'
  } catch {
    return false
  }
}
let lastGoogle = false
/** Gọi khi thấy máy này đã chọn "Tôi là ai" trong một nhóm: từ đó máy không đăng nhập cũng nhận được thông báo. */
export function markChosen() {
  if (chosen()) return
  try {
    localStorage.setItem(CHOSEN_KEY, '1')
  } catch {
    return
  }
  emit()
  autoPush(lastGoogle)
}

function baseState(google: boolean): PushState {
  if (!firebaseEnabled || !VAPID) return 'off-app'
  const env = currentEnv()
  if (env === 'ios' || env === 'in-app') {
    // iPhone chỉ nhận thông báo khi đã cài app lên màn hình chính (iOS 16.4+); trình duyệt trong Zalo/Messenger thì không.
    return env === 'ios' ? 'ios-install' : 'unsupported'
  }
  if (supported === false || typeof Notification === 'undefined') return 'unsupported'
  if (!google && !chosen()) return 'need-member'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && deviceId() ? 'on' : 'ready'
}

export function usePushState(): PushState {
  const acc = useAccount()
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => baseState(!!acc?.google),
  )
}

function turnedOff(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) === '1'
  } catch {
    return false
  }
}

const runningAsApp = () => currentEnv() === 'standalone'

let autoStarted = false
/**
 * Mặc định bật thông báo cho máy đã cài app (tài khoản Google, hoặc không đăng nhập nhưng đã chọn "Tôi là ai"), không hỏi trong app. Chỉ khi người dùng tắt ở
 * trang Thông báo thì thôi. Điện thoại vẫn bắt hỏi "Cho phép" một lần, và iPhone chỉ cho hỏi khi người dùng
 * vừa chạm màn hình: nên hỏi ngay lần chạm đầu tiên trong app. Đã cho phép rồi thì bật luôn, không hỏi gì.
 * Đang bật thì mỗi lần mở app làm mới địa chỉ nhận (địa chỉ có thể đổi theo thời gian).
 */
export function autoPush(google: boolean) {
  lastGoogle = google
  if (autoStarted || !(google || chosen()) || !runningAsApp() || turnedOff()) return
  const state = baseState(google)
  if (state !== 'ready' && state !== 'on') return
  autoStarted = true
  if (Notification.permission === 'granted') {
    void enablePush()
    return
  }
  const onTap = () => {
    document.removeEventListener('click', onTap, true)
    void enablePush()
  }
  document.addEventListener('click', onTap, true)
}

/**
 * Ghi lên Firestore mà không bắt người dùng chờ mạng: đợi tối đa 8 giây. Mạng chập chờn (iPhone vừa bật lại app,
 * Firestore chưa nối lại) thì lần ghi đã nằm trong bộ nhớ trên máy và Firestore tự gửi khi có mạng.
 * Bị luật bảo mật từ chối thì vẫn báo lỗi ngay.
 */
const settle = (p: Promise<unknown>) => Promise.race([p, new Promise((r) => setTimeout(r, 8000))])

async function registration() {
  const reg = await navigator.serviceWorker?.ready
  if (!reg) throw new Error('App chưa sẵn sàng, tải lại trang rồi thử lại.')
  return reg
}

/** Bật thông báo trên máy này. Trả về lỗi để hiện cho người dùng, hoặc null nếu xong. */
export async function enablePush(): Promise<string | null> {
  const uid = auth?.currentUser?.uid
  if (!app || !db || !uid || !VAPID) return 'App chưa sẵn sàng, mở lại app thử nhé.'
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  emit()
  if (perm !== 'granted') return perm === 'denied' ? 'Điện thoại đang chặn thông báo của app.' : 'Chưa cho phép thông báo.'
  try {
    const token = await getToken(getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: await registration() })
    const id = deviceId() ?? Math.random().toString(36).slice(2, 12)
    // Không đọc trước (đọc cần mạng, máy đang mất kết nối thì báo lỗi): tạo tài liệu cài đặt rỗng nếu chưa có,
    // thiếu công tắc nào thì app và máy chủ dùng mặc định. Đã có thì giữ nguyên.
    localStorage.setItem(DEVICE_KEY, id)
    localStorage.removeItem(OFF_KEY)
    await settle(setDoc(doc(db, 'users', uid), {}, { merge: true }))
    await settle(setDoc(doc(db, 'users', uid, 'devices', id), { token, device: deviceLabel(navigator.userAgent), at: Date.now() }))
    emit()
    return null
  } catch (e) {
    localStorage.removeItem(DEVICE_KEY)
    emit()
    return `Không bật được thông báo: ${(e as Error).message}`
  }
}

/** Tắt hẳn trên máy này: huỷ địa chỉ nhận và xoá khỏi danh sách máy. */
export async function disablePush() {
  const uid = auth?.currentUser?.uid
  const id = deviceId()
  if (app) await deleteToken(getMessaging(app)).catch(() => {})
  if (db && uid && id) await deleteDoc(doc(db, 'users', uid, 'devices', id)).catch(() => {})
  localStorage.removeItem(DEVICE_KEY)
  localStorage.setItem(OFF_KEY, '1')
  emit()
}

export interface PushSettings {
  prefs: PushPrefs
  /** Giờ nhắc nợ trong ngày (giờ Việt Nam). */
  debtHours: number[]
}

/** Cài đặt thông báo của tài khoản (áp dụng cho mọi nhóm, mọi máy). */
export function usePushSettings(): { settings: PushSettings | null; save: (s: PushSettings) => Promise<void> } {
  const acc = useAccount()
  const uid = acc?.uid ?? null
  const [settings, setSettings] = useState<PushSettings | null>(null)
  useEffect(() => {
    if (!db || !uid) return
    return onSnapshot(doc(db, 'users', uid), (s) => {
      const d = s.data() as Partial<PushSettings> | undefined
      setSettings({ prefs: { ...DEFAULT_PREFS, ...(d?.prefs ?? {}) }, debtHours: debtHours(d?.debtHours) })
    })
  }, [uid])
  const save = async (s: PushSettings) => {
    if (!db || !uid) return
    setSettings(s)
    await setDoc(doc(db, 'users', uid), { prefs: s.prefs, debtHours: s.debtHours }, { merge: true })
  }
  return { settings, save }
}

/** Gửi thử một thông báo tới mọi máy đã bật của mình. Trả về số máy nhận. */
export async function testPush(): Promise<number> {
  if (!app) return 0
  const call = httpsCallable<unknown, { sent: number }>(getFunctions(app, 'asia-southeast1'), 'guiThu')
  return (await call()).data.sent
}
