import { RATING_TAGS, RECIPIENT_RATINGS } from './constants'

// Penilaian keseluruhan penerima adalah agregat otomatis dari penilaian
// per pesanan (courierRating di paket selesai), bukan label permanen.
// Aturan highlight dari 5 penilaian pesanan terakhir:
// - Bermasalah (merah): minimal 2 dari 5 terakhir bermasalah.
// - Lancar (hijau): minimal 3 penilaian, tidak ada yang bermasalah,
//   dan mayoritas lancar.
// - Oke (oranye): sudah ada penilaian tapi belum memenuhi hijau/merah
//   (termasuk baru 1x bermasalah, jadi tidak langsung merah).
// - Belum dinilai (abu): belum ada penilaian pesanan.
// Penilaian lama keluar dari jendela 5, jadi penerima bisa pulih jadi
// oke/lancar seiring pengiriman berikutnya dinilai lagi.
//
// Migrasi: rating manual lama di penerima (v0.6) diperlakukan sebagai satu
// penilaian awal. Selama belum ada penilaian pesanan, warna lama tetap
// tampil apa adanya; setelah kurir menilai pesanan, penilaian awal ikut
// dihitung sebagai satu entri tertua sampai terdorong keluar jendela 5.

export const RATING_WINDOW = 5

const TAG_LABELS = new Map(RATING_TAGS.map((tag) => [tag.key, tag.label]))

export function ratingTagLabels(tags) {
  return (Array.isArray(tags) ? tags : [])
    .map((tag) => TAG_LABELS.get(tag))
    .filter(Boolean)
}

function entryTime(entry) {
  return entry.ratedAt || entry.createdAt || 0
}

// Entri penilaian penerima, terbaru dulu. Paket tanpa courierRating dan
// penilaian awal lama (legacy) ditangani terpisah.
export function ratingEntries(recipient, packages) {
  const orderEntries = (packages || [])
    .filter(
      (pkg) =>
        pkg.recipientId === recipient?.id &&
        RECIPIENT_RATINGS[pkg.courierRating],
    )
    .map((pkg) => ({
      rating: pkg.courierRating,
      tags: Array.isArray(pkg.courierRatingTags) ? pkg.courierRatingTags : [],
      ratedAt: pkg.courierRatedAt || null,
      createdAt: pkg.createdAt || 0,
      packageId: pkg.id,
      legacy: false,
    }))
    .sort((a, b) => entryTime(b) - entryTime(a))

  const legacy =
    recipient && RECIPIENT_RATINGS[recipient.rating]
      ? {
          rating: recipient.rating,
          tags: Array.isArray(recipient.ratingTags) ? recipient.ratingTags : [],
          ratedAt: recipient.ratedAt || null,
          createdAt: 0,
          packageId: null,
          legacy: true,
        }
      : null

  return { orderEntries, legacy }
}

export function aggregateRating(recipient, packages) {
  const { orderEntries, legacy } = ratingEntries(recipient, packages)
  const counts = { lancar: 0, oke: 0, bermasalah: 0 }

  if (!orderEntries.length && !legacy) {
    return {
      key: 'belum',
      rating: null,
      counts,
      total: 0,
      ratedOrders: 0,
      legacyOnly: false,
      topTags: [],
      summary: 'Belum ada penilaian pesanan',
    }
  }

  // Belum ada penilaian pesanan: pertahankan warna penilaian awal lama.
  if (!orderEntries.length && legacy) {
    counts[legacy.rating] = 1
    return {
      key: legacy.rating,
      rating: legacy.rating,
      counts,
      total: 1,
      ratedOrders: 0,
      legacyOnly: true,
      topTags: ratingTagLabels(legacy.tags),
      summary: 'Penilaian awal — nilai pesanan berikutnya untuk memperbarui',
    }
  }

  const windowEntries = [...orderEntries, ...(legacy ? [legacy] : [])].slice(
    0,
    RATING_WINDOW,
  )
  windowEntries.forEach((entry) => {
    counts[entry.rating] += 1
  })
  const total = windowEntries.length

  let key = 'oke'
  if (counts.bermasalah >= 2) key = 'bermasalah'
  else if (
    total >= 3 &&
    counts.bermasalah === 0 &&
    counts.lancar > total / 2
  ) {
    key = 'lancar'
  }

  const tagCounts = new Map()
  windowEntries
    .filter((entry) => entry.rating === 'bermasalah')
    .forEach((entry) => {
      entry.tags.forEach((tag) => {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)
      })
    })
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => TAG_LABELS.get(tag))
    .filter(Boolean)

  let summary
  if (key === 'bermasalah') {
    summary = `${counts.bermasalah} dari ${total} penilaian terakhir bermasalah`
  } else if (key === 'lancar') {
    summary = `${counts.lancar} dari ${total} penilaian terakhir lancar, tanpa bermasalah`
  } else if (counts.bermasalah === 1) {
    summary = `1 dari ${total} penilaian terakhir bermasalah — belum cukup untuk merah`
  } else {
    summary = `Lancar ${counts.lancar} • Oke ${counts.oke} • Bermasalah ${counts.bermasalah} dari ${total} penilaian terakhir`
  }

  return {
    key,
    rating: key,
    counts,
    total,
    ratedOrders: orderEntries.length,
    legacyOnly: false,
    topTags,
    summary,
  }
}

// Peta agregat untuk semua penerima sekaligus (card Paket & Penerima).
export function aggregateRatingsByRecipient(recipients, packages) {
  const byRecipient = new Map()
  ;(packages || []).forEach((pkg) => {
    if (!pkg.recipientId) return
    if (!byRecipient.has(pkg.recipientId)) byRecipient.set(pkg.recipientId, [])
    byRecipient.get(pkg.recipientId).push(pkg)
  })
  const result = new Map()
  ;(recipients || []).forEach((recipient) => {
    result.set(
      recipient.id,
      aggregateRating(recipient, byRecipient.get(recipient.id) || []),
    )
  })
  return result
}
