import { STATUS } from './constants.js'
import { normalizePhone } from './utils.js'

function matches(entity, q, phoneQuery) {
  if (!q) return true
  const phone = String(entity.phone || '')
  const haystack = [entity.name, phone, entity.address, entity.note, entity.trackingNumber]
    .join(' ')
    .toLowerCase()
  if (haystack.includes(q)) return true
  if (phoneQuery.length >= 3) {
    // Compare in international form so searching 62812… still finds a
    // number saved as 0812…, and vice versa.
    const saved = normalizePhone(phone)
    const searched = normalizePhone(phoneQuery)
    return (
      phone.replace(/\D/g, '').includes(phoneQuery) ||
      (searched.length >= 3 && saved.includes(searched))
    )
  }
  return false
}

export function searchPackages(packages, query, status = 'all') {
  const q = String(query || '').trim().toLowerCase()
  const phoneQuery = q.replace(/\D/g, '')

  return packages.filter((pkg) => {
    // Filter gabungan dari Dashboard: aktif = belum/sedang diantar,
    // problem = gagal antar atau retur.
    if (status === 'active') {
      if (pkg.status !== 'pending' && pkg.status !== 'delivering') return false
    } else if (status === 'problem') {
      if (pkg.status !== 'failed' && pkg.status !== 'returned') return false
    } else if (status !== 'all' && pkg.status !== status) return false
    if (!q) return true
    const statusLabel = STATUS[pkg.status]?.label || ''
    return matches(
      {
        ...pkg,
        note: `${pkg.note || ''} ${statusLabel}${pkg.codAmount ? ` cod ${pkg.codAmount}` : ''}`,
      },
      q,
      phoneQuery,
    )
  })
}

export function searchRecipients(recipients, query) {
  const q = String(query || '').trim().toLowerCase()
  const phoneQuery = q.replace(/\D/g, '')
  return recipients.filter((recipient) => matches(recipient, q, phoneQuery))
}
