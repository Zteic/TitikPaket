import assert from 'node:assert/strict'
import {
  buildEnsurePreview,
  findDuplicateTracking,
  gpsErrorMessage,
  hiddenSelectedRecipients,
  normalizeTrackingNumber,
  phoneIssue,
} from '../src/lib/uxRilis2.js'

let passed = 0
function check(name, fn) {
  fn()
  passed += 1
  console.log(`ok - ${name}`)
}

check('nomor resi dinormalkan tanpa spasi dan tanda hubung', () => {
  assert.equal(normalizeTrackingNumber(' jp-4429 306655 '), 'JP4429306655')
})

check('duplikat resi ditemukan walau format beda', () => {
  const packages = [{ id: 'p1', trackingNumber: 'JP4429306655' }]
  assert.equal(findDuplicateTracking(packages, 'jp-4429 306655')?.id, 'p1')
  assert.equal(findDuplicateTracking(packages, 'JP4429306655', 'p1'), null)
  assert.equal(findDuplicateTracking(packages, ''), null)
})

check('pratinjau daftar antar menyebut paket baru, yang sudah ada, dan arsip', () => {
  const recipients = [
    { id: 'r1', name: 'Budi' },
    { id: 'r2', name: 'Sari', archivedAt: 123 },
    { id: 'r3', name: 'Agus' },
    { id: 'r1', name: 'Budi' },
  ]
  const packages = [
    { id: 'p1', recipientId: 'r3', deliveryDate: '2026-12-17', status: 'pending' },
    { id: 'p2', recipientId: 'r2', deliveryDate: '2026-12-17', status: 'failed' },
  ]
  const preview = buildEnsurePreview(packages, recipients, '2026-12-17')
  assert.equal(preview.totalRecipients, 3)
  assert.equal(preview.newPackages, 2)
  assert.equal(preview.quantity, 2)
  assert.equal(preview.codAmount, 0)
  assert.deepEqual(preview.alreadyTodayNames, ['Agus'])
  assert.deepEqual(preview.archivedNames, ['Sari'])
  assert.equal(preview.date, '2026-12-17')
})

check('pilihan tersembunyi filter terdeteksi', () => {
  const recipients = [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }]
  const hidden = hiddenSelectedRecipients(recipients, ['r1', 'r2'], ['r1', 'r3'])
  assert.deepEqual(hidden.map((item) => item.id), ['r2'])
})

check('pesan GPS ditolak berbahasa Indonesia dan ada jalan keluar', () => {
  const message = gpsErrorMessage({ code: 1, message: 'User denied Geolocation' })
  assert.match(message, /Izin lokasi ditolak/)
  assert.match(message, /Google Maps \(cadangan\)/)
  assert.doesNotMatch(message, /User denied/)
})

check('keterangan nomor tidak valid tidak kosong', () => {
  assert.match(phoneIssue('0812', '', ''), /tidak valid/)
  assert.match(phoneIssue('', '', ''), /Belum ada nomor/)
  assert.equal(phoneIssue('081234567890', 'tel:0812', 'https://wa.me/62812'), '')
})

console.log(`\n${passed} tes UX rilis 2 lolos.`)
