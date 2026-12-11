import type { Club, Player, Session } from '../data/types'

/** File sao lưu một nhóm: thông tin nhóm, thành viên và mọi buổi chơi. */
export interface Backup {
  app: 'so-bia'
  version: 1
  /** Lúc sao lưu (ISO). */
  exportedAt: string
  club: Pick<Club, 'id' | 'name' | 'members'> & { defaults?: Club['defaults'] }
  sessions: Session[]
}

export function makeBackup(club: Club, sessions: Session[], now = new Date()): Backup {
  return {
    app: 'so-bia',
    version: 1,
    exportedAt: now.toISOString(),
    club: { id: club.id, name: club.name, members: club.members, ...(club.defaults ? { defaults: club.defaults } : {}) },
    sessions: [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt - b.updatedAt),
  }
}

/** Tên file: bia-<tên nhóm không dấu>-<yyyy-mm-dd>.json */
export function backupFileName(club: Pick<Club, 'name' | 'id'>, day: string) {
  const slug =
    club.name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || club.id
  return `bia-${slug}-${day}.json`
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isPlayer = (x: unknown): x is Player => isObj(x) && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.color === 'string'
const isSession = (x: unknown): x is Session =>
  isObj(x) &&
  typeof x.id === 'string' &&
  /^[A-Za-z0-9_-]{1,40}$/.test(x.id) &&
  typeof x.title === 'string' &&
  typeof x.date === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(x.date) &&
  isObj(x.rules) &&
  Array.isArray(x.groups) &&
  x.groups.length === 1 &&
  typeof x.ended === 'boolean'

/** Đọc file sao lưu; sai dạng thì ném lỗi có câu giải thích. */
export function parseBackup(text: string): Backup {
  let d: unknown
  try {
    d = JSON.parse(text)
  } catch {
    throw new Error('File không phải JSON hợp lệ.')
  }
  if (!isObj(d) || d.app !== 'so-bia') throw new Error('File này không phải file sao lưu của app Billiard Manager.')
  if (d.version !== 1) throw new Error('File sao lưu của phiên bản app khác, chưa đọc được.')
  if (!isObj(d.club) || !Array.isArray(d.club.members) || !d.club.members.every(isPlayer)) throw new Error('File sao lưu thiếu danh sách thành viên.')
  if (!Array.isArray(d.sessions)) throw new Error('File sao lưu thiếu danh sách buổi chơi.')
  const bad = d.sessions.filter((s) => !isSession(s)).length
  if (bad) throw new Error(`File sao lưu có ${bad} buổi chơi sai dạng.`)
  return d as unknown as Backup
}

export interface RestorePlan {
  /** Thành viên trong file mà nhóm chưa có (theo mã người). */
  members: Player[]
  /** Buổi trong file mà nhóm chưa có (theo mã buổi), đã đổi sang mã nhóm hiện tại. */
  sessions: Session[]
  /** Số buổi đã có trong nhóm, giữ nguyên không ghi đè. */
  skipped: number
  /** File của nhóm khác (mã khác). */
  otherClub: boolean
}

/** Khôi phục chỉ thêm cái còn thiếu: không ghi đè buổi hay thành viên đang có. */
export function planRestore(b: Backup, club: Club, existing: Session[]): RestorePlan {
  const have = new Set(existing.map((s) => s.id))
  const memberIds = new Set(club.members.map((m) => m.id))
  const sessions = b.sessions.filter((s) => !have.has(s.id)).map((s) => ({ ...s, club: club.id }))
  return {
    members: b.club.members.filter((m) => !memberIds.has(m.id)),
    sessions,
    skipped: b.sessions.length - sessions.length,
    otherClub: b.club.id !== club.id,
  }
}
