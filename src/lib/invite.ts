/**
 * Mã mời vào nhóm. Nhóm đã có mã mời riêng (`Club.locked`) dùng mã 10 ký tự, chỉ chủ nhóm xem và đổi được;
 * nhóm cũ chưa tạo mã riêng thì mã mời là chính mã nhóm 6 số.
 */

/** Bỏ I, O, 0, 1 cho khỏi đọc nhầm. Đúng 32 ký tự nên lấy ngẫu nhiên không lệch. Khớp firestore.rules. */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const INVITE_LEN = 10

export const newInviteKey = () => Array.from(crypto.getRandomValues(new Uint8Array(INVITE_LEN)), (b) => ABC[b % ABC.length]).join('')

/** Người dùng gõ mã: trả về đường dẫn để vào nhóm, null nếu chưa đúng dạng. Bỏ qua dấu cách, gạch nối, chữ thường. */
export function invitePath(text: string): string | null {
  const t = text.replace(/[\s-]/g, '').toUpperCase()
  if (/^\d{6}$/.test(t)) return `/g/${t}`
  if (t.length === INVITE_LEN && [...t].every((c) => ABC.includes(c))) return `/moi/${t}`
  return null
}

/**
 * Link mời người dùng dán vào app đã cài (app trên màn hình chính iPhone không mở được link từ tin nhắn):
 * trả về đường dẫn vào nhóm, null nếu không phải link mời. Chỉ nhận link (`/moi/{mã}` hoặc `/g/{mã nhóm}`), không nhận mã gõ tay.
 */
export function linkPath(text: string): string | null {
  const m = /\/(moi\/[A-Za-z0-9]+|g\/\d+)\b/.exec(text)
  return m ? invitePath(m[1].slice(m[1].indexOf('/') + 1)) : null
}

/** Mã hiện cho người đọc: ABCDE-FGHJK; mã 6 số để nguyên. */
export const inviteText = (code: string) => (code.length === INVITE_LEN ? `${code.slice(0, 5)}-${code.slice(5)}` : code)
