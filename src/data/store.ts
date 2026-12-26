import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, runTransaction, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { auth, db, firebaseEnabled } from '../lib/firebase'
import { currentAccount, isSuperAdmin, ownsClub, ownsSession, useAccount } from './account'
import { claimedOf, deviceLabel, whoOf } from '../lib/bia'
import { newInviteKey } from '../lib/invite'
import { markChosen } from './push'
import type { AppConfig, Club, EditLog, Group, Join, Player, Session } from './types'

/**
 * Tài khoản Google đang dùng, để ghi vào buổi là người tạo. Chưa đăng nhập hoặc không có email thì không ghi.
 * `who`: tên của máy này trong nhóm ("Tôi là ai"), có thì hiện tên đó thay cho tên Google.
 */
function me(who?: string): Session['creator'] {
  const a = currentAccount()
  return a?.google && a.email ? { name: who || a.name, email: a.email } : undefined
}

/** Buổi cũ chưa ghi người tạo: người tạo mở / sửa buổi thì điền luôn. */
function withCreator(s: Session, uid: string | undefined): Session {
  const c = !s.creator && s.createdBy === uid ? me() : undefined
  return c ? { ...s, creator: c } : s
}

/**
 * Nhóm chơi là gốc: `clubs/{mã nhóm 6 số}` giữ tên nhóm và danh sách thành viên; mỗi buổi chơi là một tài liệu
 * `clubs/{mã}/sessions/{id}` chứa các bàn và các ván. Ai có mã mời thì tự thêm mình vào `uids` của nhóm và từ đó
 * xem, thêm, ghi được mọi buổi của nhóm. Mọi thay đổi đi qua transaction nên hai máy cùng bấm không đè mất của nhau.
 */
export type NewClub = Pick<Club, 'name' | 'members'>
export type NewSession = Omit<Session, 'id' | 'club' | 'createdBy' | 'updatedAt'>

export interface Backend {
  uid(): Promise<string>
  createClub(c: NewClub): Promise<string>
  /** `locked`: nhóm có mã mời riêng mà máy này chưa vào. */
  joinClub(code: string): Promise<'ok' | 'missing' | 'blocked' | 'locked'>
  /** Vào nhóm bằng mã mời riêng; trả về mã nhóm, null nếu mã không dùng được. */
  joinByInvite(key: string): Promise<string | null>
  /** Chủ nhóm: mã mời riêng đang dùng. */
  watchInvite(code: string, cb: (key: string | null) => void): () => void
  /** Chủ nhóm tạo (hoặc đổi) mã mời riêng; mã cũ, kể cả mã nhóm 6 số, hết dùng để vào nhóm được. */
  newInvite(code: string): Promise<void>
  watchClub(code: string, cb: (c: Club | null, err?: string) => void): () => void
  /** Chủ nhóm hoặc Super Admin xoá nhóm: chỉ đánh dấu đã xoá, chờ Super Admin xoá hẳn hoặc khôi phục. */
  deleteClub(code: string): Promise<void>
  /** Super Admin: mọi nhóm, kể cả nhóm đã xoá. */
  listClubs(): Promise<Club[]>
  /** Super Admin khôi phục nhóm đã xoá. */
  restoreClub(code: string): Promise<void>
  /** Super Admin xoá hẳn nhóm cùng mọi buổi chơi, máy đã vào, mã mời. Không lấy lại được. */
  purgeClub(code: string): Promise<void>
  /** Cấu hình chung của app (theme Tết). */
  watchConfig(cb: (c: AppConfig) => void): () => void
  /** Super Admin sửa cấu hình chung. */
  setConfig(c: AppConfig): Promise<void>
  mutateClub(code: string, fn: (c: Club) => Club): Promise<void>
  watchSessions(code: string, cb: (s: Session[], err?: string) => void): () => void
  watchSession(code: string, id: string, cb: (s: Session | null, err?: string) => void): () => void
  /** `who`: tên người tạo trong nhóm ("Tôi là ai"), nếu đã chọn. */
  createSession(code: string, s: NewSession, who?: string): Promise<string>
  mutateSession(code: string, id: string, fn: (s: Session) => Session): Promise<void>
  deleteSession(code: string, id: string): Promise<void>
  /** Khôi phục một buổi từ file sao lưu, giữ mã buổi. Người khôi phục thành người tạo buổi (luật chỉ cho tạo buổi của mình). */
  restoreSession(code: string, s: Session): Promise<void>
  /** Ghi (hoặc cập nhật) thông tin máy này trong danh sách người đã vào nhóm: loại máy, Google, lần mở gần nhất. */
  touchJoin(code: string): Promise<void>
  watchMyJoin(code: string, cb: (j: Join | null) => void): () => void
  /** Chủ nhóm: mọi tài khoản đã vào nhóm. */
  watchJoins(code: string, cb: (list: Join[], err?: string) => void): () => void
  /** Máy này chọn "tôi là thành viên này"; truyền Player mới thì thêm người đó vào danh sách thành viên. Chỉ chọn được khi chưa chọn. */
  chooseMember(code: string, m: string | Player): Promise<void>
  /** Chủ nhóm đổi thành viên của một tài khoản (null: để người đó tự chọn lại). */
  setJoinMember(code: string, uid: string, member: string | null): Promise<void>
  /** Chủ nhóm xoá một tài khoản khỏi nhóm và chặn vào lại. */
  removeJoin(code: string, uid: string): Promise<void>
  unblockJoin(code: string, uid: string): Promise<void>
}

/** Thông tin máy này để ghi vào danh sách người đã vào nhóm. */
function myJoinInfo(): Pick<Join, 'google' | 'gname' | 'device'> {
  const a = currentAccount()
  const google = !!a?.google
  return { google, ...(google && a?.name ? { gname: a.name.slice(0, 100) } : {}), device: deviceLabel(navigator.userAgent) }
}
/** Đã ghi lần mở gần nhất trong vòng 10 phút thì thôi, đỡ ghi nhiều. */
const TOUCH_EVERY = 10 * 60 * 1000
const sameInfo = (j: Join, x: ReturnType<typeof myJoinInfo>) => j.google === x.google && (j.gname ?? '') === (x.gname ?? '') && j.device === x.device

const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000))
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const TAKEN = 'Tên này đã có máy khác chọn, nhờ chủ nhóm gán cho máy này nhé.'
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
const inviteRef = (key: string) => doc(db!, 'invites', key)
const keyRef = (code: string) => doc(db!, 'clubs', code, 'private', 'invite')
const denied = (e: unknown) => (e as { code?: string }).code === 'permission-denied'
const joinRef = (code: string, uid: string) => doc(db!, 'clubs', code, 'joins', uid)

/** Chủ nhóm: tính lại danh sách thành viên đã có người chọn sau khi đổi, xoá, bỏ chặn. */
async function recountClaimed(code: string) {
  const joins = (await getDocs(collection(db!, 'clubs', code, 'joins'))).docs.map((d) => d.data() as Join)
  await runTransaction(db!, async (tx) => {
    const snap = await tx.get(clubRef(code))
    if (!snap.exists()) return
    const c = snap.data() as Omit<Club, 'id'>
    tx.set(clubRef(code), { ...c, claimed: claimedOf(c.members, joins), updatedAt: Date.now() })
  })
}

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
        const key = newInviteKey()
        tx.set(clubRef(code), { ...c, ownerName, createdBy: uid, admins: [uid], uids: [uid], locked: true, updatedAt: Date.now() })
        tx.set(inviteRef(key), { club: code })
        tx.set(keyRef(code), { key })
        return true
      })
      if (ok) return code
    }
    throw new Error('Không tạo được mã nhóm, thử lại nhé.')
  },
  async joinClub(code) {
    const uid = await firebaseUid()
    const snap = await getDoc(clubRef(code)).catch((e) => {
      if (denied(e)) return null
      throw e
    })
    if (!snap) return 'locked'
    if (!snap.exists()) return 'missing'
    if (((snap.data().blocked as string[] | undefined) ?? []).includes(uid)) return 'blocked'
    // Super Admin xem mọi nhóm mà không tự thêm mình vào nhóm.
    if (!(snap.data().uids as string[]).includes(uid) && !isSuperAdmin(currentAccount())) await updateDoc(clubRef(code), { uids: arrayUnion(uid) })
    return 'ok'
  },
  async joinByInvite(key) {
    const uid = await firebaseUid()
    if (!/^[A-Z0-9]{10}$/.test(key)) return null
    const inv = await getDoc(inviteRef(key))
    if (!inv.exists()) return null
    const code = inv.data().club as string
    const r = await this.joinClub(code)
    if (r !== 'locked') return r === 'ok' ? code : null
    const b = writeBatch(db!)
    b.set(doc(db!, 'clubs', code, 'keys', uid), { key })
    b.update(clubRef(code), { uids: arrayUnion(uid) })
    try {
      await b.commit()
      return code
    } catch (e) {
      if (denied(e)) return null
      throw e
    }
  },
  watchInvite(code, cb) {
    return afterAuth(() =>
      onSnapshot(
        keyRef(code),
        (s) => cb((s.data()?.key as string | undefined) ?? null),
        () => cb(null),
      ),
    )
  },
  async newInvite(code) {
    await runTransaction(db!, async (tx) => {
      const old = (await tx.get(keyRef(code))).data()?.key as string | undefined
      const oldDoc = old ? await tx.get(inviteRef(old)) : null
      const key = newInviteKey()
      if (oldDoc?.exists()) tx.delete(oldDoc.ref)
      tx.set(inviteRef(key), { club: code })
      tx.set(keyRef(code), { key })
      tx.update(clubRef(code), { locked: true, updatedAt: Date.now() })
    })
  },
  async touchJoin(code) {
    const uid = await firebaseUid()
    const info = myJoinInfo()
    const snap = await getDoc(joinRef(code, uid))
    const now = Date.now()
    if (!snap.exists()) {
      await setDoc(joinRef(code, uid), { uid, ...info, joinedAt: now, seenAt: now, member: null })
      return
    }
    const j = snap.data() as Join
    if (sameInfo(j, info) && now - j.seenAt < TOUCH_EVERY) return
    await updateDoc(joinRef(code, uid), { ...info, ...(info.gname ? {} : { gname: deleteField() }), seenAt: now })
  },
  watchMyJoin(code, cb) {
    return afterAuth(() => {
      const uid = auth!.currentUser!.uid
      return onSnapshot(
        joinRef(code, uid),
        (snap) => cb(snap.exists() ? (snap.data() as Join) : null),
        () => cb(null),
      )
    })
  },
  watchJoins(code, cb) {
    return afterAuth(() =>
      onSnapshot(
        collection(db!, 'clubs', code, 'joins'),
        (q) => cb(q.docs.map((d) => d.data() as Join)),
        (e) => cb([], errText(e)),
      ),
    )
  },
  async chooseMember(code, m) {
    const uid = await firebaseUid()
    await runTransaction(db!, async (tx) => {
      const cs = await tx.get(clubRef(code))
      const js = await tx.get(joinRef(code, uid))
      if (!cs.exists()) throw new Error('Nhóm không còn.')
      if (!js.exists()) throw new Error('Chưa ghi được máy này vào nhóm, mở lại nhóm thử nhé.')
      if ((js.data() as Join).member) throw new Error('Máy này đã chọn rồi. Chọn nhầm thì nhờ chủ nhóm đổi lại.')
      const c = cs.data() as Omit<Club, 'id'>
      const id = typeof m === 'string' ? m : m.id
      if ((c.claimed ?? []).includes(id)) throw new Error(TAKEN)
      const members = typeof m === 'string' || c.members.some((x) => x.id === id) ? c.members : [...c.members, m]
      const claimed = [...(c.claimed ?? []), id]
      tx.set(clubRef(code), { ...c, members, claimed, updatedAt: Date.now() })
      tx.update(joinRef(code, uid), { member: id, seenAt: Date.now() })
    })
  },
  async setJoinMember(code, uid, member) {
    await updateDoc(joinRef(code, uid), { member })
    await recountClaimed(code)
  },
  async removeJoin(code, uid) {
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(clubRef(code))
      if (!snap.exists()) throw new Error('Nhóm không còn.')
      const c = snap.data() as Omit<Club, 'id'>
      if (c.admins.includes(uid)) throw new Error('Không xoá được chủ nhóm.')
      tx.set(clubRef(code), { ...c, uids: c.uids.filter((x) => x !== uid), blocked: [...new Set([...(c.blocked ?? []), uid])], updatedAt: Date.now() })
    })
    // Tài khoản cũ chưa có thông tin máy thì không có gì để đánh dấu.
    if ((await getDoc(joinRef(code, uid))).exists()) await updateDoc(joinRef(code, uid), { removedAt: Date.now() })
    await recountClaimed(code)
  },
  async unblockJoin(code, uid) {
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(clubRef(code))
      if (!snap.exists()) throw new Error('Nhóm không còn.')
      const c = snap.data() as Omit<Club, 'id'>
      tx.set(clubRef(code), { ...c, blocked: (c.blocked ?? []).filter((x) => x !== uid), updatedAt: Date.now() })
    })
    if ((await getDoc(joinRef(code, uid))).exists()) await updateDoc(joinRef(code, uid), { removedAt: deleteField() })
    await recountClaimed(code)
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
  async deleteClub(code) {
    const uid = await firebaseUid()
    await updateDoc(clubRef(code), { deletedAt: Date.now(), deletedBy: uid })
  },
  async listClubs() {
    await firebaseUid()
    return (await getDocs(collection(db!, 'clubs'))).docs.map((d) => ({ ...(d.data() as Omit<Club, 'id'>), id: d.id }))
  },
  async restoreClub(code) {
    await updateDoc(clubRef(code), { deletedAt: deleteField(), deletedBy: deleteField() })
  },
  async purgeClub(code) {
    // Xoá các tài liệu con trước (mỗi lần tối đa 400), rồi mã mời, cuối cùng là nhóm.
    for (const sub of ['sessions', 'joins', 'keys']) {
      const docs = (await getDocs(collection(db!, 'clubs', code, sub))).docs
      for (let i = 0; i < docs.length; i += 400) {
        const b = writeBatch(db!)
        docs.slice(i, i + 400).forEach((d) => b.delete(d.ref))
        await b.commit()
      }
    }
    const key = (await getDoc(keyRef(code))).data()?.key as string | undefined
    const b = writeBatch(db!)
    if (key) b.delete(inviteRef(key))
    b.delete(keyRef(code))
    b.delete(clubRef(code))
    await b.commit()
  },
  watchConfig(cb) {
    return onSnapshot(
      doc(db!, 'config', 'app'),
      (s) => cb((s.data() ?? {}) as AppConfig),
      () => cb({}),
    )
  },
  async setConfig(c) {
    await firebaseUid()
    await setDoc(doc(db!, 'config', 'app'), c)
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
  async createSession(code, s, who) {
    const uid = await firebaseUid()
    const id = newId()
    const creator = me(who)
    await setDoc(sessionRef(code, id), { ...s, who: whoOf(s), club: code, createdBy: uid, ...(creator ? { creator } : {}), updatedAt: Date.now() })
    return id
  },
  async mutateSession(code, id, fn) {
    await runTransaction(db!, async (tx) => {
      const snap = await tx.get(sessionRef(code, id))
      if (!snap.exists()) throw new Error('Buổi chơi không còn.')
      const next = strip(withCreator(fn({ ...(snap.data() as Omit<Session, 'id'>), id }), auth!.currentUser?.uid))
      tx.set(sessionRef(code, id), { ...next, who: whoOf(next), updatedAt: Date.now() })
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
    await setDoc(sessionRef(code, s.id), { ...rest, who: whoOf(rest), club: code, createdBy: uid, ...(creator ? { creator } : {}), updatedAt: Date.now() })
  },
}

/* ---------- Trên máy này (không có Firebase) ---------- */

const KEY = 'bia.v2'
interface LocalData {
  clubs: Record<string, Club>
  sessions: Record<string, Session>
  /** Người đã vào nhóm, khoá `mã/uid`. */
  joins?: Record<string, Join>
  /** Mã mời riêng của từng nhóm, khoá là mã nhóm. */
  invites?: Record<string, string>
  config?: AppConfig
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

function localRecount(d: LocalData, code: string) {
  const c = d.clubs[code]
  const joins = Object.entries(d.joins ?? {}).filter(([k]) => k.startsWith(code + '/')).map(([, j]) => j)
  if (c) d.clubs[code] = { ...c, claimed: claimedOf(c.members, joins) }
}

const localBackend: Backend = {
  uid: async () => 'local',
  async createClub(c) {
    const d = read()
    let code = sixDigits()
    while (d.clubs[code]) code = sixDigits()
    d.clubs[code] = { ...c, ownerName: 'Bạn (thử trên máy)', id: code, createdBy: 'local', admins: ['local'], uids: ['local'], locked: true, updatedAt: Date.now() }
    d.invites = { ...d.invites, [code]: newInviteKey() }
    write(d)
    return code
  },
  async joinClub(code) {
    const c = read().clubs[code]
    return !c || c.deletedAt ? 'missing' : c.locked && !c.uids.includes('local') ? 'locked' : (c.blocked ?? []).includes('local') ? 'blocked' : 'ok'
  },
  async joinByInvite(key) {
    const d = read()
    const code = Object.keys(d.invites ?? {}).find((k) => d.invites![k] === key)
    const c = code ? d.clubs[code] : undefined
    if (!code || !c || (c.blocked ?? []).includes('local')) return null
    d.clubs[code] = { ...c, uids: [...new Set([...c.uids, 'local'])] }
    write(d)
    return code
  },
  watchInvite: (code, cb) => listen(() => cb(read().invites?.[code] ?? null)),
  async deleteClub(code) {
    const d = read()
    d.clubs[code] = { ...d.clubs[code], deletedAt: Date.now(), deletedBy: 'local' }
    write(d)
  },
  async listClubs() {
    return Object.values(read().clubs)
  },
  async restoreClub(code) {
    const d = read()
    const { deletedAt: _a, deletedBy: _b, ...c } = d.clubs[code]
    void _a
    void _b
    d.clubs[code] = c
    write(d)
  },
  async purgeClub(code) {
    const d = read()
    delete d.clubs[code]
    for (const k of Object.keys(d.sessions)) if (k.startsWith(code + '/')) delete d.sessions[k]
    for (const k of Object.keys(d.joins ?? {})) if (k.startsWith(code + '/')) delete d.joins![k]
    if (d.invites) delete d.invites[code]
    write(d)
  },
  watchConfig: (cb) => listen(() => cb(read().config ?? {})),
  async setConfig(c) {
    const d = read()
    d.config = c
    write(d)
  },
  async newInvite(code) {
    const d = read()
    d.invites = { ...d.invites, [code]: newInviteKey() }
    d.clubs[code] = { ...d.clubs[code], locked: true, updatedAt: Date.now() }
    write(d)
  },
  async touchJoin(code) {
    const d = read()
    const k = `${code}/local`
    const info = myJoinInfo()
    const j = d.joins?.[k]
    const now = Date.now()
    if (j && sameInfo(j, info) && now - j.seenAt < TOUCH_EVERY) return
    const { gname: _g, ...rest } = j ?? { uid: 'local', joinedAt: now, member: null }
    void _g
    d.joins = { ...d.joins, [k]: { ...(rest as Join), ...info, seenAt: now } }
    write(d)
  },
  watchMyJoin: (code, cb) => listen(() => cb(read().joins?.[`${code}/local`] ?? null)),
  watchJoins: (code, cb) => listen(() => cb(Object.entries(read().joins ?? {}).filter(([k]) => k.startsWith(code + '/')).map(([, j]) => j))),
  async chooseMember(code, m) {
    const d = read()
    const c = d.clubs[code]
    const j = d.joins?.[`${code}/local`]
    if (!c || !j) throw new Error('Nhóm không còn.')
    if (j.member) throw new Error('Máy này đã chọn rồi. Chọn nhầm thì nhờ chủ nhóm đổi lại.')
    const id = typeof m === 'string' ? m : m.id
    if ((c.claimed ?? []).includes(id)) throw new Error(TAKEN)
    const members = typeof m === 'string' || c.members.some((x) => x.id === id) ? c.members : [...c.members, m]
    d.clubs[code] = { ...c, members, claimed: [...new Set([...(c.claimed ?? []), id])], updatedAt: Date.now() }
    d.joins![`${code}/local`] = { ...j, member: id, seenAt: Date.now() }
    write(d)
  },
  async setJoinMember(code, uid, member) {
    const d = read()
    const k = `${code}/${uid}`
    if (!d.joins?.[k]) return
    d.joins[k] = { ...d.joins[k], member }
    localRecount(d, code)
    write(d)
  },
  async removeJoin(code, uid) {
    const d = read()
    const c = d.clubs[code]
    if (!c) throw new Error('Nhóm không còn.')
    if (c.admins.includes(uid)) throw new Error('Không xoá được chủ nhóm.')
    d.clubs[code] = { ...c, uids: c.uids.filter((x) => x !== uid), blocked: [...new Set([...(c.blocked ?? []), uid])], updatedAt: Date.now() }
    const k = `${code}/${uid}`
    if (d.joins?.[k]) d.joins[k] = { ...d.joins[k], removedAt: Date.now() }
    localRecount(d, code)
    write(d)
  },
  async unblockJoin(code, uid) {
    const d = read()
    const c = d.clubs[code]
    if (!c) throw new Error('Nhóm không còn.')
    d.clubs[code] = { ...c, blocked: (c.blocked ?? []).filter((x) => x !== uid), updatedAt: Date.now() }
    const k = `${code}/${uid}`
    if (d.joins?.[k]) {
      const { removedAt: _r, ...rest } = d.joins[k]
      void _r
      d.joins[k] = rest
    }
    localRecount(d, code)
    write(d)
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
  async createSession(code, s, who) {
    const d = read()
    const id = newId()
    const creator = me(who)
    d.sessions[`${code}/${id}`] = { ...s, who: whoOf(s), id, club: code, createdBy: 'local', ...(creator ? { creator } : {}), updatedAt: Date.now() }
    write(d)
    return id
  },
  async mutateSession(code, id, fn) {
    const d = read()
    const k = `${code}/${id}`
    if (!d.sessions[k]) throw new Error('Buổi chơi không còn.')
    const next = withCreator(fn(d.sessions[k]), 'local')
    d.sessions[k] = { ...next, who: whoOf(next), id, club: code, updatedAt: Date.now() }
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
    d.sessions[`${code}/${s.id}`] = { ...rest, who: whoOf(rest), club: code, createdBy: 'local', ...(creator ? { creator } : {}), updatedAt: Date.now() }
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
  joinByInvite: (key) => track(() => raw.joinByInvite(key)),
  watchInvite: (code, cb) => raw.watchInvite(code, cb),
  newInvite: (code) => track(() => raw.newInvite(code)),
  watchClub: (code, cb) => raw.watchClub(code, cb),
  deleteClub: (code) => track(() => raw.deleteClub(code)),
  listClubs: () => raw.listClubs(),
  restoreClub: (code) => track(() => raw.restoreClub(code)),
  purgeClub: (code) => track(() => raw.purgeClub(code)),
  watchConfig: (cb) => raw.watchConfig(cb),
  setConfig: (c) => track(() => raw.setConfig(c)),
  mutateClub: (code, fn) => track(() => raw.mutateClub(code, fn)),
  watchSessions: (code, cb) => raw.watchSessions(code, cb),
  watchSession: (code, id, cb) => raw.watchSession(code, id, cb),
  createSession: (code, s, who) => track(() => raw.createSession(code, s, who)),
  mutateSession: (code, id, fn) => track(() => raw.mutateSession(code, id, fn)),
  deleteSession: (code, id) => track(() => raw.deleteSession(code, id)),
  restoreSession: (code, s) => track(() => raw.restoreSession(code, s)),
  // Ghi ngầm khi mở nhóm: không khoá màn hình.
  touchJoin: (code) => raw.touchJoin(code),
  watchMyJoin: (code, cb) => raw.watchMyJoin(code, cb),
  watchJoins: (code, cb) => raw.watchJoins(code, cb),
  chooseMember: (code, m) => track(() => raw.chooseMember(code, m)),
  setJoinMember: (code, uid, m) => track(() => raw.setJoinMember(code, uid, m)),
  removeJoin: (code, uid) => track(() => raw.removeJoin(code, uid)),
  unblockJoin: (code, uid) => track(() => raw.unblockJoin(code, uid)),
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
        if (r !== 'ok') return setState({ club: null, loading: false, error: r })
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

/** Mã mời để chủ nhóm gửi đi: mã mời riêng, hoặc mã nhóm nếu là nhóm cũ chưa tạo mã riêng. Người khác: null. */
export function useInvite(club: Club | null, isAdmin: boolean): string | null {
  const [key, setKey] = useState<string | null>(null)
  const id = club?.id
  const watch = isAdmin && !!club?.locked
  useEffect(() => {
    if (!watch || !id) return
    return backend.watchInvite(id, setKey)
  }, [id, watch])
  if (!club || !isAdmin) return null
  return club.locked ? key : club.id
}

/** Thông tin máy này trong nhóm (đã chọn là ai chưa). `loaded` false khi chưa đọc xong. */
export function useMyJoin(code: string, ready: boolean) {
  const [state, setState] = useState<{ join: Join | null; loaded: boolean }>({ join: null, loaded: false })
  useEffect(() => {
    if (!ready) return
    // Ghi máy này vào danh sách người đã vào nhóm (lỗi thì bỏ qua: chỉ là thông tin thêm).
    void backend.touchJoin(code).catch(() => {})
    return backend.watchMyJoin(code, (join) => {
      setState({ join, loaded: true })
      if (join?.member && !join.removedAt) markChosen()
    })
  }, [code, ready])
  return state
}

/** Chủ nhóm: mọi tài khoản đã vào nhóm. */
export function useJoins(code: string, enabled: boolean) {
  const [state, setState] = useState<{ joins: Join[]; error?: string }>({ joins: [] })
  useEffect(() => {
    if (!enabled) return
    return backend.watchJoins(code, (joins, error) => setState({ joins, error }))
  }, [code, enabled])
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

/**
 * Máy này có được chơi buổi `s` không: ghi ván (Live và giấy), thêm bớt người, tiền bàn, kế toán, thanh toán, kết thúc buổi.
 * Người tạo buổi luôn được. Người khác phải đăng nhập Google, đã chọn "Tôi là ai" và đang có trong buổi (khớp firestore.rules).
 * Sửa luật buổi và xoá buổi vẫn chỉ người tạo (`useOwnsSession`).
 */
export function useCanPlay(s: Session): boolean {
  const acc = useAccount()
  return canPlay(acc, s, useMyMember(s.club, !ownsSession(acc, s)))
}

/** Xem `useCanPlay`; `member` là lựa chọn "Tôi là ai" của máy này trong nhóm (`useMyMember`). */
export function canPlay(acc: ReturnType<typeof currentAccount>, s: Session, member: string | null): boolean {
  return ownsSession(acc, s) || (!!acc?.google && !!member && (s.who ?? []).includes(member))
}

/** Ai đang sửa trên máy này, để ghi vào log: tên thành viên đã chọn "Tôi là ai" (không có thì tên tài khoản), có phải chủ nhóm không. */
export function useEditor(club: Club): Pick<EditLog, 'uid' | 'who' | 'gname' | 'boss'> | null {
  const acc = useAccount()
  const boss = ownsClub(acc, club)
  const member = useMyMember(club.id)
  if (!acc) return null
  const name = club.members.find((m) => m.id === member)?.name
  const gname = acc.google && acc.name ? acc.name : ''
  // Không ghi trường rỗng (Firestore không nhận undefined).
  return { uid: acc.uid, who: name || gname || 'Không rõ tên', ...(gname ? { gname } : {}), ...(boss ? { boss: true } : {}) }
}

/** Lựa chọn "Tôi là ai" của tài khoản Google trên máy này trong nhóm `code` (null nếu chưa chọn, bị xoá, hay không đăng nhập Google). */
export function useMyMember(code: string, need = true): string | null {
  const google = !!useAccount()?.google
  const [member, setMember] = useState<string | null>(null)
  useEffect(() => {
    if (!need || !google) return
    return backend.watchMyJoin(code, (j) => setMember(j && !j.removedAt ? j.member : null))
  }, [code, need, google])
  return need && google ? member : null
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
/** Bỏ nhóm khỏi danh sách nhóm đã vào trên máy này (ví dụ vừa xoá nhóm). */
export function forget(id: string) {
  try {
    localStorage.setItem(RECENT, JSON.stringify(recentClubs().filter((r) => r.id !== id)))
  } catch {
    /* không lưu được thì thôi */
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
