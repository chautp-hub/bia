import { describe, expect, it } from 'vitest'
import { canChi, tetGreeting } from './tet'

describe('lời chúc Tết ở đầu app', () => {
  it('tên năm âm lịch', () => {
    expect(canChi(2026)).toBe('Bính Ngọ')
    expect(canChi(2027)).toBe('Đinh Mùi')
    expect(canChi(2028)).toBe('Mậu Thân')
  })
  it('trước Tết: chuẩn bị đón Tết năm tới, kể cả cuối năm dương lịch', () => {
    expect(tetGreeting('2026-12-26')).toBe('Vui chơi chuẩn bị đón Tết Đinh Mùi 2027!')
    expect(tetGreeting('2027-02-05')).toBe('Vui chơi chuẩn bị đón Tết Đinh Mùi 2027!')
  })
  it('từ mùng 1 Tết tới hết tháng Giêng: chúc mừng năm mới', () => {
    expect(tetGreeting('2027-02-06')).toBe('Chúc mừng năm mới Đinh Mùi 2027, an khang thịnh vượng!')
    expect(tetGreeting('2027-03-07')).toBe('Chúc mừng năm mới Đinh Mùi 2027, an khang thịnh vượng!')
    expect(tetGreeting('2027-03-08')).toBe('Vui chơi chuẩn bị đón Tết Mậu Thân 2028!')
  })
  it('năm chưa có trong bảng ngày Tết: lời chúc chung', () => {
    expect(tetGreeting('2040-01-10')).toBe('Vui chơi chuẩn bị đón Tết!')
  })
})
