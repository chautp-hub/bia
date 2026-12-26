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
  /** Người thắng dọn bàn (một cơ): lá người thua nhân hệ số dọn bàn. Chỉ có ở người thắng. */
  d?: boolean
  /**
   * Người này ăn cả lỗ 10 chung lẫn riêng và chấp người đánh ngay trước: số lỗ chấp đã chia vào lỗ chung (`c`) và lỗ riêng (`r`).
   * Chỉ cần khi có nhiều cách chia (người ghi phải chọn); còn lại app tự tính.
   */
  chap?: { c: number; r: number }
}

/** Lúc đang nhập: số lá có thể chưa điền. */
export type DraftResult = Omit<Result, 'n'> & { n: number | null }

/** Thành viên nhóm, hoặc người chơi trong một bàn (chép từ thành viên để lịch sử giữ đúng tên lúc chơi). */
export interface Player {
  id: string
  name: string
  color: string
}

export interface Game {
  /** Tài khoản đã lưu ván (uid). Chỉ người này và người tạo buổi sửa, xoá được; ván cũ không có thì chỉ người tạo buổi. */
  by?: string
  /** Thứ tự đánh, phần tử đầu đánh trước. */
  order: string[]
  /** null khi ván chưa kết thúc. */
  res: Record<string, Result> | null
  /** Luật lúc lưu ván. Sửa luật giữa buổi chỉ áp cho ván sau; ván đã lưu tính theo luật này. Ván cũ không có thì theo luật buổi. */
  rules?: Rules
  /** Lúc nhập kết quả ván (ms). Ván lưu trước khi có trường này thì không có. */
  at?: number
}

/** Người chơi và các ván của một buổi (mỗi buổi đúng một bàn). */
export interface Group {
  id: string
  name: string
  players: Player[]
  /** Phần tử cuối luôn là ván đang chơi (res = null). */
  games: Game[]
}

/** Luật chơi, đặt khi thêm buổi; khoá lại khi đã lưu ván đầu tiên. */
export interface Rules {
  /** Số lá chia cho mỗi người. Còn nguyên số này = móm. */
  cards: number
  /** true: móm đánh ngay sau người thắng; false: móm đánh cuối cùng. */
  momFirst: boolean
  /** Buổi cũ: true là móm ×2. Nay theo `momMul`; vẫn ghi (momMul ≥ 2) để buổi cũ và app cũ hiểu. */
  momDouble: boolean
  /** Móm (cháy) nhân mấy: mất cards × momMul lá. Buổi cũ không có thì theo momDouble. */
  momMul?: number
  /** Một cơ dọn bàn nhân mấy: người thắng dọn bàn thì số lá người thua nhân hệ số này. */
  clearMul?: number
  /** Thắng ván cộng mấy (0 đến `MAX_WIN_BONUS`): mỗi người không thắng mất thêm chừng ấy lá cho người thắng. Không có thì là 0. */
  winBonus?: number
  /** Ngoại lệ theo người chơi: `mom` thì móm không nhân hệ số móm, `clear` thì không nhân hệ số dọn bàn. */
  exempt?: Record<string, Exempt>
  /** Luật chấp: `from` chấp `to` `n` lỗ 10. Mỗi cặp người chỉ có một chiều. */
  chap?: Chap[]
  /** Luật chấp móm, dọn bàn, thắng cộng lá (`ChapRule`). Đặt được cả hai chiều. */
  chapMore?: ChapRule[]
  /** Chỉ có ở luật lưu kèm ván: ván ghi từ khi app trừ lá chấp. Ván lưu trước đó giữ nguyên số lá cũ, không trừ chấp. */
  chapLa?: boolean
}

/**
 * "`from` chấp `to`" một luật, chỉ có tác dụng khi `from` thắng ván:
 * `mom` thì `to` móm không nhân hệ số móm; `clear` thì lá của `to` không nhân hệ số dọn bàn; `win` thì `to` không trả phần thắng ván cộng lá.
 * Hai người chấp qua lại cùng một luật thì giữa hai người không tính luật đó.
 */
export type ChapKind = 'mom' | 'clear' | 'win'
export interface ChapRule {
  from: string
  to: string
  kind: ChapKind
}

export interface Chap {
  from: string
  to: string
  /** Số lỗ 10 chấp, từ 1 đến `MAX_CHAP`. */
  n: number
}

export interface Exempt {
  mom?: boolean
  clear?: boolean
}

/** Luật mặc định của nhóm, chủ nhóm đặt ở tab Luật. */
export interface ClubDefaults {
  rules: Rules
  /** 1 lá bằng bao nhiêu đồng. */
  rate?: number
  split?: 'equal' | 'games'
  mode?: 'cash' | 'la'
}

/** Nhóm chơi: gốc của mọi dữ liệu. Ai có mã mời của nhóm là xem và ghi được các buổi của nhóm. */
export interface Club {
  /** Mã nhóm 6 số, nằm trên đường dẫn. Nhóm chưa `locked` thì cũng là mã mời. */
  id: string
  name: string
  /** Danh sách thành viên do quản trị lập sẵn; buổi chơi chọn người từ đây. */
  members: Player[]
  createdBy: string
  /** Tài khoản (máy) được sửa danh sách thành viên và tên nhóm. */
  admins: string[]
  /** Tài khoản (máy) đã vào nhóm bằng mã mời. */
  uids: string[]
  /** Nhóm có mã mời riêng: biết mã nhóm không vào được, phải có mã mời (lib/invite.ts). Nhóm cũ không có tới khi chủ nhóm tạo mã mời mới. */
  locked?: boolean
  /** Tên tài khoản Google của chủ nhóm (người tạo). Nhóm cũ không có. */
  ownerName?: string
  /** Luật mặc định của nhóm: buổi mới tự lấy theo, trong buổi vẫn sửa riêng được. */
  defaults?: ClubDefaults
  /** Tài khoản bị chủ nhóm xoá khỏi nhóm: không vào lại bằng mã mời được. */
  blocked?: string[]
  /** Thành viên đã có ít nhất một tài khoản chọn "tôi là người này" (để người sau biết). */
  claimed?: string[]
  /** Đã xoá (chủ nhóm hoặc Super Admin bấm Xoá nhóm): ẩn với mọi người, chờ Super Admin khôi phục hoặc xoá hẳn. */
  deletedAt?: number
  deletedBy?: string
  updatedAt: number
}

/** Cấu hình chung của cả app (`config/app`): ai cũng đọc, chỉ Super Admin sửa. */
export interface AppConfig {
  /** Theme Tết cho mọi người dùng. */
  tet?: boolean
}

/**
 * Một tài khoản (máy) đã vào nhóm bằng mã mời: `clubs/{mã}/joins/{uid}`. Chỉ chủ nhóm và chính tài khoản đó đọc được.
 * `member` là thành viên mà tài khoản này chọn "tôi là người này"; null là chưa chọn. Chọn rồi chỉ chủ nhóm đổi được.
 */
export interface Join {
  uid: string
  /** Đã đăng nhập Google. */
  google: boolean
  /** Tên tài khoản Google (nếu có). */
  gname?: string
  /** Loại máy, ví dụ "iPhone", "Android". */
  device: string
  joinedAt: number
  /** Lần mở nhóm gần nhất. */
  seenAt: number
  member: string | null
  /** Bị chủ nhóm xoá khỏi nhóm lúc nào (đang bị chặn). */
  removedAt?: number
}

/** Tiền bàn của buổi, tính bằng đồng (riêng với lá). */
export interface TableFee {
  amount: number
  /** Người đã trả tiền bàn cho quán; null là chưa ai trả. */
  payer: string | null
  /** Chia đều cho người có chơi, hay theo số ván mỗi người chơi. */
  split: 'equal' | 'games'
  /** Góp bằng tiền mặt, hay quy ra lá (theo `Session.rate`) và cộng vào số dư. Mặc định tiền mặt. */
  mode?: 'cash' | 'la'
  /** Người có chơi nhưng không góp tiền bàn. Không có thì mọi người có chơi đều góp. */
  skip?: string[]
}

/** Một bảng chơi giấy: vài người chơi riêng, ghi số lá cuối bảng; tổng các số bằng 0. */
export interface PaperTable {
  id: string
  /** Người chơi bảng này (id thành viên), theo thứ tự chọn. */
  players: string[]
  /** Số lá cuối bảng, chỉ người khác 0. */
  values: Record<string, number>
  /** Lúc tạo bảng (ms); bảng chuyển từ dữ liệu cũ là 0. */
  at: number
  /** Tài khoản đã tạo bảng (uid). Chỉ người này và người tạo buổi sửa, xoá được; bảng cũ không có thì chỉ người tạo buổi. */
  by?: string
}

/** Một lần sửa hoặc xoá kết quả đã lưu (ván Live hoặc bảng giấy). Chỉ thêm, không ai xoá được. */
export interface EditLog {
  /** Lúc sửa (ms). */
  at: number
  /** Tài khoản đã sửa. */
  uid: string
  /** Tên người sửa: thành viên đã chọn "Tôi là ai", không có thì tên tài khoản. */
  who: string
  /** Tên tài khoản Google (nếu có). */
  gname?: string
  /** Người sửa là chủ nhóm. */
  boss?: boolean
  act: 'edit' | 'delete'
  kind: 'live' | 'paper'
  /** Số thứ tự ván (Live) hoặc bảng giấy, từ 1. */
  no: number
  /** Lúc nhập ván / tạo bảng (ms), nếu có. */
  made?: number
  /** Kết quả trước khi sửa, mỗi người một dòng. */
  before: string
  /** Kết quả sau khi sửa; xoá thì không có. */
  after?: string
}

export interface Session {
  id: string
  /** Mã thành viên có trong buổi (mọi bàn), app tự ghi mỗi lần lưu. Luật Firestore dùng để cho người đang chơi ghi ván. */
  who?: string[]
  /** Mã nhóm chơi. */
  club: string
  title: string
  place: string
  /** yyyy-mm-dd. */
  date: string
  rules: Rules
  /** Luôn đúng một phần tử: mỗi buổi một bàn. */
  groups: Group[]
  /** Đã chơi xong. */
  ended: boolean
  /** Người đã thanh toán xong sau buổi (người âm đã trả, người dương đã nhận). Buổi cũ không có trường này. */
  paid?: string[]
  /** Tiền bàn; buổi cũ không có. */
  fee?: TableFee
  /** Quy đổi: 1 lá bằng bao nhiêu đồng. Không có hoặc 0 là chưa quy đổi. */
  rate?: number
  /** Chơi giấy: tổng số lá của từng người qua mọi bảng giấy (dương thắng, âm thua), cộng thêm vào các ván Live.
   * Có `papers` thì đây là tổng các bảng (vẫn ghi để app cũ đọc được); buổi cũ chỉ có trường này thì coi là một bảng. */
  paper?: Record<string, number>
  /** Các bảng chơi giấy của buổi, theo thứ tự tạo. Buổi cũ không có. */
  papers?: PaperTable[]
  /** Nhật ký sửa, xoá kết quả (cũ trước, mới sau). Buổi cũ không có. */
  logs?: EditLog[]
  /** Kế toán buổi chơi: người thu lá của người âm và trả cho người dương. */
  accountant?: string | null
  createdBy: string
  /** Tài khoản Google tạo buổi (tên, gmail). Buổi cũ không có; người tạo mở lại buổi thì app tự điền. */
  creator?: { name: string; email: string }
  updatedAt: number
}
