import { useLocation, useNavigationType } from 'react-router'

/** Một màn đã mở: đường dẫn và tên hiện trên nút quay lại. */
export interface Screen {
  to: string
  label: string
}

/**
 * Lịch sử các màn trong tab trình duyệt này (sessionStorage), theo `location.key` của react-router:
 * `prev[k]` là màn đứng ngay trước màn k. Đổi tab bằng link `replace` thì màn mới kế thừa màn trước của màn bị thay.
 */
interface Store {
  cur?: string
  order: string[]
  entries: Record<string, Screen>
  prev: Record<string, string>
}

const KEY = 'bia.nav'
const LIMIT = 60

function load(): Store {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? '') as Store
    if (s && s.entries && s.prev && Array.isArray(s.order)) return s
  } catch {
    // Chưa có hoặc hỏng: bắt đầu lại.
  }
  return { order: [], entries: {}, prev: {} }
}

function save(s: Store) {
  // Chỉ giữ các màn gần nhất cho gọn.
  while (s.order.length > LIMIT) {
    const k = s.order.shift()!
    delete s.entries[k]
    delete s.prev[k]
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Trình duyệt chặn bộ nhớ phiên: nút quay lại dùng màn cha mặc định.
  }
}

/** Ghi màn đang xem (tên `label`) vào lịch sử; trả về màn ngay trước nó nếu đi tới đây từ một màn trong app. */
export function useScreen(label: string): Screen | undefined {
  const loc = useLocation()
  const type = useNavigationType()
  const s = load()
  const k = loc.key
  if (s.cur !== k) {
    if (!(k in s.prev) && s.cur) {
      if (type === 'PUSH') s.prev[k] = s.cur
      else if (type === 'REPLACE' && s.prev[s.cur]) s.prev[k] = s.prev[s.cur]
    }
    s.cur = k
  }
  if (!s.order.includes(k)) s.order.push(k)
  s.entries[k] = { to: loc.pathname + loc.search, label }
  save(s)
  const p = s.prev[k]
  return p ? s.entries[p] : undefined
}
