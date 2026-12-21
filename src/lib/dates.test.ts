import { describe, expect, it } from 'vitest'
import { defaultSessionTitle, titleHasDate, weekday } from './dates'

describe('tên buổi mặc định', () => {
  it('đúng thứ trong tuần', () => {
    expect(weekday('2026-12-11')).toBe('thứ Sáu')
    expect(weekday('2026-12-13')).toBe('chủ nhật')
    expect(weekday('2026-12-14')).toBe('thứ Hai')
    expect(weekday('2024-02-29')).toBe('thứ Năm')
  })
  it('"Thứ M dd/mm"', () => {
    expect(defaultSessionTitle('2026-12-11')).toBe('Thứ Sáu 11/12')
    expect(defaultSessionTitle('2026-12-13')).toBe('Chủ nhật 13/12')
  })
  it('tên buổi đã có ngày', () => {
    expect(titleHasDate('Thứ Sáu 11/12', '2026-12-11')).toBe(true)
    expect(titleHasDate('Buổi ngày 11/12/2026 - thứ Sáu', '2026-12-11')).toBe(true)
    expect(titleHasDate('Bi-a tối', '2026-12-11')).toBe(false)
  })
})
