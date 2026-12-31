import { describe, expect, it } from 'vitest'
import type { ChapRule, Group, Result, Rules, Session } from '../data/types'
import { AlreadySaved, accountantMoves, changeRules, deleteGame, clubStats, toggleClear, toResults, feeInLa, feeLa, addPlayer, checkDraft, clubTotals, combinePay, currentGame, feeMoney, feeShares, feeSplit, feePeople, memberDetail, memberDebt, deviceLabel, claimedOf, guessMember, paperTables, paperCount, putPaperTable, dropPaperTable, topWinners, paperOf, playBalance, setPaid, DEFAULT_RULES, newGroup, finishGame, nextOrder, payStatus, removePlayer, togglePaid, rulesLocked, scoreGame, addChap, chapTaken, setChapN, pruneChap, withChap, serviceShares, openBalances, memberInUse, setCards, settle, swap, tieGroups, toggleMom, totals, editGame, GameChanged, victimOf, chapSplit, tidyChap, withChapLa, withChapMore, addChapRule, pruneChapMore, chapMoreNotes } from './bia'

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
  it('thắng ván cộng mấy: mỗi người không thắng mất thêm, người thắng hưởng hết', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: R(0), minh: R(3) }
    expect(scoreGame(order, res, { ...RULES, winBonus: 2 })).toEqual({ long: -3, hai: -7, phuc: -5, tung: 20, minh: -5 })
    // Cộng sau khi đã nhân móm, nhân dọn bàn; không đặt hoặc 0 thì như cũ.
    expect(scoreGame(order, { ...res, tung: { ...R(0), d: true } }, { ...RULES, momMul: 2, clearMul: 3, winBonus: 1 }).hai).toBe(-16)
    expect(scoreGame(order, res, { ...RULES, winBonus: 0 })).toEqual(scoreGame(order, res, RULES))
  })
  it('móm mất số lá chia, nhân 2 thì gấp đôi', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: R(0), minh: R(3) }
    expect(scoreGame(order, res, RULES).hai).toBe(-5)
    expect(scoreGame(order, res, { ...RULES, momDouble: true })).toEqual({ long: -1, hai: -10, phuc: -3, tung: 17, minh: -3 })
    expect(scoreGame(order, { ...res, hai: R(7, true) }, { ...RULES, cards: 7, momDouble: true }).hai).toBe(-14)
  })
  it('móm được tăng số lá: nhân hệ số móm hoặc hệ số dọn bàn theo số lá ở ô', () => {
    const res = { long: R(1), hai: R(8, true), phuc: R(3), tung: R(0), minh: R(3) }
    expect(scoreGame(order, res, { ...RULES, momMul: 2 }).hai).toBe(-16)
    expect(scoreGame(order, { ...res, tung: { ...R(0), d: true } }, { ...RULES, momMul: 2, clearMul: 3 }).hai).toBe(-24)
  })
  it('ngoại lệ từng người: không nhân móm, không nhân dọn bàn, áp riêng từng luật', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: R(0), minh: R(5, true) }
    const rules: Rules = { ...RULES, momMul: 2, clearMul: 3, exempt: { hai: { mom: true }, phuc: { clear: true } } }
    // Không dọn bàn: Hải móm được miễn nhân (mất 5), Minh móm vẫn ×2.
    expect(scoreGame(order, res, rules)).toMatchObject({ hai: -5, minh: -10, phuc: -3 })
    // Dọn bàn: Phúc miễn dọn bàn (mất 3), Hải chỉ miễn móm nên vẫn ×3, Minh ×3.
    const d = scoreGame(order, { ...res, tung: { ...R(0), d: true } }, rules)
    expect(d).toMatchObject({ long: -3, hai: -15, phuc: -3, minh: -15, tung: 36 })
    // Miễn cả hai: dọn bàn mà người móm chỉ mất đúng số lá.
    expect(scoreGame(order, { ...res, tung: { ...R(0), d: true } }, { ...rules, exempt: { hai: { mom: true, clear: true } } }).hai).toBe(-5)
  })
  it('ngoại lệ cả khi người đó thắng: miễn dọn bàn thì không tính dọn bàn, miễn móm thì móm không nhân', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: { ...R(0), d: true }, minh: R(3) }
    const base: Rules = { ...RULES, momMul: 2, clearMul: 3 }
    // Tùng thắng, miễn dọn bàn: bấm Dọn bàn cũng không tính; Hải móm vẫn ×2.
    expect(scoreGame(order, res, { ...base, exempt: { tung: { clear: true } } })).toEqual({ long: -1, hai: -10, phuc: -3, tung: 17, minh: -3 })
    // Tùng thắng, miễn móm, không dọn bàn: Hải móm chỉ mất 5.
    expect(scoreGame(order, { ...res, tung: R(0) }, { ...base, exempt: { tung: { mom: true } } }).hai).toBe(-5)
    // Tùng thắng, miễn móm nhưng dọn bàn: dọn bàn vẫn tính ×3.
    expect(scoreGame(order, res, { ...base, exempt: { tung: { mom: true } } }).hai).toBe(-15)
  })
  it('nhập ván: móm lấy số lá chia, được tăng, không giảm dưới số lá chia', () => {
    const mom = toggleMom({ n: null, m: false, c: 0, r: 0 }, RULES)
    expect(mom.n).toBe(5)
    expect(setCards(mom, 7, RULES)).toMatchObject({ n: 7, m: true })
    expect(setCards(mom, 3, RULES)).toMatchObject({ n: 5, m: true })
    expect(toggleMom(setCards(mom, 7, RULES), RULES)).toMatchObject({ n: null, m: false })
    const draft = { a: setCards(mom, 7, RULES), b: { n: 0, m: false, c: 0, r: 0 } }
    expect(checkDraft(['a', 'b'], draft, RULES, (x) => x)).toBeNull()
    expect(checkDraft(['a', 'b'], { ...draft, a: { n: 7, m: false, c: 0, r: 0 } }, RULES, (x) => x)).toBeNull()
  })
  it('dọn bàn: lá mọi người nhân hệ số dọn bàn; móm chỉ nhân hệ số dọn bàn, bỏ hệ số móm; lỗ 10 không nhân', () => {
    const W = (c = 0, r = 0): Result => ({ n: 0, m: false, c, r, d: true })
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: W(), minh: R(3) }
    const rules = { ...RULES, momMul: 2, clearMul: 3 }
    expect(scoreGame(order, res, rules)).toEqual({ long: -3, hai: -15, phuc: -9, tung: 36, minh: -9 })
    // Không dọn bàn: như cũ, móm ×2.
    expect(scoreGame(order, { ...res, tung: R(0) }, rules)).toEqual({ long: -1, hai: -10, phuc: -3, tung: 17, minh: -3 })
    // Lỗ 10 chung của người thắng vẫn 1 lá mỗi người.
    const t = scoreGame(order, { ...res, tung: W(1) }, rules)
    expect(t.tung).toBe(36 + 4)
    expect(Object.values(t).reduce((a, b) => a + b, 0)).toBe(0)
  })
  it('nhập ván: đổi số lá khác 0 thì bỏ dọn bàn; chỉ lưu dọn bàn cho người 0 lá', () => {
    const on = toggleClear({ n: 0, m: false, c: 0, r: 0 })
    expect(on.d).toBe(true)
    expect(setCards(on, 2, RULES).d).toBeUndefined()
    expect(toggleClear(on).d).toBeUndefined()
    expect(toResults({ a: on, b: { n: 3, m: false, c: 0, r: 0, d: true } })).toEqual({ a: { n: 0, m: false, c: 0, r: 0, d: true }, b: { n: 3, m: false, c: 0, r: 0 } })
  })
  it('móm nhân theo hệ số tự chọn; có hệ số thì bỏ qua momDouble cũ', () => {
    const res = { long: R(1), hai: R(5, true), phuc: R(3), tung: R(0), minh: R(3) }
    expect(scoreGame(order, res, { ...RULES, momMul: 3 }).hai).toBe(-15)
    expect(scoreGame(order, res, { ...RULES, momDouble: true, momMul: 1 }).hai).toBe(-5)
    expect(scoreGame(order, res, { ...RULES, momMul: 4, clearMul: 3 }).tung).toBe(1 + 20 + 3 + 3)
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
  it('chỉ móm khi bấm nút Móm, còn nguyên số lá chia cũng không tự móm', () => {
    expect(setCards({ ...base, n: null }, 5, RULES)).toEqual({ ...base, n: 5 })
    expect(setCards({ ...base, n: null }, 4, RULES).m).toBe(false)
    expect(toggleMom({ ...base, n: 2 }, RULES)).toEqual({ ...base, n: 5, m: true })
    expect(toggleMom({ ...base, n: 5, m: true }, RULES)).toEqual({ ...base, n: null, m: false })
  })
  it('móm thì xoá lỗ 10 chung, lỗ 10 riêng về 0', () => {
    const holes = { ...base, n: 3, c: 2, r: 1 }
    expect(toggleMom(holes, RULES)).toEqual({ n: 5, m: true, c: 0, r: 0 })
    expect(setCards(holes, 5, RULES)).toEqual({ ...holes, n: 5 })
    expect(setCards(holes, 4, RULES)).toEqual({ ...holes, n: 4 })
  })
  it('bắt nhập đủ, đúng một người thắng; không móm vẫn được nhiều hơn số lá chia', () => {
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: null } }, RULES, name)).toMatch('B')
    expect(checkDraft(['a', 'b'], { a: { ...base, n: 0 }, b: { ...base, n: 6 } }, RULES, name)).toBeNull()
    expect(setCards({ ...base, n: null }, 12, RULES)).toEqual({ ...base, n: 12 })
    expect(setCards({ ...base, n: null }, 99, RULES).n).toBe(52)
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
  })
  it('tổng và gộp nợ', () => {
    const t = totals(g, RULES)
    expect(t.balance).toEqual({ t: 2, h: -2 })
    expect(t.wins).toEqual({ t: 1, h: 0 })
    expect(settle(t.balance)).toEqual([{ from: 'h', to: 't', amount: 2 }])
  })
})

describe('lưu lặp, xoá ván', () => {
  it('ván lưu ghi người lưu; sửa ván giữ người lưu cũ', () => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    g = finishGame(g, { t: R(0), h: R(3) }, RULES, 0, 'uidA')
    expect(g.games[0].by).toBe('uidA')
    expect(g.games[1].by).toBeUndefined()
    g = editGame(g, 0, { t: R(2), h: R(0) }, RULES)
    expect(g.games[0].by).toBe('uidA')
    expect(finishGame(g, { t: R(0), h: R(1) }, RULES, 1).games[1].by).toBeUndefined()
  })
  it('bấm Lưu nhiều lần cho cùng một ván chỉ lưu một lần', () => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    g = finishGame(g, { t: R(0), h: R(3) }, RULES, 0)
    expect(() => finishGame(g, { t: R(0), h: R(3) }, RULES, 0)).toThrow(AlreadySaved)
    expect(g.games.filter((x) => x.res)).toHaveLength(1)
  })
  it('xoá ván đã lưu, không xoá ván đang chơi', () => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    g = finishGame(g, { t: R(0), h: R(3) }, RULES)
    g = finishGame(g, { t: R(0), h: R(3) }, RULES)
    g = finishGame(g, { t: R(2), h: R(0) }, RULES)
    expect(totals(g, RULES).balance).toEqual({ t: 4, h: -4 })
    g = deleteGame(g, 1)
    expect(g.games).toHaveLength(3)
    expect(totals(g, RULES).balance).toEqual({ t: 1, h: -1 })
    expect(deleteGame(g, 2)).toBe(g)
  })
})

describe('sửa ván đã lưu', () => {
  const three = () => newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')])
  it('sửa ván vừa lưu: đổi kết quả, xếp lại thứ tự ván đang chơi', () => {
    let g = finishGame(three(), { t: R(0), h: R(2), m: R(4) }, RULES)
    expect(g.games[1].order).toEqual(['t', 'h', 'm'])
    g = editGame(g, 0, { t: R(3), h: R(0), m: R(1) }, RULES, JSON.stringify(g.games[0].res))
    expect(g.games).toHaveLength(2)
    expect(g.games[0].res).toEqual({ t: R(3), h: R(0), m: R(1) })
    expect(g.games[1].order).toEqual(['h', 'm', 't'])
    expect(totals(g, RULES).balance).toEqual({ t: -3, h: 4, m: -1 })
  })
  it('đã đổi tay thứ tự ván đang chơi thì giữ nguyên', () => {
    let g = finishGame(three(), { t: R(0), h: R(2), m: R(4) }, RULES)
    g = swap(g, 1, 2)
    g = editGame(g, 0, { t: R(3), h: R(0), m: R(1) }, RULES)
    expect(g.games[1].order).toEqual(['t', 'm', 'h'])
  })
  it('sửa ván cũ hơn: các ván sau giữ nguyên', () => {
    let g = finishGame(three(), { t: R(0), h: R(2), m: R(4) }, RULES)
    g = finishGame(g, { t: R(0), h: R(1), m: R(1) }, RULES)
    const order = g.games[2].order
    g = editGame(g, 0, { t: R(1), h: R(0), m: R(4) }, RULES)
    expect(g.games[1].res).toEqual({ t: R(0), h: R(1), m: R(1) })
    expect(g.games[2].order).toEqual(order)
  })
  it('ván đã bị sửa hoặc xoá ở máy khác thì báo lỗi, không ghi đè', () => {
    let g = finishGame(three(), { t: R(0), h: R(2), m: R(4) }, RULES)
    const before = JSON.stringify(g.games[0].res)
    g = editGame(g, 0, { t: R(0), h: R(3), m: R(4) }, RULES)
    expect(() => editGame(g, 0, { t: R(1), h: R(0), m: R(4) }, RULES, before)).toThrow(GameChanged)
    expect(() => editGame(g, 1, { t: R(1), h: R(0), m: R(4) }, RULES)).toThrow(GameChanged)
  })
  it('máy chủ trả kết quả với thứ tự trường khác lúc mở form: vẫn là ván cũ, sửa được', () => {
    const g = finishGame(three(), { t: R(0), h: R(2), m: R(4) }, RULES)
    const before = JSON.stringify({ m: { r: 0, n: 4, m: false, c: 0 }, h: { c: 0, m: false, n: 2, r: 0 }, t: { n: 0, r: 0, c: 0, m: false } })
    expect(editGame(g, 0, { t: R(3), h: R(0), m: R(1) }, RULES, before).games[0].res).toEqual({ t: R(3), h: R(0), m: R(1) })
  })
})

describe('sửa luật giữa buổi', () => {
  it('ván đã lưu giữ luật cũ, ván sau theo luật mới; mở lại ván cũ vẫn giữ luật cũ', () => {
    const mom2: Rules = { ...RULES, cards: 9, momMul: 2 }
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    g = finishGame(g, { t: R(0), h: R(9, true) }, mom2)
    // Buổi cũ: ván đã lưu trước khi có luật theo ván thì chưa ghi luật.
    const { rules: _r, ...legacy } = g.games[0]
    let s = { rules: mom2, groups: [{ ...g, games: [legacy, g.games[1]] }] } as unknown as Session
    const mom1: Rules = { ...mom2, momMul: 1 }
    s = changeRules(s, mom1)
    expect(s.rules.momMul).toBe(1)
    expect(s.groups[0].games[0].rules?.momMul).toBe(2)
    let g2 = finishGame(s.groups[0], { t: R(0), h: R(9, true) }, s.rules)
    expect(totals(g2, s.rules).balance).toEqual({ t: 27, h: -27 })
    // Sửa lại ván 2: vẫn luật lúc chơi (×1) dù luật buổi đổi tiếp.
    g2 = editGame(g2, 1, { t: R(0), h: R(9, true) }, { ...mom1, momMul: 3 })
    expect(totals(g2, s.rules).balance).toEqual({ t: 27, h: -27 })
  })
})

describe('thêm, bớt người giữa buổi', () => {
  // Ván 1: Tùng, Hải, Minh. Ván 2: Long vào, Minh nghỉ. Ván 3: Minh quay lại.
  let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')])
  g = finishGame(g, { t: R(0), h: R(2), m: R(4) }, RULES)
  it('người mới vào cuối thứ tự ván đang chơi, người nghỉ ra khỏi ván nhưng vẫn ở lại buổi', () => {
    g = addPlayer(g, P('l', 'Long'))
    g = removePlayer(g, 'm')
    expect(currentGame(g).order).toEqual(['t', 'h', 'l'])
    expect(g.players.map((p) => p.id)).toEqual(['t', 'h', 'm', 'l'])
    expect(g.games[0].order).toEqual(['t', 'h', 'm'])
  })
  it('thứ tự ván sau chỉ gồm người đang chơi', () => {
    g = finishGame(g, { t: R(3), h: R(0), l: R(1) }, RULES)
    expect(currentGame(g).order).toEqual(['h', 'l', 't'])
    g = addPlayer(g, P('m', 'Minh'))
    expect(currentGame(g).order).toEqual(['h', 'l', 't', 'm'])
    expect(g.players).toHaveLength(4)
    g = finishGame(g, { h: R(1), l: R(2), t: R(3), m: R(0) }, RULES)
  })
  it('bảng lá giữ kết quả cũ, đếm đúng số ván từng người, tổng vẫn bằng 0', () => {
    const t = totals(g, RULES)
    expect(t.played).toBe(3)
    expect(t.games).toEqual({ t: 3, h: 3, m: 2, l: 2 })
    // Ván 1: t +6, h −2, m −4. Ván 2: h +4, t −3, l −1. Ván 3: m +6, h −1, l −2, t −3.
    expect(t.balance).toEqual({ t: 0, h: 1, m: 2, l: -3 })
  })
  it('người chưa chơi ván nào thì bỏ hẳn khỏi buổi; người đã chơi thì không', () => {
    let x = addPlayer(g, P('n', 'Nam'))
    x = removePlayer(x, 'n')
    expect(x.players.some((p) => p.id === 'n')).toBe(false)
    x = removePlayer(x, 't')
    expect(x.players.some((p) => p.id === 't')).toBe(true)
    expect(currentGame(x).order).not.toContain('t')
  })
  it('không thêm quá 6 người vào một ván', () => {
    let x = newGroup('A', 'Bàn', ['1', '2', '3', '4', '5', '6'].map((i) => P(i, i)))
    x = addPlayer(x, P('7', '7'))
    expect(currentGame(x).order).toHaveLength(6)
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
describe('clubStats', () => {
  const base = { club: '123456', title: 's', place: '', rules: RULES, ended: true, createdBy: 'u', updatedAt: 0 }
  let a = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')])
  a = finishGame(a, { t: R(0), h: R(2, false, 1), m: R(5, true) }, RULES)
  a = finishGame(a, { t: R(0), h: R(1), m: R(3, false, 0, 1) }, RULES)
  let b = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
  b = finishGame(b, { t: R(4), h: R(0) }, RULES)
  const s1: Session = { ...base, id: '1', date: '2026-11-20', groups: [a], fee: { amount: 100000, payer: null, split: 'equal' } }
  const s2: Session = { ...base, id: '2', date: '2026-12-02', groups: [b], fee: { amount: 50000, payer: null, split: 'equal' } }

  it('cộng buổi, ván, tiền bàn, thắng, móm, lỗ 10, lá; tổng lá bằng 0', () => {
    const st = clubStats([s1, s2])
    expect(st.sessions).toBe(2)
    expect(st.games).toBe(3)
    expect(st.fee).toBe(150000)
    expect(st.people.t).toMatchObject({ games: 3, wins: 2, moms: 0 })
    expect(st.people.m).toMatchObject({ games: 2, wins: 0, moms: 1, tens: 1 })
    expect(st.people.h).toMatchObject({ games: 3, wins: 1, tens: 1 })
    expect(Object.values(st.people).reduce((x, p) => x + p.balance, 0)).toBe(0)
    expect(st.best?.date).toBe('2026-11-20')
  })
  it('đã thanh toán: có dấu, chỉ buổi đã kết thúc và đã đánh dấu', () => {
    // Buổi 2: Tùng thua 4 lá, Hải thắng 4 lá.
    expect(clubStats([s2]).people.t.settledLa).toBe(0)
    const st = clubStats([{ ...s2, paid: ['t', 'h'] }])
    expect(st.people.t.settledLa).toBe(-4)
    expect(st.people.h.settledLa).toBe(4)
    expect(clubStats([{ ...s2, ended: false, paid: ['t'] }]).people.t.settledLa).toBe(0)
  })
  it('đếm số lần thắng dọn bàn', () => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')])
    g = finishGame(g, { t: { ...R(0), d: true }, h: R(3) }, RULES)
    g = finishGame(g, { t: R(2), h: R(0) }, RULES)
    const st = clubStats([{ ...s2, groups: [g] }])
    expect(st.people.t.clears).toBe(1)
    expect(st.people.h.clears).toBe(0)
  })
  it('chỉ tính buổi từ ngày chọn', () => {
    const st = clubStats([s1, s2], '2026-12-01')
    expect(st.sessions).toBe(1)
    expect(st.games).toBe(1)
    expect(st.people.m).toBeUndefined()
    expect(st.best).toEqual({ id: 'h', la: 4, date: '2026-12-02' })
  })
  it('số buổi từng người; lá bàn chỉ tính buổi quy tiền bàn ra lá', () => {
    const st = clubStats([s1, s2])
    expect(st.people.t.sessions).toBe(2)
    expect(st.people.m.sessions).toBe(1)
    expect(st.people.t.feeLa).toBe(0)
    // Buổi 2 quy ra lá: 60.000đ, 1 lá = 10.000đ, Tùng trả quán: Hải góp 3 lá cho Tùng.
    const s3: Session = { ...s2, rate: 10000, fee: { amount: 60000, payer: 't', split: 'equal', mode: 'la' } }
    const st2 = clubStats([s1, s3])
    expect(st2.people.t.feeLa).toBe(3)
    expect(st2.people.h.feeLa).toBe(-3)
  })
  it('phí dịch vụ: phần chia của từng người theo buổi, người trả quán vẫn chịu phần của mình', () => {
    // Buổi 1 góp tiền mặt 100.000đ chia đều 3 người; buổi 2 quy ra lá: 60.000đ = 6 lá, Tùng trả quán.
    const s3: Session = { ...s2, rate: 10000, fee: { amount: 60000, payer: 't', split: 'equal', mode: 'la' } }
    const st = clubStats([s1, s3])
    expect(st.people.t.serviceLa).toBe(3)
    expect(st.people.h.serviceLa).toBe(3)
    expect(st.people.m.serviceLa).toBe(0)
    expect(st.people.h.serviceMoney - 30000).toBeGreaterThanOrEqual(33000)
    expect(st.people.m.serviceMoney).toBeGreaterThanOrEqual(33000)
    expect(Object.values(st.people).reduce((x, p) => x + p.serviceMoney, 0)).toBe(160000)
    expect(serviceShares(s3)).toEqual({ t: { la: 3, money: 30000 }, h: { la: 3, money: 30000 } })
    expect(serviceShares({ ...s3, fee: undefined })).toEqual({})
    // Buổi góp tiền mặt có quy đổi cũng quy ra lá: 100.000đ / 10.000đ = 10 lá chia 3 người.
    const cash = serviceShares({ ...s1, rate: 10000 })
    expect(Object.values(cash).reduce((n, x) => n + x.la, 0)).toBe(10)
    expect(Object.values(cash).every((x) => x.money === x.la * 10000)).toBe(true)
    const st2 = clubStats([{ ...s1, rate: 10000 }, s3])
    expect(Object.values(st2.people).reduce((x, p) => x + p.serviceLa, 0)).toBe(16)
  })
  it('chi tiết công nợ: lá được trả lại khi ứng tiền trả quán, phần góp tiền mặt; cộng lại khớp số còn lại', () => {
    // Buổi 1 góp tiền mặt 90.000đ (9 lá) chia đều 3 người; buổi 2 quy ra lá 60.000đ (6 lá), Tùng trả quán.
    const cash: Session = { ...s1, rate: 10000, fee: { amount: 90000, payer: 'h', split: 'equal', mode: 'cash' } }
    const la: Session = { ...s2, rate: 10000, fee: { amount: 60000, payer: 't', split: 'equal', mode: 'la' }, paid: ['t', 'h'] }
    const st = clubStats([cash, la])
    const t = st.people.t
    expect(t).toMatchObject({ serviceLa: 6, payerLa: 6, payerN: 1, cashLa: 3, cashN: 1 })
    expect(st.people.h).toMatchObject({ serviceLa: 6, payerLa: 0, cashLa: 3, cashN: 1 })
    for (const p of Object.values(st.people)) {
      // Lãi lỗ + lá được trả lại + phần góp tiền mặt − đã thanh toán = lá chơi + lá bàn − đã thanh toán.
      expect(p.balance - p.serviceLa + p.payerLa + p.cashLa - p.settledLa).toBe(p.balance + p.feeLa - p.settledLa)
    }
    expect(st.noPayer).toEqual([])
  })
  it('buổi quy ra lá mà chưa chọn người trả quán: báo số lá chưa có ai nhận', () => {
    const la: Session = { ...s2, title: 'Buổi thiếu', rate: 10000, fee: { amount: 60000, payer: null, split: 'equal', mode: 'la' } }
    const st = clubStats([s1, la])
    expect(st.noPayer).toEqual([{ id: '2', title: 'Buổi thiếu', date: '2026-12-02', la: 6 }])
    expect(Object.values(st.people).reduce((x, p) => x + p.feeLa, 0)).toBe(-6)
  })
})
describe('luật chấp', () => {
  it('thêm cặp; cặp đã có (kể cả chiều ngược) hay cùng một người thì không thêm', () => {
    let l = addChap([], 'c', 'j', 2)
    expect(l).toEqual([{ from: 'c', to: 'j', n: 2 }])
    expect(chapTaken(l, 'j', 'c')).toBe(true)
    expect(addChap(l, 'j', 'c', 1)).toBe(l)
    expect(addChap(l, 'c', 'j', 3)).toBe(l)
    expect(addChap(l, 't', 't', 1)).toBe(l)
    l = addChap(l, 'j', 't', 1)
    expect(l).toHaveLength(2)
  })
  it('số lỗ 10 giữ trong 1..10; bỏ người khỏi buổi thì bỏ luôn các cặp của người đó', () => {
    const l = addChap(addChap([], 'c', 'j', 0), 't', 'c', 99)
    expect(l.map((x) => x.n)).toEqual([1, 10])
    expect(setChapN(l, 0, 5)[0].n).toBe(5)
    expect(setChapN(l, 0, -2)[0].n).toBe(1)
    expect(pruneChap(l, ['c', 'j'])).toEqual([{ from: 'c', to: 'j', n: 1 }])
  })
  it('gắn luật chấp vào luật buổi; xoá hết thì bỏ hẳn trường chap', () => {
    const r = withChap(RULES, [{ from: 'c', to: 'j', n: 2 }])
    expect(r.chap).toEqual([{ from: 'c', to: 'j', n: 2 }])
    expect('chap' in withChap(r, [])).toBe(false)
    expect(withChap(r, []).cards).toBe(RULES.cards)
  })
})
describe('bỏ thành viên', () => {
  // Xuân được thêm vào buổi sau khi đã chơi xong 1 ván, chưa chơi ván nào.
  const g0 = addPlayer(finishGame(newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải')]), { t: R(0), h: R(3) }, RULES), P('x', 'Xuân'))
  const s: Session = { id: 's', club: '123456', title: 's', place: '', date: '2026-12-09', rules: RULES, groups: [g0], ended: false, createdBy: 'u', updatedAt: 0 }
  it('đã có ván chơi thì không bỏ được; chỉ được thêm vào buổi mà chưa chơi thì bỏ được', () => {
    expect(memberInUse([s], 't')).toBe(true)
    expect(memberInUse([s], 'x')).toBe(false)
    expect(memberInUse([], 't')).toBe(false)
  })
  it('có số chơi giấy, trả quán, làm kế toán hay đã thanh toán thì không bỏ được', () => {
    expect(memberInUse([{ ...s, paper: { x: -3, t: 3 } }], 'x')).toBe(true)
    expect(memberInUse([{ ...s, paper: { x: 0 } }], 'x')).toBe(false)
    // Có tên trong một bảng giấy (dù số 0) cũng là đã dùng.
    expect(memberInUse([{ ...s, papers: [{ id: 'a', players: ['x', 't'], values: {}, at: 1 }] }], 'x')).toBe(true)
    expect(memberInUse([{ ...s, fee: { amount: 100000, payer: 'x', split: 'equal' } }], 'x')).toBe(true)
    expect(memberInUse([{ ...s, accountant: 'x' }], 'x')).toBe(true)
    expect(memberInUse([{ ...s, paid: ['x'] }], 'x')).toBe(true)
  })
})
describe('công nợ chưa thanh toán', () => {
  const rules = RULES
  const mk = (id: string, date: string, res: Record<string, Result>, extra: Partial<Session> = {}): Session => {
    const g = finishGame(newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')]), res, rules)
    return { id, club: '123456', title: id, place: '', date, rules, groups: [g], ended: true, createdBy: 'u', updatedAt: 0, ...extra }
  }
  const bal = (s: Session) => payStatus(s).balance
  // Mỗi buổi: Tùng thắng, Hải và Minh thua.
  const a = mk('a', '2026-11-25', { t: R(0), h: R(2), m: R(3) })
  const b = mk('b', '2026-12-05', { t: R(0), h: R(1), m: R(4) })
  it('cộng dồn cả người âm lẫn người dương, ngày tính từ buổi cũ nhất cùng chiều', () => {
    const list = openBalances([a, b], '2026-12-10')
    expect(list.map((d) => d.id).sort()).toEqual(['h', 'm', 't'])
    expect(list.find((d) => d.id === 'h')).toMatchObject({ la: bal(a).h + bal(b).h, since: '2026-11-25', days: 15, sessions: 2 })
    const t = list.find((d) => d.id === 't')!
    expect(t.la).toBe(bal(a).t + bal(b).t)
    expect(t.la).toBeGreaterThan(0)
  })
  it('đã đánh dấu thanh toán, buổi chưa kết thúc: không tính', () => {
    const list = openBalances([{ ...a, paid: ['h', 't'] }, { ...b, ended: false }], '2026-12-10')
    expect(list.map((d) => d.id)).toEqual(['m'])
    expect(list[0]).toMatchObject({ since: '2026-11-25', days: 15, sessions: 1 })
    expect(openBalances([{ ...a, paid: ['h', 'm', 't'] }], '2026-12-10')).toEqual([])
  })
  it('buổi thắng bù trừ buổi thua; bằng 0 thì không hiện', () => {
    // Buổi c: Hải thắng, Tùng thua.
    const c = mk('c', '2026-12-08', { h: R(0), t: R(5), m: R(1) })
    const net = (id: string) => bal(a)[id] + bal(b)[id] + bal(c)[id]
    const list = openBalances([a, b, c], '2026-12-10')
    for (const id of ['t', 'h', 'm']) {
      const d = list.find((x) => x.id === id)
      if (net(id)) expect(d?.la).toBe(net(id))
      else expect(d).toBeUndefined()
    }
    // Thua 2 lá rồi thắng đúng 2 lá: bằng 0, không hiện.
    const x = mk('x', '2026-12-01', { t: R(0), h: R(2), m: R(0, false) })
    const y = mk('y', '2026-12-02', { h: R(0), t: R(2), m: R(0, false) })
    if (bal(x).h + bal(y).h === 0) expect(openBalances([x, y], '2026-12-10').map((d) => d.id)).not.toContain('h')
  })
  it('người âm trước, người dương sau; cùng chiều thì lâu ngày trước', () => {
    const list = openBalances([{ ...a, paid: ['h'] }, b], '2026-12-10')
    const neg = list.filter((d) => d.la < 0)
    expect(list.slice(0, neg.length)).toEqual(neg)
    expect(neg.map((d) => [d.id, d.days])).toEqual([['m', 15], ['h', 5]])
    expect(list[list.length - 1].id).toBe('t')
  })
})
describe('thanh toán sau buổi', () => {
  let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh'), P('l', 'Long')])
  g = finishGame(g, { t: R(0), h: R(3), m: R(1), l: R(0, false) }, RULES)
  const s0: Session = { id: 's', club: '123456', title: 's', place: '', date: '2026-12-09', rules: RULES, groups: [g], ended: true, createdBy: 'u', updatedAt: 0 }
  it('ai có lá khác 0 mới phải thanh toán; buổi cũ chưa ai xong', () => {
    const p = payStatus(s0)
    expect(p.due.sort()).toEqual(['h', 'm', 't'])
    expect(p.open.length).toBe(3)
    expect(p.owedLeft).toBe(4)
    expect(p.done).toBe(false)
  })
  it('đánh dấu từng người, bấm lại thì bỏ, đủ hết thì xong', () => {
    let s = togglePaid(s0, 'h')
    expect(payStatus(s).owedLeft).toBe(1)
    s = togglePaid(togglePaid(s, 'm'), 't')
    expect(payStatus(s).done).toBe(true)
    s = togglePaid(s, 'm')
    expect(payStatus(s).open).toEqual(['m'])
  })
})

describe('tiền bàn', () => {
  // Ván 1: Tùng, Hải, Minh. Ván 2: Minh nghỉ, Long vào. Ván 3: cả Tùng, Hải, Long.
  let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')])
  g = finishGame(g, { t: R(0), h: R(2), m: R(1) }, RULES)
  g = addPlayer(removePlayer(g, 'm'), P('l', 'Long'))
  g = finishGame(g, Object.fromEntries(currentGame(g).order.map((id, i) => [id, R(i === 0 ? 0 : 1)])), RULES)
  g = finishGame(g, Object.fromEntries(currentGame(g).order.map((id, i) => [id, R(i === 0 ? 0 : 1)])), RULES)
  const mk = (fee: Session['fee']): Session => ({ id: 's', club: '123456', title: 's', place: '', date: '2026-12-09', rules: RULES, groups: [g], ended: true, createdBy: 'u', updatedAt: 0, fee })
  it('chia đều cho người có chơi, làm tròn nghìn, tổng đúng bằng tiền bàn', () => {
    const sh = feeShares(mk({ amount: 200000, payer: null, split: 'equal' }))
    expect(Object.keys(sh).sort()).toEqual(['h', 'l', 'm', 't'])
    expect(Object.values(sh).every((v) => v % 1000 === 0)).toBe(true)
    expect(Object.values(sh).reduce((a, b) => a + b, 0)).toBe(200000)
  })
  it('chia theo số ván: Tùng, Hải 3 ván, Long 2 ván, Minh 1 ván', () => {
    expect(feeShares(mk({ amount: 180000, payer: null, split: 'games' }))).toEqual({ t: 60000, h: 60000, l: 40000, m: 20000 })
  })
  it('bỏ chọn người không góp: phần của họ chia cho người còn lại', () => {
    const s = mk({ amount: 180000, payer: null, split: 'equal', skip: ['m'] })
    expect(feePeople(s).sort()).toEqual(['h', 'l', 'm', 't'])
    expect(feeShares(s)).toEqual({ t: 60000, h: 60000, l: 60000 })
    expect(feeShares(mk({ amount: 140000, payer: null, split: 'games', skip: ['l'] }))).toEqual({ t: 60000, h: 60000, m: 20000 })
  })
  it('người trả quán không góp thì nhận lại cả tiền bàn', () => {
    const s = mk({ amount: 180000, payer: 'm', split: 'equal', skip: ['m'] })
    expect(feeMoney(s)).toEqual({ t: -60000, h: -60000, l: -60000, m: 180000 })
    const la = { ...mk({ amount: 180000, payer: 'm', split: 'equal', mode: 'la', skip: ['m'] }), rate: 10000 }
    expect(feeLa(la)).toEqual({ t: -6, h: -6, l: -6, m: 18 })
  })
  it('người trả tiền bàn được nhận lại phần người khác; ai có tiền bàn cũng phải thanh toán', () => {
    const s = mk({ amount: 180000, payer: 'm', split: 'games' })
    expect(feeMoney(s)).toEqual({ t: -60000, h: -60000, l: -40000, m: 160000 })
    const p = payStatus(s)
    expect(p.due.sort()).toEqual(['h', 'l', 'm', 't'])
    expect(p.moneyLeft).toBe(160000)
  })
  it('quy ra lá: 180.000đ, 1 lá = 10.000đ thành 18 lá, chia theo ván, cộng vào số dư', () => {
    const s = { ...mk({ amount: 180000, payer: 'm', split: 'games', mode: 'la' }), rate: 10000 }
    expect(feeInLa(s)).toBe(true)
    expect(feeLa(s)).toEqual({ t: -6, h: -6, l: -4, m: 16 })
    expect(feeMoney(s)).toEqual({})
    const plain = payStatus(mk(undefined)).balance
    const p = payStatus(s)
    for (const id of ['t', 'h', 'l', 'm']) expect(p.balance[id]).toBe((plain[id] ?? 0) + feeLa(s)[id])
    expect(Object.values(p.balance).reduce((a, b) => a + b, 0)).toBe(0)
  })
  describe('làm tròn: dư thì người thắng nhiều nhất trả thêm, thiếu thì người thua nhiều nhất được bớt', () => {
    // Chỉ chơi giấy để đặt sẵn ai thắng, ai thua: An thắng nhất, Dũng thua nhất, rồi Cường.
    const four = newGroup('A', 'Bàn', [P('a', 'An'), P('b', 'Bình'), P('c', 'Cường'), P('d', 'Dũng')])
    const three = newGroup('A', 'Bàn', [P('a', 'An'), P('b', 'Bình'), P('c', 'Cường')])
    const paper3 = { a: 7, b: -3, c: -4 }
    const ses = (g: Group, paper: Record<string, number>, fee: Session['fee'], rate?: number): Session => ({ ...mk(fee), groups: [g], paper, rate })
    it('100.000đ / 3 = 33.333đ: làm tròn 33.000đ, còn dư 1.000đ thì An (thắng nhất) trả thêm', () => {
      const r = feeSplit(ses(three, paper3, { amount: 100000, payer: null, split: 'equal' }))
      expect(r.shares).toEqual({ a: 34000, b: 33000, c: 33000 })
      expect(r.extra).toEqual({ a: 1000 })
    })
    it('200.000đ / 3 = 66.667đ: làm tròn 67.000đ, thừa 1.000đ thì Cường (thua nhất) được bớt', () => {
      const r = feeSplit(ses(three, paper3, { amount: 200000, payer: null, split: 'equal' }))
      expect(r.shares).toEqual({ a: 67000, b: 67000, c: 66000 })
      expect(r.extra).toEqual({ c: -1000 })
    })
    it('quy ra lá 11 lá / 3 = 3,67: làm tròn 4 lá, thừa 1 lá thì Cường chỉ góp 3 lá', () => {
      expect(feeLa(ses(three, paper3, { amount: 110000, payer: null, split: 'equal', mode: 'la' }, 10000))).toEqual({ a: -4, b: -4, c: -3 })
    })
    it('10 lá / 4 = 2,5: làm tròn 3 lá, thừa 2 lá thì người thua nhất và thua nhì mỗi người bớt 1', () => {
      const s = ses(four, { a: 9, b: -2, c: -3, d: -4 }, { amount: 100000, payer: null, split: 'equal', mode: 'la' }, 10000)
      expect(feeLa(s)).toEqual({ a: -3, b: -3, c: -2, d: -2 })
    })
    it('chia hết thì không ai thêm bớt', () => {
      expect(feeSplit(ses(three, paper3, { amount: 90000, payer: null, split: 'equal' })).extra).toEqual({})
    })
  })
  it('chơi giấy: cộng vào số dư, thanh toán, thống kê; người chỉ chơi giấy cũng chia tiền bàn', () => {
    const live = payStatus(mk(undefined)).balance
    const s = { ...mk({ amount: 100000, payer: null, split: 'games' }), paper: { t: 10, h: -4, x: -6, l: 0 } }
    expect(paperOf(s)).toEqual({ t: 10, h: -4, x: -6 })
    const b = playBalance(s)
    expect(b.t).toBe(live.t + 10)
    expect(b.h).toBe(live.h - 4)
    expect(b.x).toBe(-6)
    expect(Object.values(payStatus(s).balance).reduce((a, v) => a + v, 0)).toBe(0)
    expect(Object.keys(feeShares(s)).sort()).toEqual(['h', 'l', 'm', 't', 'x'])
    expect(feeShares(s).x).toBe(0)
    const st = clubStats([s])
    expect(st.people.x).toMatchObject({ balance: -6, sessions: 1, games: 0 })
    expect(st.people.t.sessions).toBe(1)
    expect(clubTotals([s]).x).toMatchObject({ balance: -6, sessions: 1 })
  })
  it('buổi chỉ chơi giấy: theo số ván thì chia đều', () => {
    const s: Session = { ...mk({ amount: 90000, payer: null, split: 'games' }), groups: [newGroup('A', 'Bàn', [P('a', 'An'), P('b', 'Bình'), P('c', 'Cường')])], paper: { a: 7, b: -3, c: -4 } }
    expect(feeShares(s)).toEqual({ a: 30000, b: 30000, c: 30000 })
    expect(topWinners(s)).toEqual(['a'])
  })
  it('chia đều được thì không ai trả thêm', () => {
    expect(feeSplit(mk({ amount: 200000, payer: null, split: 'equal' })).extra).toEqual({})
  })
  it('chọn quy ra lá nhưng chưa đặt quy đổi thì vẫn tính tiền mặt', () => {
    const s = mk({ amount: 180000, payer: 'm', split: 'games', mode: 'la' })
    expect(feeLa(s)).toEqual({})
    expect(feeMoney(s).m).toBe(160000)
  })
})

describe('kế toán buổi chơi', () => {
  it('ai khác kế toán mà còn lá hay tiền thì có một dòng chuyển', () => {
    const moves = accountantMoves({ a: -5, b: 3, k: 2, z: 0 }, { a: -10000, b: 0, k: 10000 }, 'k')
    expect(moves).toEqual([
      { id: 'a', la: -5, money: -10000 },
      { id: 'b', la: 3, money: 0 },
    ])
  })
})

describe('thanh toán nhiều buổi', () => {
  const mk = (id: string, res: Record<string, Result>, extra: Partial<Session> = {}): Session => {
    const g = finishGame(newGroup('A', 'Bàn', Object.keys(res).map((k) => P(k, k))), res, RULES)
    return { id, club: '123456', title: id, place: '', date: '2026-12-09', rules: RULES, groups: [g], ended: true, createdBy: 'u', updatedAt: 0, ...extra }
  }
  const a = mk('a', { t: R(0), h: R(3) }, { fee: { amount: 100000, payer: 't', split: 'equal' } })
  const b = mk('b', { h: R(0), t: R(1), m: R(2) })
  it('cộng lá và tiền bàn của các buổi đã chọn', () => {
    const c = combinePay([a, b])
    expect(c.la).toEqual({ t: 2, h: 0, m: -2 })
    expect(c.money).toEqual({ t: 50000, h: -50000, m: 0 })
    expect(c.sessionsOf).toEqual({ t: ['a', 'b'], h: ['a', 'b'], m: ['b'] })
  })
  it('đánh dấu một người ở mọi buổi; buổi đã trả rồi thì không cộng nữa', () => {
    const marked = [a, b].map((s) => setPaid(s, 'h', true))
    expect(marked.every((s) => payStatus(s).paid.has('h'))).toBe(true)
    expect(combinePay(marked).isDone('h')).toBe(true)
    const c = combinePay([setPaid(a, 't', true), b])
    expect(c.la.t).toBe(-1)
    expect(c.money.t).toBe(0)
  })
})

describe('tính lá chấp khi ghi ván', () => {
  // Thứ tự Hải, Tùng, Minh, Xuân: Hải đánh ngay trước Tùng. Tùng chấp Hải 3 lỗ, chấp Minh 1 lỗ. Tùng thắng.
  const order = ['h', 't', 'm', 'x']
  const rules: Rules = withChapLa({ cards: 9, momFirst: true, momDouble: false, chap: [{ from: 't', to: 'h', n: 3 }, { from: 't', to: 'm', n: 1 }] })
  const res = (c: number, r: number, chap?: { c: number; r: number }) => ({ h: R(5), t: { ...R(0, false, c, r), ...(chap ? { chap } : {}) }, m: R(3), x: R(7) })
  const nameOf = (id: string) => id

  it('ván lưu trước khi có tính năng (không có chapLa) giữ nguyên số lá cũ', () => {
    const { chapLa: _x, ...old } = rules
    expect(scoreGame(order, res(2, 0), old)).toEqual({ h: -7, t: 21, m: -5, x: -9 })
  })

  it('chỉ ăn lỗ 10 chung: người được chấp trả c − k lá (ít nhất 0), người khác trả đủ', () => {
    expect(scoreGame(order, res(2, 0), rules)).toEqual({ h: -5, t: 18, m: -4, x: -9 })
  })

  it('chỉ ăn lỗ 10 riêng: người đánh trước được chấp thì đền (r − k) × N lá', () => {
    expect(scoreGame(order, res(0, 4), rules)).toEqual({ h: -9, t: 19, m: -3, x: -7 })
    expect(scoreGame(order, res(0, 2), rules)).toEqual({ h: -5, t: 15, m: -3, x: -7 })
  })

  it('ăn cả chung lẫn riêng, chấp người đánh trước: nhiều cách chia thì bắt chọn mới lưu được', () => {
    const s = chapSplit(order, res(2, 2), rules, 't')
    expect(s).toMatchObject({ to: 'h', k: 3, need: 3, minC: 1, maxC: 2, pick: null })
    expect(checkDraft(order, res(2, 2), rules, nameOf)).toBe('Chia hết 3 lỗ chấp của t cho h vào lỗ 10 chung / riêng.')
    // Chia chưa hết (1 + 1 < 3) cũng chưa lưu được.
    expect(checkDraft(order, res(2, 2, { c: 1, r: 1 }), rules, nameOf)).not.toBeNull()
    expect(checkDraft(order, res(2, 2, { c: 1, r: 2 }), rules, nameOf)).toBeNull()
    // Hải: chung 2 − 1 = 1 lá, đền (2 − 2) × 4 = 0. Minh chấp 1: 1 lá. Xuân 2 lá.
    expect(scoreGame(order, res(2, 2, { c: 1, r: 2 }), rules)).toEqual({ h: -6, t: 19, m: -4, x: -9 })
    expect(scoreGame(order, res(2, 2, { c: 2, r: 1 }), rules)).toEqual({ h: -9, t: 22, m: -4, x: -9 })
  })

  it('số lỗ 10 không quá số chấp: trừ hết cho người được chấp, không phải hỏi', () => {
    expect(chapSplit(order, res(1, 1), rules, 't')?.pick).toEqual({ c: 1, r: 1 })
    expect(checkDraft(order, res(1, 1), rules, nameOf)).toBeNull()
    expect(scoreGame(order, res(1, 1), rules)).toEqual({ h: -5, t: 16, m: -3, x: -8 })
  })

  it('không chấp người đánh trước: chung trừ cho người được chấp, riêng đền đủ', () => {
    const r2: Rules = { ...rules, chap: [{ from: 't', to: 'm', n: 1 }] }
    expect(chapSplit(order, res(2, 2), r2, 't')).toBeNull()
    expect(scoreGame(order, res(2, 2), r2)).toEqual({ h: -15, t: 28, m: -4, x: -9 })
  })

  it('người được chấp ăn lỗ 10 thì người chấp vẫn bị tính như thường', () => {
    const r = { h: R(0, false, 1, 0), t: R(2), m: R(3), x: R(7) }
    expect(scoreGame(order, r, rules).t).toBe(-2 - 1)
  })

  it('lưu ván chỉ giữ cách chia khi thật sự phải chọn', () => {
    expect(tidyChap(order, res(1, 1, { c: 0, r: 1 }), rules).t.chap).toBeUndefined()
    expect(tidyChap(order, res(2, 2, { c: 1, r: 2 }), rules).t.chap).toEqual({ c: 1, r: 2 })
    expect(tidyChap(order, res(2, 0, { c: 1, r: 2 }), rules).t.chap).toBeUndefined()
  })
})

describe('chi tiết thành viên', () => {
  // Buổi 1 (01/11): Tùng thắng 2 ván, Hải thắng 1. Buổi 2 (05/11): Hải thắng cả 2 ván.
  const mkS = (id: string, date: string, wins: string[], ended = true, paid: string[] = []): Session => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')])
    for (const w of wins) g = finishGame(g, Object.fromEntries(currentGame(g).order.map((x) => [x, R(x === w ? 0 : x === 'm' ? 3 : 1)])), RULES)
    return { id, club: '1', title: id, place: '', date, rules: RULES, groups: [g], ended, paid, createdBy: 'u', updatedAt: 0 }
  }
  const s1 = mkS('a', '2026-11-01', ['t', 't', 'h'], true, ['t', 'h', 'm'])
  const s2 = mkS('b', '2026-11-05', ['h', 'h'], false)
  it('đếm buổi, ván, đường cộng dồn, kỷ lục', () => {
    const d = memberDetail([s2, s1], 't')
    expect(d.sessions.map((x) => x.s.id)).toEqual(['b', 'a'])
    expect(d.sessions[1]).toMatchObject({ games: 3, wins: 2, pay: 'paid' })
    expect(d.sessions[0]).toMatchObject({ games: 2, wins: 0, pay: 'live' })
    const b1 = playBalance(s1).t
    const b2 = playBalance(s2).t
    expect(d.curve).toEqual([b1, b1 + b2])
    expect(d.streak).toBe(2)
    expect(d.bestSession).toEqual({ la: b1, date: '2026-11-01' })
    expect(d.worstSession).toBeNull()
    expect(memberDetail([s1, { ...s2, ended: true }], 't').worstSession).toEqual({ la: b2, date: '2026-11-05' })
    expect(d.sessionWins).toBe(1)
    expect(d.fair).toBeCloseTo(5 / 3)
  })
  it('mức công bằng: bàn 3 người là 1/3, bàn 4 người là 1/4 mỗi ván', () => {
    let g = newGroup('A', 'Bàn', [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh'), P('x', 'Xuân')])
    g = finishGame(g, Object.fromEntries(currentGame(g).order.map((x) => [x, R(x === 't' ? 0 : 1)])), RULES)
    const four: Session = { ...s1, id: 'c', date: '2026-11-07', groups: [g] }
    const d = memberDetail([s1, four], 't')
    expect(d.fair).toBeCloseTo(3 / 3 + 1 / 4)
    expect(Math.round((d.fair / 4) * 100)).toBe(31)
    expect(memberDetail([s1, four], 'x').fair).toBeCloseTo(1 / 4)
  })
  it('đối đầu: tổng lá với từng người bằng tổng lá chơi', () => {
    const d = memberDetail([s1, s2], 't')
    expect(d.rivals.reduce((n, r) => n + r.la, 0)).toBe(playBalance(s1).t + playBalance(s2).t)
    const h = d.rivals.find((r) => r.id === 'h')!
    expect(h).toMatchObject({ games: 5, won: 2, lost: 3 })
  })
  it('lọc theo ngày', () => {
    expect(memberDetail([s1, s2], 't', '2026-11-02').sessions.map((x) => x.s.id)).toEqual(['b'])
  })
  it('công nợ: chỉ tính buổi đã kết thúc chưa thanh toán', () => {
    const done2 = { ...s2, ended: true }
    const t = memberDebt([s1, done2], 't', '2026-11-10')
    expect(t).toMatchObject({ owe: -playBalance(s2).t, oweSessions: 1, since: '2026-11-05', days: 5, get: 0 })
    expect(memberDebt([s1, s2], 't', '2026-11-10').oweSessions).toBe(0)
    expect(memberDebt([s1, done2], 'h', '2026-11-10')).toMatchObject({ owe: 0, get: playBalance(s2).h, getSessions: 1 })
  })
})

describe('chơi giấy nhiều bảng', () => {
  const g0 = newGroup('A', 'Bàn', [P('c', 'Châu'), P('j', 'Jack'), P('p', 'Pang')])
  const s: Session = { id: 's', club: '123456', title: 's', place: '', date: '2026-12-11', rules: RULES, groups: [g0], ended: false, createdBy: 'u', updatedAt: 0 }
  const hung = P('h', 'Hùng')

  it('buổi cũ chỉ có paper thì coi là một bảng, số giữ nguyên', () => {
    const old = { ...s, paper: { c: 6, j: -2, p: -4, x: 0 } }
    expect(paperTables(old)).toEqual([{ id: 'cu', players: ['c', 'j', 'p'], values: { c: 6, j: -2, p: -4 }, at: 0 }])
    expect(paperOf(old)).toEqual({ c: 6, j: -2, p: -4 })
    expect(paperTables(s)).toEqual([])
  })

  it('cộng dồn các bảng vào kết quả buổi, paper luôn là tổng', () => {
    const old = { ...s, paper: { c: 6, j: -2, p: -4 } }
    const s2 = putPaperTable(old, { id: 'b2', players: ['c', 'h'], values: { c: -3, h: 3, p: 9 }, at: 5 }, [hung])
    // Số của người không có trong bảng (p) bị bỏ.
    expect(s2.papers?.map((t) => t.values)).toEqual([{ c: 6, j: -2, p: -4 }, { c: -3, h: 3 }])
    expect(s2.paper).toEqual({ c: 3, j: -2, p: -4, h: 3 })
    expect(paperOf(s2)).toEqual(s2.paper)
    expect(paperCount(s2)).toEqual({ c: 2, j: 1, p: 1, h: 1 })
    expect(playBalance(s2)).toEqual({ c: 3, j: -2, p: -4, h: 3 })
    // Hùng chưa vào buổi: được thêm vào danh sách người, không vào ván đang chơi.
    expect(s2.groups[0].players.map((p) => p.id)).toEqual(['c', 'j', 'p', 'h'])
    expect(currentGame(s2.groups[0]).order).toEqual(['c', 'j', 'p'])
  })

  it('sửa bảng thì thay đúng bảng đó, xoá bảng thì bỏ số của bảng', () => {
    const s2 = putPaperTable(putPaperTable(s, { id: 'a', players: ['c', 'j'], values: { c: 2, j: -2 }, at: 1 }), { id: 'b', players: ['j', 'p'], values: { j: 5, p: -5 }, at: 2 })
    const s3 = putPaperTable(s2, { id: 'a', players: ['c', 'p'], values: { c: 1, p: -1 }, at: 1 })
    expect(s3.papers?.map((t) => t.id)).toEqual(['a', 'b'])
    expect(s3.paper).toEqual({ c: 1, p: -6, j: 5 })
    const s4 = dropPaperTable(s3, 'b')
    expect(s4.paper).toEqual({ c: 1, p: -1 })
    expect(dropPaperTable(s4, 'a')).toMatchObject({ papers: [], paper: {} })
  })
})

describe('người vào nhóm', () => {
  it('đọc loại máy từ user agent', () => {
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iPhone')
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14; SM-S918B)')).toBe('Android')
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('Máy tính Windows')
    expect(deviceLabel('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('iPad')
    expect(deviceLabel('curl/8')).toBe('Máy khác')
  })
  it('thành viên đã có người chọn: bỏ tài khoản đã bị xoá, giữ thứ tự danh sách', () => {
    const members = [P('t', 'Tùng'), P('h', 'Hải'), P('m', 'Minh')]
    const j = (uid: string, member: string | null, removedAt?: number) => ({ uid, google: false, device: 'iPhone', joinedAt: 1, seenAt: 1, member, ...(removedAt ? { removedAt } : {}) })
    expect(claimedOf(members, [j('a', 'm'), j('b', 't'), j('c', 'h', 5), j('d', null), j('e', 'x')])).toEqual(['t', 'm'])
  })
  it('gợi ý thành viên trùng tên Google', () => {
    const members = [P('t', 'Tùng'), P('c', 'Châu  TP')]
    expect(guessMember(members, 'châu tp')).toBe('c')
    expect(guessMember(members, 'Lan')).toBeNull()
    expect(guessMember(members, undefined)).toBeNull()
  })
})

describe('luật chấp móm, dọn bàn, thắng cộng lá', () => {
  // Chia 9 lá, móm ×2, dọn bàn ×3, thắng ván cộng 2 lá. a thắng.
  const base: Rules = { cards: 9, momFirst: true, momDouble: true, momMul: 2, clearMul: 3, winBonus: 2 }
  const order = ['a', 'b', 'c']
  const rules = (list: ChapRule[]) => withChapMore(base, list)

  it('chấp móm: người thắng chấp ai thì người đó móm không nhân hệ số; người khác vẫn nhân', () => {
    const res = { a: R(0), b: R(9, true), c: R(9, true) }
    expect(scoreGame(order, res, base)).toEqual({ a: 40, b: -20, c: -20 })
    expect(scoreGame(order, res, rules([{ from: 'a', to: 'b', kind: 'mom' }]))).toEqual({ a: 31, b: -11, c: -20 })
  })
  it('chỉ có tác dụng khi người chấp thắng ván', () => {
    const res = { a: R(9, true), b: R(0), c: R(3) }
    expect(scoreGame(order, res, rules([{ from: 'b', to: 'a', kind: 'mom' }]))).toEqual({ a: -11, b: 16, c: -5 })
    expect(scoreGame(order, res, rules([{ from: 'c', to: 'a', kind: 'mom' }]))).toEqual({ a: -20, b: 25, c: -5 })
  })
  it('chấp dọn bàn: lá không nhân hệ số dọn bàn; người đó móm thì tính móm như thường', () => {
    const res = { a: { ...R(0), d: true }, b: R(4), c: R(9, true) }
    expect(scoreGame(order, res, base)).toEqual({ a: 43, b: -14, c: -29 })
    expect(scoreGame(order, res, rules([{ from: 'a', to: 'b', kind: 'clear' }]))).toEqual({ a: 35, b: -6, c: -29 })
    expect(scoreGame(order, res, rules([{ from: 'a', to: 'c', kind: 'clear' }]))).toEqual({ a: 34, b: -14, c: -20 })
    expect(scoreGame(order, res, rules([{ from: 'a', to: 'c', kind: 'clear' }, { from: 'a', to: 'c', kind: 'mom' }]))).toEqual({ a: 25, b: -14, c: -11 })
  })
  it('chấp thắng cộng lá: người được chấp không trả phần thắng cộng', () => {
    const res = { a: R(0), b: R(3), c: R(1) }
    expect(scoreGame(order, res, rules([{ from: 'a', to: 'b', kind: 'win' }]))).toEqual({ a: 6, b: -3, c: -3 })
  })
  it('chấp qua lại hai chiều: giữa hai người không tính luật đó, ai thắng cũng vậy', () => {
    const list: ChapRule[] = [{ from: 'a', to: 'b', kind: 'mom' }, { from: 'b', to: 'a', kind: 'mom' }]
    expect(scoreGame(order, { a: R(0), b: R(9, true), c: R(2) }, rules(list))).toEqual({ a: 15, b: -11, c: -4 })
    expect(scoreGame(order, { a: R(9, true), b: R(0), c: R(2) }, rules(list))).toEqual({ a: -11, b: 15, c: -4 })
  })
  it('thêm, bỏ luật: không tự chấp mình, không thêm trùng; cho đặt cả chiều ngược lại; bỏ người thì bỏ luật của người đó', () => {
    let list = addChapRule([], 'a', 'b', 'mom')
    expect(addChapRule(list, 'a', 'b', 'mom')).toBe(list)
    expect(addChapRule(list, 'a', 'a', 'mom')).toBe(list)
    list = addChapRule(list, 'b', 'a', 'mom')
    list = addChapRule(list, 'a', 'b', 'win')
    expect(list).toHaveLength(3)
    expect(pruneChapMore(list, ['a', 'c'])).toEqual([])
    expect(withChapMore(base, [])).toEqual(base)
  })
})

describe('ghi chú luật chấp ở ván đã lưu', () => {
  const base: Rules = { cards: 9, momFirst: true, momDouble: true, momMul: 2, clearMul: 3, winBonus: 2 }
  const name = (id: string) => id.toUpperCase()
  it('chỉ ghi luật chấp làm đổi số lá', () => {
    const rules = withChapMore(base, [{ from: 'a', to: 'b', kind: 'mom' }, { from: 'a', to: 'c', kind: 'clear' }, { from: 'a', to: 'c', kind: 'win' }])
    expect(chapMoreNotes(rules, 'a', 'b', R(9, true), false, name)).toEqual(['A chấp móm'])
    // Dọn bàn: người móm tính theo dọn bàn, chấp móm không đổi gì.
    expect(chapMoreNotes(rules, 'a', 'b', R(9, true), true, name)).toEqual([])
    expect(chapMoreNotes(rules, 'a', 'c', R(4), true, name)).toEqual(['A chấp dọn bàn', 'A chấp thắng cộng lá'])
    expect(chapMoreNotes(withChapMore({ ...base, momMul: 1 }, [{ from: 'a', to: 'b', kind: 'mom' }]), 'a', 'b', R(9, true), false, name)).toEqual([])
  })
})
