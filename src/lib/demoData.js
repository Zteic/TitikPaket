import { dateKey } from './schedule.js'

function dateAt(base, dayOffset, hour, minute = 0) {
  const value = new Date(base)
  value.setDate(base.getDate() + dayOffset)
  value.setHours(hour, minute, 0, 0)
  return value.getTime()
}

function keyAt(base, dayOffset) {
  const value = new Date(base)
  value.setDate(base.getDate() + dayOffset)
  return dateKey(value)
}

export const DEMO_RECIPIENTS = [
  {
    key: 'budi',
    name: 'Budi Santoso',
    phone: '0812-0000-0001',
    address: 'Jl. Medan Merdeka Barat No. 8, Gambir, Jakarta Pusat',
    note: 'Rumah pagar hijau, sebelah pos ronda',
    lat: -6.1754,
    lng: 106.8272,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'siti',
    name: 'Siti Aminah',
    phone: '0812-0000-0002',
    address: 'Jl. Jend. Sudirman Kav. 52, Senayan, Jakarta Selatan',
    note: 'Kantor lantai 12, titip resepsionis',
    lat: -6.2252,
    lng: 106.8098,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'andi',
    name: 'Andi Wijaya',
    phone: '0812-0000-0003',
    address: 'Jl. Tebet Raya No. 8, Tebet, Jakarta Selatan',
    note: 'Titip pos satpam perumahan',
    lat: -6.2263,
    lng: 106.8567,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'rina',
    name: 'Rina Kartika',
    phone: '0812-0000-0004',
    address: 'Jl. Kemang Raya No. 45, Mampang Prapatan, Jakarta Selatan',
    note: 'Biasanya diterima asisten rumah tangga',
    lat: -6.2607,
    lng: 106.8136,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'raka',
    name: 'Raka Pratama',
    phone: '0812-0000-0005',
    address: 'Jl. Kebon Sirih Raya No. 22, Menteng, Jakarta Pusat',
    note: 'Rumah cat krem, depan masjid',
    lat: -6.1832,
    lng: 106.8337,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'nadia',
    name: 'Nadia Kusuma',
    phone: '0812-0000-0006',
    address: 'Jl. Cikini Raya No. 45, Cikini, Jakarta Pusat',
    note: 'Belum ada nomor rumah, patokan warung',
    lat: -6.1918,
    lng: 106.8391,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'dimas',
    name: 'Dimas Saputra',
    phone: '0812-0000-0007',
    address: 'Jl. Tanah Abang II No. 17, Tanah Abang, Jakarta Pusat',
    note: 'Kost pagar biru, kamar lantai 2',
    lat: -6.1896,
    lng: 106.8117,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'salsabila',
    name: 'Salsabila Putri',
    phone: '0812-0000-0008',
    address: 'Jl. Bendungan Hilir Raya No. 12, Tanah Abang, Jakarta Pusat',
    note: 'Rumah pojok, samping laundry',
    lat: -6.2053,
    lng: 106.8162,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'fajar',
    name: 'Fajar Nugroho',
    phone: '0812-0000-0009',
    address: 'Jl. Senopati No. 33, Kebayoran Baru, Jakarta Selatan',
    note: 'Kontrakan pagar hitam',
    lat: -6.2296,
    lng: 106.8094,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'kirana',
    name: 'Kirana Larasati',
    phone: '0812-0000-0010',
    address: 'Jl. Dr. Saharjo No. 131, Tebet, Jakarta Selatan',
    note: 'Gedung perkantoran, lobi utama',
    lat: -6.2202,
    lng: 106.8506,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'bagas',
    name: 'Bagas Mahendra',
    phone: '0812-0000-0011',
    address: 'Jl. HR Rasuna Said Blok X5, Kuningan, Setiabudi, Jakarta Selatan',
    note: 'Rumah pagar hitam, samping masjid',
    lat: -6.2207,
    lng: 106.8327,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
  },
  {
    key: 'intan',
    name: 'Intan Maharani',
    phone: '0812-0000-0012',
    address: 'Jl. Raya Pasar Minggu No. 9, Pancoran, Jakarta Selatan',
    note: 'Rumah kosong siang, titip tetangga',
    lat: -6.2429,
    lng: 106.8393,
    rating: null,
    ratingTags: [],
    ratedDaysAgo: null,
    privateNote:
      'Contoh catatan pribadi: sering minta diantar ulang sore. Telepon dulu sebelum berangkat.',
  },
  {
    key: 'yusuf',
    name: 'Yusuf Ramadhan',
    phone: '0812-0000-0013',
    address: 'Jl. Bintaro Utama No. 4, Pesanggrahan, Jakarta Selatan',
    note: 'Sudah pindah, contoh penerima terarsip',
    lat: -6.2767,
    lng: 106.7659,
    rating: 'oke',
    ratingTags: [],
    ratedDaysAgo: -30,
    archivedDaysAgo: -14,
  },
]

const DEMO_ORDERS = [
  { recipient: 'budi', day: -6, status: 'delivered', quantity: 2, note: 'COD Rp120.000 • fragile', codAmount: 120000, courierRating: 'lancar', courierRatingTags: ['ramah', 'mudah-ditemui'] },
  { recipient: 'budi', day: -1, status: 'delivered', quantity: 1, note: 'Diterima satpam', courierRating: 'lancar', courierRatingTags: ['ramah'] },
  { recipient: 'budi', day: 0, status: 'pending', quantity: 2, note: 'COD Rp120.000 • fragile', codAmount: 120000 },
  { recipient: 'siti', day: -5, status: 'delivered', quantity: 1, note: 'Paket elektronik', courierRating: 'lancar', courierRatingTags: ['minta-titip'] },
  { recipient: 'siti', day: -2, status: 'delivered', quantity: 1, note: 'Titip resepsionis', courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'siti', day: 0, status: 'delivering', quantity: 1, note: 'Paket elektronik' },
  { recipient: 'andi', day: -4, status: 'delivered', quantity: 1, note: 'Titip pos satpam', courierRating: 'oke', courierRatingTags: ['minta-titip'] },
  { recipient: 'andi', day: -1, status: 'delivered', quantity: 1, note: 'COD Rp75.000', codAmount: 75000, courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'andi', day: 0, status: 'pending', quantity: 1, note: 'Titip pos satpam' },
  { recipient: 'rina', day: -6, status: 'delivered', quantity: 1, note: 'Sudah diterima keluarga' },
  { recipient: 'rina', day: -3, status: 'failed', quantity: 1, note: 'Diteruskan ke keluarga', failureReason: 'Tidak ada orang', courierRating: 'bermasalah', courierRatingTags: ['sering-tidak-di-rumah'] },
  { recipient: 'rina', day: -2, status: 'delivered', quantity: 1, note: 'Sudah diterima keluarga', courierRating: 'oke', courierRatingTags: [] },
  { recipient: 'rina', day: 0, status: 'delivered', quantity: 1, note: 'Sudah diterima keluarga', courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'raka', day: -5, status: 'delivered', quantity: 1, note: 'Paket buku', courierRating: 'lancar', courierRatingTags: ['ramah'] },
  { recipient: 'raka', day: -1, status: 'delivered', quantity: 2, note: 'Fragile, bungkus kardus', courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'raka', day: 0, status: 'delivering', quantity: 1, note: 'Dokumen kantor' },
  { recipient: 'nadia', day: -4, status: 'delivered', quantity: 1, note: 'Paket fashion' },
  { recipient: 'nadia', day: -1, status: 'failed', quantity: 1, note: 'Nomor rumah belum ada di peta', failureReason: 'Alamat tidak ditemukan', courierRating: 'oke', courierRatingTags: ['alamat-sulit'] },
  { recipient: 'nadia', day: 1, status: 'pending', quantity: 2, note: 'Kirim sore setelah jam 16.00' },
  { recipient: 'dimas', day: -6, status: 'returned', quantity: 1, note: 'Paket retur', failureReason: 'Penerima menolak', courierRating: 'bermasalah', courierRatingTags: ['cod-tidak-siap', 'sulit-dihubungi'] },
  { recipient: 'dimas', day: -3, status: 'delivered', quantity: 1, note: 'COD Rp210.000', codAmount: 210000, courierRating: 'oke', courierRatingTags: ['cod-tidak-siap'] },
  { recipient: 'dimas', day: 0, status: 'pending', quantity: 1, note: 'Paket buku, jangan dilipat' },
  { recipient: 'salsabila', day: -5, status: 'delivered', quantity: 1, note: 'Paket alat tulis', courierRating: 'lancar', courierRatingTags: ['mudah-ditemui'] },
  { recipient: 'salsabila', day: -2, status: 'delivered', quantity: 2, note: 'COD Rp85.000', codAmount: 85000, courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'salsabila', day: 0, status: 'delivering', quantity: 1, note: 'Hubungi sebelum masuk gang' },
  { recipient: 'fajar', day: -4, status: 'delivered', quantity: 1, note: 'Dokumen, diterima keluarga' },
  { recipient: 'fajar', day: -2, status: 'returned', quantity: 1, note: 'Retur karena barang belum siap', failureReason: 'Barang belum siap' },
  { recipient: 'fajar', day: 0, status: 'pending', quantity: 1, note: 'Fragile, bungkus bubble wrap' },
  { recipient: 'kirana', day: -3, status: 'failed', quantity: 1, note: 'Patokan depan minimarket', failureReason: 'Alamat tidak ditemukan' },
  { recipient: 'kirana', day: -1, status: 'delivered', quantity: 1, note: 'Patokan depan minimarket' },
  { recipient: 'kirana', day: 1, status: 'pending', quantity: 1, note: 'Titip ke resepsionis lantai 2' },
  { recipient: 'kirana', day: 2, status: 'pending', quantity: 1, note: 'Kirim siang' },
  { recipient: 'bagas', day: -6, status: 'delivered', quantity: 1, note: 'COD Rp250.000', codAmount: 250000, courierRating: 'lancar', courierRatingTags: ['ramah'] },
  { recipient: 'bagas', day: -2, status: 'delivered', quantity: 1, note: 'Diterima asisten rumah tangga', courierRating: 'lancar', courierRatingTags: ['mudah-ditemui'] },
  { recipient: 'bagas', day: 0, status: 'delivering', quantity: 2, note: 'Rumah pagar hitam, samping masjid' },
  { recipient: 'intan', day: -5, status: 'delivered', quantity: 2, note: 'Paket seminar kit', courierRating: 'oke', courierRatingTags: [] },
  { recipient: 'intan', day: -1, status: 'delivered', quantity: 1, note: 'COD Rp99.000', codAmount: 99000, courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'intan', day: 0, status: 'failed', quantity: 1, note: 'Rumah kosong, titip tetangga', failureReason: 'Tidak ada orang', courierRating: 'bermasalah', courierRatingTags: ['sering-tidak-di-rumah'] },
  { recipient: 'intan', day: 1, status: 'pending', quantity: 1, note: 'Kirim pagi setelah jam 09.00' },
  { recipient: 'intan', day: 3, status: 'pending', quantity: 1, note: 'Kirim setelah jam 15.00' },
  // Riwayat penilaian contoh: Dimas 2 dari 5 terakhir bermasalah (merah),
  // Budi & Siti 3 lancar (hijau).
  { recipient: 'dimas', day: -12, status: 'delivered', quantity: 1, note: 'Pesanan lama', courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'dimas', day: -10, status: 'failed', quantity: 1, note: 'Tidak ada orang di kost', failureReason: 'Tidak ada orang', courierRating: 'bermasalah', courierRatingTags: ['sering-tidak-di-rumah'] },
  { recipient: 'dimas', day: -8, status: 'delivered', quantity: 1, note: 'Diterima teman kost', courierRating: 'oke', courierRatingTags: ['sulit-dihubungi'] },
  { recipient: 'budi', day: -9, status: 'delivered', quantity: 1, note: 'Pesanan lama', courierRating: 'lancar', courierRatingTags: ['mudah-ditemui'] },
  { recipient: 'siti', day: -8, status: 'delivered', quantity: 1, note: 'Pesanan lama', courierRating: 'lancar', courierRatingTags: [] },
  { recipient: 'yusuf', day: -20, status: 'delivered', quantity: 1, note: 'Pesanan terakhir sebelum pindah' },
]

function defaultUpdatedAt(base, day, status, index) {
  if (status === 'delivered') return dateAt(base, day, 10 + (index % 5), (index * 7) % 60)
  if (status === 'failed') return dateAt(base, day, 13, (index * 5) % 60)
  if (status === 'returned') return dateAt(base, day, 15, (index * 3) % 60)
  if (status === 'delivering') return dateAt(base, day, 8, 15 + (index % 35))
  return dateAt(base, day, 8, 5 + (index % 25))
}

export function buildDemoData(reference = new Date()) {
  const base = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate())
  const now = reference.getTime()
  const recipientMap = new Map(DEMO_RECIPIENTS.map((item) => [item.key, item]))

  const packages = DEMO_ORDERS.map((order, index) => {
    const recipient = recipientMap.get(order.recipient)
    const createdAt = Math.min(dateAt(base, order.day - 1, 16, 30), now)
    let updatedAt
    if (order.status === 'pending' && order.day > 0) {
      updatedAt = createdAt
    } else {
      updatedAt = Math.min(
        defaultUpdatedAt(base, order.day, order.status, index),
        now,
      )
    }
    return {
      name: recipient.name,
      phone: recipient.phone,
      address: recipient.address,
      note: order.note || '',
      status: order.status,
      failureReason: order.failureReason || '',
      lat: recipient.lat,
      lng: recipient.lng,
      recipientKey: recipient.key,
      deliveryDate: keyAt(base, order.day),
      quantity: order.quantity || 1,
      codAmount: order.codAmount || 0,
      courierRating: order.courierRating || null,
      courierRatingTags: order.courierRatingTags || [],
      courierRatedAt: order.courierRating ? updatedAt : null,
      createdAt,
      updatedAt,
    }
  }).sort((a, b) => a.createdAt - b.createdAt)

  return {
    recipients: DEMO_RECIPIENTS.map((item) => {
      const { ratedDaysAgo, archivedDaysAgo, ...rest } = item
      return {
        ...rest,
        privateNote: item.privateNote || '',
        ratedAt:
          item.rating && ratedDaysAgo !== null
            ? dateAt(base, ratedDaysAgo, 12)
            : null,
        archivedAt:
          archivedDaysAgo !== undefined && archivedDaysAgo !== null
            ? dateAt(base, archivedDaysAgo, 12)
            : null,
      }
    }),
    packages,
  }
}

// Contoh foto patokan untuk data demo (SVG, tanpa file binary).
export function buildDemoPhotoBlobs() {
  const samples = [
    { label: 'Rumah', color: '#2563eb' },
    { label: 'Pagar', color: '#059669' },
    { label: 'Patokan jalan', color: '#d97706' },
  ]
  return samples.map(({ label, color }) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="${color}"/><circle cx="400" cy="250" r="90" fill="rgba(255,255,255,0.85)"/><text x="400" y="450" font-family="sans-serif" font-size="54" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text></svg>`
    return new Blob([svg], { type: 'image/svg+xml' })
  })
}
