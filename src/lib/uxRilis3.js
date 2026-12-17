// Logika murni Rilis 3 (v0.15.0): Dashboard, backup, contoh data,
// label sesaat pin, dan keterangan posisi. Diuji di
// scripts/check-ux-rilis3.mjs.
import { DEMO_RECIPIENTS } from './demoData.js'

const DAY_MS = 24 * 60 * 60 * 1000

export const PIN_MODE_LABELS = {
  all: 'Semua pin penerima',
  today: 'Pin antar hari ini saja',
  none: 'Pin disembunyikan',
}

export function backupStatusInfo(lastExportedAt, now = Date.now()) {
  if (!lastExportedAt) {
    return {
      label: 'Belum pernah backup',
      detail:
        'Buat backup JSON sekarang. File berisi paket dan penerima, foto tidak ikut file backup.',
      warning: true,
      stale: true,
    }
  }
  const days = Math.floor((now - lastExportedAt) / DAY_MS)
  if (days <= 0) {
    return {
      label: 'Backup terakhir hari ini',
      detail: 'Data paket dan penerima sudah dicadangkan. Foto tidak ikut file backup.',
      warning: false,
      stale: false,
    }
  }
  if (days === 1) {
    return {
      label: 'Backup terakhir kemarin',
      detail: 'Cadangkan lagi jika ada data baru. Foto tidak ikut file backup.',
      warning: false,
      stale: false,
    }
  }
  return {
    label: `Backup terakhir ${days} hari lalu`,
    detail:
      days >= 7
        ? 'Sudah lebih dari sepekan, backup dianggap basi. Buat cadangan baru. Foto tidak ikut file backup.'
        : 'Cadangkan lagi jika ada data baru. Foto tidak ikut file backup.',
    warning: days >= 7,
    stale: days >= 7,
  }
}

const DEMO_IDENTITIES = new Set(
  DEMO_RECIPIENTS.map(
    (item) => `${item.name.trim().toLowerCase()}|${item.phone.replace(/\D/g, '')}`,
  ),
)

function identityOf(item) {
  return `${String(item?.name || '').trim().toLowerCase()}|${String(
    item?.phone || '',
  ).replace(/\D/g, '')}`
}

// Data contoh baru ditandai isExample. Data contoh lama (sebelum
// v0.15.0) dikenali dari pasangan nama dan nomor contoh bawaan,
// supaya tetap bisa dibersihkan tanpa menghapus data asli.
export function isExampleRecipient(recipient) {
  if (!recipient) return false
  if (recipient.isExample === true) return true
  return DEMO_IDENTITIES.has(identityOf(recipient))
}

export function partitionExampleData(packages, recipients) {
  const exampleRecipients = (recipients || []).filter(isExampleRecipient)
  const exampleIds = new Set(exampleRecipients.map((item) => item.id))
  const examplePackages = (packages || []).filter(
    (pkg) =>
      pkg.isExample === true ||
      (pkg.recipientId && exampleIds.has(pkg.recipientId)) ||
      DEMO_IDENTITIES.has(identityOf(pkg)),
  )
  const examplePackageIds = new Set(examplePackages.map((item) => item.id))
  return {
    exampleRecipients,
    examplePackages,
    keptRecipients: (recipients || []).filter(
      (item) => !exampleIds.has(item.id),
    ),
    keptPackages: (packages || []).filter(
      (item) => !examplePackageIds.has(item.id),
    ),
  }
}

export function nextPackageReason(pkg, origin) {
  if (!pkg) return ''
  if (Number.isFinite(pkg.deliveryOrder) && pkg.deliveryOrder > 0) {
    return `Urutan manual kurir nomor ${pkg.deliveryOrder}, jadi diantar lebih dulu.`
  }
  if (pkg.status === 'delivering') {
    return 'Sudah berstatus Sedang diantar, jadi dilanjutkan lebih dulu.'
  }
  if (origin) {
    return 'Terdekat dari titik awal atau lokasi Anda menurut jarak garis lurus.'
  }
  return 'Paket aktif pertama hari ini. Ambil lokasi atau atur titik awal agar urutan memakai jarak terdekat.'
}

export function positionAgeLabel(myPos, now = Date.now()) {
  if (!myPos) return ''
  const at = Number(myPos.at)
  if (!Number.isFinite(at) || at <= 0) {
    return 'Posisi GPS terakhir, waktunya tidak tercatat. Jarak dihitung garis lurus dan bisa berubah setelah posisi diperbarui.'
  }
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'Posisi GPS baru saja diambil. Jarak dihitung garis lurus, bukan jarak jalan.'
  if (minutes < 5) {
    return `Posisi GPS ${minutes} menit lalu. Jarak dihitung garis lurus, bukan jarak jalan.`
  }
  return `Posisi GPS sudah ${minutes} menit lalu dan mungkin sudah berpindah. Perbarui lokasi sebelum mengandalkan urutan terdekat. Jarak dihitung garis lurus, bukan jarak jalan.`
}

export function resolveThemePreference(preference, systemDark) {
  if (preference === 'dark') return 'dark'
  if (preference === 'light') return 'light'
  return systemDark ? 'dark' : 'light'
}
