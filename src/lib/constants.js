export const APP_NAME = 'KurirPin'
export const APP_VERSION = '0.12.2'
export const STORAGE_KEY = 'kurirpin.packages.v1'
export const RECIPIENTS_KEY = 'kurirpin.recipients.v1'
export const RECIPIENTS_MIGRATION_KEY = 'kurirpin.recipients.migrated.v1'
export const SETTINGS_KEY = 'kurirpin.settings.v1'
export const BACKUP_LAST_KEY = 'kurirpin.backup.last.v1'
export const BACKUP_REMIND_KEY = 'kurirpin.backup.remind.v1'
export const GUIDE_SEEN_KEY = 'kurirpin.guide.seen.v1'

export const FAILURE_REASONS = [
  'Tidak ada orang',
  'Alamat tidak ditemukan',
  'Penerima menolak',
  'Barang belum siap',
  'Lainnya',
]

export const DEFAULT_CENTER = { lat: -6.2088, lng: 106.8456 }
export const DEFAULT_ZOOM = 12

export const STATUS_ORDER = [
  'pending',
  'delivering',
  'delivered',
  'failed',
  'returned',
]

export const STATUS = {
  pending: {
    key: 'pending',
    label: 'Belum diantar',
    short: 'Belum',
    color: '#f59e0b',
    tint: '#fef3c7',
    ink: '#92400e',
  },
  delivering: {
    key: 'delivering',
    label: 'Sedang diantar',
    short: 'Diantar',
    color: '#3b82f6',
    tint: '#dbeafe',
    ink: '#1d4ed8',
  },
  delivered: {
    key: 'delivered',
    label: 'Terkirim',
    short: 'Terkirim',
    color: '#10b981',
    tint: '#d1fae5',
    ink: '#047857',
  },
  failed: {
    key: 'failed',
    label: 'Gagal antar',
    short: 'Gagal',
    color: '#ef4444',
    tint: '#fee2e2',
    ink: '#b91c1c',
  },
  returned: {
    key: 'returned',
    label: 'Retur ke penjual',
    short: 'Retur',
    color: '#8b5cf6',
    tint: '#ede9fe',
    ink: '#6d28d9',
  },
}

// Data penilaian lama per pesanan tetap dikenali untuk kompatibilitas
// storage/backup, tetapi sejak v0.12.2 tidak ditampilkan di UI operasional.
// Penjelasannya hanya ada di Panduan. Lihat lib/rating.js.
export const RECIPIENT_RATINGS = {
  lancar: { key: 'lancar' },
  oke: { key: 'oke' },
  bermasalah: { key: 'bermasalah' },
}

export const RATING_TAGS = [
  { key: 'ramah' },
  { key: 'mudah-ditemui' },
  { key: 'sering-tidak-di-rumah' },
  { key: 'sulit-dihubungi' },
  { key: 'cod-tidak-siap' },
  { key: 'alamat-sulit' },
  { key: 'minta-titip' },
]

export const TABS = [
  { key: 'map', label: 'Peta' },
  { key: 'packages', label: 'Paket' },
  { key: 'recipients', label: 'Penerima' },
  { key: 'dashboard', label: 'Dashboard' },
]
