// Logika murni pengaman UX rilis 0.13.0: dirty check form, pratinjau
// timpa data penerima, galeri foto, pin target, tiba manual, antrean
// toast, dan hasil simpan penyimpanan. Tanpa akses browser supaya bisa
// diuji langsung dengan node (scripts/check-ux-safety.mjs).

function stableValue(value) {
  if (value instanceof Set) return [...value].sort()
  if (Array.isArray(value)) return value.map(stableValue)
  if (value && typeof value === 'object') {
    const out = {}
    Object.keys(value)
      .sort()
      .forEach((key) => {
        out[key] = stableValue(value[key])
      })
    return out
  }
  return value
}

// True bila draft form berbeda dari nilai awalnya. String dibandingkan
// apa adanya (spasi di akhir pun dianggap perubahan, lebih aman).
export function isDirty(initial, current) {
  return JSON.stringify(stableValue(initial)) !== JSON.stringify(stableValue(current))
}

const RECIPIENT_FIELDS = [
  ['name', 'Nama'],
  ['phone', 'Telepon'],
  ['address', 'Alamat'],
  ['note', 'Catatan'],
]

function cleanText(value) {
  return String(value ?? '').trim()
}

function samePoint(a, b) {
  return (
    Number.isFinite(Number(a?.lat)) &&
    Number.isFinite(Number(a?.lng)) &&
    Number.isFinite(Number(b?.lat)) &&
    Number.isFinite(Number(b?.lng)) &&
    Math.abs(Number(a.lat) - Number(b.lat)) < 0.000001 &&
    Math.abs(Number(a.lng) - Number(b.lng)) < 0.000001
  )
}

// Patch penerima dari data masuk (pin baru / foto resi) yang tidak pernah
// menimpa field lama dengan nilai kosong. Pin hanya ikut bila valid.
export function mergeRecipientUpdate(existing, incoming) {
  const patch = {}
  RECIPIENT_FIELDS.forEach(([key]) => {
    const next = cleanText(incoming?.[key])
    if (next) patch[key] = next
  })
  if (
    Number.isFinite(Number(incoming?.lat)) &&
    Number.isFinite(Number(incoming?.lng))
  ) {
    patch.lat = Number(incoming.lat)
    patch.lng = Number(incoming.lng)
  }
  if (existing?.archivedAt) patch.archivedAt = null
  return patch
}

// Daftar perubahan yang akan terjadi bila penerima lama diperbarui,
// untuk pratinjau konfirmasi. Field kosong yang tidak menimpa tidak
// ditampilkan sebagai perubahan.
export function recipientChanges(existing, incoming, { photoAdditions = 0 } = {}) {
  if (!existing) return []
  const changes = []
  RECIPIENT_FIELDS.forEach(([key, label]) => {
    const next = cleanText(incoming?.[key])
    const before = cleanText(existing[key])
    if (next && next !== before) {
      changes.push({ key, label, from: before || '(kosong)', to: next })
    }
  })
  if (
    Number.isFinite(Number(incoming?.lat)) &&
    Number.isFinite(Number(incoming?.lng)) &&
    !samePoint(existing, incoming)
  ) {
    changes.push({
      key: 'pin',
      label: 'Pin lokasi',
      from: `${Number(existing.lat).toFixed(5)}, ${Number(existing.lng).toFixed(5)}`,
      to: `${Number(incoming.lat).toFixed(5)}, ${Number(incoming.lng).toFixed(5)}`,
    })
  }
  if (photoAdditions > 0) {
    changes.push({
      key: 'photos',
      label: 'Galeri foto',
      from: 'Foto lama tetap',
      to: `${photoAdditions} foto baru ditambahkan (maks 5)`,
    })
  }
  if (existing.archivedAt) {
    changes.push({
      key: 'archived',
      label: 'Arsip',
      from: 'Terarsip',
      to: 'Dipulihkan dari arsip',
    })
  }
  return changes
}

// Foto baru ditambahkan ke galeri lama, bukan mengganti seluruhnya.
export function mergePhotoGallery(existing, additions, max = 5) {
  const current = Array.isArray(existing) ? existing.slice(0, max) : []
  const incoming = Array.isArray(additions) ? additions : []
  const slots = Math.max(0, max - current.length)
  const added = incoming.slice(0, slots)
  return {
    photos: [...current, ...added],
    added: added.length,
    skipped: incoming.length - added.length,
    full: current.length >= max,
  }
}

// Pin target (baru disimpan / Lihat di peta) selalu ikut tampil walau
// filter hari ini atau sembunyi sedang aktif.
export function visiblePinsWithTarget(pins, filtered, targetId) {
  if (!targetId) return filtered
  if (filtered.some((pin) => pin.id === targetId)) return filtered
  const target = (pins || []).find((pin) => pin.id === targetId)
  return target ? [...filtered, target] : filtered
}

export const ARRIVAL_METERS = 35
export const MANUAL_ARRIVAL_CONFIRM_METERS = 150

// Tombol Sudah tiba manual selalu tersedia sebelum tiba otomatis.
// Konfirmasi wajar hanya bila GPS masih jauh atau tidak diketahui.
export function manualArrivalNeedsConfirm(distanceMeters) {
  if (distanceMeters === null || distanceMeters === undefined) return true
  return distanceMeters > MANUAL_ARRIVAL_CONFIRM_METERS
}

// Antrean toast: toast baru tidak menimpa toast aksi (Urungkan) yang
// masih tampil. Maksimal 3 bertumpuk; yang paling lama tanpa aksi
// dibuang lebih dulu.
export function enqueueToast(queue, toast, max = 3) {
  const next = [...(queue || []), toast]
  while (next.length > max) {
    const removable = next.findIndex((item) => !item.action)
    if (removable === -1) next.shift()
    else next.splice(removable, 1)
  }
  return next
}

export function toastDuration(toast) {
  if (toast?.action) return 10000
  if (toast?.tone === 'error') return 8000
  return 4000
}

// Tulis ke penyimpanan lokal dan laporkan hasilnya dengan jujur.
// Mengembalikan { ok: true } atau { ok: false, error }.
export function writeLocal(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value))
    return { ok: true }
  } catch (error) {
    return { ok: false, error }
  }
}

// Toast berhasil hanya boleh tampil bila simpan benar-benar berhasil.
export function saveOutcomeMessage(result, successMessage) {
  if (result?.ok) return { tone: 'default', message: successMessage }
  return {
    tone: 'error',
    message:
      'Data belum tersimpan di perangkat. Penyimpanan mungkin penuh atau diblokir browser. Buat backup lalu kosongkan ruang, kemudian coba lagi.',
  }
}

// Pulihkan satu item snapshot ke daftar (untuk Urungkan): ganti bila
// masih ada, sisipkan kembali di posisi lama bila sudah terhapus.
export function restoreSnapshotItem(list, snapshot, index = 0) {
  if (!snapshot?.id) return list
  const existingIndex = list.findIndex((item) => item.id === snapshot.id)
  if (existingIndex >= 0) {
    const next = [...list]
    next[existingIndex] = snapshot
    return next
  }
  const next = [...list]
  next.splice(Math.min(Math.max(index, 0), next.length), 0, snapshot)
  return next
}
