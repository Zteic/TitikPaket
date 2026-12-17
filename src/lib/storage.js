import {
  BACKUP_LAST_KEY,
  BACKUP_REMIND_KEY,
  GUIDE_SEEN_KEY,
  RATING_TAGS,
  RECIPIENT_RATINGS,
  RECIPIENTS_KEY,
  RECIPIENTS_MIGRATION_KEY,
  SETTINGS_KEY,
  STATUS,
  STORAGE_KEY,
} from './constants'
import { migrateLegacyPackages } from './recipient'
import { dateKey } from './schedule'
import { createId } from './utils'
import { normalizeAttempts } from './attempts'
import { writeLocal } from './uxSafety'

function safeParse(raw, fallback) {
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function normalizeDateKey(value, fallback) {
  const key = String(value || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return fallback
  const date = new Date(`${key}T00:00:00`)
  if (Number.isNaN(date.getTime())) return fallback
  return dateKey(date) === key ? key : fallback
}

function validCoordinates(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

// COD used to live only as free text in the note ("COD Rp85.000"). When a
// package has no structured amount yet, recover it from that note so old
// data and backups gain the COD totals without re-typing.
export function parseCodFromNote(note) {
  const match = String(note || '').match(
    /cod[^0-9]{0,12}(?:rp\.?\s*)?([0-9][0-9.]*)/i,
  )
  if (!match) return 0
  const value = Number(match[1].replaceAll('.', ''))
  return Number.isFinite(value) && value > 0 ? Math.min(value, 999999999) : 0
}

export function normalizeCodAmount(input) {
  if (input?.codAmount === undefined || input?.codAmount === null) {
    return parseCodFromNote(input?.note)
  }
  const value = Math.floor(Number(input.codAmount))
  return Number.isFinite(value) && value > 0
    ? Math.min(value, 999999999)
    : 0
}

const RATING_TAG_KEYS = new Set(RATING_TAGS.map((tag) => tag.key))

export function normalizeRating(value) {
  return RECIPIENT_RATINGS[value] ? value : null
}

export function normalizeRatingTags(value) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((tag) => RATING_TAG_KEYS.has(tag)))]
}

export function normalizePackage(input) {
  const lat = Number(input?.lat)
  const lng = Number(input?.lng)
  if (!validCoordinates(lat, lng)) return null
  const status = STATUS[input?.status] ? input.status : 'pending'
  const created = Number(input?.createdAt) || Date.now()
  const quantityRaw = Math.floor(Number(input?.quantity))
  const quantity =
    Number.isFinite(quantityRaw) && quantityRaw > 0 ? Math.min(quantityRaw, 999) : 1
  const orderRaw = Math.floor(Number(input?.deliveryOrder))
  const deliveryOrder =
    Number.isFinite(orderRaw) && orderRaw > 0 ? orderRaw : null
  return {
    id: input?.id ? String(input.id) : createId(),
    name: String(input?.name || 'Tanpa nama').trim(),
    phone: String(input?.phone || '').trim(),
    address: String(input?.address || '').trim(),
    note: String(input?.note || '').trim(),
    status,
    failureReason: String(input?.failureReason || '').trim().slice(0, 160),
    lat,
    lng,
    recipientId: input?.recipientId ? String(input.recipientId) : null,
    deliveryDate: normalizeDateKey(input?.deliveryDate, dateKey(new Date(created))),
    quantity,
    codAmount: normalizeCodAmount(input),
    trackingNumber: String(input?.trackingNumber || '').trim().slice(0, 40),
    attempts: normalizeAttempts(input?.attempts),
    deliveryOrder,
    // Penilaian kurir per pesanan selesai; privat, ikut backup JSON,
    // tidak ikut ekspor CSV. Data lama tanpa field ini aman.
    courierRating: normalizeRating(input?.courierRating),
    courierRatingTags: normalizeRatingTags(input?.courierRatingTags),
    isExample: input?.isExample === true,
    courierRatedAt: (() => {
      const ts = Number(input?.courierRatedAt)
      return normalizeRating(input?.courierRating) &&
        Number.isFinite(ts) &&
        ts > 0
        ? ts
        : null
    })(),
    createdAt: created,
    updatedAt: Number(input?.updatedAt) || created,
  }
}

export const PRIVATE_NOTE_MAX = 1000

export function normalizePrivateNote(value) {
  return String(value || '').trim().slice(0, PRIVATE_NOTE_MAX)
}

export function normalizeArchivedAt(value) {
  const ts = Number(value)
  return Number.isFinite(ts) && ts > 0 ? ts : null
}

export function normalizeRecipient(input) {
  const lat = Number(input?.lat)
  const lng = Number(input?.lng)
  if (!validCoordinates(lat, lng)) return null
  const created = Number(input?.createdAt) || Date.now()
  // Rating manual lama (v0.6) dipertahankan sebagai penilaian awal agregat.
  const rating = normalizeRating(input?.rating)
  const ratedAtRaw = Number(input?.ratedAt)
  return {
    id: input?.id ? String(input.id) : createId(),
    name: String(input?.name || 'Tanpa nama').trim(),
    phone: String(input?.phone || '').trim(),
    address: String(input?.address || '').trim(),
    note: String(input?.note || '').trim(),
    lat,
    lng,
    rating,
    ratingTags: normalizeRatingTags(input?.ratingTags),
    ratedAt:
      rating && Number.isFinite(ratedAtRaw) && ratedAtRaw > 0 ? ratedAtRaw : null,
    // Catatan pribadi kurir + arsip; data lama tanpa field ini aman.
    privateNote: normalizePrivateNote(input?.privateNote),
    isExample: input?.isExample === true,
    archivedAt: normalizeArchivedAt(input?.archivedAt),
    createdAt: created,
    updatedAt: Number(input?.updatedAt) || created,
  }
}

export function loadPackages() {
  try {
    const parsed = safeParse(localStorage.getItem(STORAGE_KEY), [])
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizePackage).filter(Boolean)
  } catch {
    return []
  }
}

// Mengembalikan { ok } supaya kegagalan simpan terlihat, bukan
// ditelan diam-diam sementara toast tetap bilang berhasil.
export function savePackages(packages) {
  return writeLocal(localStorage, STORAGE_KEY, packages)
}

export function loadRecipients() {
  try {
    const parsed = safeParse(localStorage.getItem(RECIPIENTS_KEY), [])
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeRecipient).filter(Boolean)
  } catch {
    return []
  }
}

// Mengembalikan { ok } supaya kegagalan simpan terlihat, bukan
// ditelan diam-diam sementara toast tetap bilang berhasil.
export function saveRecipients(recipients) {
  return writeLocal(localStorage, RECIPIENTS_KEY, recipients)
}

function migrationDone() {
  try {
    return localStorage.getItem(RECIPIENTS_MIGRATION_KEY) === '1'
  } catch {
    return false
  }
}

function markMigrationDone() {
  try {
    localStorage.setItem(RECIPIENTS_MIGRATION_KEY, '1')
  } catch {
    /* penyimpanan penuh atau diblokir browser */
  }
}

export function loadInitialData() {
  const packages = loadPackages()
  let recipients = loadRecipients()

  if (!recipients.length && packages.length && !migrationDone()) {
    const migrated = migrateLegacyPackages(packages)
    markMigrationDone()
    return {
      packages: migrated.packages,
      recipients: migrated.recipients,
      migratedCount: migrated.recipients.length,
    }
  }

  markMigrationDone()

  const knownIds = new Set(recipients.map((recipient) => recipient.id))
  const cleaned = packages.map((pkg) =>
    pkg.recipientId && !knownIds.has(pkg.recipientId)
      ? { ...pkg, recipientId: null }
      : pkg,
  )
  return { packages: cleaned, recipients, migratedCount: 0 }
}

export const THEMES = ['system', 'light', 'dark']
export const TEXT_SIZES = ['normal', 'large', 'xlarge']

export function loadSettings() {
  try {
    const parsed = safeParse(localStorage.getItem(SETTINGS_KEY), {})
    const start = parsed?.startPoint || parsed?.start
    const startPoint =
      start && validCoordinates(Number(start.lat), Number(start.lng))
        ? {
            lat: Number(start.lat),
            lng: Number(start.lng),
            label: String(start.label || 'Titik awal'),
          }
        : null
    const theme = THEMES.includes(parsed?.theme) ? parsed.theme : 'system'
    const textSize = TEXT_SIZES.includes(parsed?.textSize) ? parsed.textSize : 'normal'
    return {
      startPoint,
      theme,
      textSize,
      batterySaver: parsed?.batterySaver === true,
    }
  } catch {
    return { startPoint: null, theme: 'system', textSize: 'normal', batterySaver: false }
  }
}

export function applyDisplaySettings(settings) {
  const root = document.documentElement
  const preference = THEMES.includes(settings?.theme) ? settings.theme : 'system'
  const systemDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const theme =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
  root.dataset.themePreference = preference
  const textSize = TEXT_SIZES.includes(settings?.textSize)
    ? settings.textSize
    : 'normal'
  root.dataset.theme = theme
  root.dataset.textSize = textSize
}

// Mengembalikan { ok } supaya kegagalan simpan terlihat, bukan
// ditelan diam-diam sementara toast tetap bilang berhasil.
export function saveSettings(settings) {
  return writeLocal(localStorage, SETTINGS_KEY, settings)
}

export function backupMeta() {
  try {
    return {
      lastExportedAt: Number(localStorage.getItem(BACKUP_LAST_KEY)) || 0,
      lastRemindedOn: String(localStorage.getItem(BACKUP_REMIND_KEY) || ''),
    }
  } catch {
    return { lastExportedAt: 0, lastRemindedOn: '' }
  }
}

export function markBackupExported() {
  try {
    localStorage.setItem(BACKUP_LAST_KEY, String(Date.now()))
    return true
  } catch {
    return false
  }
}

export function markBackupReminded() {
  try {
    localStorage.setItem(BACKUP_REMIND_KEY, dateKey(new Date()))
  } catch {
    /* penyimpanan penuh atau diblokir browser */
  }
}

export function guideSeen() {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markGuideSeen() {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, '1')
  } catch {
    /* penyimpanan penuh atau diblokir browser */
  }
}

export function buildBackup(packages, recipients) {
  return {
    app: 'TitikPaket',
    version: 2,
    exportedAt: new Date().toISOString(),
    packages,
    recipients: recipients || [],
  }
}

export function parseBackup(rawText) {
  const parsed = safeParse(rawText, null)
  if (!parsed) throw new Error('File backup tidak valid (bukan JSON).')

  const rawPackages = Array.isArray(parsed) ? parsed : parsed.packages
  const rawRecipients =
    !Array.isArray(parsed) && Array.isArray(parsed.recipients) ? parsed.recipients : []

  let packages = Array.isArray(rawPackages)
    ? rawPackages.map(normalizePackage).filter(Boolean)
    : []
  let recipients = rawRecipients.map(normalizeRecipient).filter(Boolean)

  if (!recipients.length && packages.length) {
    const migrated = migrateLegacyPackages(packages)
    packages = migrated.packages
    recipients = migrated.recipients
  }

  if (!packages.length && !recipients.length) {
    throw new Error('Tidak ada data paket atau penerima di file backup.')
  }

  const knownIds = new Set(recipients.map((recipient) => recipient.id))
  packages = packages.map((pkg) =>
    pkg.recipientId && !knownIds.has(pkg.recipientId)
      ? { ...pkg, recipientId: null }
      : pkg,
  )

  return { packages, recipients }
}

// Satu jalan unduh backup untuk Dashboard dan Pengaturan. Ditandai
// berhasil hanya setelah file benar-benar dibuat dan unduhan dimulai.
// Foto tidak ikut file backup.
export function downloadBackupFile(packages, recipients) {
  const data = buildBackup(packages, recipients)
  const text = JSON.stringify(data, null, 2)
  const blob = new Blob([text], { type: 'application/json' })
  if (!blob.size) throw new Error('File backup kosong.')
  const url = URL.createObjectURL(blob)
  const date = new Date().toISOString().slice(0, 10)
  const link = document.createElement('a')
  link.href = url
  link.download = `titikpaket-backup-${date}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  markBackupExported()
  return data
}
