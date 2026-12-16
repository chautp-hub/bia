import type { Club, Join, Session } from '../data/types'
import { formatMoney, openBalances, payStatus, type OpenBalance } from './bia'

/**
 * Thông báo đẩy: 8 loại biến động. File này chỉ tính "báo gì, cho ai" (không gửi), dùng chung cho
 * máy chủ (functions/) và test. Người nhận ghi bằng id thành viên; máy chủ đổi ra các máy đã bật thông báo
 * của tài khoản Google đã chọn "tôi là thành viên đó" trong nhóm.
 */
export type PushKind = 'newSession' | 'added' | 'ended' | 'paid' | 'accountant' | 'debt' | 'newMember' | 'rules'

export type PushPrefs = Record<PushKind, boolean>

/** Mặc định bật hết, trừ "Luật nhóm bị sửa" (ít quan trọng, dễ phiền). */
export const DEFAULT_PREFS: PushPrefs = { newSession: true, added: true, ended: true, paid: true, accountant: true, debt: true, newMember: true, rules: false }

/** Nhắc nợ mỗi ngày, vào các giờ người dùng chọn (giờ Việt Nam, giờ chẵn). Mặc định 9h, 12h, 15h. */
export const DEFAULT_DEBT_HOURS = [9, 12, 15]
/** Giờ được chọn: từ 6h sáng tới 22h tối. */
export const DEBT_HOUR_MIN = 6
export const DEBT_HOUR_MAX = 22
/** Nhắc tối đa mấy lần một ngày. */
export const MAX_DEBT_TIMES = 6

/** Giờ nhắc đã lưu, làm sạch: giờ chẵn trong khoảng cho phép, không trùng, tăng dần. Chưa lưu (hoặc hỏng) thì mặc định. */
export function debtHours(raw: unknown): number[] {
  if (!Array.isArray(raw)) return DEFAULT_DEBT_HOURS
  const ok = [...new Set(raw.filter((h): h is number => Number.isInteger(h) && h >= DEBT_HOUR_MIN && h <= DEBT_HOUR_MAX))].sort((a, b) => a - b).slice(0, MAX_DEBT_TIMES)
  return ok.length ? ok : DEFAULT_DEBT_HOURS
}

/** "9h, 12h và 15h" */
export function hoursText(hours: number[]): string {
  const t = hours.map((h) => `${h}h`)
  return t.length > 1 ? `${t.slice(0, -1).join(', ')} và ${t[t.length - 1]}` : (t[0] ?? '')
}
/** Chỉ nhắc khi buổi nợ lâu nhất đã kết thúc ít nhất chừng này ngày. */
export const DEBT_AFTER_DAYS = 1

export const PUSH_GROUPS: { title: string; items: { kind: PushKind; label: string; hint?: string }[] }[] = [
  {
    title: 'Buổi chơi',
    items: [
      { kind: 'newSession', label: 'Có buổi mới trong nhóm' },
      { kind: 'added', label: 'Mình được thêm vào buổi đang chơi' },
      { kind: 'ended', label: 'Buổi kết thúc: kết quả của mình' },
    ],
  },
  {
    title: 'Thanh toán',
    items: [
      { kind: 'paid', label: 'Được đánh dấu đã trả / được trả' },
      { kind: 'accountant', label: 'Mình được chọn làm kế toán buổi' },
      { kind: 'debt', label: 'Nhắc công nợ', hint: `Còn nợ hoặc còn khoản chưa được thanh toán quá ${DEBT_AFTER_DAYS} ngày` },
    ],
  },
  {
    title: 'Nhóm',
    items: [
      { kind: 'newMember', label: 'Thành viên mới vào nhóm', hint: 'chỉ chủ nhóm nhận' },
      { kind: 'rules', label: 'Luật nhóm bị sửa' },
    ],
  },
]

/** Người nhận một thông báo. */
export type PushTo =
  /** Đúng các thành viên này. */
  | { members: string[] }
  /** Mọi thành viên đã chọn tên, trừ các tài khoản này (người gây ra thay đổi). */
  | { all: true; exceptUids: string[] }
  /** Chủ nhóm (các tài khoản quản trị). */
  | { admins: true }

export interface Push {
  kind: PushKind
  to: PushTo
  title: string
  body: string
  /** Mở trang này khi bấm vào thông báo. */
  url: string
  /** Thông báo cùng tag thì cái sau thay cái trước trên máy. */
  tag: string
}

const sessionUrl = (s: Session, tab = '') => `/g/${s.club}/b/${s.id}${tab ? `/${tab}` : ''}`
const players = (s: Session) => s.groups[0]?.players ?? []
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Câu kết quả của một người sau buổi: lá, tiền quy đổi, tiền bàn. */
export function resultLine(s: Session, id: string): string {
  const p = payStatus(s)
  const la = p.balance[id] ?? 0
  const money = p.money[id] ?? 0
  const parts: string[] = []
  if (la > 0) parts.push(`Bạn được nhận ${la} lá${s.rate ? ` (${formatMoney(la * s.rate)})` : ''}`)
  else if (la < 0) parts.push(`Bạn phải trả ${-la} lá${s.rate ? ` (${formatMoney(-la * s.rate)})` : ''}`)
  if (money < 0) parts.push(`tiền bàn ${formatMoney(money)}`)
  else if (money > 0) parts.push(`được trả lại tiền bàn ${formatMoney(money)}`)
  if (!parts.length) return 'Bạn hoà, không phải trả gì.'
  const s0 = parts.join(' · ')
  return s0.charAt(0).toUpperCase() + s0.slice(1) + '.'
}

/** Quá chừng này người trong một buổi (khớp firestore.rules) thì là dữ liệu hỏng hoặc cố ý phá: máy chủ không báo. */
const MAX_SESSION_PEOPLE = 40
export const tooManyPeople = (s: Session) => new Set([...players(s).map((p) => p.id), ...Object.keys(payStatus(s).balance)]).size > MAX_SESSION_PEOPLE

/** Các thông báo khi một buổi chơi được tạo / sửa. `byUid` là tài khoản vừa ghi (nếu biết). */
export function sessionPushes(before: Session | null, after: Session | null, club: Pick<Club, 'name' | 'members'>): Push[] {
  if (!after) return []
  const name = (id: string) => club.members.find((m) => m.id === id)?.name ?? players(after).find((m) => m.id === id)?.name ?? 'Ai đó'
  const out: Push[] = []
  const head = `${club.name}: ${after.title}`

  // 1. Buổi mới.
  if (!before) {
    const who = after.creator?.name
    const place = after.place ? ` ở ${after.place}` : ''
    out.push({
      kind: 'newSession',
      to: { all: true, exceptUids: [after.createdBy] },
      title: `${club.name}: buổi mới`,
      body: `${who ? `${who} vừa tạo` : 'Vừa có'} "${after.title}"${place}.`,
      url: sessionUrl(after),
      tag: `new-${after.id}`,
    })
    return out
  }

  // 2. Được thêm vào buổi đang chơi.
  if (!after.ended) {
    const had = new Set(players(before).map((p) => p.id))
    const added = players(after)
      .map((p) => p.id)
      .filter((id) => !had.has(id))
    if (added.length)
      out.push({ kind: 'added', to: { members: added }, title: head, body: 'Bạn vừa được thêm vào buổi đang chơi.', url: sessionUrl(after), tag: `added-${after.id}` })
  }

  // 3. Buổi kết thúc: mỗi người một câu kết quả riêng.
  if (!before.ended && after.ended) {
    const p = payStatus(after)
    const ids = new Set([...players(after).map((x) => x.id), ...Object.keys(p.balance)])
    const acc = after.accountant ? ` Kế toán: ${name(after.accountant)}.` : ''
    for (const id of ids)
      out.push({
        kind: 'ended',
        to: { members: [id] },
        title: `${after.title} đã kết thúc`,
        body: `${resultLine(after, id)}${p.due.includes(id) ? acc : ''}`,
        url: sessionUrl(after, 'bang-la'),
        tag: `ended-${after.id}`,
      })
  }

  // 4. Đánh dấu đã trả / đã nhận.
  if (after.ended) {
    const was = new Set(before.paid ?? [])
    const p = payStatus(after)
    for (const id of after.paid ?? []) {
      if (was.has(id)) continue
      const got = (p.balance[id] ?? 0) > 0 || (p.money[id] ?? 0) > 0
      out.push({
        kind: 'paid',
        to: { members: [id] },
        title: got ? 'Đã ghi nhận bạn được trả' : 'Đã ghi nhận bạn đã trả',
        body: `${head} (${ddmm(after.date)}).`,
        url: sessionUrl(after, 'bang-la'),
        tag: `paid-${after.id}-${id}`,
      })
      if (after.accountant && after.accountant !== id)
        out.push({
          kind: 'paid',
          to: { members: [after.accountant] },
          title: `${name(id)} ${got ? 'đã được trả' : 'đã trả'}`,
          body: `${head} (${ddmm(after.date)}).`,
          url: sessionUrl(after, 'bang-la'),
          tag: `paid-${after.id}-${id}-acc`,
        })
    }
  }

  // 5. Được chọn làm kế toán.
  if (after.accountant && after.accountant !== (before.accountant ?? null))
    out.push({
      kind: 'accountant',
      to: { members: [after.accountant] },
      title: 'Bạn làm kế toán buổi',
      body: `${head}: bạn thu lá của người thua và trả cho người thắng.`,
      url: sessionUrl(after, 'bang-la'),
      tag: `acc-${after.id}`,
    })
  return out
}

/** 8. Luật nhóm bị sửa (luật mặc định của nhóm). Chỉ chủ nhóm sửa được nên không báo cho các tài khoản quản trị. */
export function rulesPush(before: Club | null, after: Club | null): Push | null {
  if (!before || !after) return null
  if (JSON.stringify(before.defaults ?? null) === JSON.stringify(after.defaults ?? null)) return null
  return { kind: 'rules', to: { all: true, exceptUids: after.admins }, title: `${after.name}: luật nhóm vừa đổi`, body: 'Chủ nhóm vừa sửa luật mặc định của nhóm. Buổi mới sẽ theo luật này.', url: `/g/${after.id}/luat`, tag: `rules-${after.id}` }
}

/** 7. Thành viên mới: một tài khoản vừa chọn "tôi là ai" (lần đầu, hoặc chọn lại). Báo cho chủ nhóm. */
export function joinPush(before: Join | null, after: Join | null, club: Pick<Club, 'id' | 'name' | 'members' | 'admins'>): Push | null {
  if (!after?.member || before?.member || after.removedAt) return null
  if (club.admins.includes(after.uid)) return null
  const m = club.members.find((x) => x.id === after.member)
  if (!m) return null
  const how = after.google ? `Google${after.gname ? ` · ${after.gname}` : ''}` : 'Không đăng nhập'
  return { kind: 'newMember', to: { admins: true }, title: 'Thành viên mới', body: `"${m.name}" vừa vào ${club.name} (${how} · ${after.device}).`, url: `/g/${club.id}/thanh-vien`, tag: `join-${club.id}-${after.uid}` }
}

/** 6. Công nợ của một thành viên trong một nhóm (số dư cộng dồn, âm hoặc dương), null nếu bằng 0 hoặc chưa đủ ngày. */
export function debtLine(sessions: Session[], member: string, today: string): OpenBalance | null {
  const d = openBalances(sessions, today).find((x) => x.id === member)
  return d && d.days >= DEBT_AFTER_DAYS ? d : null
}

/** Phần còn nợ và phần chưa được trả của một số dư, ví dụ ["111 lá", "50.000đ tiền bàn"]. */
function sides(d: OpenBalance) {
  const owe: string[] = []
  const get: string[] = []
  if (d.la < 0) owe.push(`${-d.la} lá`)
  if (d.la > 0) get.push(`${d.la} lá`)
  if (d.money < 0) owe.push(`${formatMoney(-d.money)} tiền bàn`)
  if (d.money > 0) get.push(`${formatMoney(d.money)} tiền bàn`)
  return { owe: owe.join(' + '), get: get.join(' + ') }
}

/** Gom nhắc công nợ của một người ở các nhóm thành một thông báo: người âm nhắc nợ, người dương nhắc khoản thu. */
export function debtPush(items: { club: Pick<Club, 'id' | 'name'>; debt: OpenBalance }[]): Omit<Push, 'to'> | null {
  if (!items.length) return null
  if (items.length === 1) {
    const { club, debt } = items[0]
    const { owe, get } = sides(debt)
    const when = `${debt.sessions} buổi (${debt.dates.map(ddmm).join(', ')})`
    const [title, body] =
      owe && get
        ? [`Nhắc công nợ: ${club.name}`, `Bạn còn nợ ${owe} và chưa được trả ${get}, ${when}.`]
        : owe
          ? [`Nhắc nợ: ${club.name}`, `Bạn còn nợ ${owe} chưa thanh toán, ${when}.`]
          : [`Khoản thu: ${club.name}`, `Bạn còn ${get} chưa được thanh toán, ${when}.`]
    return { kind: 'debt', title, body, url: `/g/${club.id}/thanh-toan`, tag: 'debt' }
  }
  const part = ({ club, debt }: (typeof items)[number]) => {
    const { owe, get } = sides(debt)
    return `${club.name}: ${[owe && `bạn nợ ${owe}`, get && `bạn chưa được trả ${get}`].filter(Boolean).join(', ')}`
  }
  return { kind: 'debt', title: 'Nhắc công nợ', body: `${items.map(part).join('; ')}.`, url: '/', tag: 'debt' }
}

