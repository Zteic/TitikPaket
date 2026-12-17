export const APP_NAME = 'TitikPaket'
export const APP_VERSION = '0.15.0'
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
    short: 'Belum diantar',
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

// Penilaian per pesanan oleh kurir yang mengantar (Lancar/Oke/Bermasalah).
// Penilaian keseluruhan penerima adalah agregat 5 penilaian pesanan
// terakhir. Lihat aturan lengkap di lib/rating.js. Warna card mengikuti
// agregat itu, jadi satu pesanan bermasalah tidak langsung membuat merah.
export const RECIPIENT_RATING_ORDER = ['lancar', 'oke', 'bermasalah']

export const RECIPIENT_RATINGS = {
  lancar: {
    key: 'lancar',
    label: 'Lancar',
    hint: 'Sering memesan, mudah ditemui, sikap baik, COD siap',
    color: '#10b981',
    tint: 'rgba(16, 185, 129, 0.07)',
    badgeBg: '#d1fae5',
    ink: '#047857',
    icon: 'check',
  },
  oke: {
    key: 'oke',
    label: 'Oke',
    hint: 'Kadang ada kendala, tapi masih wajar',
    color: '#f97316',
    tint: 'rgba(249, 115, 22, 0.07)',
    badgeBg: '#ffedd5',
    ink: '#c2410c',
    icon: 'minus',
  },
  bermasalah: {
    key: 'bermasalah',
    label: 'Bermasalah',
    hint: 'Sering tidak ada orang, sulit dihubungi, menolak paket/COD',
    color: '#ef4444',
    tint: 'rgba(239, 68, 68, 0.07)',
    badgeBg: '#fee2e2',
    ink: '#b91c1c',
    icon: 'alert',
  },
}

export const UNRATED_META = {
  key: 'belum',
  label: 'Belum dinilai',
  hint: 'Belum ada penilaian pesanan',
  color: '#94a3b8',
  tint: 'transparent',
  badgeBg: '#e2e8f0',
  ink: '#475569',
  icon: 'minus',
}

export function ratingMeta(rating) {
  return RECIPIENT_RATINGS[rating] || UNRATED_META
}

export const RATING_TAGS = [
  { key: 'ramah', label: 'Ramah' },
  { key: 'mudah-ditemui', label: 'Mudah ditemui' },
  { key: 'sering-tidak-di-rumah', label: 'Sering tidak di rumah' },
  { key: 'sulit-dihubungi', label: 'Sulit dihubungi' },
  { key: 'cod-tidak-siap', label: 'COD tidak siap' },
  { key: 'alamat-sulit', label: 'Alamat sulit' },
  { key: 'minta-titip', label: 'Minta titip' },
]

export const TABS = [
  { key: 'map', label: 'Peta' },
  { key: 'packages', label: 'Paket' },
  { key: 'recipients', label: 'Penerima' },
  { key: 'dashboard', label: 'Dashboard' },
]
