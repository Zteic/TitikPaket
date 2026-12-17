// Tes logika UX rilis 3 (v0.15.0). Jalankan: npm run test:ux3
import assert from 'node:assert/strict'
import { summarizeCod, buildUpcomingSchedule } from '../src/lib/reporting.js'
import {
  PIN_MODE_LABELS,
  backupStatusInfo,
  isExampleRecipient,
  nextPackageReason,
  partitionExampleData,
  positionAgeLabel,
  resolveThemePreference,
} from '../src/lib/uxRilis3.js'
import { searchPackages } from '../src/lib/search.js'

let passed = 0
const check = (name, fn) => {
  fn()
  passed += 1
  console.log(`ok - ${name}`)
}

check('COD menjumlah termasuk gagal dan retur', () => {
  const cod = summarizeCod([
    { status: 'delivered', codAmount: 100000 },
    { status: 'pending', codAmount: 50000 },
    { status: 'delivering', codAmount: 25000 },
    { status: 'failed', codAmount: 75000 },
    { status: 'returned', codAmount: 30000 },
    { status: 'pending', codAmount: 0 },
  ])
  assert.equal(cod.collected, 100000)
  assert.equal(cod.outstanding, 75000)
  assert.equal(cod.failedCod, 75000)
  assert.equal(cod.returnedCod, 30000)
  assert.equal(cod.excluded, 105000)
  assert.equal(cod.totalAll, cod.collected + cod.outstanding + cod.excluded)
  assert.equal(cod.totalAll, 280000)
})

check('jadwal mendatang membedakan titik antar dan paket', () => {
  const rows = buildUpcomingSchedule(
    [
      { deliveryDate: '2026-12-20', status: 'pending', quantity: 3 },
      { deliveryDate: '2026-12-20', status: 'delivering', quantity: 2 },
      { deliveryDate: '2026-12-20', status: 'delivered', quantity: 9 },
      { deliveryDate: '2026-12-18', status: 'pending', quantity: 1 },
    ],
    '2026-12-18',
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].stops, 2)
  assert.equal(rows[0].quantity, 5)
})

check('filter Dashboard aktif dan bermasalah', () => {
  const packages = [
    { id: '1', name: 'A', status: 'pending' },
    { id: '2', name: 'B', status: 'delivering' },
    { id: '3', name: 'C', status: 'failed' },
    { id: '4', name: 'D', status: 'returned' },
    { id: '5', name: 'E', status: 'delivered' },
  ]
  assert.deepEqual(
    searchPackages(packages, '', 'active').map((item) => item.id),
    ['1', '2'],
  )
  assert.deepEqual(
    searchPackages(packages, '', 'problem').map((item) => item.id),
    ['3', '4'],
  )
})

check('status backup jujur dan basi setelah sepekan', () => {
  const now = Date.UTC(2026, 11, 18)
  assert.equal(backupStatusInfo(0, now).stale, true)
  assert.match(backupStatusInfo(0, now).detail, /foto tidak ikut/i)
  assert.equal(backupStatusInfo(now - 86400000, now).stale, false)
  assert.equal(backupStatusInfo(now - 7 * 86400000, now).stale, true)
  assert.match(backupStatusInfo(now - 8 * 86400000, now).label, /8 hari/)
})

check('data contoh berlabel dan bisa dipisah dari data asli', () => {
  const recipients = [
    { id: 'demo1', name: 'Budi Santoso', phone: '0812-0000-0001' },
    { id: 'demo2', name: 'Contoh Baru', phone: '081200000099', isExample: true },
    { id: 'asli', name: 'Sari Asli', phone: '081234567890' },
    { id: 'mirip', name: 'Budi Santoso', phone: '081299988877' },
  ]
  const packages = [
    { id: 'p1', recipientId: 'demo1', name: 'Budi Santoso', phone: '0812-0000-0001' },
    { id: 'p2', recipientId: 'asli', name: 'Sari Asli', phone: '081234567890' },
    { id: 'p3', recipientId: null, name: 'Paket Contoh', phone: '', isExample: true },
  ]
  assert.equal(isExampleRecipient(recipients[0]), true)
  assert.equal(isExampleRecipient(recipients[3]), false)
  const part = partitionExampleData(packages, recipients)
  assert.deepEqual(part.keptRecipients.map((item) => item.id), ['asli', 'mirip'])
  assert.deepEqual(part.keptPackages.map((item) => item.id), ['p2'])
  assert.equal(part.examplePackages.length, 2)
})

check('alasan paket berikutnya jelas', () => {
  assert.match(
    nextPackageReason({ deliveryOrder: 2, status: 'pending' }, null),
    /Urutan manual/,
  )
  assert.match(
    nextPackageReason({ status: 'delivering' }, { lat: 0, lng: 0 }),
    /Sedang diantar/,
  )
  assert.match(
    nextPackageReason({ status: 'pending' }, { lat: 0, lng: 0 }),
    /garis lurus/,
  )
})

check('label sesaat mode pin tanpa angka', () => {
  assert.deepEqual(Object.keys(PIN_MODE_LABELS).sort(), ['all', 'none', 'today'])
  Object.values(PIN_MODE_LABELS).forEach((label) =>
    assert.doesNotMatch(label, /\d/),
  )
})

check('posisi lama diberi keterangan umur dan garis lurus', () => {
  const now = 1000000000000
  assert.match(positionAgeLabel({ at: now - 30000 }, now), /baru saja/)
  assert.match(positionAgeLabel({ at: now - 12 * 60000 }, now), /12 menit lalu/)
  assert.match(positionAgeLabel({ at: now - 12 * 60000 }, now), /garis lurus/)
  assert.match(positionAgeLabel({}, now), /tidak tercatat/)
})

check('tema ikuti perangkat', () => {
  assert.equal(resolveThemePreference('system', true), 'dark')
  assert.equal(resolveThemePreference('system', false), 'light')
  assert.equal(resolveThemePreference('dark', false), 'dark')
  assert.equal(resolveThemePreference('light', true), 'light')
})

console.log(`\n${passed} tes UX rilis 3 lolos.`)
