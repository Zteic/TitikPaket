import { aggregateRating } from './rating'
import { dateKey } from './schedule'
import { createId, normalizePhone } from './utils'

export function recipientKey(entity) {
  const phone = normalizePhone(entity?.phone)
  if (phone.length >= 8) return `phone:${phone}`
  const name = String(entity?.name || '').trim().toLowerCase()
  const address = String(entity?.address || '').trim().toLowerCase()
  return `name:${name}|addr:${address}`
}

export function deriveRecipients(packages) {
  const sorted = [...packages].sort((a, b) => a.createdAt - b.createdAt)
  const byKey = new Map()
  const recipients = []

  sorted.forEach((pkg) => {
    const key = recipientKey(pkg)
    const existing = byKey.get(key)
    if (!existing) {
      const recipient = {
        id: createId(),
        name: pkg.name,
        phone: pkg.phone,
        address: pkg.address,
        note: '',
        lat: pkg.lat,
        lng: pkg.lng,
        createdAt: pkg.createdAt,
        updatedAt: pkg.createdAt,
      }
      byKey.set(key, recipient)
      recipients.push(recipient)
      return
    }
    existing.name = pkg.name || existing.name
    existing.phone = pkg.phone || existing.phone
    existing.address = pkg.address || existing.address
    existing.lat = pkg.lat
    existing.lng = pkg.lng
    existing.updatedAt = Math.max(existing.updatedAt, pkg.createdAt)
  })

  return { recipients, byKey }
}

export function migrateLegacyPackages(packages) {
  const { recipients, byKey } = deriveRecipients(packages)
  const linked = packages.map((pkg) => {
    const recipient = byKey.get(recipientKey(pkg))
    return {
      ...pkg,
      recipientId: recipient ? recipient.id : null,
      deliveryDate: pkg.deliveryDate || dateKey(new Date(pkg.createdAt)),
      quantity: pkg.quantity || 1,
    }
  })
  return { packages: linked, recipients }
}

export { ratingTagLabels } from './rating'

// Peringatan non-blocking saat input paket untuk penerima yang agregat
// penilaiannya bermasalah (>=2 dari 5 penilaian pesanan terakhir).
export function problematicWarning(recipient, packages = []) {
  if (!recipient) return ''
  const aggregate = aggregateRating(recipient, packages)
  if (aggregate.key !== 'bermasalah') return ''
  const reason = aggregate.topTags.length
    ? `: ${aggregate.topTags.join(', ').toLowerCase()}`
    : ''
  return `Penerima ini bermasalah (${aggregate.counts.bermasalah} dari ${aggregate.total} penilaian terakhir)${reason}. Hubungi dulu sebelum berangkat?`
}

// Cari penerima lain dengan nomor sama (08/62/+62 dianggap sama).
export function findDuplicateByPhone(recipients, phone, excludeId = null) {
  const normalized = normalizePhone(phone)
  if (normalized.length < 8) return null
  return (
    (recipients || []).find(
      (item) =>
        item.id !== excludeId && normalizePhone(item.phone) === normalized,
    ) || null
  )
}

export function duplicatePhoneWarning(recipient) {
  if (!recipient) return ''
  const archived = recipient.archivedAt ? ' (sedang diarsipkan)' : ''
  return `Nomor ini sudah dipakai penerima "${recipient.name}"${archived}. Periksa agar tidak duplikat.`
}
