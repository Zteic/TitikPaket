import { createId } from './utils.js'
import { tomorrowKey } from './schedule.js'

export const ATTEMPT_STATUSES = ['delivered', 'failed', 'returned']

export function normalizeAttempts(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && ATTEMPT_STATUSES.includes(item.status))
    .map((item) => ({
      id: item.id ? String(item.id) : createId(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || ''))
        ? String(item.date)
        : '',
      status: item.status,
      reason: String(item.reason || '').trim().slice(0, 160),
      at: Number(item.at) > 0 ? Number(item.at) : Date.now(),
    }))
    .slice(-50)
}

// Catat hasil percobaan antar saat status menjadi selesai. Paket lama
// yang belum punya riwayat tetap aman karena field ini opsional.
export function withAttempt(pkg, patch) {
  const attempts = normalizeAttempts(pkg?.attempts)
  const nextStatus = patch?.status
  if (
    nextStatus &&
    nextStatus !== pkg.status &&
    ATTEMPT_STATUSES.includes(nextStatus)
  ) {
    attempts.push({
      id: createId(),
      date: patch.deliveryDate || pkg.deliveryDate || '',
      status: nextStatus,
      reason: String(patch.failureReason ?? pkg.failureReason ?? '')
        .trim()
        .slice(0, 160),
      at: Date.now(),
    })
    return { ...patch, attempts: attempts.slice(-50) }
  }
  // Alasan gagal sering dipilih setelah status gagal. Perbarui percobaan
  // gagal terakhir supaya riwayatnya lengkap.
  if (
    patch?.failureReason !== undefined &&
    pkg.status === 'failed' &&
    attempts.length
  ) {
    const next = [...attempts]
    const lastIndex = next.length - 1
    if (next[lastIndex].status === 'failed') {
      next[lastIndex] = {
        ...next[lastIndex],
        reason: String(patch.failureReason || '').trim().slice(0, 160),
      }
      return { ...patch, attempts: next }
    }
  }
  return patch
}

// Jadwal ulang paket gagal: status kembali menunggu pada tanggal baru.
// Riwayat percobaan lama dipertahankan, termasuk untuk paket lama yang
// gagal sebelum fitur riwayat ada.
export function reschedulePatch(pkg, date = tomorrowKey()) {
  let attempts = normalizeAttempts(pkg?.attempts)
  if (pkg?.status === 'failed' && !attempts.some((item) => item.status === 'failed')) {
    attempts = [
      ...attempts,
      {
        id: createId(),
        date: pkg.deliveryDate || '',
        status: 'failed',
        reason: String(pkg.failureReason || '').trim().slice(0, 160),
        at: Number(pkg.updatedAt) || Date.now(),
      },
    ]
  }
  return {
    status: 'pending',
    deliveryDate: date,
    failureReason: '',
    deliveryOrder: null,
    attempts,
  }
}

export function attemptLabel(attempt) {
  if (!attempt) return ''
  if (attempt.status === 'delivered') return 'Terkirim'
  if (attempt.status === 'returned') return 'Retur ke penjual'
  return attempt.reason ? `Gagal: ${attempt.reason}` : 'Gagal antar'
}
