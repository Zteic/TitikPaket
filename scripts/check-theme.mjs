// Cek logika tema: persistensi, nilai lama 'system' jatuh aman,
// dan theme-color mengikuti mode. Jalankan: npm run test:theme
import assert from 'node:assert'
import { register } from 'node:module'

// Import di src/ tanpa ekstensi (gaya Vite); loader ini menambahkan .js.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function resolve(specifier, context, next) {
        try {
          return await next(specifier, context)
        } catch (err) {
          if (specifier.startsWith('./') || specifier.startsWith('../')) {
            return next(specifier + '.js', context)
          }
          throw err
        }
      }
    `),
)

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
const meta = {
  attrs: {},
  setAttribute(k, v) {
    this.attrs[k] = v
  },
}
globalThis.document = {
  documentElement: { dataset: {} },
  querySelector: (sel) => (sel.includes('theme-color') ? meta : null),
}

const { loadSettings, saveSettings, applyDisplaySettings } = await import(
  '../src/lib/storage.js'
)

// Belum ada simpanan: terang.
assert.equal(loadSettings().theme, 'light')

// Nilai lama 'system' dari v0.15 jatuh aman ke terang.
store.set('kurirpin.settings.v1', JSON.stringify({ theme: 'system' }))
assert.equal(loadSettings().theme, 'light')

// Gelap tersimpan dan bertahan setelah dimuat ulang.
saveSettings({ startPoint: null, theme: 'dark', textSize: 'normal' })
assert.equal(loadSettings().theme, 'dark')

// applyDisplaySettings memasang data-theme dan theme-color hitam solid.
applyDisplaySettings({ theme: 'dark', textSize: 'normal' })
assert.equal(document.documentElement.dataset.theme, 'dark')
assert.equal(meta.attrs.content, '#000000')

applyDisplaySettings({ theme: 'light', textSize: 'normal' })
assert.equal(document.documentElement.dataset.theme, 'light')
assert.equal(meta.attrs.content, '#000000')

// Nilai tidak dikenal tidak membuat tema rusak.
applyDisplaySettings({ theme: 'system' })
assert.equal(document.documentElement.dataset.theme, 'light')

console.log('test tema lolos')
