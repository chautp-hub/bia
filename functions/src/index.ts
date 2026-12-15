/**
 * Máy chủ thông báo đẩy của Sổ tay Bi-a (Cloud Functions, cùng project Firebase).
 *
 * - Theo dõi thay đổi trên Firestore: buổi chơi, nhóm, người vào nhóm → tính "báo gì, cho ai" bằng
 *   ../../src/lib/notify.ts (dùng chung với app, có test) → gửi qua Firebase Cloud Messaging (miễn phí).
 * - Mỗi giờ chẵn từ 6h tới 22h (giờ Việt Nam): nhắc nợ ai đã chọn giờ đó (mặc định 9h, 12h, 15h).
 * - Hàm "guiThu": người dùng bấm "Gửi thử" để kiểm tra máy mình nhận được chưa.
 *
 * Người nhận: tài khoản Google đã bật thông báo (users/{uid}/devices) và đã chọn "tôi là thành viên nào"
 * trong nhóm (clubs/{mã}/joins/{uid}.member). Mỗi loại thông báo có công tắc riêng (users/{uid}.prefs).
 *
 * Chặn chi phí: không giữ máy chủ chạy thường trực (minInstances 0), tối đa 3 máy chạy cùng lúc.
 */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { logger } from 'firebase-functions'
import { setGlobalOptions } from 'firebase-functions/v2'
import { onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import type { Club, Join, Session } from '../../src/data/types'
import { DEFAULT_PREFS, DEBT_HOUR_MAX, DEBT_HOUR_MIN, debtHours, debtLine, debtPush, joinPush, rulesPush, sessionPushes, type Push, type PushKind, type PushPrefs } from '../../src/lib/notify'

// Cùng vùng với Firestore (Singapore).
setGlobalOptions({ region: 'asia-southeast1', maxInstances: 3, memory: '256MiB' })
initializeApp()
const db = getFirestore()

interface PushUser {
  prefs?: Partial<PushPrefs>
  /** Giờ nhắc nợ trong ngày (giờ Việt Nam). Chưa có thì mặc định 9h, 12h, 15h. */
  debtHours?: number[]
}
interface Device {
  token: string
  device: string
  at: number
}

const clubOf = async (code: string) => {
  const s = await db.doc(`clubs/${code}`).get()
  return s.exists ? ({ ...(s.data() as Omit<Club, 'id'>), id: code } as Club) : null
}

/** Đổi người nhận (id thành viên / cả nhóm / chủ nhóm) ra các tài khoản (uid). */
async function uidsFor(club: Club, push: Push, exceptUids: string[] = []): Promise<string[]> {
  const to = push.to
  let uids: string[]
  if ('admins' in to) uids = club.admins
  else {
    const joins = (await db.collection(`clubs/${club.id}/joins`).get()).docs
      .map((d) => d.data() as Join)
      .filter((j) => j.member && !j.removedAt && club.uids.includes(j.uid) && !(club.blocked ?? []).includes(j.uid))
    if ('members' in to) uids = joins.filter((j) => to.members.includes(j.member!)).map((j) => j.uid)
    else uids = joins.filter((j) => !to.exceptUids.includes(j.uid)).map((j) => j.uid)
  }
  return [...new Set(uids)].filter((u) => !exceptUids.includes(u))
}

/** Gửi tới mọi máy đã bật thông báo của các tài khoản này (bỏ người đã tắt loại thông báo này). */
async function sendTo(uids: string[], push: Omit<Push, 'to'>, check: PushKind | null = push.kind): Promise<number> {
  let sent = 0
  // Một tài khoản gửi lỗi (vd. quá 500 máy nhận) không được chặn các tài khoản còn lại.
  for (const uid of uids) {
    try {
      // Chưa có tài liệu cài đặt (app chưa kịp ghi) thì dùng công tắc mặc định.
      const user = await db.doc(`users/${uid}`).get()
      const prefs = { ...DEFAULT_PREFS, ...((user.data() as PushUser | undefined)?.prefs ?? {}) }
      if (check && !prefs[check]) continue
      const devs = (await db.collection(`users/${uid}/devices`).get()).docs
      const tokens = devs.map((d) => (d.data() as Device).token).filter(Boolean)
      if (!tokens.length) continue
      const res = await getMessaging().sendEachForMulticast({
        tokens,
        data: { title: push.title, body: push.body, url: push.url, tag: push.tag },
        webpush: { headers: { Urgency: 'high', TTL: String(3 * 24 * 3600) } },
      })
      sent += res.successCount
      // Máy đã gỡ app / tắt thông báo: xoá để lần sau không gửi nữa.
      await Promise.all(
        res.responses.map((r, i) => {
          const code = r.error?.code ?? ''
          if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') return devs[i].ref.delete()
          if (r.error) logger.warn('Gửi lỗi', { uid, code })
          return null
        }),
      )
    } catch (e) {
      logger.error('Gửi lỗi', { uid, e })
    }
  }
  return sent
}

async function deliver(club: Club, pushes: Push[], exceptUids: string[] = []) {
  for (const p of pushes) {
    const uids = await uidsFor(club, p, exceptUids)
    if (uids.length) await sendTo(uids, p)
  }
}

/** 1–5: buổi chơi được tạo / sửa. Người vừa ghi (người tạo buổi) không nhận thông báo về việc mình làm. */
export const baoBuoiChoi = onDocumentWritten('clubs/{code}/sessions/{id}', async (e) => {
  const before = e.data?.before.exists ? ({ ...(e.data.before.data() as Session), id: e.params.id } as Session) : null
  const after = e.data?.after.exists ? ({ ...(e.data.after.data() as Session), id: e.params.id } as Session) : null
  if (!after) return
  const club = await clubOf(e.params.code)
  if (!club) return
  const pushes = sessionPushes(before, after, club)
  if (pushes.length) await deliver(club, pushes, [after.createdBy])
})

/** 8: luật nhóm bị sửa. */
export const baoLuatNhom = onDocumentUpdated('clubs/{code}', async (e) => {
  const before = e.data?.before.exists ? ({ ...(e.data.before.data() as Club), id: e.params.code } as Club) : null
  const after = e.data?.after.exists ? ({ ...(e.data.after.data() as Club), id: e.params.code } as Club) : null
  const p = rulesPush(before, after)
  if (p && after) await deliver(after, [p])
})

/** 7: thành viên mới (một tài khoản vừa chọn "tôi là ai"). */
export const baoThanhVienMoi = onDocumentWritten('clubs/{code}/joins/{uid}', async (e) => {
  const before = e.data?.before.exists ? (e.data.before.data() as Join) : null
  const after = e.data?.after.exists ? (e.data.after.data() as Join) : null
  if (!after?.member || before?.member) return
  const club = await clubOf(e.params.code)
  if (!club) return
  const p = joinPush(before, after, club)
  if (p) await deliver(club, [p])
})

const todayVN = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

/** 6: nhắc nợ mỗi ngày, chạy mỗi giờ chẵn từ 6h tới 22h; mỗi người chỉ nhận vào các giờ mình đã chọn. */
export const nhacNo = onSchedule({ schedule: `0 ${DEBT_HOUR_MIN}-${DEBT_HOUR_MAX} * * *`, timeZone: 'Asia/Ho_Chi_Minh' }, async () => {
  const today = todayVN()
  const hour = new Date(Date.now() + 7 * 3600 * 1000).getUTCHours()
  // Người đã bật thông báo trên ít nhất một máy (đọc từ các máy nhận, kể cả khi chưa có tài liệu cài đặt).
  const owners = [...new Set((await db.collectionGroup('devices').get()).docs.map((d) => d.ref.parent.parent!.id))]
  const users: string[] = []
  for (const uid of owners) {
    const u = ((await db.doc(`users/${uid}`).get()).data() ?? {}) as PushUser
    if ({ ...DEFAULT_PREFS, ...(u.prefs ?? {}) }.debt && debtHours(u.debtHours).includes(hour)) users.push(uid)
  }
  if (!users.length) return
  const want = new Set(users)
  const items = new Map<string, Parameters<typeof debtPush>[0]>()
  for (const c of (await db.collection('clubs').get()).docs) {
    const club = { ...(c.data() as Omit<Club, 'id'>), id: c.id } as Club
    if (!club.uids.some((u) => want.has(u))) continue
    const joins = (await db.collection(`clubs/${c.id}/joins`).get()).docs.map((d) => d.data() as Join).filter((j) => want.has(j.uid) && j.member && !j.removedAt && club.uids.includes(j.uid))
    if (!joins.length) continue
    const sessions = (await db.collection(`clubs/${c.id}/sessions`).get()).docs.map((d) => ({ ...(d.data() as Session), id: d.id }) as Session)
    // Nhóm có buổi hỏng dữ liệu (luật Firestore không kiểm tra được bên trong bàn chơi): bỏ qua, các nhóm khác vẫn nhắc.
    try {
      for (const j of joins) {
        const debt = debtLine(sessions, j.member!, today)
        if (debt) items.set(j.uid, [...(items.get(j.uid) ?? []), { club, debt }])
      }
    } catch (e) {
      logger.error('Bỏ qua nhóm lỗi', { club: c.id, e })
    }
  }
  for (const [uid, list] of items) {
    const p = debtPush(list)
    if (!p) continue
    await sendTo([uid], p)
  }
  logger.info('Nhắc nợ', { hour, users: users.length, sent: items.size })
})

/** "Gửi thử" trên trang Thông báo: gửi một thông báo tới mọi máy đã bật của chính người bấm. */
export const guiThu = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Cần đăng nhập.')
  const n = await sendTo([uid], { kind: 'newSession', title: 'Sổ tay Bi-a', body: 'Thông báo thử: máy này đã nhận được thông báo.', url: '/thong-bao', tag: 'test' }, null)
  return { sent: n }
})
