/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register'

/**
 * Cập nhật app ngay khi có bản mới, để người dùng không phải tải lại tay.
 * Kiểm tra bản mới lúc mở app và mỗi lần quay lại app (iPhone giữ app đã cài rất lâu không tải lại).
 * Có bản mới mà người dùng đang thao tác thì chờ tới lúc họ rời app rồi mới tải lại, tránh mất chữ đang gõ.
 */
const startedAt = Date.now()
let pending = false

const reloadNow = () => window.location.reload()

registerSW({
  immediate: true,
  onNeedReload() {
    if (document.visibilityState === 'hidden' || Date.now() - startedAt < 10_000) reloadNow()
    else pending = true
  },
  onRegisteredSW(_url, reg) {
    if (!reg) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && pending) reloadNow()
      if (document.visibilityState === 'visible') void reg.update().catch(() => {})
    })
  },
})
