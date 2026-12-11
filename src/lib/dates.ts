/** Hôm nay theo giờ máy, dạng yyyy-mm-dd. */
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** yyyy-mm-dd → dd/mm/yyyy. */
export const viDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')

const WEEKDAYS = ['chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy']

/** Thứ trong tuần của ngày yyyy-mm-dd, ví dụ "thứ Sáu", "chủ nhật". */
export function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

/** Tên buổi khi người dùng để trống: "Buổi ngày 11/12/2026 - thứ Sáu". */
export const defaultSessionTitle = (iso: string) => `Buổi ngày ${viDate(iso)} - ${weekday(iso)}`
