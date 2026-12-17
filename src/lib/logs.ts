import type { EditLog, Game, Group, PaperTable, Player, Result, Rules, Session } from '../data/types'
import { clearsTable, deleteGame, dropPaperTable, editGame, GameChanged, gameRules, paperTables, putPaperTable, scoreGame, sortedJson, victimOf, winnerOf } from './bia'

/** Mỗi buổi giữ tối đa bao nhiêu dòng log (khớp luật bảo mật). Đầy rồi thì vẫn sửa được nhưng không ghi thêm. */
export const MAX_LOGS = 500

const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')

/** Kết quả một ván, mỗi người một dòng theo thứ tự đánh: "Tùng thắng (+7)", "Hải 4 lá, lỗ 10 chung ×1 (−5)". */
export function gameText(game: Game, rules: Rules, name: (id: string) => string): string {
  const res = game.res
  if (!res) return '(chưa có kết quả)'
  const d = scoreGame(game.order, res, rules)
  const w = winnerOf(game.order, res)
  const clear = clearsTable(res, w, rules)
  return game.order
    .filter((id) => res[id])
    .map((id) => {
      const r = res[id]
      const parts = [id === w ? (clear ? 'thắng, dọn bàn' : 'thắng') : r.m ? 'móm' : `${r.n} lá`]
      if (r.c) parts.push(`lỗ 10 chung ×${r.c}`)
      if (r.r) parts.push(`đền ${name(victimOf(game.order, id))} ×${r.r}`)
      return `${name(id)} ${parts.join(', ')} (${signed(d[id] ?? 0)})`
    })
    .join('\n')
}

/** Số lá cuối một bảng giấy, mỗi người một dòng: "Tùng +5". */
export const paperText = (t: PaperTable, name: (id: string) => string): string =>
  t.players.length ? t.players.map((id) => `${name(id)} ${signed(t.values[id] ?? 0)}`).join('\n') : '(không có ai)'

/** Thêm một dòng log vào buổi. Đã đủ `MAX_LOGS` dòng thì giữ nguyên (vẫn cho sửa). */
export function withLog(s: Session, log: EditLog): Session {
  const logs = s.logs ?? []
  return logs.length >= MAX_LOGS ? s : { ...s, logs: [...logs, log] }
}

/** "Sửa ván 3 (Live)", "Xoá bảng giấy 2". */
export const logTitle = (l: EditLog) => `${l.act === 'edit' ? 'Sửa' : 'Xoá'} ${l.kind === 'live' ? `ván ${l.no} (Live)` : `bảng giấy ${l.no}`}`

/** Người sửa: "Tùng (tài khoản Google: Tung Nguyen) · chủ nhóm". */
export const logWho = (l: EditLog) => [l.gname && l.gname !== l.who ? `${l.who} (tài khoản Google: ${l.gname})` : l.who, l.boss ? 'chủ nhóm' : ''].filter(Boolean).join(' · ')

const pad = (n: number) => String(n).padStart(2, '0')
const DAYS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy']

/** "22:05" */
export const hhmm = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "22:05:13, thứ Hai 15/12/2026" */
export const fullTime = (at: number) => {
  const d = new Date(at)
  return `${hhmm(at)}:${pad(d.getSeconds())}, ${DAYS[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** "22:05 15/12" */
export const shortTime = (at: number) => {
  const d = new Date(at)
  return `${hhmm(at)} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** Toàn bộ một dòng log dạng chữ, để xem chi tiết hoặc chép gửi đi. */
export function logText(l: EditLog, session: string): string {
  const what = l.kind === 'live' ? `ván ${l.no} (Chơi Live)` : `bảng giấy ${l.no} (Ghi giấy)`
  const made = l.made ? `, ${l.kind === 'live' ? 'ván nhập' : 'bảng tạo'} lúc ${hhmm(l.made)}` : ''
  return [
    `Buổi: ${session}`,
    `Việc: ${l.act === 'edit' ? 'Sửa kết quả' : 'Xoá'} ${what}${made}`,
    `Người ${l.act === 'edit' ? 'sửa' : 'xoá'}: ${logWho(l)}`,
    `Thời gian: ${fullTime(l.at)}`,
    '',
    `Trước khi ${l.act === 'edit' ? 'sửa' : 'xoá'}:`,
    l.before,
    ...(l.act === 'edit' ? ['', 'Sau khi sửa:', l.after ?? ''] : []),
  ].join('\n')
}

/** Ai đang sửa: ghi vào log. */
export type Editor = Pick<EditLog, 'uid' | 'who' | 'gname' | 'boss'>

const nameIn = (s: Session, members: Player[] = []) => (id: string) =>
  s.groups.flatMap((g) => g.players).find((p) => p.id === id)?.name ?? members.find((m) => m.id === id)?.name ?? '?'

/** Ván `i` có phải ván gần nhất (ngay trước ván đang chơi) không. */
export const isLatest = (g: Group, i: number) => i === g.games.length - 2

/**
 * Sửa kết quả ván `i` đã lưu và ghi log. Người không phải chủ nhóm (`ed.boss`) chỉ sửa được ván gần nhất:
 * máy khác vừa lưu thêm ván thì báo `GameChanged`.
 */
export function editGameLogged(s: Session, groupId: string, i: number, res: Record<string, Result>, rules: Rules, before: string | undefined, ed: Editor, at: number): Session {
  const g = s.groups.find((x) => x.id === groupId)
  if (!g) throw new GameChanged('Không còn bàn này.')
  if (!ed.boss && !isLatest(g, i)) throw new GameChanged(`Ván ${i + 1} không còn là ván gần nhất (vừa có ván mới được lưu) nên không sửa được nữa. Cần sửa thì nhờ chủ nhóm.`)
  const ng = editGame(g, i, res, rules, before)
  const name = nameIn(s)
  const old = g.games[i]
  const next = { ...s, groups: s.groups.map((x) => (x.id === groupId ? ng : x)) }
  return withLog(next, { ...ed, at, act: 'edit', kind: 'live', no: i + 1, ...(old.at ? { made: old.at } : {}), before: gameText(old, gameRules(s, old), name), after: gameText(ng.games[i], gameRules(s, ng.games[i]), name) })
}

/** Xoá ván `i` đã lưu (chỉ chủ nhóm) và ghi log. `key`: JSON của ván lúc bấm xoá; máy khác đã đổi ván đó thì không xoá. */
export function deleteGameLogged(s: Session, groupId: string, i: number, key: string, ed: Editor, at: number): Session {
  const g = s.groups.find((x) => x.id === groupId)
  const old = g?.games[i]
  if (!g || !old?.res || sortedJson(old) !== sortedJson(JSON.parse(key))) return s
  const ng = deleteGame(g, i)
  if (ng === g) return s
  const next = { ...s, groups: s.groups.map((x) => (x.id === groupId ? ng : x)) }
  return withLog(next, { ...ed, at, act: 'delete', kind: 'live', no: i + 1, ...(old.at ? { made: old.at } : {}), before: gameText(old, gameRules(s, old), nameIn(s)) })
}

/** Lưu một bảng giấy; bảng đã có (sửa) và số khác trước thì ghi log. */
export function putPaperLogged(s: Session, t: PaperTable, members: Player[], ed: Editor, at: number): Session {
  const tables = paperTables(s)
  const k = tables.findIndex((x) => x.id === t.id)
  const next = putPaperTable(s, t, members)
  if (k < 0) return next
  const name = nameIn(next, members)
  const before = paperText(tables[k], name)
  const after = paperText(paperTables(next)[k], name)
  return before === after ? next : withLog(next, { ...ed, at, act: 'edit', kind: 'paper', no: k + 1, ...(t.at ? { made: t.at } : {}), before, after })
}

/** Xoá một bảng giấy và ghi log. */
export function dropPaperLogged(s: Session, id: string, members: Player[], ed: Editor, at: number): Session {
  const tables = paperTables(s)
  const k = tables.findIndex((x) => x.id === id)
  if (k < 0) return s
  const t = tables[k]
  return withLog(dropPaperTable(s, id), { ...ed, at, act: 'delete', kind: 'paper', no: k + 1, ...(t.at ? { made: t.at } : {}), before: paperText(t, nameIn(s, members)) })
}
