/** Kết quả một người trong một ván. */
export interface Result {
  /** Số lá còn lại; 0 = thắng. */
  n: number
  /** Móm (cháy): chưa ăn được lá nào. */
  m: boolean
  /** Số lỗ 10 ăn chung. */
  c: number
  /** Số lỗ 10 ăn riêng (đền). */
  r: number
}

/** Lúc đang nhập: số lá có thể chưa điền. */
export type DraftResult = Omit<Result, 'n'> & { n: number | null }

export interface Player {
  id: string
  name: string
  color: string
}

export interface Game {
  /** Thứ tự đánh, phần tử đầu đánh trước. */
  order: string[]
  /** null khi ván chưa kết thúc. */
  res: Record<string, Result> | null
}

export interface Group {
  id: string
  name: string
  players: Player[]
  /** Phần tử cuối luôn là ván đang chơi (res = null). */
  games: Game[]
}

/** Luật chơi, đặt trước khi bắt đầu buổi; khoá lại khi đã lưu ván đầu tiên. */
export interface Rules {
  /** Số lá chia cho mỗi người. Còn nguyên số này = móm. */
  cards: number
  /** true: móm đánh ngay sau người thắng; false: móm đánh cuối cùng. */
  momFirst: boolean
  /** true: móm mất gấp đôi số lá chia. */
  momDouble: boolean
}

export interface Session {
  /** Cũng là mã mời 6 số. */
  id: string
  title: string
  place: string
  /** yyyy-mm-dd theo giờ máy. */
  date: string
  createdBy: string
  members: string[]
  rules: Rules
  groups: Group[]
  updatedAt: number
}
