import type { Chap, ChapKind, ChapRule, DraftResult, Exempt, Game, Group, Join, PaperTable, Player, Result, Rules, Session } from '../data/types'

/**
 * Luật bi-a bài của nhóm. Mọi hàm ở đây là hàm thuần, có test trong bia.test.ts.
 *
 * Luật đặt trước buổi (Rules): số lá chia mỗi người, móm đánh ngay sau người thắng hay đánh cuối, móm có nhân 2.
 *
 * Thứ tự ván sau: người thắng (0 lá) đánh đầu; người không móm theo số lá tăng dần; người móm đứng ngay sau
 * người thắng hoặc đứng cuối tuỳ luật. Bằng nhau thì giữ thứ tự ván trước, người chơi tự thỏa thuận rồi đổi tay.
 *
 * Tính lá (đơn vị là lá, không quy ra tiền), N = số người của ván:
 * - người thua mất số lá còn lại; người móm mất số lá chia (×2 nếu bật nhân 2); người thắng cộng tổng số đó;
 * - mỗi lỗ 10 chung ăn 1 lá của từng người còn lại;
 * - mỗi lỗ 10 riêng (đền) ăn N lá của người đánh ngay trước; người đánh số 1 thì người bị ăn là người đánh cuối;
 * - luật chấp trừ bớt lỗ 10 cho người được chấp (xem chapSplit).
 */

export const MAX_PLAYERS = 6
export const MIN_PLAYERS = 2
export const DEFAULT_RULES: Rules = { cards: 9, momFirst: true, momDouble: false, momMul: 1, clearMul: 1 }

/** Hệ số nhân lớn nhất cho móm và dọn bàn. */
export const MAX_MUL = 10

/** Số lá cộng thêm lớn nhất khi thắng ván. */
export const MAX_WIN_BONUS = 20

/** Móm nhân mấy (buổi cũ chỉ có momDouble). */
/** Chấp tối đa mấy lỗ 10 một cặp. */
export const MAX_CHAP = 10

/** Hai người đã có luật chấp với nhau chưa (chiều nào cũng tính). */
export const chapTaken = (list: Chap[], a: string, b: string) => list.some((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a))

/** Thêm "from chấp to n lỗ 10". Cùng một người, hoặc cặp đã có (kể cả chiều ngược lại) thì giữ nguyên. */
export function addChap(list: Chap[], from: string, to: string, n: number): Chap[] {
  if (from === to || chapTaken(list, from, to)) return list
  return [...list, { from, to, n: Math.min(MAX_CHAP, Math.max(1, Math.round(n))) }]
}

/** Đổi số lỗ 10 của cặp thứ i (giữ trong 1..MAX_CHAP). */
export const setChapN = (list: Chap[], i: number, n: number): Chap[] => list.map((x, j) => (j === i ? { ...x, n: Math.min(MAX_CHAP, Math.max(1, Math.round(n))) } : x))

/** Gắn danh sách chấp vào luật; danh sách rỗng thì bỏ hẳn trường `chap` (Firestore không nhận undefined). */
export function withChap(rules: Rules, list: Chap[] | undefined): Rules {
  const { chap: _old, ...rest } = rules
  void _old
  return list?.length ? { ...rest, chap: list } : rest
}

/** Bỏ các cặp có người không còn chơi. */
export const pruneChap = (list: Chap[], players: string[]): Chap[] => list.filter((x) => players.includes(x.from) && players.includes(x.to))

/** `from` có chấp `to` luật `kind` không (luật chấp móm, dọn bàn, thắng cộng lá). */
export const hasChap = (rules: Rules, kind: ChapKind, from: string, to: string) => !!rules.chapMore?.some((x) => x.kind === kind && x.from === from && x.to === to)

/** Thêm "from chấp to" luật `kind`. Tự chấp mình hoặc đã có đúng chiều đó thì giữ nguyên; chiều ngược lại vẫn thêm được. */
export function addChapRule(list: ChapRule[], from: string, to: string, kind: ChapKind): ChapRule[] {
  if (from === to || list.some((x) => x.kind === kind && x.from === from && x.to === to)) return list
  return [...list, { from, to, kind }]
}

/** Gắn danh sách chấp móm, dọn bàn, thắng cộng lá vào luật; rỗng thì bỏ hẳn trường. */
export function withChapMore(rules: Rules, list: ChapRule[] | undefined): Rules {
  const { chapMore: _old, ...rest } = rules
  void _old
  return list?.length ? { ...rest, chapMore: list } : rest
}

/** Bỏ luật chấp móm, dọn bàn, thắng cộng lá của người không còn chơi. */
export const pruneChapMore = (list: ChapRule[], players: string[]): ChapRule[] => list.filter((x) => players.includes(x.from) && players.includes(x.to))

/*
 * Tính lá chấp khi ghi ván (chỉ ván có `rules.chapLa`, xem `withChapLa`). "A chấp B k lỗ": khi A ăn lỗ 10, B được trừ k lỗ.
 * - Lỗ 10 chung (c lỗ): người A chấp k lỗ trả c − k lá (ít nhất 0); người khác vẫn trả c lá.
 * - Lỗ 10 riêng (r lỗ): chỉ người đánh trước bị đền. A chấp người đó k lỗ thì người đó đền (r − k) × N lá (ít nhất 0).
 * - A ăn cả chung lẫn riêng và chấp người đánh trước k lỗ: phải chia hết min(k, c + r) lỗ chấp vào lỗ chung / riêng
 *   (chung không quá c, riêng không quá r). Chỉ một cách chia thì app tự chia, nhiều cách thì người ghi chọn (`Result.chap`).
 * B ăn lỗ 10 thì A vẫn bị tính như thường; lá thắng thua cuối ván không đổi.
 */

/** Ván này có trừ lá chấp không: luật kèm ván có `chapLa` (ván ghi từ khi có tính năng này). */
export const withChapLa = (r: Rules): Rules => (r.chapLa ? r : { ...r, chapLa: true })

/** Số lỗ `from` chấp `to` ở ván này (cả hai phải đang chơi), 0 nếu không chấp hoặc ván không trừ chấp. */
export function chapOf(rules: Rules, order: string[], from: string, to: string): number {
  if (!rules.chapLa || !order.includes(from) || !order.includes(to)) return 0
  return rules.chap?.find((x) => x.from === from && x.to === to)?.n ?? 0
}

type Holes = Pick<Result, 'c' | 'r' | 'chap'>

/** Cách chia lỗ chấp của `p` cho người đánh trước. null nếu `p` không ăn lỗ 10 hoặc không chấp người đó. */
export interface ChapSplit {
  to: string
  /** Số lỗ chấp theo luật. */
  k: number
  /** Số lỗ phải chia hết: min(k, c + r). */
  need: number
  /** Chia vào lỗ chung được từ minC đến maxC, phần còn lại vào lỗ riêng. */
  minC: number
  maxC: number
  /** Cách chia đang dùng; null khi người ghi chưa chọn (chưa lưu được ván). */
  pick: { c: number; r: number } | null
}

export function chapSplit(order: string[], res: Record<string, Holes>, rules: Rules, p: string): ChapSplit | null {
  const { c, r, chap } = res[p] ?? { c: 0, r: 0 }
  if (!c && !r) return null
  const to = victimOf(order, p)
  const k = chapOf(rules, order, p, to)
  if (!k) return null
  const need = Math.min(k, c + r)
  const minC = Math.max(0, need - r)
  const maxC = Math.min(c, need)
  const ok = chap && chap.c >= minC && chap.c <= maxC && chap.c + chap.r === need
  const pick = minC === maxC ? { c: minC, r: need - minC } : ok ? { c: chap.c, r: chap.r } : null
  return { to, k, need, minC, maxC, pick }
}

/** Số lỗ chung / riêng mỗi người được `p` trừ ở ván này (chỉ người có trừ). */
export function chapCuts(order: string[], res: Record<string, Holes>, rules: Rules, p: string): Record<string, { c: number; r: number }> {
  const out: Record<string, { c: number; r: number }> = {}
  const { c } = res[p] ?? { c: 0 }
  const s = chapSplit(order, res, rules, p)
  for (const q of order) {
    if (q === p) continue
    if (s && q === s.to) {
      // Chưa chọn cách chia (chỉ lúc xem trước): tạm dồn vào lỗ riêng trước.
      const x = s.pick ?? { c: s.minC, r: s.need - s.minC }
      if (x.c || x.r) out[q] = x
      continue
    }
    const k = chapOf(rules, order, p, q)
    if (k && c) out[q] = { c: Math.min(c, k), r: 0 }
  }
  return out
}

/** Bỏ cách chia lỗ chấp không còn cần (đã sửa số lỗ 10, hoặc chỉ một cách chia) trước khi lưu. */
export function tidyChap(order: string[], res: Record<string, Result>, rules: Rules): Record<string, Result> {
  return Object.fromEntries(
    Object.entries(res).map(([id, r]) => {
      const s = chapSplit(order, res, rules, id)
      const { chap: _c, ...rest } = r
      return [id, s && s.minC !== s.maxC && s.pick ? { ...rest, chap: s.pick } : rest]
    }),
  )
}

export const momMul = (r: Rules) => r.momMul ?? (r.momDouble ? 2 : 1)

export const COLORS = ['#1a5da8', '#c8241f', '#13714a', '#9a4a0b', '#6b4fa0', '#0e6b66', '#3b4148']

export function winnerOf(order: string[], res: Record<string, Result>): string {
  const w = order.find((id) => res[id]?.n === 0)
  if (!w) throw new Error('Ván chưa có người thắng')
  return w
}

export function nextOrder(prev: string[], res: Record<string, Result>, rules: Rules): string[] {
  const w = winnerOf(prev, res)
  const others = prev.filter((id) => id !== w)
  const mom = others.filter((id) => res[id].m)
  // Array.prototype.sort ổn định: bằng lá thì giữ thứ tự ván trước.
  const rest = others.filter((id) => !res[id].m).sort((a, b) => res[a].n - res[b].n)
  return rules.momFirst ? [w, ...mom, ...rest] : [w, ...rest, ...mom]
}

/** Nhóm người bằng nhau ở ván trước (cùng móm hoặc cùng số lá), theo thứ tự đang đánh. */
export function tieGroups(order: string[], prevRes: Record<string, Result> | null): string[][] {
  if (!prevRes) return []
  const by = new Map<string, string[]>()
  for (const id of order) {
    const r = prevRes[id]
    if (!r || r.n === 0) continue
    const k = r.m ? 'mom' : `n${r.n}`
    by.set(k, [...(by.get(k) ?? []), id])
  }
  return [...by.values()].filter((g) => g.length > 1)
}

/** Người bị ăn lỗ 10 riêng của `p`: người đánh ngay trước, vòng về cuối nếu `p` đánh đầu. */
export function victimOf(order: string[], p: string): string {
  const i = order.indexOf(p)
  return order[(i - 1 + order.length) % order.length]
}

/**
 * Số lá người thua mất cho người thắng. Người móm: số lá ở ô (ít nhất số lá chia, được tăng thêm) nhân hệ số móm.
 * Người thắng dọn bàn (`clear`): số lá của mọi người nhân hệ số dọn bàn, người móm cũng chỉ nhân hệ số dọn bàn.
 * Ngoại lệ (`rules.exempt`) áp cho cả hai phía: người thua được miễn thì không bị nhân, người thắng được miễn
 * thì cũng không được nhân (người miễn dọn bàn thắng thì không tính dọn bàn; người miễn móm thắng thì móm không nhân).
 */
export function lossOf(r: Result, rules: Rules, clear = false, id?: string, winner?: string): number {
  const ex = id ? rules.exempt?.[id] : undefined
  const wx = winner ? rules.exempt?.[winner] : undefined
  // Người thắng chấp người này móm / dọn bàn thì không nhân hệ số đó.
  const chap = (k: ChapKind) => !!id && !!winner && hasChap(rules, k, winner, id)
  if (clear && !ex?.clear && !wx?.clear && !chap('clear')) return r.n * (rules.clearMul ?? 1)
  return r.m && !ex?.mom && !wx?.mom && !chap('mom') ? r.n * momMul(rules) : r.n
}

/** Người thắng có được tính dọn bàn không: phải bấm Dọn bàn và không được miễn dọn bàn. */
export function clearsTable(res: Record<string, Result>, w: string, rules: Rules) {
  return !!res[w]?.d && !rules.exempt?.[w]?.clear
}

/** Số lá lớn nhất nhập được cho người móm (cả bộ bài). */
export const MAX_MOM_CARDS = 52

/** Thắng ván cộng mấy lá (luật `winBonus`), 0 nếu không đặt. */
export const winBonus = (r: Rules) => r.winBonus ?? 0
/** Phần thắng ván cộng lá mà `p` phải trả người thắng `w`: 0 nếu `w` chấp `p` luật thắng cộng lá. */
export const winBonusFrom = (r: Rules, w: string, p: string) => (hasChap(r, 'win', w, p) ? 0 : winBonus(r))

/** Ghi chú của người thắng về phần thắng ván cộng lá: "mỗi người +2", hoặc "2 người +2" khi có người được chấp. Không đặt luật thì rỗng. */
export function winNote(order: string[], rules: Rules, w: string): string {
  const bonus = winBonus(rules)
  if (!bonus) return ''
  const payers = order.filter((p) => p !== w && winBonusFrom(rules, w, p)).length
  return payers === order.length - 1 ? `mỗi người +${bonus}` : payers ? `${payers} người +${bonus}` : ''
}

/** Các luật chấp móm, dọn bàn, thắng cộng lá có tác dụng với người thua `p` ở ván này, để ghi chú: "Châu chấp móm". */
export function chapMoreNotes(rules: Rules, w: string, p: string, r: Result, clear: boolean, name: (id: string) => string): string[] {
  const out: string[] = []
  // Chỉ ghi khi luật chấp làm đổi số lá (hệ số lớn hơn 1). Dọn bàn mà vẫn nhân hệ số dọn bàn thì người móm tính theo dọn bàn, chấp móm không đổi gì.
  const clearCounts = clear && !rules.exempt?.[p]?.clear && !rules.exempt?.[w]?.clear && !hasChap(rules, 'clear', w, p)
  if (r.m && momMul(rules) > 1 && !clearCounts && hasChap(rules, 'mom', w, p)) out.push(`${name(w)} chấp móm`)
  if (clear && (rules.clearMul ?? 1) > 1 && hasChap(rules, 'clear', w, p)) out.push(`${name(w)} chấp dọn bàn`)
  if (winBonus(rules) && hasChap(rules, 'win', w, p)) out.push(`${name(w)} chấp thắng cộng lá`)
  return out
}

/** Số lá âm dương của từng người trong một ván. Tổng luôn bằng 0. */
export function scoreGame(order: string[], res: Record<string, Result>, rules: Rules): Record<string, number> {
  const N = order.length
  const d: Record<string, number> = Object.fromEntries(order.map((id) => [id, 0]))
  const w = winnerOf(order, res)
  const clear = clearsTable(res, w, rules)
  for (const p of order) {
    if (p === w) continue
    // Tính xong lá của ván thì cộng luật thắng ván: mỗi người không thắng mất thêm winBonus lá cho người thắng.
    const loss = lossOf(res[p], rules, clear, p, w) + winBonusFrom(rules, w, p)
    d[p] -= loss
    d[w] += loss
  }
  for (const p of order) {
    const { c, r } = res[p]
    const cut = chapCuts(order, res, rules, p)
    if (c) for (const q of order) if (q !== p) {
      const t = c - (cut[q]?.c ?? 0)
      d[q] -= t
      d[p] += t
    }
    if (r) {
      const v = victimOf(order, p)
      const t = (r - (cut[v]?.r ?? 0)) * N
      d[v] -= t
      d[p] += t
    }
  }
  return d
}

export function emptyDraft(order: string[]): Record<string, DraftResult> {
  return Object.fromEntries(order.map((id) => [id, { n: null, m: false, c: 0, r: 0 }]))
}

/**
 * Nhập số lá. Chỉ móm khi người dùng bấm nút Móm (còn nguyên số lá chia cũng không tự móm). Người đã móm thì được tăng thêm lá
 * nhưng không giảm dưới số lá chia (muốn ít hơn thì bỏ móm trước).
 */
export function setCards(r: DraftResult, n: number | null, rules: Rules): DraftResult {
  const { d: _d, ...rest } = r
  if (r.m) return { ...rest, n: n == null ? null : Math.min(MAX_MOM_CARDS, Math.max(rules.cards, n)), m: true, c: 0, r: 0 }
  // Chỉ người thắng (0 lá) mới dọn bàn.
  if (n === 0) return { ...r, n, m: false }
  // Không móm vẫn có thể còn nhiều hơn số lá chia (tối đa cả bộ bài).
  return { ...rest, n: n == null ? null : Math.min(MAX_MOM_CARDS, n), m: false }
}

/** Bật tắt dọn bàn của người thắng. */
export function toggleClear(r: DraftResult): DraftResult {
  const { d: _d, ...rest } = r
  return r.d ? rest : { ...r, d: true }
}

/** Bật móm thì số lá còn = số lá chia (sửa tăng thêm được). Bỏ móm thì xoá số lá để nhập lại. */
export function toggleMom(r: DraftResult, rules: Rules): DraftResult {
  const { d: _d, ...rest } = r
  // Móm thì không có lỗ 10 chung / riêng: xoá về 0 (ô nhập bị khoá).
  return r.m ? { ...rest, m: false, n: r.n != null && r.n < rules.cards ? r.n : null } : { ...rest, m: true, n: rules.cards, c: 0, r: 0 }
}

/** Lỗi đầu tiên khiến chưa lưu được ván, hoặc null nếu hợp lệ. */
export function checkDraft(order: string[], draft: Record<string, DraftResult>, rules: Rules, nameOf: (id: string) => string): string | null {
  const missing = order.filter((id) => draft[id]?.n == null)
  if (missing.length) return `Chưa nhập số lá của ${missing.map(nameOf).join(', ')}.`
  const winners = order.filter((id) => draft[id].n === 0)
  if (winners.length === 0) return 'Cần đúng một người thắng (0 lá).'
  if (winners.length > 1) return 'Chỉ được một người còn 0 lá.'
  for (const id of order) {
    const s = chapSplit(order, draft, rules, id)
    if (s && !s.pick) return `Chia hết ${s.need} lỗ chấp của ${nameOf(id)} cho ${nameOf(s.to)} vào lỗ 10 chung / riêng.`
  }
  return null
}

export function toResults(draft: Record<string, DraftResult>): Record<string, Result> {
  return Object.fromEntries(
    Object.entries(draft).map(([id, { d, ...r }]) => [id, { ...r, n: r.n ?? 0, ...(d && r.n === 0 ? { d: true } : {}) }]),
  )
}

/** Ván định lưu đã được lưu rồi (bấm Lưu nhiều lần khi mạng chậm, hoặc máy khác lưu trước). */
export class AlreadySaved extends Error {}

/**
 * Lưu kết quả ván đang chơi và sinh ván kế tiếp.
 * `index`: số thứ tự (từ 0) của ván đang nhập lúc mở form; nếu ván đó đã lưu rồi thì báo `AlreadySaved`, không lưu lặp.
 */
export function finishGame(group: Group, res: Record<string, Result>, rules: Rules, index?: number, by?: string, at?: number): Group {
  if (index !== undefined && group.games.length - 1 !== index) throw new AlreadySaved(`Ván ${index + 1} đã được lưu rồi.`)
  const games = group.games.slice()
  const cur = games[games.length - 1]
  // Ván mở lại để sửa thì giữ luật lúc chơi ván đó.
  games[games.length - 1] = { ...cur, res, rules: cur.rules ?? rules, ...(by && !cur.by ? { by } : {}), ...(at ? { at } : {}) }
  games.push({ order: nextOrder(cur.order, res, rules), res: null })
  return { ...group, games }
}

/** Xoá một ván đã lưu (ví dụ ván bị lưu lặp). Ván đang chơi không xoá được. */
export function deleteGame(group: Group, i: number): Group {
  if (!group.games[i]?.res || i >= group.games.length - 1) return group
  return { ...group, games: group.games.filter((_, k) => k !== i) }
}

/** Ván vừa bị máy khác sửa hoặc xoá trong lúc đang sửa. */
export class GameChanged extends Error {}

/** JSON với khoá xếp theo vần: Firestore không giữ thứ tự trường, so hai bản dữ liệu thì so bằng cái này. */
export const sortedJson = (x: unknown): string =>
  JSON.stringify(x, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v))

/** Thứ tự tự xếp sau ván `prev`, chỉ giữ người đang có trong `cur`; người mới vào sau đứng cuối như cũ. */
function autoOrder(prev: Group['games'][number], res: Record<string, Result>, rules: Rules, cur: string[]) {
  const next = nextOrder(prev.order, res, rules).filter((id) => cur.includes(id))
  return [...next, ...cur.filter((id) => !next.includes(id))]
}

/**
 * Sửa kết quả một ván đã lưu (nhập sai). Giữ nguyên thứ tự đánh và luật lúc chơi ván đó.
 * `before`: kết quả lúc mở form (JSON); ván đã bị sửa / xoá ở máy khác thì báo `GameChanged`.
 * Sửa ván vừa lưu gần nhất thì ván đang chơi được xếp lại thứ tự theo kết quả mới,
 * trừ khi thứ tự đó đã được đổi tay (↑↓).
 */
export function editGame(group: Group, i: number, res: Record<string, Result>, rules: Rules, before?: string): Group {
  const old = group.games[i]
  if (!old?.res || i >= group.games.length - 1) throw new GameChanged(`Ván ${i + 1} không còn để sửa.`)
  if (before !== undefined && sortedJson(old.res) !== sortedJson(JSON.parse(before))) throw new GameChanged(`Ván ${i + 1} vừa được sửa hoặc xoá ở máy khác. Mở lại để xem kết quả mới.`)
  const r = old.rules ?? rules
  const games = group.games.slice()
  games[i] = { ...old, res, rules: r }
  const last = games.length - 1
  if (i === last - 1 && !games[last].res) {
    const cur = games[last].order
    if (JSON.stringify(autoOrder(old, old.res, r, cur)) === JSON.stringify(cur)) games[last] = { ...games[last], order: autoOrder(old, res, r, cur) }
  }
  return { ...group, games }
}

export function swap(group: Group, i: number, j: number): Group {
  const games = group.games.slice()
  const cur = games[games.length - 1]
  if (i < 0 || j < 0 || i >= cur.order.length || j >= cur.order.length) return group
  const order = cur.order.slice()
  ;[order[i], order[j]] = [order[j], order[i]]
  games[games.length - 1] = { ...cur, order }
  return { ...group, games }
}

/** Đã có ván nào lưu chưa. */
export const started = (g: Group) => g.games.some((x) => x.res)
/** Đã có ván lưu: sửa luật thì chỉ áp cho ván sau. */
export const rulesLocked = (groups: Group[]) => groups.some(started)

/** Bật/tắt một ngoại lệ của một người; bỏ hẳn người/khoá `exempt` khi không còn gì. */
export function flipExempt(rules: Rules, id: string, k: keyof Exempt): Rules {
  const cur = { ...rules.exempt?.[id] }
  if (cur[k]) delete cur[k]
  else cur[k] = true
  const exempt = { ...rules.exempt }
  if (cur.mom || cur.clear) exempt[id] = cur
  else delete exempt[id]
  const { exempt: _e, ...rest } = rules
  return Object.keys(exempt).length ? { ...rest, exempt } : rest
}

/** Mã thành viên có trong buổi (mọi bàn, kể cả người đã nghỉ), không trùng. */
export const whoOf = (s: Pick<Session, 'groups'>) => [...new Set(s.groups.flatMap((g) => g.players.map((p) => p.id)))]

/** Luật đã dùng cho một ván đã lưu. */
export const gameRules = (s: Session, g: Game) => g.rules ?? s.rules

/**
 * Sửa luật giữa buổi: ván đã lưu nào chưa ghi luật thì ghi luật cũ vào để giữ nguyên kết quả,
 * rồi đổi luật buổi (áp cho ván đang chơi và các ván sau).
 */
export function changeRules(s: Session, rules: Rules): Session {
  const groups = s.groups.map((g) => ({ ...g, games: g.games.map((x) => (x.res && !x.rules ? { ...x, rules: s.rules } : x)) }))
  return { ...s, groups, rules }
}

/** Ván đang chơi (chưa có kết quả): luôn là ván cuối. */
export const currentGame = (g: Group) => g.games[g.games.length - 1]

/** Đã chơi (có tên trong kết quả) ít nhất một ván đã lưu. */
export const hasPlayed = (g: Group, id: string) => g.games.some((x) => x.res && id in x.res)

/**
 * Cho một người vào chơi từ ván đang chơi, ở cuối thứ tự đánh. Vào lúc nào cũng được (kể cả giữa buổi, hay quay lại sau
 * khi nghỉ); các ván đã lưu giữ nguyên. Không thêm khi người đó đang trong ván hoặc ván đã đủ người.
 */
export function addPlayer(group: Group, p: Player): Group {
  const cur = currentGame(group)
  if (cur.order.includes(p.id) || cur.order.length >= MAX_PLAYERS) return group
  const players = group.players.some((x) => x.id === p.id) ? group.players : [...group.players, { id: p.id, name: p.name, color: p.color }]
  return { ...group, players, games: [...group.games.slice(0, -1), { ...cur, order: [...cur.order, p.id] }] }
}

/**
 * Cho một người nghỉ từ ván đang chơi. Ai đã có ván đã lưu thì vẫn ở lại buổi (kết quả cũ vẫn tính vào bảng lá);
 * ai chưa chơi ván nào thì bỏ hẳn khỏi buổi.
 */
export function removePlayer(group: Group, id: string): Group {
  const cur = currentGame(group)
  const players = hasPlayed(group, id) ? group.players : group.players.filter((p) => p.id !== id)
  return { ...group, players, games: [...group.games.slice(0, -1), { ...cur, order: cur.order.filter((x) => x !== id) }] }
}

export function newGroup(id: string, name: string, players: Player[]): Group {
  return players.reduce(addPlayer, { id, name, players: [], games: [{ order: [], res: null }] } as Group)
}

/** Thành viên mới cho danh sách nhóm: màu bi lần lượt theo bảng màu. */
/**
 * Thành viên đã có dữ liệu trong buổi nào chưa: có ván đã lưu, có số ở bảng chơi giấy, trả tiền bàn cho quán,
 * làm kế toán hoặc đã được đánh dấu thanh toán. Có rồi thì không bỏ khỏi nhóm được (để giữ trận chơi, công nợ).
 */
export function memberInUse(sessions: Session[], id: string): boolean {
  return sessions.some(
    (s) =>
      s.groups.some((g) => hasPlayed(g, id)) ||
      !!paperOf(s)[id] ||
      !!paperCount(s)[id] ||
      s.fee?.payer === id ||
      s.accountant === id ||
      (s.paid ?? []).includes(id),
  )
}

export function newMember(members: Player[], name: string, id: string): Player {
  return { id, name, color: COLORS[members.length % COLORS.length] }
}

export interface MemberStat {
  balance: number
  wins: number
  moms: number
  /** Số buổi có tham gia (đã lưu ít nhất một ván). */
  sessions: number
}

/** Cộng dồn lá của từng thành viên qua mọi buổi (người chơi trong buổi mang id của thành viên). */
export function clubTotals(sessions: Session[]): Record<string, MemberStat> {
  const out: Record<string, MemberStat> = {}
  for (const s of sessions) {
    const seen = new Set<string>()
    for (const g of s.groups) {
      const t = totals(g, s.rules)
      for (const p of g.players) {
        const m = (out[p.id] ??= { balance: 0, wins: 0, moms: 0, sessions: 0 })
        m.balance += t.balance[p.id] ?? 0
        m.wins += t.wins[p.id] ?? 0
        m.moms += t.moms[p.id] ?? 0
        if (t.games[p.id] && !seen.has(p.id)) {
          seen.add(p.id)
          m.sessions++
        }
      }
    }
    for (const [id, v] of Object.entries(paperOf(s))) {
      const m = (out[id] ??= { balance: 0, wins: 0, moms: 0, sessions: 0 })
      m.balance += v
      if (!seen.has(id)) {
        seen.add(id)
        m.sessions++
      }
    }
  }
  return out
}

export interface PersonStat {
  /** Số ván có chơi. */
  games: number
  wins: number
  moms: number
  /** Số lỗ 10 ăn được (chung và riêng). */
  tens: number
  /** Tổng lá thắng thua qua các ván. */
  balance: number
  /** Số buổi có chơi. */
  sessions: number
  /** Lá bàn (tiền bàn quy ra lá) cộng / trừ qua các buổi; buổi góp tiền mặt thì không tính. */
  feeLa: number
  /** Số ván thắng có dọn bàn. */
  clears: number
  /**
   * Lá đã thanh toán (có dấu): ở các buổi đã kết thúc và đã đánh dấu thanh toán, âm là đã trả, dương là đã nhận.
   * Phần còn lại = lá chơi + lá bàn − phần này (gồm cả buổi đang chơi).
   */
  settledLa: number
  /**
   * Phí dịch vụ (tiền bàn trả quán) phần của người này, theo cách chia của từng buổi;
   * không tính lại phần người trả quán được nhận lại. Mọi buổi có quy đổi đều quy ra lá, kể cả buổi góp tiền mặt.
   */
  serviceLa: number
  /** Tiền quy đổi của phí dịch vụ: số lá × quy đổi của buổi; buổi chưa đặt quy đổi thì đúng phần tiền. */
  serviceMoney: number
  /** Lá người khác trả lại vì mình đứng ra trả quán, ở các buổi quy tiền bàn ra lá; `payerN` là số buổi đó. */
  payerLa: number
  payerN: number
  /** Phần tiền bàn (quy ra lá) ở các buổi góp tiền mặt: đã góp bằng tiền nên không trừ vào lá; `cashN` là số buổi đó. */
  cashLa: number
  cashN: number
  /** Số buổi đã đánh dấu thanh toán (có lá phải trả / nhận). */
  settledN: number
}

export interface ClubStats {
  sessions: number
  games: number
  /** Tổng tiền bàn (đồng). */
  fee: number
  people: Record<string, PersonStat>
  /** Buổi một người thắng nhiều lá nhất. */
  best: { id: string; la: number; date: string } | null
  /** Buổi quy tiền bàn ra lá mà chưa chọn người trả quán: lá bàn của mọi người bị trừ mà chưa có ai nhận. */
  noPayer: { id: string; title: string; date: string; la: number }[]
}

/** Thống kê các buổi của nhóm, chỉ tính buổi từ ngày `since` (yyyy-mm-dd) trở đi nếu có. */
const newStat = (): PersonStat => ({ games: 0, wins: 0, moms: 0, tens: 0, balance: 0, sessions: 0, feeLa: 0, clears: 0, settledLa: 0, serviceLa: 0, serviceMoney: 0, payerLa: 0, payerN: 0, cashLa: 0, cashN: 0, settledN: 0 })

export function clubStats(sessions: Session[], since = ''): ClubStats {
  const out: ClubStats = { sessions: 0, games: 0, fee: 0, people: {}, best: null, noPayer: [] }
  for (const s of sessions) {
    if (s.date < since) continue
    out.sessions++
    out.fee += s.fee?.amount ?? 0
    for (const g of s.groups) {
      const t = totals(g, s.rules)
      out.games += t.played
      for (const x of g.games) {
        if (!x.res) continue
        for (const id in x.res) {
          const p = (out.people[id] ??= newStat())
          p.tens += x.res[id].c + x.res[id].r
        }
        const w = x.order.find((id) => x.res?.[id]?.n === 0)
        if (w && x.res[w].d) (out.people[w] ??= newStat()).clears++
      }
      for (const id in t.games) {
        if (!t.games[id]) continue
        const p = (out.people[id] ??= newStat())
        p.sessions++
        p.games += t.games[id]
        p.wins += t.wins[id] ?? 0
        p.moms += t.moms[id] ?? 0
        p.balance += t.balance[id] ?? 0
      }
    }
    for (const [id, v] of Object.entries(paperOf(s))) {
      const p = (out.people[id] ??= newStat())
      p.balance += v
      if (!s.groups.some((g) => totals(g, s.rules).games[id])) p.sessions++
    }
    for (const [id, v] of Object.entries(playBalance(s))) if (v > 0 && (!out.best || v > out.best.la)) out.best = { id, la: v, date: s.date }
    const la = feeLa(s)
    for (const id in la) (out.people[id] ??= newStat()).feeLa += la[id]
    const service = Object.entries(serviceShares(s))
    for (const [id, v] of service) {
      const p = (out.people[id] ??= newStat())
      p.serviceLa += v.la
      p.serviceMoney += v.money
      if (!feeInLa(s) && v.la) {
        p.cashLa += v.la
        p.cashN++
      }
    }
    if (feeInLa(s) && service.length) {
      const total = Math.round(s.fee!.amount / s.rate!)
      if (s.fee!.payer) {
        const p = (out.people[s.fee!.payer] ??= newStat())
        p.payerLa += total
        p.payerN++
      } else if (total) out.noPayer.push({ id: s.id, title: s.title, date: s.date, la: total })
    }
    if (s.ended) {
      const pay = payStatus(s)
      for (const id of pay.paid)
        if (pay.balance[id]) {
          const p = (out.people[id] ??= newStat())
          p.settledLa += pay.balance[id]
          p.settledN++
        }
    }
  }
  return out
}

export function totals(group: Group, rules: Rules) {
  const balance: Record<string, number> = Object.fromEntries(group.players.map((p) => [p.id, 0]))
  const wins: Record<string, number> = Object.fromEntries(group.players.map((p) => [p.id, 0]))
  const moms: Record<string, number> = Object.fromEntries(group.players.map((p) => [p.id, 0]))
  /** Số ván từng người có chơi (người vào giữa buổi hoặc nghỉ giữa chừng chơi ít ván hơn). */
  const games: Record<string, number> = Object.fromEntries(group.players.map((p) => [p.id, 0]))
  let played = 0
  for (const g of group.games) {
    if (!g.res) continue
    played++
    const d = scoreGame(g.order, g.res, g.rules ?? rules)
    for (const k in d) {
      balance[k] = (balance[k] ?? 0) + d[k]
      games[k] = (games[k] ?? 0) + 1
    }
    const w = winnerOf(g.order, g.res)
    wins[w] = (wins[w] ?? 0) + 1
    for (const k of g.order) if (g.res[k].m) moms[k] = (moms[k] ?? 0) + 1
  }
  return { balance, wins, moms, games, played }
}

const nonZero = (x: Record<string, number>) => Object.fromEntries(Object.entries(x).filter(([, v]) => v))

/** Các bảng chơi giấy của buổi. Buổi cũ chỉ có `paper` thì coi là một bảng (những người khác 0). */
export function paperTables(s: Session): PaperTable[] {
  if (s.papers) return s.papers
  const old = nonZero(s.paper ?? {})
  return Object.keys(old).length ? [{ id: 'cu', players: Object.keys(old), values: old, at: 0 }] : []
}

/** Cộng số lá các bảng giấy (chỉ người khác 0). */
export function sumPaper(tables: PaperTable[]): Record<string, number> {
  const sum: Record<string, number> = {}
  for (const t of tables) for (const [k, v] of Object.entries(t.values)) sum[k] = (sum[k] ?? 0) + v
  return nonZero(sum)
}

/** Kết quả chơi giấy của buổi: tổng mọi bảng (chỉ người khác 0); chưa nhập thì rỗng. */
export const paperOf = (s: Session): Record<string, number> => sumPaper(paperTables(s))

/** Mỗi người có tên trong bao nhiêu bảng giấy. */
export function paperCount(s: Session): Record<string, number> {
  const n: Record<string, number> = {}
  for (const t of paperTables(s)) for (const id of t.players) n[id] = (n[id] ?? 0) + 1
  return n
}

/** Ghi lại danh sách bảng giấy; `paper` luôn là tổng để app cũ và luật bảo mật vẫn đọc được. */
const withTables = (s: Session, papers: PaperTable[]): Session => ({ ...s, papers, paper: sumPaper(papers) })

/**
 * Lưu một bảng giấy (thêm mới nếu chưa có id này, có rồi thì thay). Người được chọn mà chưa có trong buổi
 * thì thêm vào danh sách người của buổi nhưng không vào ván đang chơi (coi như đang nghỉ).
 */
export function putPaperTable(s: Session, t: PaperTable, members: Player[] = []): Session {
  const table: PaperTable = { ...t, values: nonZero(Object.fromEntries(t.players.map((id) => [id, t.values[id] ?? 0]))) }
  const tables = paperTables(s)
  const papers = tables.some((x) => x.id === t.id) ? tables.map((x) => (x.id === t.id ? table : x)) : [...tables, table]
  const groups = s.groups.map((g, i) => {
    if (i) return g
    const add = members.filter((m) => t.players.includes(m.id) && !g.players.some((p) => p.id === m.id))
    return add.length ? { ...g, players: [...g.players, ...add.map((m) => ({ id: m.id, name: m.name, color: m.color }))] } : g
  })
  return withTables({ ...s, groups }, papers)
}

/** Xoá một bảng giấy. */
export const dropPaperTable = (s: Session, id: string): Session => withTables(s, paperTables(s).filter((x) => x.id !== id))

/** Lá thắng thua của buổi: các ván Live cộng bảng chơi giấy (chưa tính lá bàn). */
export function playBalance(s: Session): Record<string, number> {
  const bal: Record<string, number> = {}
  for (const g of s.groups) for (const [k, v] of Object.entries(totals(g, s.rules).balance)) bal[k] = (bal[k] ?? 0) + v
  for (const [k, v] of Object.entries(paperOf(s))) bal[k] = (bal[k] ?? 0) + v
  return bal
}

export interface Transfer {
  from: string
  to: string
  amount: number
}

/** Gộp nợ: người âm trả người dương, ít lượt nhất theo cách tham lam (giống lib/money/settle của Cung đường). */
export function settle(balance: Record<string, number>): Transfer[] {
  const cr = Object.entries(balance).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v] as [string, number])
  const db = Object.entries(balance).filter(([, v]) => v < 0).map(([k, v]) => [k, -v] as [string, number]).sort((a, b) => b[1] - a[1])
  const out: Transfer[] = []
  let i = 0
  let j = 0
  while (i < db.length && j < cr.length) {
    const a = Math.min(db[i][1], cr[j][1])
    out.push({ from: db[i][0], to: cr[j][0], amount: a })
    db[i][1] -= a
    cr[j][1] -= a
    if (!db[i][1]) i++
    if (!cr[j][1]) j++
  }
  return out
}

/** Số ván từng người có chơi trong buổi (người có 0 ván không chia tiền bàn). */
function gamesOf(s: Session): Record<string, number> {
  const out: Record<string, number> = {}
  for (const g of s.groups) for (const [k, v] of Object.entries(totals(g, s.rules).games)) out[k] = (out[k] ?? 0) + v
  return out
}

/** Người thắng nhiều lá nhất buổi (lá chơi Live và giấy, chưa tính lá bàn); hoà thì có nhiều người, không ai dương thì rỗng. */
export function topWinners(s: Session): string[] {
  const bal = playBalance(s)
  const best = Math.max(0, ...Object.values(bal))
  return best > 0 ? Object.keys(bal).filter((id) => bal[id] === best) : []
}

/** Người có chơi trong buổi (có ván Live hoặc có số chơi giấy): những người có thể góp tiền bàn. */
export function feePeople(s: Session): string[] {
  const games = gamesOf(s)
  return [...new Set([...Object.keys(games).filter((id) => games[id] > 0), ...Object.keys(paperOf(s))])]
}

/**
 * Chia tiền bàn cho người có chơi (trừ người trong `fee.skip`): đều nhau, hoặc theo số ván. Đơn vị là 1.000đ (số lẻ thì 1đ),
 * quy ra lá thì là 1 lá. Mỗi người trả phần chia làm tròn tới đơn vị gần nhất, tổng luôn đúng bằng tiền bàn:
 * - Làm tròn xong còn dư (thiếu tiền) thì người thắng nhiều nhất buổi trả thêm 1 đơn vị, dư hơn nữa thì
 *   lần lượt người thắng nhì, ba...
 * - Làm tròn xong bị thừa thì người thua nhiều nhất được bớt 1 đơn vị, thừa hơn nữa thì lần lượt người thua nhì, ba...
 * `extra` là phần trả thêm (dương) hoặc được bớt (âm) so với phần làm tròn.
 */
export function feeSplit(s: Session, forceUnit?: number): { shares: Record<string, number>; extra: Record<string, number> } {
  const fee = s.fee
  const games = gamesOf(s)
  const skip = new Set(fee?.skip ?? [])
  const ids = feePeople(s).filter((id) => !skip.has(id))
  if (!fee || fee.amount <= 0 || !ids.length) return { shares: {}, extra: {} }
  const unit = forceUnit ?? (fee.amount % 1000 === 0 ? 1000 : 1)
  const units = fee.amount / unit
  // Theo số ván mà chỉ chơi giấy (không có ván Live) thì chia đều.
  const byGames = fee.split === 'games' && ids.some((id) => games[id] > 0)
  const weight = (id: string) => (byGames ? (games[id] ?? 0) : 1)
  const total = ids.reduce((n, id) => n + weight(id), 0)
  const bal = playBalance(s)
  const rows = ids.map((id) => {
    const v = (units * weight(id)) / total
    return { id, v, n: Math.round(v), w: weight(id), b: bal[id] ?? 0 }
  })
  let diff = units - rows.reduce((n, x) => n + x.n, 0)
  const extra: Record<string, number> = {}
  // Người được chọn trước: dư thì thắng nhiều nhất trước, thừa thì thua nhiều nhất trước; bằng nhau thì theo phần lẻ.
  const order = rows
    .filter((x) => x.w > 0)
    .sort((a, b) => (diff > 0 ? b.b - a.b || b.v - b.n - (a.v - a.n) : a.b - b.b || a.v - a.n - (b.v - b.n)))
  for (let i = 0; diff !== 0 && order.length; i++) {
    const x = order[i % order.length]
    const d = diff > 0 ? 1 : -1
    if (x.n + d < 0) continue
    x.n += d
    diff -= d
    extra[x.id] = (extra[x.id] ?? 0) + d * unit
  }
  return { shares: Object.fromEntries(rows.map((x) => [x.id, x.n * unit])), extra }
}
export function feeShares(s: Session, forceUnit?: number): Record<string, number> {
  return feeSplit(s, forceUnit).shares
}

/** Tiền bàn có đang quy ra lá không (chọn "Quy ra lá" và đã đặt quy đổi). */
export const feeInLa = (s: Session) => s.fee?.mode === 'la' && (s.rate ?? 0) > 0

/** Lá bàn từng người khi quy ra lá: tổng lá = tiền bàn / quy đổi (làm tròn), chia như tiền; người trả quán nhận lại phần người khác. */
export function feeLa(s: Session): Record<string, number> {
  if (!feeInLa(s) || !s.fee) return {}
  const total = Math.round(s.fee.amount / s.rate!)
  const shares = feeShares({ ...s, fee: { ...s.fee, amount: total } }, 1)
  const out: Record<string, number> = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, -v]))
  if (s.fee.payer && Object.keys(shares).length) out[s.fee.payer] = (out[s.fee.payer] ?? 0) + total
  return out
}

/**
 * Phần phí dịch vụ (tiền bàn) mỗi người phải chịu trong buổi, theo cách chia của buổi, không tính người trả quán.
 * Buổi có quy đổi (kể cả buổi góp tiền mặt) đều quy ra lá: tổng lá = tiền bàn / quy đổi (làm tròn), chia như tiền bàn;
 * `money` = lá × quy đổi. Buổi chưa đặt quy đổi thì không quy được: `la` = 0, `money` là phần tiền.
 */
export function serviceShares(s: Session): Record<string, { la: number; money: number }> {
  if (!s.fee || s.fee.amount <= 0) return {}
  if ((s.rate ?? 0) > 0) {
    const shares = feeShares({ ...s, fee: { ...s.fee, amount: Math.round(s.fee.amount / s.rate!) } }, 1)
    return Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, { la: v, money: v * s.rate! }]))
  }
  return Object.fromEntries(Object.entries(feeShares(s)).map(([k, v]) => [k, { la: 0, money: v }]))
}

/** Kế toán: người âm chuyển lá (và tiền) cho kế toán, kế toán chuyển cho người dương. */
export function accountantMoves(la: Record<string, number>, money: Record<string, number>, acc: string) {
  return Object.keys({ ...la, ...money })
    .filter((id) => id !== acc && ((la[id] ?? 0) !== 0 || (money[id] ?? 0) !== 0))
    .map((id) => ({ id, la: la[id] ?? 0, money: money[id] ?? 0 }))
}

/** Tiền bàn từng người: âm là phải góp, người đã trả cho quán thì dương (được nhận lại phần người khác). */
export function feeMoney(s: Session): Record<string, number> {
  if (feeInLa(s)) return {}
  const shares = feeShares(s)
  const out: Record<string, number> = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, -v]))
  const payer = s.fee?.payer
  if (payer && Object.keys(shares).length) out[payer] = (out[payer] ?? 0) + (s.fee?.amount ?? 0)
  return out
}

/**
 * Thanh toán sau buổi: ai có lá hoặc tiền bàn khác 0 thì phải xong (âm thì trả, dương thì nhận).
 * `open` là người chưa xong; `owedLeft` / `moneyLeft` là số lá / tiền người âm còn chưa trả.
 */
export function payStatus(s: Session) {
  const balance: Record<string, number> = {}
  for (const [k, v] of Object.entries(playBalance(s))) balance[k] = (balance[k] ?? 0) + v
  for (const [k, v] of Object.entries(feeLa(s))) balance[k] = (balance[k] ?? 0) + v
  const money = feeMoney(s)
  for (const k of Object.keys(money)) balance[k] ??= 0
  for (const k of Object.keys(balance)) money[k] ??= 0
  const paid = new Set(s.paid ?? [])
  const due = Object.keys(balance).filter((id) => balance[id] !== 0 || money[id] !== 0)
  const open = due.filter((id) => !paid.has(id))
  const owedLeft = open.reduce((n, id) => n + Math.max(0, -balance[id]), 0)
  const moneyLeft = open.reduce((n, id) => n + Math.max(0, -money[id]), 0)
  return { balance, money, paid, due, open, owedLeft, moneyLeft, done: open.length === 0 }
}

/** Bấm đánh dấu / bỏ đánh dấu một người đã thanh toán. */
/** Số dư chưa thanh toán của một người, cộng dồn các buổi đã kết thúc. */
export interface OpenBalance {
  id: string
  /** Số lá: âm là còn nợ, dương là chưa được trả. Buổi thắng bù trừ buổi thua. */
  la: number
  /** Tiền bàn trả bằng tiền mặt, cùng quy ước dấu. */
  money: number
  /** Ngày các buổi chưa thanh toán cùng chiều với số dư (thua nếu âm, thắng nếu dương), tăng dần. */
  dates: string[]
  /** Buổi cũ nhất trong `dates` (yyyy-mm-dd). */
  since: string
  /** Số ngày tính từ `since` đến `today`. */
  days: number
  /** Số buổi trong `dates`. */
  sessions: number
}

/**
 * Công nợ chưa thanh toán: cộng dồn số dư (lá chơi + lá bàn, và tiền bàn tiền mặt) mọi buổi đã kết thúc
 * mà người đó chưa được đánh dấu thanh toán. Ai bằng 0 thì bỏ. Người âm xếp trước người dương;
 * cùng chiều thì ai lâu ngày hơn trước, bằng ngày thì số lá lớn hơn trước.
 */
export function openBalances(sessions: Session[], today: string): OpenBalance[] {
  const acc: Record<string, { la: number; money: number; rows: { date: string; sign: number }[] }> = {}
  for (const s of sessions) {
    if (!s.ended) continue
    const pay = payStatus(s)
    for (const id of pay.due) {
      if (pay.paid.has(id)) continue
      const la = pay.balance[id] ?? 0
      const money = pay.money[id] ?? 0
      const a = (acc[id] ??= { la: 0, money: 0, rows: [] })
      a.la += la
      a.money += money
      a.rows.push({ date: s.date, sign: Math.sign(la || money) })
    }
  }
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000
  const out: OpenBalance[] = []
  for (const [id, a] of Object.entries(acc)) {
    if (!a.la && !a.money) continue
    const sign = Math.sign(a.la || a.money)
    const same = a.rows.filter((r) => r.sign === sign)
    const dates = (same.length ? same : a.rows).map((r) => r.date).sort()
    out.push({ id, la: a.la, money: a.money, dates, since: dates[0], days: Math.max(0, day(today) - day(dates[0])), sessions: dates.length })
  }
  const neg = (d: OpenBalance) => (d.la || d.money) < 0
  return out.sort((x, y) => Number(neg(y)) - Number(neg(x)) || y.days - x.days || Math.abs(y.la) - Math.abs(x.la))
}

export function togglePaid(s: Session, id: string): Session {
  return setPaid(s, id, !(s.paid ?? []).includes(id))
}

export function setPaid(s: Session, id: string, on: boolean): Session {
  const paid = (s.paid ?? []).filter((x) => x !== id)
  return { ...s, paid: on ? [...paid, id] : paid }
}

/**
 * Gộp thanh toán nhiều buổi: mỗi người cộng lá và tiền bàn của các buổi đã chọn.
 * Buổi nào người đó đã thanh toán rồi thì không cộng nữa. `sessionsOf[id]` là các buổi
 * có phần của người đó, để khi đánh dấu thì đánh dấu đúng các buổi ấy.
 */
export function combinePay(sessions: Session[]) {
  const la: Record<string, number> = {}
  const money: Record<string, number> = {}
  const sessionsOf: Record<string, string[]> = {}
  const openIn: Record<string, string[]> = {}
  for (const s of sessions) {
    const p = payStatus(s)
    for (const id of p.due) {
      ;(sessionsOf[id] ??= []).push(s.id)
      la[id] ??= 0
      money[id] ??= 0
      if (p.paid.has(id)) continue
      ;(openIn[id] ??= []).push(s.id)
      la[id] += p.balance[id]
      money[id] += p.money[id]
    }
  }
  const people = Object.keys(sessionsOf)
  const isDone = (id: string) => !openIn[id]?.length
  return { la, money, sessionsOf, people, isDone, open: people.filter((id) => !isDone(id)) }
}

export const formatMoney = (v: number) => `${Math.abs(v).toLocaleString('vi-VN')}đ`

export function formatLa(v: number) {
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} lá`
}

/** Ghi chú ngoại lệ của một người, rỗng nếu không có. */
export function exemptText(r: Rules, id: string) {
  const e = r.exempt?.[id]
  return [e?.mom ? 'móm không nhân' : '', e?.clear ? 'dọn bàn không nhân' : ''].filter(Boolean).join(' · ')
}

export function describeRules(r: Rules) {
  return `${r.cards} lá · móm đánh ${r.momFirst ? 'sau người thắng' : 'cuối'} · móm ${momMul(r) > 1 ? '×' + momMul(r) : 'mất ' + r.cards + ' lá'}${(r.clearMul ?? 1) > 1 ? ' · dọn bàn ×' + r.clearMul : ''}`
}

/** Một buổi của một người, cho trang chi tiết thành viên. */
export interface MemberSession {
  s: Session
  games: number
  wins: number
  /** Lá chơi (Live và giấy), chưa tính lá bàn. */
  la: number
  /** Buổi đang chơi / đã thanh toán / chưa thanh toán / không có gì phải thanh toán. */
  pay: 'live' | 'paid' | 'open' | 'none'
}

/** Lá ăn / mất với một người khác qua các ván chơi chung. */
export interface Rival {
  id: string
  /** Số ván chơi chung. */
  games: number
  /** Ván mình thắng / ván người kia thắng. */
  won: number
  lost: number
  /** Lá ròng: dương là ăn của người kia, âm là mất cho người kia. */
  la: number
}

export interface MemberDetail {
  /** Buổi có chơi trong khoảng, mới nhất trước. */
  sessions: MemberSession[]
  /** Số buổi lá chơi dương. */
  sessionWins: number
  /** Lá chơi cộng dồn sau từng buổi, cũ nhất trước. */
  curve: number[]
  rivals: Rival[]
  bestSession: { la: number; date: string } | null
  worstSession: { la: number; date: string } | null
  /** Ván ăn nhiều lá nhất. */
  bestGame: { la: number; date: string } | null
  /** Chuỗi ván thắng liên tiếp dài nhất (tính theo thứ tự các ván người này chơi). */
  streak: number
  /**
   * Số ván thắng "công bằng": mỗi ván cộng 1 / số người trong bàn (bàn 3 người là 1/3, bàn 4 người là 1/4).
   * Chia cho số ván ra tỉ lệ thắng nếu ai cũng thắng đều nhau, để so với tỉ lệ thắng thật.
   */
  fair: number
}

const byTime = (a: Session, b: Session) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)

/**
 * Số liệu riêng của một người trong các buổi từ ngày `since` (yyyy-mm-dd) trở đi.
 * Đối đầu: mỗi ván, lá người âm mất được chia cho người dương theo tỉ lệ số lá người dương ăn
 * (thường chỉ người thắng dương, khi đó người thua trả thẳng cho người thắng).
 */
export function memberDetail(all: Session[], id: string, since = ''): MemberDetail {
  const list = all.filter((s) => s.date >= since).sort(byTime)
  const sessions: MemberSession[] = []
  const curve: number[] = []
  const rivals: Record<string, Rival> = {}
  let bestSession: MemberDetail['bestSession'] = null
  let worstSession: MemberDetail['worstSession'] = null
  let bestGame: MemberDetail['bestGame'] = null
  let streak = 0
  let fair = 0
  let run = 0
  let cum = 0
  for (const s of list) {
    let games = 0
    let wins = 0
    for (const g of s.groups) {
      for (const x of g.games) {
        if (!x.res || !(id in x.res)) continue
        const d = scoreGame(x.order, x.res, x.rules ?? s.rules)
        const w = winnerOf(x.order, x.res)
        games++
        fair += 1 / x.order.length
        if (w === id) {
          wins++
          run++
          streak = Math.max(streak, run)
        } else run = 0
        if (d[id] > 0 && (!bestGame || d[id] > bestGame.la)) bestGame = { la: d[id], date: s.date }
        const pos = Object.values(d).reduce((n, v) => n + Math.max(0, v), 0)
        for (const o of x.order) {
          if (o === id) continue
          const r = (rivals[o] ??= { id: o, games: 0, won: 0, lost: 0, la: 0 })
          r.games++
          if (w === id) r.won++
          if (w === o) r.lost++
          if (pos > 0) {
            if (d[id] > 0 && d[o] < 0) r.la += (-d[o] * d[id]) / pos
            if (d[id] < 0 && d[o] > 0) r.la -= (-d[id] * d[o]) / pos
          }
        }
      }
    }
    const bal = playBalance(s)
    if (!games && !(id in paperOf(s))) continue
    const la = bal[id] ?? 0
    cum += la
    curve.push(cum)
    const p = payStatus(s)
    const pay = !s.ended ? 'live' : !p.due.includes(id) ? 'none' : p.paid.has(id) ? 'paid' : 'open'
    sessions.push({ s, games, wins, la, pay })
    if (s.ended && la > 0 && (!bestSession || la > bestSession.la)) bestSession = { la, date: s.date }
    if (s.ended && la < 0 && (!worstSession || la < worstSession.la)) worstSession = { la, date: s.date }
  }
  return {
    sessions: sessions.reverse(),
    sessionWins: sessions.filter((x) => x.la > 0).length,
    curve,
    rivals: Object.values(rivals)
      .map((r) => ({ ...r, la: Math.round(r.la) }))
      .sort((a, b) => b.la - a.la),
    bestSession,
    worstSession,
    bestGame,
    streak,
    fair,
  }
}

/** Công nợ hiện tại của một người ở các buổi đã kết thúc chưa thanh toán (tính cả lá bàn và tiền bàn tiền mặt). */
export function memberDebt(all: Session[], id: string, today: string) {
  const out = { owe: 0, oweMoney: 0, oweSessions: 0, since: '', get: 0, getMoney: 0, getSessions: 0, days: 0 }
  for (const s of all) {
    if (!s.ended) continue
    const p = payStatus(s)
    if (!p.due.includes(id) || p.paid.has(id)) continue
    const la = p.balance[id] ?? 0
    const money = p.money[id] ?? 0
    if (la < 0 || money < 0) {
      out.owe += Math.max(0, -la)
      out.oweMoney += Math.max(0, -money)
      out.oweSessions++
      if (!out.since || s.date < out.since) out.since = s.date
    }
    if (la > 0 || money > 0) {
      out.get += Math.max(0, la)
      out.getMoney += Math.max(0, money)
      out.getSessions++
    }
  }
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000
  if (out.since) out.days = Math.max(0, day(today) - day(out.since))
  return out
}

/* ---------- Người vào nhóm bằng mã mời ---------- */

/** Loại máy đọc từ user agent, để chủ nhóm phân biệt các tài khoản không đăng nhập. */
export function deviceLabel(ua: string): string {
  if (/iPad/i.test(ua)) return 'iPad'
  if (/iPhone|iPod/i.test(ua)) return 'iPhone'
  if (/Android/i.test(ua)) return 'Android'
  if (/Windows/i.test(ua)) return 'Máy tính Windows'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Máy Mac'
  if (/Linux/i.test(ua)) return 'Máy tính Linux'
  return 'Máy khác'
}

/** Thành viên đã có tài khoản (chưa bị xoá) chọn là mình, theo thứ tự danh sách thành viên. */
export function claimedOf(members: Player[], joins: Join[]): string[] {
  const taken = new Set(joins.filter((j) => j.member && !j.removedAt).map((j) => j.member!))
  return members.filter((m) => taken.has(m.id)).map((m) => m.id)
}

/** Gợi ý tên cho người mới vào: thành viên trùng tên tài khoản Google (không phân biệt hoa thường, dấu cách thừa). */
export function guessMember(members: Player[], name: string | undefined): string | null {
  const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!name?.trim()) return null
  return members.find((m) => key(m.name) === key(name))?.id ?? null
}
