import { describe, expect, it } from 'vitest'
import type { Club, Join, Session } from '../data/types'
import { debtDue, debtLine, debtPush, joinPush, resultLine, rulesPush, sessionPushes } from './notify'

const P = (id: string, name: string) => ({ id, name, color: '#000' })
const members = [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')]
const club = { id: '550011', name: 'Bi-a Thứ Sáu', members, admins: ['own'], uids: ['own'], createdBy: 'own', updatedAt: 1 } as Club
const sess = (extra: Partial<Session> = {}): Session => ({
  id: 's1',
  club: '550011',
  title: 'Buổi 11/12/2026',
  place: 'Quán Đức',
  date: '2026-12-11',
  rules: { cards: 9, momFirst: true, momDouble: false },
  groups: [{ id: 'A', name: 'Bàn', players: [P('t', 'Tùng'), P('h', 'Hải')], games: [{ order: [], res: null }] }],
  ended: false,
  createdBy: 'own',
  creator: { name: 'Châu', email: 'x@y' },
  updatedAt: 1,
  ...extra,
})

describe('thông báo buổi chơi', () => {
  it('buổi mới: báo cả nhóm trừ người tạo', () => {
    const [p] = sessionPushes(null, sess(), club)
    expect(p.kind).toBe('newSession')
    expect(p.to).toEqual({ all: true, exceptUids: ['own'] })
    expect(p.body).toBe('Châu vừa tạo "Buổi 11/12/2026" ở Quán Đức.')
    expect(p.url).toBe('/g/550011/b/s1')
  })
  it('thêm người vào buổi đang chơi: chỉ báo người mới', () => {
    const after = sess({ groups: [{ ...sess().groups[0], players: [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')] }] })
    const ps = sessionPushes(sess(), after, club)
    expect(ps.map((p) => [p.kind, p.to])).toEqual([['added', { members: ['m'] }]])
    expect(sessionPushes(sess(), sess({ updatedAt: 5 }), club)).toEqual([])
  })
  it('kết thúc: mỗi người một câu kết quả riêng, có tiền quy đổi và kế toán', () => {
    const before = sess({ paper: { t: 8, h: -8 }, rate: 10000, accountant: 'm' })
    const ps = sessionPushes(before, { ...before, ended: true }, club)
    const by = Object.fromEntries(ps.filter((p) => p.kind === 'ended').map((p) => [(p.to as { members: string[] }).members[0], p.body]))
    expect(by.h).toBe('Bạn phải trả 8 lá (80.000đ). Kế toán: Minh.')
    expect(by.t).toBe('Bạn được nhận 8 lá (80.000đ). Kế toán: Minh.')
  })
  it('người hoà: không phải trả gì', () => {
    expect(resultLine(sess({ paper: {} }), 't')).toBe('Bạn hoà, không phải trả gì.')
  })
  it('đánh dấu đã trả: báo người đó và kế toán', () => {
    const before = sess({ paper: { t: 8, h: -8 }, ended: true, accountant: 'm' })
    const ps = sessionPushes(before, { ...before, paid: ['h'] }, club)
    expect(ps.map((p) => [p.title, p.to])).toEqual([
      ['Đã ghi nhận bạn đã trả', { members: ['h'] }],
      ['Hải đã trả', { members: ['m'] }],
    ])
    const ps2 = sessionPushes({ ...before, paid: ['h'] }, { ...before, paid: ['h', 't'] }, club)
    expect(ps2[0].title).toBe('Đã ghi nhận bạn được trả')
  })
  it('chọn kế toán: báo người được chọn, chọn lại cùng người thì thôi', () => {
    const ps = sessionPushes(sess(), sess({ accountant: 'h' }), club)
    expect(ps.map((p) => [p.kind, p.to])).toEqual([['accountant', { members: ['h'] }]])
    expect(sessionPushes(sess({ accountant: 'h' }), sess({ accountant: 'h', updatedAt: 3 }), club)).toEqual([])
  })
})

describe('thông báo nhóm', () => {
  it('luật nhóm: chỉ báo khi luật mặc định đổi, không báo chủ nhóm', () => {
    const d = { rules: { cards: 9, momFirst: true, momDouble: false }, rate: 10000, split: 'games', mode: 'la' } as Club['defaults']
    expect(rulesPush(club, { ...club, name: 'Đổi tên' })).toBeNull()
    expect(rulesPush(club, { ...club, defaults: d })?.to).toEqual({ all: true, exceptUids: ['own'] })
  })
  it('thành viên mới: báo chủ nhóm khi một tài khoản chọn tên', () => {
    const j = (member: string | null): Join => ({ uid: 'k1', google: false, device: 'iPhone', joinedAt: 1, seenAt: 1, member })
    expect(joinPush(j(null), j('m'), club)?.body).toBe('"Minh" vừa vào Bi-a Thứ Sáu (Không đăng nhập · iPhone).')
    expect(joinPush(j('h'), j('m'), club)).toBeNull()
    expect(joinPush(j(null), { ...j('m'), uid: 'own' }, club)).toBeNull()
  })
})

describe('nhắc nợ', () => {
  const old = sess({ id: 'a', date: '2026-12-01', ended: true, paper: { t: 5, h: -5 } })
  const recent = sess({ id: 'b', date: '2026-12-10', ended: true, paper: { t: 3, h: -3 } })
  it('chỉ nhắc khi nợ quá 3 ngày, gom các buổi', () => {
    expect(debtLine([recent], 'h', '2026-12-11')).toBeNull()
    const d = debtLine([old, recent], 'h', '2026-12-11')!
    expect([d.owe, d.sessions, d.dates]).toEqual([8, 2, ['2026-12-01', '2026-12-10']])
    expect(debtLine([old], 't', '2026-12-11')).toBeNull()
    expect(debtPush([{ club, debt: d }])?.body).toBe('Bạn còn nợ 8 lá, 2 buổi (01/12, 10/12).')
  })
  it('đến lượt nhắc theo số ngày đã chọn', () => {
    expect(debtDue(undefined, '2026-12-11', 3)).toBe(true)
    expect(debtDue('2026-12-09', '2026-12-11', 3)).toBe(false)
    expect(debtDue('2026-12-08', '2026-12-11', 3)).toBe(true)
    // Đã nhắc lúc 9h hôm nay thì 12h, 15h vẫn nhắc tiếp; hôm sau thì chờ đủ số ngày.
    expect(debtDue('2026-12-11', '2026-12-11', 3)).toBe(true)
    expect(debtDue('2026-12-11', '2026-12-12', 3)).toBe(false)
    expect(debtDue('2026-12-11', '2026-12-12', 1)).toBe(true)
  })
})
