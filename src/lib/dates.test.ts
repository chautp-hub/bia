import { describe, expect, it } from 'vitest'
import { defaultSessionTitle, weekday } from './dates'

describe('tên buổi mặc định', () => {
  it('đúng thứ trong tuần', () => {
    expect(weekday('2026-12-11')).toBe('thứ Sáu')
    expect(weekday('2026-12-13')).toBe('chủ nhật')
    expect(weekday('2026-12-14')).toBe('thứ Hai')
    expect(weekday('2024-02-29')).toBe('thứ Năm')
  })
  it('"Buổi ngày N - thứ M"', () => {
    expect(defaultSessionTitle('2026-12-11')).toBe('Buổi ngày 11/12/2026 - thứ Sáu')
    expect(defaultSessionTitle('2026-12-13')).toBe('Buổi ngày 13/12/2026 - chủ nhật')
  })
})
