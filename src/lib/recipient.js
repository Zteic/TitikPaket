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
