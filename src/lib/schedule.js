export function dateKey(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date)
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayKey() {
  return dateKey(new Date())
}

export function tomorrowKey() {
  const value = new Date()
  value.setDate(value.getDate() + 1)
  return dateKey(value)
}

export function isTodayKey(key) {
  return key === todayKey()
}

export function formatScheduleDate(key) {
  if (!key) return 'Tanpa tanggal'
  if (key === todayKey()) return 'Hari ini'
  if (key === tomorrowKey()) return 'Besok'
  const value = new Date(`${key}T00:00:00`)
  if (Number.isNaN(value.getTime())) return key
  const sameYear = value.getFullYear() === new Date().getFullYear()
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  }).format(value)
}
