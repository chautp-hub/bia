import { describe, expect, it } from 'vitest'
import type { Result, Rules, Session } from '../data/types'
import { finishGame, GameChanged, newGroup } from './bia'
import { deleteGameLogged, dropPaperLogged, editGameLogged, gameText, isLatest, logText, logTitle, MAX_LOGS, putPaperLogged, withLog } from './logs'

const R = (n: number, m = false, c = 0, r = 0): Result => ({ n, m, c, r })
const RULES: Rules = { cards: 5, momFirst: true, momDouble: false }
const P = [
  { id: 't', name: 'Tùng', color: '#111' },
  { id: 'h', name: 'Hải', color: '#222' },
]
const ED = { uid: 'u1', who: 'Hải' }
const AT = new Date(2026, 11, 15, 22, 5, 13).getTime()

/** Buổi có 3 ván đã lưu (+ ván đang chơi). */
function session(): Session {
  let g = newGroup('g', 'Bàn 1', P)
  g = finishGame(g, { t: R(0), h: R(3) }, RULES, 0, 'u1', 1000)
  g = finishGame(g, { t: R(2), h: R(0) }, RULES, 1, 'u1', 2000)
  g = finishGame(g, { t: R(0), h: R(4) }, RULES, 2, 'u1', 3000)
  return { id: 's', club: '550011', title: 'Thứ Hai 15/12', place: '', date: '2026-12-15', rules: RULES, groups: [g], ended: false, createdBy: 'u0', updatedAt: 0 }
}

describe('giờ nhập ván', () => {
  it('finishGame ghi giờ nhập khi có', () => {
    const s = session()
    expect(s.groups[0].games.map((x) => x.at)).toEqual([1000, 2000, 3000, undefined])
  })
})

describe('gameText', () => {
  it('mỗi người một dòng, theo thứ tự đánh, có số lá được mất', () => {
    const g = session().groups[0]
    expect(gameText(g.games[0], RULES, (id) => P.find((p) => p.id === id)!.name)).toBe('Tùng thắng (+3)\nHải 3 lá (−3)')
  })
  it('móm, lỗ 10 chung', () => {
    const game = { order: ['t', 'h'], res: { t: R(0, false, 1), h: R(5, true) } }
    expect(gameText(game, RULES, (id) => id)).toContain('h móm')
    expect(gameText(game, RULES, (id) => id)).toContain('lỗ 10 chung ×1')
  })
})

describe('sửa ván có ghi log', () => {
  it('người thường sửa ván gần nhất: ghi log trước và sau', () => {
    const s = session()
    expect(isLatest(s.groups[0], 2)).toBe(true)
    const x = editGameLogged(s, 'g', 2, { t: R(0), h: R(1) }, RULES, JSON.stringify(s.groups[0].games[2].res), ED, AT)
    expect(x.groups[0].games[2].res).toEqual({ t: R(0), h: R(1) })
    expect(x.logs).toHaveLength(1)
    expect(x.logs![0]).toMatchObject({ uid: 'u1', who: 'Hải', act: 'edit', kind: 'live', no: 3, made: 3000, at: AT })
    expect(x.logs![0].before).toBe('Hải 4 lá (−4)\nTùng thắng (+4)')
    expect(x.logs![0].after).toBe('Hải 1 lá (−1)\nTùng thắng (+1)')
  })
  it('người thường không sửa được ván cũ hơn', () => {
    const s = session()
    expect(() => editGameLogged(s, 'g', 0, { t: R(0), h: R(1) }, RULES, undefined, ED, AT)).toThrow(GameChanged)
  })
  it('chủ nhóm sửa được ván cũ', () => {
    const s = session()
    const x = editGameLogged(s, 'g', 0, { t: R(0), h: R(1) }, RULES, undefined, { ...ED, boss: true }, AT)
    expect(x.groups[0].games[0].res).toEqual({ t: R(0), h: R(1) })
    expect(x.logs![0]).toMatchObject({ no: 1, boss: true })
  })
  it('log cũ giữ nguyên, log mới thêm vào cuối', () => {
    let s = session()
    s = editGameLogged(s, 'g', 2, { t: R(0), h: R(1) }, RULES, undefined, ED, AT)
    s = editGameLogged(s, 'g', 2, { t: R(0), h: R(2) }, RULES, undefined, ED, AT + 1)
    expect(s.logs!.map((l) => l.at)).toEqual([AT, AT + 1])
  })
})

describe('xoá ván có ghi log', () => {
  it('xoá và ghi kết quả trước khi xoá', () => {
    const s = session()
    const x = deleteGameLogged(s, 'g', 0, JSON.stringify(s.groups[0].games[0]), { ...ED, boss: true }, AT)
    expect(x.groups[0].games).toHaveLength(3)
    expect(x.logs![0]).toMatchObject({ act: 'delete', no: 1, before: 'Tùng thắng (+3)\nHải 3 lá (−3)' })
    expect(x.logs![0].after).toBeUndefined()
  })
  it('ván đã bị máy khác đổi thì không xoá, không ghi log', () => {
    const s = session()
    expect(deleteGameLogged(s, 'g', 0, JSON.stringify(s.groups[0].games[1]), ED, AT)).toBe(s)
  })
  it('máy chủ trả ván với thứ tự trường khác lúc bấm xoá: vẫn xoá được', () => {
    const s = session()
    const g0 = s.groups[0].games[0]
    const key = JSON.stringify(Object.fromEntries(Object.entries(g0).reverse()))
    expect(deleteGameLogged(s, 'g', 0, key, { ...ED, boss: true }, AT).groups[0].games).toHaveLength(3)
  })
})

describe('bảng giấy có ghi log', () => {
  const t = { id: 'p1', players: ['t', 'h'], values: { t: 5, h: -5 }, at: 1500 }
  it('tạo bảng mới không ghi log', () => {
    expect(putPaperLogged(session(), t, [], ED, AT).logs).toBeUndefined()
  })
  it('sửa bảng ghi log trước, sau', () => {
    const s = putPaperLogged(session(), t, [], ED, AT)
    const x = putPaperLogged(s, { ...t, values: { t: 3, h: -3 } }, [], ED, AT)
    expect(x.logs![0]).toMatchObject({ act: 'edit', kind: 'paper', no: 1, made: 1500, before: 'Tùng +5\nHải −5', after: 'Tùng +3\nHải −3' })
  })
  it('lưu lại mà không đổi số thì không ghi log', () => {
    const s = putPaperLogged(session(), t, [], ED, AT)
    expect(putPaperLogged(s, t, [], ED, AT).logs).toBeUndefined()
  })
  it('xoá bảng ghi log', () => {
    const s = putPaperLogged(session(), t, [], ED, AT)
    const x = dropPaperLogged(s, 'p1', [], ED, AT)
    expect(x.papers).toEqual([])
    expect(x.logs![0]).toMatchObject({ act: 'delete', kind: 'paper', no: 1, before: 'Tùng +5\nHải −5' })
  })
})

describe('hiển thị log', () => {
  it('tiêu đề và chi tiết dạng chữ', () => {
    const x = editGameLogged(session(), 'g', 2, { t: R(0), h: R(1) }, RULES, undefined, { ...ED, gname: 'Hai Nguyen' }, AT)
    const l = x.logs![0]
    expect(logTitle(l)).toBe('Sửa ván 3 (Live)')
    const text = logText(l, 'Thứ Hai 15/12')
    expect(text).toContain('Buổi: Thứ Hai 15/12')
    expect(text).toContain('Người sửa: Hải (tài khoản Google: Hai Nguyen)')
    expect(text).toContain('Thời gian: 22:05:13, thứ Ba 15/12/2026')
    expect(text).toContain('Sau khi sửa:\nHải 1 lá (−1)')
  })
  it('đủ số dòng tối đa thì không ghi thêm', () => {
    const s = { ...session(), logs: Array.from({ length: MAX_LOGS }, () => ({ at: 1, uid: 'u', who: 'a', act: 'edit' as const, kind: 'live' as const, no: 1, before: '' })) }
    expect(withLog(s, s.logs[0]).logs).toHaveLength(MAX_LOGS)
  })
})
