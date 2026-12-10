import { describe, expect, it } from 'vitest'
import type { Club, Session } from '../data/types'
import { backupFileName, makeBackup, parseBackup, planRestore } from './backup'
import { DEFAULT_RULES, newGroup } from './bia'

const P = (id: string, name: string) => ({ id, name, color: '#000' })
const club: Club = { id: '123456', name: 'Nhóm gà hâm mộ Pang', members: [P('t', 'Tùng'), P('h', 'Hải')], createdBy: 'u', admins: ['u'], uids: ['u'], updatedAt: 0 }
const S = (id: string, date: string): Session => ({ id, club: '123456', title: id, place: '', date, rules: DEFAULT_RULES, groups: [newGroup('A', 'Bàn', club.members)], ended: true, createdBy: 'u', updatedAt: 0 })

describe('sao lưu, khôi phục nhóm', () => {
  it('file sao lưu đọc lại được, buổi xếp theo ngày', () => {
    const b = makeBackup(club, [S('b', '2026-12-05'), S('a', '2026-11-20')], new Date('2026-12-10T00:00:00Z'))
    const back = parseBackup(JSON.stringify(b))
    expect(back.club.members).toHaveLength(2)
    expect(back.sessions.map((s) => s.id)).toEqual(['a', 'b'])
    expect(back.exportedAt).toBe('2026-12-10T00:00:00.000Z')
  })
  it('tên file không dấu', () => {
    expect(backupFileName(club, '2026-12-10')).toBe('bia-nhom-ga-ham-mo-pang-2026-12-10.json')
  })
  it('file sai thì báo lỗi rõ', () => {
    expect(() => parseBackup('abc')).toThrow('JSON')
    expect(() => parseBackup('{"app":"khac"}')).toThrow('không phải file sao lưu')
    expect(() => parseBackup(JSON.stringify({ ...makeBackup(club, []), version: 2 }))).toThrow('phiên bản')
    const bad = { ...makeBackup(club, [S('a', '2026-11-20')]) }
    bad.sessions = [{ ...bad.sessions[0], date: '20/11' }]
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('1 buổi chơi sai dạng')
  })
  it('khôi phục chỉ thêm buổi, thành viên còn thiếu; không ghi đè cái đang có', () => {
    const b = makeBackup({ ...club, members: [...club.members, P('x', 'Xuân')] }, [S('a', '2026-11-20'), S('b', '2026-12-05')])
    const plan = planRestore(b, club, [S('a', '2026-11-20')])
    expect(plan.members.map((m) => m.id)).toEqual(['x'])
    expect(plan.sessions.map((s) => s.id)).toEqual(['b'])
    expect(plan.skipped).toBe(1)
    expect(plan.otherClub).toBe(false)
  })
  it('file của nhóm khác: buổi đổi sang mã nhóm hiện tại', () => {
    const b = makeBackup({ ...club, id: '999999' }, [{ ...S('a', '2026-11-20'), club: '999999' }])
    const plan = planRestore(b, club, [])
    expect(plan.otherClub).toBe(true)
    expect(plan.sessions[0].club).toBe('123456')
  })
})
