import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
const base = process.env.VITE_BASE_PATH || '/'

export default defineConfig({
  base,
  build: {
    rolldownOptions: {
      output: {
        // Mesin OCR dipisah ke chunk sendiri dan dimuat malas hanya saat
        // Foto resi dipakai, tidak masuk bundle awal aplikasi.
        manualChunks(id) {
          if (id.includes('node_modules/tesseract.js')) return 'ocr'
          return undefined
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'TitikPaket: Pin Penerima dan Rute Antar Kurir',
        short_name: 'TitikPaket',
        description:
          'Tandai pin penerima di peta, atur status pengantaran, dan susun rute hari ini untuk kurir paket.',
        lang: 'id',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4f5f7',
        theme_color: '#0f172a',
        categories: ['productivity', 'navigation'],
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Chunk OCR tidak di-precache, baru diunduh saat Foto resi dibuka.
        globIgnores: ['**/ocr-*.js'],
        runtimeCaching: [
          {
            // Mesin OCR dan data bahasa diunduh sekali lalu tersimpan di
            // perangkat, pemakaian berikutnya memakai cache.
            urlPattern:
              /^https:\/\/cdn\.jsdelivr\.net\/npm\/(tesseract\.js|tesseract\.js-core|@tesseract\.js-data)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocr-engine',
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 14,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
