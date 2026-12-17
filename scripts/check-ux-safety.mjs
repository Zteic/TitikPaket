// Tes logika pengaman UX 0.13.0. Jalankan: npm run test:ux
import assert from 'node:assert/strict'
import {
  enqueueToast,
  isDirty,
  manualArrivalNeedsConfirm,
  mergePhotoGallery,
  mergeRecipientUpdate,
  recipientChanges,
  restoreSnapshotItem,
  saveOutcomeMessage,
  toastDuration,
  visiblePinsWithTarget,
  writeLocal,
} from '../src/lib/uxSafety.js'

let passed = 0
const check = (name, fn) => {
  fn()
  passed += 1
  console.log(`ok - ${name}`)
}

// Dirty check form
check('form bersih tidak dirty', () => {
  assert.equal(isDirty({ name: 'Budi', qty: 1 }, { name: 'Budi', qty: 1 }), false)
})
check('editan field membuat dirty', () => {
  assert.equal(isDirty({ name: 'Budi' }, { name: 'Budi Santoso' }), true)
})
check('hasil OCR yang belum disimpan dirty', () => {
  assert.equal(
    isDirty({ name: '', phone: '' }, { name: 'Sari', phone: '0812' }),
    true,
  )
})
check('urutan key tidak berpengaruh', () => {
  assert.equal(isDirty({ a: 1, b: 2 }, { b: 2, a: 1 }), false)
})

// Konfirmasi timpa tidak mengosongkan field
const existing = {
  name: 'Budi',
  phone: '081234567890',
  address: 'Jl. Melati 12',
  note: 'langganan',
  lat: -6.2,
  lng: 106.8,
  archivedAt: null,
}
check('field kosong tidak menimpa data lama', () => {
  const patch = mergeRecipientUpdate(existing, {
    name: 'Budi S.',
    phone: '',
    address: '   ',
    note: '',
    lat: -6.21,
    lng: 106.81,
  })
  assert.equal(patch.name, 'Budi S.')
  assert.equal('phone' in patch, false)
  assert.equal('address' in patch, false)
  assert.equal('note' in patch, false)
  assert.equal(patch.lat, -6.21)
})
check('pratinjau hanya menampilkan field yang berubah', () => {
  const changes = recipientChanges(existing, {
    name: 'Budi',
    phone: '',
    address: 'Jl. Melati 14',
    lat: -6.2,
    lng: 106.8,
  })
  assert.deepEqual(
    changes.map((item) => item.key),
    ['address'],
  )
})
check('pratinjau pin dan galeri foto tampil', () => {
  const changes = recipientChanges(
    existing,
    { name: 'Budi', lat: -6.3, lng: 106.9 },
    { photoAdditions: 2 },
  )
  assert.deepEqual(
    changes.map((item) => item.key),
    ['pin', 'photos'],
  )
})
check('foto ditambahkan ke galeri, bukan mengganti', () => {
  const merged = mergePhotoGallery(['a', 'b', 'c', 'd'], ['e', 'f'], 5)
  assert.deepEqual(merged.photos, ['a', 'b', 'c', 'd', 'e'])
  assert.equal(merged.added, 1)
  assert.equal(merged.skipped, 1)
})
check('galeri penuh dilaporkan', () => {
  const merged = mergePhotoGallery(['a', 'b', 'c', 'd', 'e'], ['f'], 5)
  assert.equal(merged.full, true)
  assert.equal(merged.added, 0)
  assert.equal(merged.skipped, 1)
})

// Pin target selalu tampil
check('pin target tampil walau filter menyembunyikannya', () => {
  const pins = [{ id: 'a' }, { id: 'b' }]
  assert.deepEqual(
    visiblePinsWithTarget(pins, [{ id: 'a' }], 'b').map((pin) => pin.id),
    ['a', 'b'],
  )
  assert.deepEqual(
    visiblePinsWithTarget(pins, [], 'b').map((pin) => pin.id),
    ['b'],
  )
  assert.deepEqual(visiblePinsWithTarget(pins, [{ id: 'a' }], null), [{ id: 'a' }])
})

// Sudah tiba manual
check('tiba manual dekat tidak perlu konfirmasi, jauh perlu', () => {
  assert.equal(manualArrivalNeedsConfirm(80), false)
  assert.equal(manualArrivalNeedsConfirm(400), true)
  assert.equal(manualArrivalNeedsConfirm(null), true)
})

// Gagal simpan tidak toast berhasil
check('gagal simpan menghasilkan pesan error, bukan berhasil', () => {
  const failingStorage = {
    setItem() {
      throw new Error('QuotaExceededError')
    },
  }
  const result = writeLocal(failingStorage, 'k', { a: 1 })
  assert.equal(result.ok, false)
  const outcome = saveOutcomeMessage(result, 'Tersimpan.')
  assert.equal(outcome.tone, 'error')
  assert.notEqual(outcome.message, 'Tersimpan.')
})
check('simpan berhasil menghasilkan pesan berhasil', () => {
  const store = new Map()
  const result = writeLocal(
    { setItem: (key, value) => store.set(key, value) },
    'k',
    { a: 1 },
  )
  assert.equal(result.ok, true)
  assert.deepEqual(saveOutcomeMessage(result, 'Tersimpan.'), {
    tone: 'default',
    message: 'Tersimpan.',
  })
})

// Urungkan memulihkan data utuh
check('urungkan menyisipkan kembali item terhapus di posisi lama', () => {
  const snapshot = { id: 'p2', name: 'Sari', attempts: [{ status: 'failed' }] }
  const restored = restoreSnapshotItem([{ id: 'p1' }, { id: 'p3' }], snapshot, 1)
  assert.deepEqual(
    restored.map((item) => item.id),
    ['p1', 'p2', 'p3'],
  )
  assert.deepEqual(restored[1].attempts, [{ status: 'failed' }])
})
check('urungkan mengganti item yang berubah dengan snapshot utuh', () => {
  const restored = restoreSnapshotItem(
    [{ id: 'p1', status: 'delivered', attempts: [1] }],
    { id: 'p1', status: 'failed', attempts: [] },
    0,
  )
  assert.equal(restored[0].status, 'failed')
  assert.deepEqual(restored[0].attempts, [])
})

// Antrean toast tidak saling menimpa secara merusak
check('toast baru tidak menimpa toast Urungkan', () => {
  let queue = enqueueToast([], { id: 1, message: 'Dihapus', action: { label: 'Urungkan' } })
  queue = enqueueToast(queue, { id: 2, message: 'Info' })
  queue = enqueueToast(queue, { id: 3, message: 'Info lain' })
  queue = enqueueToast(queue, { id: 4, message: 'Info berikutnya' })
  assert.equal(queue.some((item) => item.id === 1), true)
  assert.equal(queue.length, 3)
})
check('toast aksi tampil lebih lama', () => {
  assert.ok(toastDuration({ action: {} }) > toastDuration({}))
  assert.ok(toastDuration({ tone: 'error' }) > toastDuration({}))
})

console.log(`\n${passed} tes pengaman UX lolos.`)
