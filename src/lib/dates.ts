/** Hôm nay theo giờ máy, dạng yyyy-mm-dd. */
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** yyyy-mm-dd → dd/mm/yyyy. */
export const viDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')
