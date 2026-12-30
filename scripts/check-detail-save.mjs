// Cek draft detail paket + ketiadaan UI penilaian di luar Panduan.
// Jalankan: npm run test:detail
import assert from 'node:assert'
import { readFileSync, readdirSync } from 'node:fs'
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

const { createDetailDraft, isDetailDraftDirty, detailSaveAction } =
  await import('../src/lib/detailDraft.js')
const { withAttempt, reschedulePatch } = await import('../src/lib/attempts.js')

const base = {
  id: 'p1',
  status: 'pending',
  failureReason: '',
  deliveryDate: '2026-12-30',
  attempts: [],
}

// Ketuk beberapa status tanpa Simpan: draft berubah, data tidak.
let draft = createDetailDraft(base)
draft = { ...draft, status: 'delivering' }
draft = { ...draft, status: 'delivered' }
draft = { ...draft, status: 'failed', failureReason: 'Tidak ada orang' }
draft = { ...draft, status: 'delivered' }
assert.equal(base.status, 'pending')
assert.equal(base.attempts.length, 0)
assert.equal(isDetailDraftDirty(base, draft), true)

// Simpan sekali: tepat satu entri riwayat untuk status akhir.
let action = detailSaveAction(base, draft)
assert.deepEqual(action, {
  type: 'update',
  patch: { status: 'delivered', failureReason: '' },
})
let saved = { ...base, ...withAttempt(base, action.patch) }
assert.equal(saved.status, 'delivered')
assert.equal(saved.attempts.length, 1)
assert.equal(saved.attempts[0].status, 'delivered')

// Ketuk kembali ke status tersimpan: tidak dirty, Simpan tidak berbuat apa-apa.
draft = { ...createDetailDraft(saved), status: 'failed' }
draft = { ...draft, status: 'delivered' }
assert.equal(isDetailDraftDirty(saved, draft), false)
assert.equal(detailSaveAction(saved, draft), null)

// Simpan status gagal + alasan: satu entri gagal dengan alasannya.
draft = {
  ...createDetailDraft(base),
  status: 'failed',
  failureReason: 'Tidak ada orang',
}
action = detailSaveAction(base, draft)
saved = { ...base, ...withAttempt(base, action.patch) }
assert.equal(saved.attempts.length, 1)
assert.equal(saved.attempts[0].status, 'failed')
assert.equal(saved.attempts[0].reason, 'Tidak ada orang')

// Ubah alasan saja lalu Simpan: riwayat tidak bertambah, alasan diperbarui.
draft = { ...createDetailDraft(saved), failureReason: 'Alamat tidak ditemukan' }
assert.equal(isDetailDraftDirty(saved, draft), true)
action = detailSaveAction(saved, draft)
const reasonSaved = { ...saved, ...withAttempt(saved, action.patch) }
assert.equal(reasonSaved.attempts.length, 1)
assert.equal(reasonSaved.attempts[0].reason, 'Alamat tidak ditemukan')

// Jadwal ulang adalah draft sampai Simpan; patch-nya mempertahankan riwayat.
draft = { ...createDetailDraft(reasonSaved), rescheduleDate: '2026-12-31' }
assert.equal(isDetailDraftDirty(reasonSaved, draft), true)
action = detailSaveAction(reasonSaved, draft)
assert.deepEqual(action, { type: 'reschedule', date: '2026-12-31' })
const rescheduled = {
  ...reasonSaved,
  ...reschedulePatch(reasonSaved, action.date),
}
assert.equal(rescheduled.status, 'pending')
assert.equal(rescheduled.deliveryDate, '2026-12-31')
assert.equal(rescheduled.attempts.length, 1)

// UI operasional tidak menampilkan penilaian; Panduan memuat penjelasannya.
const uiDirs = ['src/components', 'src/pages']
const forbidden =
  /RatingBadge|RatingControl|RatingSummary|Nilai pengiriman|Filter penilaian|penilaian kurir|rcp-card--/
for (const dir of uiDirs) {
  for (const file of readdirSync(new URL(`../${dir}/`, import.meta.url))) {
    if (!file.endsWith('.jsx')) continue
    const text = readFileSync(new URL(`../${dir}/${file}`, import.meta.url), 'utf8')
    assert.ok(!forbidden.test(text), `${dir}/${file} masih memuat UI penilaian`)
    if (file !== 'GuideSheet.jsx') {
      assert.ok(
        !/\bLancar\b|\bBermasalah\b/.test(text),
        `${dir}/${file} masih memuat label Lancar/Bermasalah`,
      )
    }
  }
}
const guide = readFileSync(
  new URL('../src/components/GuideSheet.jsx', import.meta.url),
  'utf8',
)
assert.match(guide, /Arti Lancar, Oke, dan Bermasalah/)
assert.match(guide, /5 penilaian pesanan terakhir/)
assert.match(guide, /tidak ditampilkan di card, detail paket, data penerima/)

const detail = readFileSync(
  new URL('../src/components/DetailSheet.jsx', import.meta.url),
  'utf8',
)
assert.match(detail, /btn btn--save/)
assert.match(detail, /Perubahan belum tersimpan/)
assert.match(detail, /detailSaveAction\(pkg, draft\)/)

console.log('test detail simpan lolos')
