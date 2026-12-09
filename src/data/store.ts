import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { arrayUnion, doc, getDoc, onSnapshot, runTransaction, updateDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { auth, db, firebaseEnabled } from '../lib/firebase'
import type { Group, Session } from './types'

/**
 * Một buổi chơi là một tài liệu `sessions/{mã mời}` chứa cả nhóm và các ván: dữ liệu một buổi chỉ vài KB,
 * đọc một lần là đủ vẽ mọi màn. Mọi thay đổi đi qua `mutate(fn)`: Firestore chạy trong transaction nên
 * hai máy cùng bấm không đè mất của nhau.
 */
export interface Backend {
  uid(): Promise<string>
  watch(id: string, cb: (s: Session | null, err?: string) => void): () => void
  create(s: Omit<Session, 'id' | 'createdBy' | 'members' | 'updatedAt'>): Promise<string>
  mutate(id: string, fn: (s: Session) => Session): Promise<void>
  join(id: string): Promise<'ok' | 'missing'>
}

const code = () => String(Math.floor(100000 + Math.random() * 900000))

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

const firebaseBackend: Backend = {
  uid: firebaseUid,
  watch(id, cb) {
    let off = () => {}
    let alive = true
    void firebaseUid().then(() => {
      if (!alive) return
      off = onSnapshot(
        doc(db!, 'sessions', id),
        (snap) => cb(snap.exists() ? ({ ...(snap.data() as Omit<Session, 'id'>), id: snap.id }) : null),
        (e) => cb(null, e.code === 'permission-denied' ? 'denied' : e.message),
      )
    })
    return () => {
      alive = false
      off()
    }
  },
  async create(s) {
    const uid = await firebaseUid()
    for (let i = 0; i < 5; i++) {
      const id = code()
      const ref = doc(db!, 'sessions', id)
      const ok = await runTransaction(db!, async (tx) => {
        if ((await tx.get(ref)).exists()) return false
        tx.set(ref, { ...s, createdBy: uid, members: [uid], updatedAt: Date.now() })
        return true
      })
      if (ok) return id
    }
    throw new Error('Không tạo được mã mời, thử lại nhé.')
  },
  async mutate(id, fn) {
    const ref = doc(db!, 'sessions', id)
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(ref)
      if (!snap.exists()) throw new Error('Buổi chơi không còn.')
      const { id: _drop, ...next } = fn({ ...(snap.data() as Omit<Session, 'id'>), id })
      void _drop
      tx.set(ref, { ...next, updatedAt: Date.now() })
    })
  },
  async join(id) {
    const uid = await firebaseUid()
    const ref = doc(db!, 'sessions', id)
    const snap = await getDoc(ref)
    if (!snap.exists()) return 'missing'
    if (!(snap.data().members as string[]).includes(uid)) await updateDoc(ref, { members: arrayUnion(uid) })
    return 'ok'
  },
}

/* ---------- Trên máy này (không có Firebase) ---------- */

const KEY = 'bia.sessions'
const listeners = new Set<() => void>()
const readAll = (): Record<string, Session> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}
const writeAll = (all: Record<string, Session>) => {
  localStorage.setItem(KEY, JSON.stringify(all))
  listeners.forEach((l) => l())
}
window.addEventListener('storage', (e) => e.key === KEY && listeners.forEach((l) => l()))

const localBackend: Backend = {
  uid: async () => 'local',
  watch(id, cb) {
    const run = () => cb(readAll()[id] ?? null)
    listeners.add(run)
    run()
    return () => listeners.delete(run)
  },
  async create(s) {
    const all = readAll()
    let id = code()
    while (all[id]) id = code()
    all[id] = { ...s, id, createdBy: 'local', members: ['local'], updatedAt: Date.now() }
    writeAll(all)
    return id
  },
  async mutate(id, fn) {
    const all = readAll()
    if (!all[id]) throw new Error('Buổi chơi không còn.')
    all[id] = { ...fn(all[id]), id, updatedAt: Date.now() }
    writeAll(all)
  },
  async join(id) {
    return readAll()[id] ? 'ok' : 'missing'
  },
}

export const backend: Backend = firebaseEnabled ? firebaseBackend : localBackend

/* ---------- Hook ---------- */

export function useSession(id: string) {
  const [state, setState] = useState<{ session: Session | null; loading: boolean; error?: string }>({ session: null, loading: true })
  useEffect(() => {
    setState({ session: null, loading: true })
    let off = () => {}
    let alive = true
    void backend
      .join(id)
      .then((r) => {
        if (!alive) return
        if (r === 'missing') return setState({ session: null, loading: false, error: 'missing' })
        remember(id)
        off = backend.watch(id, (session, error) => setState({ session, loading: false, error }))
      })
      .catch((e: Error) => alive && setState({ session: null, loading: false, error: e.message }))
    return () => {
      alive = false
      off()
    }
  }, [id])
  return state
}

export function updateGroup(sessionId: string, groupId: string, fn: (g: Group) => Group) {
  return backend.mutate(sessionId, (s) => ({ ...s, groups: s.groups.map((g) => (g.id === groupId ? fn(g) : g)) }))
}

/* ---------- Buổi gần đây (trên máy) ---------- */

const RECENT = 'bia.recent'
export interface Recent {
  id: string
  title: string
  date: string
}
export function recentSessions(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? '[]')
  } catch {
    return []
  }
}
function remember(id: string, title?: string, date?: string) {
  const list = recentSessions().filter((r) => r.id !== id)
  const old = recentSessions().find((r) => r.id === id)
  list.unshift({ id, title: title ?? old?.title ?? `Buổi ${id}`, date: date ?? old?.date ?? '' })
  try {
    localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 12)))
  } catch {
    /* hết chỗ thì thôi */
  }
}
export { remember }
