import { STATUS } from './constants'

function matches(entity, q, phoneQuery) {
  if (!q) return true
  const phone = String(entity.phone || '')
  const haystack = [entity.name, phone, entity.address, entity.note]
    .join(' ')
    .toLowerCase()
  if (haystack.includes(q)) return true
  if (phoneQuery.length >= 3) {
    return phone.replace(/\D/g, '').includes(phoneQuery)
  }
  return false
}

export function searchPackages(packages, query, status = 'all') {
  const q = String(query || '').trim().toLowerCase()
  const phoneQuery = q.replace(/\D/g, '')

  return packages.filter((pkg) => {
    if (status !== 'all' && pkg.status !== status) return false
    if (!q) return true
    const statusLabel = STATUS[pkg.status]?.label || ''
    return matches({ ...pkg, note: `${pkg.note || ''} ${statusLabel}` }, q, phoneQuery)
  })
}

export function searchRecipients(recipients, query) {
  const q = String(query || '').trim().toLowerCase()
  const phoneQuery = q.replace(/\D/g, '')
  return recipients.filter((recipient) => matches(recipient, q, phoneQuery))
}
