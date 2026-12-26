/**
 * Lời chúc ở đầu trang chủ khi bật theme Tết: trước Tết thì "chuẩn bị đón Tết", từ mùng 1 tới hết tháng Giêng
 * (30 ngày) thì "chúc mừng năm mới". Super Admin tắt theme sau Tết thì đầu trang về lại như thường.
 */

/** Mùng 1 Tết (âm lịch, giờ Việt Nam) theo năm dương lịch. Thêm năm mới vào đây khi cần. */
const TET: Record<number, string> = {
  2026: '2026-02-17',
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-03',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
}
/** Tháng Giêng tính 30 ngày kể từ mùng 1. */
const AFTER_DAYS = 30

const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ']
const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi']

/** Tên năm âm lịch, ví dụ 2027 → "Đinh Mùi". */
export const canChi = (year: number) => `${CAN[year % 10]} ${CHI[year % 12]}`

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)

/** `today`: ngày hôm nay dạng yyyy-mm-dd. */
export function tetGreeting(today: string): string {
  const y = Number(today.slice(0, 4))
  // Tết của năm nay mà còn trong tháng Giêng: chúc mừng năm mới.
  if (TET[y] && today >= TET[y] && today < addDays(TET[y], AFTER_DAYS)) return `Chúc mừng năm mới ${canChi(y)} ${y}, an khang thịnh vượng!`
  // Còn lại: chờ Tết sắp tới (Tết năm nay nếu chưa tới, không thì Tết năm sau).
  const next = TET[y] && today < TET[y] ? y : y + 1
  return TET[next] ? `Vui chơi chuẩn bị đón Tết ${canChi(next)} ${next}!` : 'Vui chơi chuẩn bị đón Tết!'
}
