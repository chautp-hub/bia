import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { arrayUnion, collection, deleteDoc, doc, getDoc, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { auth, db, firebaseEnabled } from '../lib/firebase'
import { currentAccount } from './account'
import type { Club, Group, Session } from './types'

/** Tài khoản Google đang dùng, để ghi vào buổi là người tạo. Chưa đăng nhập hoặc không có email thì không ghi. */
function me(): Session['creator'] {
  const a = currentAccount()
  return a?.google && a.email ? { name: a.name, email: a.email } : undefined
}

/** Buổi cũ chưa ghi người tạo: người tạo mở / sửa buổi thì điền luôn. */
function withCreator(s: Session, uid: string | undefined): Session {
  const c = !s.creator && s.createdBy === uid ? me() : undefined
  return c ? { ...s, creator: c } : s
}

/**
 * Nhóm chơi là gốc: `clubs/{mã mời 6 số}` giữ tên nhóm và danh sách thành viên; mỗi buổi chơi là một tài liệu
 * `clubs/{mã}/sessions/{id}` chứa các bàn và các ván. Ai có mã mời thì tự thêm mình vào `uids` của nhóm và từ đó
 * xem, thêm, ghi được mọi buổi của nhóm. Mọi thay đổi đi qua transaction nên hai máy cùng bấm không đè mất của nhau.
 */
export type NewClub = Pick<Club, 'name' | 'members'>
export type NewSession = Omit<Session, 'id' | 'club' | 'createdBy' | 'updatedAt'>

export interface Backend {
  uid(): Promise<string>
  createClub(c: NewClub): Promise<string>
  joinClub(code: string): Promise<'ok' | 'missing'>
  watchClub(code: string, cb: (c: Club | null, err?: string) => void): () => void
  mutateClub(code: string, fn: (c: Club) => Club): Promise<void>
  watchSessions(code: string, cb: (s: Session[], err?: string) => void): () => void
  watchSession(code: string, id: string, cb: (s: Session | null, err?: string) => void): () => void
  createSession(code: string, s: NewSession): Promise<string>
  mutateSession(code: string, id: string, fn: (s: Session) => Session): Promise<void>
  deleteSession(code: string, id: string): Promise<void>
  /** Khôi phục một buổi từ file sao lưu, giữ mã buổi. Người khôi phục thành người tạo buổi (luật chỉ cho tạo buổi của mình). */
  restoreSession(code: string, s: Session): Promise<void>
}

const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000))
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const errText = (e: { code?: string; message: string }) => (e.code === 'permission-denied' ? 'denied' : e.message)
const strip = <T extends { id: string }>(x: T): Omit<T, 'id'> => {
  const { id: _id, ...rest } = x
  void _id
  return rest
}

/* ---------- Firebase ---------- */

let uidPromise: Promise<string> | null = null
function firebaseUid(): Promise<string> {
  uidPromise ??= new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth!, (u) => {
      if (u) {
        off()
        resolve(u.uid)
      } else signInAnonymously(auth!).catch(reject)
    })
  })
  return uidPromise
}

/** Chỉ lắng nghe sau khi đã đăng nhập ẩn danh; trả về hàm huỷ dùng được ngay. */
function afterAuth(start: () => () => void) {
  let off = () => {}
  let alive = true
  void firebaseUid().then(() => alive && (off = start()))
  return () => {
    alive = false
    off()
  }
}

const clubRef = (code: string) => doc(db!, 'clubs', code)
const sessionRef = (code: string, id: string) => doc(db!, 'clubs', code, 'sessions', id)

const firebaseBackend: Backend = {
  uid: firebaseUid,
  async createClub(c) {
    const uid = await firebaseUid()
    const u = auth!.currentUser
    if (!u || u.isAnonymous) throw new Error('Cần đăng nhập Google để tạo nhóm.')
    const ownerName = u.displayName ?? u.email ?? ''
    for (let i = 0; i < 5; i++) {
      const code = sixDigits()
      const ok = await runTransaction(db!, async (tx) => {
        if ((await tx.get(clubRef(code))).exists()) return false
        tx.set(clubRef(code), { ...c, ownerName, createdBy: uid, admins: [uid], uids: [uid], updatedAt: Date.now() })
        return true
      })
      if (ok) return code
    }
    throw new Error('Không tạo được mã mời, thử lại nhé.')
  },
  async joinClub(code) {
    const uid = await firebaseUid()
    const snap = await getDoc(clubRef(code))
    if (!snap.exists()) return 'missing'
    if (!(snap.data().uids as string[]).includes(uid)) await updateDoc(clubRef(code), { uids: arrayUnion(uid) })
    return 'ok'
  },
  watchClub(code, cb) {
    return afterAuth(() =>
      onSnapshot(
        clubRef(code),
        (snap) => cb(snap.exists() ? { ...(snap.data() as Omit<Club, 'id'>), id: snap.id } : null),
        (e) => cb(null, errText(e)),
      ),
    )
  },
  async mutateClub(code, fn) {
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(clubRef(code))
      if (!snap.exists()) throw new Error('Nhóm không còn.')
      tx.set(clubRef(code), { ...strip(fn({ ...(snap.data() as Omit<Club, 'id'>), id: code })), updatedAt: Date.now() })
    })
  },
  watchSessions(code, cb) {
    return afterAuth(() =>
      onSnapshot(
        collection(db!, 'clubs', code, 'sessions'),
        (q) => cb(q.docs.map((d) => ({ ...(d.data() as Omit<Session, 'id'>), id: d.id }))),
        (e) => cb([], errText(e)),
      ),
    )
  },
  watchSession(code, id, cb) {
    return afterAuth(() =>
      onSnapshot(
        sessionRef(code, id),
        (snap) => cb(snap.exists() ? { ...(snap.data() as Omit<Session, 'id'>), id: snap.id } : null),
        (e) => cb(null, errText(e)),
      ),
    )
  },
  async createSession(code, s) {
    const uid = await firebaseUid()
    const id = newId()
    const creator = me()
    await setDoc(sessionRef(code, id), { ...s, club: code, createdBy: uid, ...(creator ? { creator } : {}), updatedAt: Date.now() })
    return id
  },
  async mutateSession(code, id, fn) {
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(sessionRef(code, id))
      if (!snap.exists()) throw new Error('Buổi chơi không còn.')
      tx.set(sessionRef(code, id), { ...strip(withCreator(fn({ ...(snap.data() as Omit<Session, 'id'>), id }), auth!.currentUser?.uid)), updatedAt: Date.now() })
    })
  },
  async deleteSession(code, id) {
    await deleteDoc(sessionRef(code, id))
  },
  async restoreSession(code, s) {
    const uid = await firebaseUid()
    const { creator: _c, ...rest } = strip(s)
    void _c
    const creator = me()
    await setDoc(sessionRef(code, s.id), { ...rest, club: code, createdBy: uid, ...(creator ? { creator } : {}), updatedAt: Date.now() })
  },
}

/* ---------- Trên máy này (không có Firebase) ---------- */

const KEY = 'bia.v2'
interface LocalData {
  clubs: Record<string, Club>
  sessions: Record<string, Session>
}
const listeners = new Set<() => void>()
const read = (): LocalData => {
  try {
    return { clubs: {}, sessions: {}, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { clubs: {}, sessions: {} }
  }
}
const write = (d: LocalData) => {
  localStorage.setItem(KEY, JSON.stringify(d))
  listeners.forEach((l) => l())
}
window.addEventListener('storage', (e) => e.key === KEY && listeners.forEach((l) => l()))
const listen = (run: () => void) => {
  listeners.add(run)
  run()
  return () => void listeners.delete(run)
}

const localBackend: Backend = {
  uid: async () => 'local',
  async createClub(c) {
    const d = read()
    let code = sixDigits()
    while (d.clubs[code]) code = sixDigits()
    d.clubs[code] = { ...c, ownerName: 'Bạn (thử trên máy)', id: code, createdBy: 'local', admins: ['local'], uids: ['local'], updatedAt: Date.now() }
    write(d)
    return code
  },
  async joinClub(code) {
    return read().clubs[code] ? 'ok' : 'missing'
  },
  watchClub: (code, cb) => listen(() => cb(read().clubs[code] ?? null)),
  async mutateClub(code, fn) {
    const d = read()
    if (!d.clubs[code]) throw new Error('Nhóm không còn.')
    d.clubs[code] = { ...fn(d.clubs[code]), id: code, updatedAt: Date.now() }
    write(d)
  },
  watchSessions: (code, cb) => listen(() => cb(Object.values(read().sessions).filter((s) => s.club === code))),
  watchSession: (code, id, cb) => listen(() => cb(read().sessions[`${code}/${id}`] ?? null)),
  async createSession(code, s) {
    const d = read()
    const id = newId()
    const creator = me()
    d.sessions[`${code}/${id}`] = { ...s, id, club: code, createdBy: 'local', ...(creator ? { creator } : {}), updatedAt: Date.now() }
    write(d)
    return id
  },
  async mutateSession(code, id, fn) {
    const d = read()
    const k = `${code}/${id}`
    if (!d.sessions[k]) throw new Error('Buổi chơi không còn.')
    d.sessions[k] = { ...withCreator(fn(d.sessions[k]), 'local'), id, club: code, updatedAt: Date.now() }
    write(d)
  },
  async deleteSession(code, id) {
    const d = read()
    delete d.sessions[`${code}/${id}`]
    write(d)
  },
  async restoreSession(code, s) {
    const d = read()
    const { creator: _c, ...rest } = s
    void _c
    const creator = me()
    d.sessions[`${code}/${s.id}`] = { ...rest, club: code, createdBy: 'local', ...(creator ? { creator } : {}), updatedAt: Date.now() }
    write(d)
  },
}

/* ---------- Đang lưu: khoá màn hình tới khi ghi xong ---------- */

let pending = 0
const savingListeners = new Set<() => void>()
const emitSaving = () => savingListeners.forEach((l) => l())
/** Chạy thử trên máy (npm run dev): đặt localStorage 'bia.delay' = số mili giây để giả lập mạng chậm. */
const devDelay = () => (import.meta.env.DEV ? new Promise((r) => setTimeout(r, Number(localStorage.getItem('bia.delay')) || 0)) : Promise.resolve())

/** Mọi lần ghi đi qua đây: đếm số lần ghi chưa xong để khoá màn hình (tránh bấm lặp khi mạng chậm). */
async function track<T>(work: () => Promise<T>): Promise<T> {
  pending++
  emitSaving()
  try {
    await devDelay()
    return await work()
  } finally {
    pending--
    emitSaving()
  }
}

export function useSaving() {
  return useSyncExternalStore(
    (l) => {
      savingListeners.add(l)
      return () => void savingListeners.delete(l)
    },
    () => pending > 0,
  )
}

const raw: Backend = firebaseEnabled ? firebaseBackend : localBackend
export const backend: Backend = {
  uid: () => raw.uid(),
  createClub: (c) => track(() => raw.createClub(c)),
  joinClub: (code) => track(() => raw.joinClub(code)),
  watchClub: (code, cb) => raw.watchClub(code, cb),
  mutateClub: (code, fn) => track(() => raw.mutateClub(code, fn)),
  watchSessions: (code, cb) => raw.watchSessions(code, cb),
  watchSession: (code, id, cb) => raw.watchSession(code, id, cb),
  createSession: (code, s) => track(() => raw.createSession(code, s)),
  mutateSession: (code, id, fn) => track(() => raw.mutateSession(code, id, fn)),
  deleteSession: (code, id) => track(() => raw.deleteSession(code, id)),
  restoreSession: (code, s) => track(() => raw.restoreSession(code, s)),
}

/* ---------- Hook ---------- */

export function useUid() {
  const [uid, setUid] = useState<string | null>(null)
  useEffect(() => void backend.uid().then(setUid), [])
  return uid
}

/** Vào nhóm bằng mã (tự thêm máy này vào nhóm) rồi theo dõi nhóm. */
export function useClub(code: string) {
  const [state, setState] = useState<{ club: Club | null; loading: boolean; error?: string }>({ club: null, loading: true })
  useEffect(() => {
    setState({ club: null, loading: true })
    let off = () => {}
    let alive = true
    void backend
      .joinClub(code)
      .then((r) => {
        if (!alive) return
        if (r === 'missing') return setState({ club: null, loading: false, error: 'missing' })
        off = backend.watchClub(code, (club, error) => {
          setState({ club, loading: false, error })
          if (club) remember(club.id, club.name)
        })
      })
      .catch((e: Error) => alive && setState({ club: null, loading: false, error: e.message }))
    return () => {
      alive = false
      off()
    }
  }, [code])
  return state
}

/** Các buổi của nhóm, mới nhất trước. Chỉ gọi sau khi useClub đã vào được nhóm. */
export function useSessions(code: string, ready: boolean) {
  const [state, setState] = useState<{ sessions: Session[]; loading: boolean; error?: string }>({ sessions: [], loading: true })
  useEffect(() => {
    if (!ready) return
    return backend.watchSessions(code, (list, error) =>
      setState({ sessions: list.sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt), loading: false, error }),
    )
  }, [code, ready])
  return state
}

export function useSession(code: string, id: string, ready: boolean) {
  const [state, setState] = useState<{ session: Session | null; loading: boolean; error?: string }>({ session: null, loading: true })
  useEffect(() => {
    if (!ready) return
    setState({ session: null, loading: true })
    return backend.watchSession(code, id, (session, error) => setState({ session, loading: false, error }))
  }, [code, id, ready])
  return state
}

export function updateSession(s: Session, fn: (s: Session) => Session) {
  return backend.mutateSession(s.club, s.id, fn)
}

export function updateGroup(s: Session, groupId: string, fn: (g: Group) => Group) {
  return updateSession(s, (x) => ({ ...x, groups: x.groups.map((g) => (g.id === groupId ? fn(g) : g)) }))
}

/* ---------- Nhóm đã vào (trên máy) ---------- */

const RECENT = 'bia.clubs'
export interface Recent {
  id: string
  name: string
}
export function recentClubs(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? '[]')
  } catch {
    return []
  }
}
export function remember(id: string, name: string) {
  const list = recentClubs().filter((r) => r.id !== id)
  list.unshift({ id, name })
  try {
    localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 12)))
  } catch {
    /* hết chỗ thì thôi */
  }
}
