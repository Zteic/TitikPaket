import { STATUS } from './constants.js'
import { isActiveDelivery } from './geo.js'
import { dateKey, todayKey } from './schedule.js'

const DAY_MS = 24 * 60 * 60 * 1000

export function buildSevenDayReport(packages, today = todayKey()) {
  const base = new Date(`${today}T00:00:00`)
  const days = []
  let deliveredTotal = 0
  let failedTotal = 0
  let returnedTotal = 0
  let activeTotal = 0
  let completedTotal = 0

  for (let offset = 6; offset >= 0; offset -= 1) {
    const current = new Date(base.getTime() - offset * DAY_MS)
    const key = dateKey(current)
    const items = packages.filter((pkg) => pkg.deliveryDate === key)
    const delivered = items.filter((pkg) => pkg.status === 'delivered').length
    const failed = items.filter((pkg) => pkg.status === 'failed').length
    const returned = items.filter((pkg) => pkg.status === 'returned').length
    const active = items.filter(isActiveDelivery).length
    const completed = delivered + failed + returned

    deliveredTotal += delivered
    failedTotal += failed
    returnedTotal += returned
    activeTotal += active
    completedTotal += completed

    days.push({
      date: key,
      total: items.length,
      delivered,
      failed,
      returned,
      active,
      completed,
    })
  }

  const processed = deliveredTotal + failedTotal + returnedTotal
  const successRate = processed
    ? Math.round((deliveredTotal / processed) * 100)
    : null

  return {
    days,
    delivered: deliveredTotal,
    failed: failedTotal,
    returned: returnedTotal,
    active: activeTotal,
    completed: completedTotal,
    successRate,
    maxTotal: days.reduce((max, day) => Math.max(max, day.total), 0),
  }
}

export function buildUpcomingSchedule(packages, today = todayKey()) {
  const groups = new Map()
  packages.forEach((pkg) => {
    if (pkg.deliveryDate <= today || !isActiveDelivery(pkg)) return
    const group = groups.get(pkg.deliveryDate) || {
      date: pkg.deliveryDate,
      stops: 0,
      orders: 0,
      quantity: 0,
    }
    group.stops += 1
    group.orders += 1
    group.quantity += pkg.quantity || 0
    groups.set(pkg.deliveryDate, group)
  })
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function csvCell(value) {
  let text = String(value ?? '')
  // Neutralize spreadsheet formula injection from user-typed fields.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`
  }
  return text
}

// COD harus menjumlah: terkumpul (terkirim) + belum terkumpul (aktif)
// + COD gagal/retur yang tidak ditagih = total COD tercatat.
export function summarizeCod(packages) {
  let collected = 0
  let outstanding = 0
  let failedCod = 0
  let returnedCod = 0
  let codStops = 0
  packages.forEach((pkg) => {
    const amount = Math.max(0, Math.floor(Number(pkg.codAmount) || 0))
    if (!amount) return
    codStops += 1
    if (pkg.status === 'delivered') collected += amount
    else if (isActiveDelivery(pkg)) outstanding += amount
    else if (pkg.status === 'failed') failedCod += amount
    else if (pkg.status === 'returned') returnedCod += amount
  })
  const excluded = failedCod + returnedCod
  return {
    collected,
    outstanding,
    failedCod,
    returnedCod,
    excluded,
    codStops,
    total: collected + outstanding,
    totalAll: collected + outstanding + excluded,
  }
}

export function buildDeliveriesCsv(packages) {
  const header = [
    'Tanggal Antar',
    'Nama',
    'Telepon',
    'Alamat',
    'Catatan',
    'Jumlah Paket',
    'Nominal COD',
    'Status',
    'Alasan Gagal',
    'Diperbarui',
  ]
  const rows = [...packages]
    .sort(
      (a, b) =>
        a.deliveryDate.localeCompare(b.deliveryDate) ||
        a.name.localeCompare(b.name, 'id'),
    )
    .map((pkg) => [
      pkg.deliveryDate,
      pkg.name,
      pkg.phone,
      pkg.address,
      pkg.note,
      pkg.quantity,
      Math.max(0, Math.floor(Number(pkg.codAmount) || 0)),
      STATUS[pkg.status]?.label || pkg.status,
      pkg.failureReason || '',
      new Date(pkg.updatedAt).toISOString(),
    ])

  return [header, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
}
