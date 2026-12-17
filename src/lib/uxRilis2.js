// Logika murni UX rilis 0.14.0: pratinjau daftar antar hari ini,
// duplikat nomor resi, pilihan tersembunyi filter, dan pesan GPS
// berbahasa Indonesia. Tanpa akses browser supaya bisa diuji node.

export function normalizeTrackingNumber(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '')
}

// Paket lama dengan nomor resi yang sama (abaikan spasi, tanda hubung,
// dan huruf besar kecil). Mengembalikan paketnya atau null.
export function findDuplicateTracking(packages, trackingNumber, excludeId = null) {
  const key = normalizeTrackingNumber(trackingNumber)
  if (!key) return null
  return (
    (packages || []).find(
      (pkg) =>
        pkg.id !== excludeId &&
        normalizeTrackingNumber(pkg.trackingNumber) === key,
    ) || null
  )
}

// Pratinjau sebelum penerima dimasukkan ke daftar antar hari ini.
// Setiap penerima yang belum ada di daftar hari ini dibuatkan 1 paket
// jumlah 1 dengan COD Rp0. Penerima terarsip akan dipulihkan.
export function buildEnsurePreview(packages, recipients, today) {
  const list = []
  const seen = new Set()
  ;(recipients || []).forEach((recipient) => {
    if (!recipient?.id || seen.has(recipient.id)) return
    seen.add(recipient.id)
    list.push(recipient)
  })
  const alreadyToday = []
  const toCreate = []
  list.forEach((recipient) => {
    const found = (packages || []).find(
      (pkg) =>
        pkg.recipientId === recipient.id &&
        pkg.deliveryDate === today &&
        pkg.status !== 'failed' &&
        pkg.status !== 'returned',
    )
    if (found) alreadyToday.push(recipient)
    else toCreate.push(recipient)
  })
  return {
    recipients: list,
    names: list.map((recipient) => recipient.name),
    totalRecipients: list.length,
    newPackages: toCreate.length,
    quantity: toCreate.length,
    codAmount: 0,
    alreadyTodayNames: alreadyToday.map((recipient) => recipient.name),
    archivedNames: list
      .filter((recipient) => recipient.archivedAt)
      .map((recipient) => recipient.name),
    date: today,
  }
}

// Penerima terpilih yang sedang tidak tampil karena pencarian atau
// filter, supaya tidak ikut terproses diam diam.
export function hiddenSelectedRecipients(recipients, selectedIds, visibleIds) {
  const visible = new Set(visibleIds || [])
  const selected = new Set(selectedIds || [])
  return (recipients || []).filter(
    (recipient) => selected.has(recipient.id) && !visible.has(recipient.id),
  )
}

// Pesan GPS yang selalu berbahasa Indonesia dan memberi jalan keluar,
// bukan pesan mentah browser.
export function gpsErrorMessage(error) {
  const code = error?.code
  if (code === 1) {
    return 'Izin lokasi ditolak. Aktifkan izin lokasi untuk aplikasi ini di pengaturan browser atau perangkat, lalu coba lagi. Tanpa GPS, gunakan Google Maps (cadangan) atau tandai Sudah tiba manual.'
  }
  if (code === 2) {
    return 'Sinyal GPS tidak tersedia. Pindah ke tempat terbuka, nyalakan GPS perangkat, lalu coba lagi. Tanpa GPS, gunakan Google Maps (cadangan) atau tandai Sudah tiba manual.'
  }
  if (code === 3) {
    return 'GPS terlalu lama merespons. Coba lagi di tempat terbuka. Tanpa GPS, gunakan Google Maps (cadangan) atau tandai Sudah tiba manual.'
  }
  return 'Lokasi tidak bisa diambil. Periksa izin lokasi dan GPS perangkat, lalu coba lagi. Tanpa GPS, gunakan Google Maps (cadangan) atau tandai Sudah tiba manual.'
}

// Nomor telepon ada tetapi tidak bisa dipakai untuk Telepon atau
// WhatsApp. Keterangan ini ditampilkan, tombolnya tidak hilang diam diam.
export function phoneIssue(phone, tel, wa) {
  if (!String(phone || '').trim()) {
    return 'Belum ada nomor telepon, jadi tombol Telepon dan WhatsApp tidak tersedia.'
  }
  if (!tel && !wa) {
    return 'Nomor telepon ini belum lengkap atau tidak valid, jadi tombol Telepon dan WhatsApp tidak tersedia. Periksa lagi nomornya lewat Ubah.'
  }
  if (!wa) {
    return 'Nomor ini bisa ditelepon, tetapi belum bisa dipakai untuk WhatsApp. Periksa format nomor HP-nya.'
  }
  if (!tel) {
    return 'Nomor ini belum bisa dipakai untuk telepon langsung.'
  }
  return ''
}
