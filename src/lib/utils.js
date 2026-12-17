export function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`
}

export function normalizePhone(phone) {
  if (!phone) return ''
  const digits = String(phone).replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('62')) return digits
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  return digits
}

export function waLink(phone) {
  const digits = normalizePhone(phone)
  // wa.me needs a full international number; a short/local fragment would
  // open a dead chat, so treat anything implausible as no link.
  return digits.length >= 10 && digits.length <= 15
    ? `https://wa.me/${digits}`
    : ''
}

export function telLink(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '')
  const digitCount = digits.replace(/\D/g, '').length
  return digitCount >= 7 && digitCount <= 15 ? `tel:${digits}` : ''
}

export function formatRupiah(amount) {
  const value = Math.max(0, Math.floor(Number(amount) || 0))
  return `Rp${value.toLocaleString('id-ID')}`
}

export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function formatCoordinate(value) {
  return Number(value).toFixed(6)
}

export function formatDate(timestamp) {
  if (!timestamp) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

export function nowIso() {
  return Date.now()
}
