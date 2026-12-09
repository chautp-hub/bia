import { describe, expect, it } from 'vitest'
import type { Group, Result, Rules, Session } from '../data/types'
import { addPlayer, checkDraft, clubTotals, DEFAULT_RULES, newGroup, finishGame, nextOrder, removePlayer, rulesLocked, scoreGame, setCards, settle, swap, tieGroups, toggleMom, totals, undoGame, victimOf } from './bia'

const R = (n: number, m = false, c = 0, r = 0): Result => ({ n, m, c, r })
const RULES: Rules = { cards: 5, momFirst: true, momDouble: false }

describe('nextOrder', () => {
  it('người thắng, rồi móm, rồi ít lá đến nhiều lá', () => {
    const res = { a: R(3), b: R(0), c: R(1), d: R(5, true), e: R(2) }
    expect(nextOrder(['a', 'b', 'c', 'd', 'e'], res, RULES)).toEqual(['b', 'd', 'c', 'e', 'a'])
  })
  it('luật móm đánh cuối', () => {
    const res = { a: R(3), b: R(0), c: R(1), d: R(5, true), e: R(2) }
    expect(nextOrder(['a', 'b', 'c', 'd', 'e'], res, { ...RULES, momFirst: false })).toEqual(['b', 'c', 'e', 'a', 'd'])
  })
  it('bằng lá thì giữ thứ tự ván trước', () => {
    const res = { a: R(2), b: R(0), c: R(2), d: R(1) }
    expect(nextOrder(['c', 'a', 'b', 'd'], res, RULES)).toEqual(['b', 'd', 'c', 'a'])
  })
  it('nhiều người móm giữ thứ tự ván trước', () => {
    const res = { a: R(5, true), b: R(1), c: R(0), d: R(5, true) }
    expect(nextOrder(['a', 'b', 'c', 'd'], res, RULES)).toEqual(['c', 'a', 'd', 'b'])
  })
  it('báo lỗi khi không có người thắng', () => {
    expect(() => nextOrder(['a', 'b'], { a: R(1), b: R(2) }, RULES)).toThrow()
  })
})

describe('tieGroups', () => {
  it('nhóm người cùng số lá hoặc cùng móm, bỏ người thắng', () => {
    const res = { a: R(2), b: R(0), c: R(2), d: R(5, true), e: R(5, true), f: R(1) }
    expect(tieGroups(['b', 'd', 'e', 'f', 'a', 'c'], res)).toEqual([['d', 'e'], ['a', 'c']])
  })
  it('ván đầu không có ai bằng lá', () => {
    expect(tieGroups(['a', 'b'], null)).toEqual([])
  })
})

describe('scoreGame', () => {
  const order = ['long', 'hai', 'phuc', 'tung', 'minh']
  it('người âm cộng lại đúng bằng người thắng', () => {
    const d = scoreGame(order, { long: R(1), hai: R(4), phuc: R(3), tung: R(0), minh: R(3) }, RULES)
    expect(d).toEqual({ long: -1, hai: -4, phuc: -3, tung: 11, minh: -3 })
  })
  it('móm mất số lá chia, nhân 2 thì gấp đôi', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: R(0), minh: R(3) }
    expect(scoreGame(order, res, RULES).hai).toBe(-5)
    expect(scoreGame(order, res, { ...RULES, momDouble: true })).toEqual({ long: -1, hai: -10, phuc: -3, tung: 17, minh: -3 })
    expect(scoreGame(order, res, { ...RULES, cards: 7, momDouble: true }).hai).toBe(-14)
  })
  it('lỗ 10 chung ăn 1 lá của từng người khác', () => {
    const d = scoreGame(order, { long: R(1), hai: R(4), phuc: R(3), tung: R(0), minh: R(3, false, 1) }, RULES)
    expect(d).toEqual({ long: -2, hai: -5, phuc: -4, tung: 10, minh: 1 })
  })
  it('lỗ 10 riêng ăn N lá của người đánh ngay trước', () => {
    const d = scoreGame(order, { long: R(1), hai: R(4), phuc: R(3, false, 0, 1), tung: R(0), minh: R(3) }, RULES)
    expect(d).toEqual({ long: -1, hai: -9, phuc: 2, tung: 11, minh: -3 })
  })
  it('người đánh đầu ăn lỗ 10 riêng thì người đánh cuối bị ăn', () => {
    expect(victimOf(order, 'long')).toBe('minh')
    const d = scoreGame(order, { long: R(1, false, 0, 2), hai: R(4), phuc: R(3), tung: R(0), minh: R(3) }, RULES)
    expect(d.long).toBe(-1 + 10)
    expect(d.minh).toBe(-3 - 10)
  })
  it('tổng luôn bằng 0', () => {
    const d = scoreGame(order, { long: R(2, false, 2, 1), hai: R(5, true), phuc: R(1, false, 1), tung: R(0, false, 0, 3), minh: R(4) }, { ...RULES, momDouble: true })
    expect(Object.values(d).reduce((a, b) => a + b, 0)).toBe(0)
  })
})

describe('nhập kết quả', () => {
  const name = (id: string) => id.toUpperCase()
  const base = { m: false, c: 0, r: 0 }
  it('còn nguyên số lá chia thì tự đánh dấu móm', () => {
    expect(setCards({ ...base, n: null }, 5, RULES).m).toBe(true)
    expect(setCards({ ...base, n: null }, 4, RULES).m).toBe(false)
    expect(toggleMom({ ...base, n: 2 }, RULES)).toEqual({ ...base, n: 5, m: true })
    expect(toggleMom({ ...base, n: 5, m: true }, RULES)).toEqual({ ...base, n: null, m: false })
  })
  it('bắt nhập đủ, không quá số lá chia, đúng một người thắng', () => {
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: null } }, RULES, name)).toMatch('B')
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: 6 } }, RULES, name)).toMatch('nhiều hơn 5')
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: 0 } }, RULES, name)).toMatch('một người')
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 1 }, b: { ...base, n: 2 } }, RULES, name)).toMatch('thắng')
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: 2 } }, RULES, name)).toBeNull()
  })
})

const P = (id: string, name: string) => ({ id, name, color: '#000' })

describe('vòng đời nhóm', () => {
  let g: Group = { id: 'A', name: 'Nhóm A', players: [], games: [{ order: [], res: null }] }
  it('thêm, bớt người trước ván 1 rồi khoá khi đã lưu ván', () => {
    g = addPlayer(g, P('t', 'Tùng'))
    g = addPlayer(g, P('h', 'Hải'))
    g = addPlayer(g, P('m', 'Minh'))
    g = removePlayer(g, 'm')
    expect(g.games[0].order).toEqual(['t', 'h'])
    g = swap(g, 0, 1)
    expect(g.games[0].order).toEqual(['h', 't'])
    expect(rulesLocked([g])).toBe(false)
    g = finishGame(g, { h: R(2), t: R(0) }, RULES)
    expect(rulesLocked([g])).toBe(true)
    expect(g.games).toHaveLength(2)
    expect(g.games[1].order).toEqual(['t', 'h'])
    expect(addPlayer(g, P('l', 'Long'))).toBe(g)
  })
  it('hoàn tác trả lại kết quả cũ', () => {
    const u = undoGame(g)
    expect(u?.res).toEqual({ h: R(2), t: R(0) })
    expect(u?.group.games).toHaveLength(1)
  })
  it('tổng và gộp nợ', () => {
    const t = totals(g, RULES)
    expect(t.balance).toEqual({ t: 2, h: -2 })
    expect(t.wins).toEqual({ t: 1, h: 0 })
    expect(settle(t.balance)).toEqual([{ from: 'h', to: 't', amount: 2 }])
  })
})

describe('nhóm chơi', () => {
  it('mặc định chơi 9 lá', () => {
    expect(DEFAULT_RULES.cards).toBe(9)
  })
  it('không thêm trùng một thành viên vào buổi', () => {
    const g = newGroup('A', 'Bàn',[P('t', 'Tùng'), P('h', 'Hải')])
    expect(addPlayer(g, P('t', 'Tùng')).players).toHaveLength(2)
    expect(g.games[0].order).toEqual(['t', 'h'])
  })
  it('cộng dồn lá của thành viên qua các buổi, kể cả hai buổi cùng ngày', () => {
    const mk = (id: string, groups: Group[]): Session => ({ id, club: '123456', title: id, place: '', date: '2026-12-09', rules: RULES, groups, ended: false, createdBy: 'u', updatedAt: 0 })
    let a = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    a = finishGame(a, { t: R(0), h: R(3) }, RULES)
    let b = newGroup('A', 'Bàn', [P('m', 'Minh'), P('l', 'Long')])
    b = finishGame(b, { m: R(1), l: R(0) }, RULES)
    let c = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('m', 'Minh')])
    c = finishGame(c, { t: R(2), m: R(0) }, RULES)
    const empty = newGroup('A', 'Bàn', [P('h', 'Hải'), P('l', 'Long')])
    const s = clubTotals([mk('ban1', [a]), mk('ban2', [b]), mk('s2', [c]), mk('s3', [empty])])
    expect(s.t).toEqual({ balance: 1, wins: 1, moms: 0, sessions: 2 })
    expect(s.m).toEqual({ balance: 1, wins: 1, moms: 0, sessions: 2 })
    expect(s.h).toEqual({ balance: -3, wins: 0, moms: 0, sessions: 1 })
    expect(Object.values(s).reduce((x, y) => x + y.balance, 0)).toBe(0)
  })
})