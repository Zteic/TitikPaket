import { normalizePackage } from './storage'
import { todayKey } from './schedule'
import { nowIso } from './utils'

export function buildTodayDeliveries(
  packages,
  recipients,
  today = todayKey(),
  createdAt = nowIso(),
) {
  const additions = []
  const handled = new Set()
  let existing = 0

  recipients.forEach((recipient) => {
    if (!recipient?.id || handled.has(recipient.id)) return
    handled.add(recipient.id)

    const found = packages.find(
      (pkg) =>
        pkg.recipientId === recipient.id &&
        pkg.deliveryDate === today &&
        pkg.status !== 'failed' &&
        pkg.status !== 'returned',
    )
    if (found) {
      existing += 1
      return
    }

    const created = normalizePackage({
      name: recipient.name,
      phone: recipient.phone,
      address: recipient.address,
      note: '',
      status: 'pending',
      lat: recipient.lat,
      lng: recipient.lng,
      recipientId: recipient.id,
      deliveryDate: today,
      quantity: 1,
      createdAt,
    })
    if (created) additions.push(created)
  })

  return { additions, existing }
}
