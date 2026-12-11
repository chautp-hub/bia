/* Thông báo đẩy của Sổ tay Bi-a, nạp vào service worker của app (vite.config.ts › workbox.importScripts).
 * Máy chủ (functions/) gửi qua Firebase Cloud Messaging dạng dữ liệu: { title, body, url, tag }.
 * Ở đây tự hiện thông báo, và khi bấm vào thì mở đúng trang trong app. */
self.addEventListener('push', (event) => {
  let d = {}
  try {
    const j = event.data ? event.data.json() : {}
    d = j.data || j
  } catch {
    d = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Sổ tay Bi-a', {
      body: d.body || '',
      tag: d.tag || undefined,
      // Thông báo mới cùng loại (vd. nhắc nợ 12h thay cho 9h) vẫn kêu, không thay im lặng.
      renotify: !!d.tag,
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      data: { url: d.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      // App đang mở: chuyển sang trang đó; chưa mở thì mở mới.
      for (const c of list) {
        if (new URL(c.url).origin !== self.location.origin) continue
        const w = await c.focus()
        if (w && 'navigate' in w) return w.navigate(url)
        return undefined
      }
      return self.clients.openWindow(url)
    }),
  )
})
