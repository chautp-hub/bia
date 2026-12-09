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
      manifest: {
        name: 'Sổ ván bi-a bài',
        short_name: 'Bi-a bài',
        description: 'Ghi ván bi-a bài, tự xếp thứ tự đánh và cộng lá cho cả nhóm.',
        lang: 'vi',
        theme_color: '#0F5236',
        background_color: '#EDF0EE',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
})
