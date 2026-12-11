import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      // Trang đăng nhập của Firebase (/__/auth/...) phải đi thẳng tới máy chủ, không được service worker trả index.html.
      // push-sw.js: hiện thông báo đẩy và mở đúng trang khi bấm vào (xem public/push-sw.js).
      workbox: { navigateFallbackDenylist: [/^\/__\//], importScripts: ['/push-sw.js'] },
      manifest: {
        name: 'Sổ tay Bi-a',
        // Tên dưới biểu tượng trên màn hình chính (đủ ngắn, không bị cắt).
        short_name: 'Sổ tay Bi-a',
        description: 'Ghi ván bi-a bài, tự xếp thứ tự đánh và cộng lá cho cả nhóm.',
        lang: 'vi',
        theme_color: '#0F5236',
        background_color: '#EDF0EE',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
})
