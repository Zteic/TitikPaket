import assert from 'node:assert/strict'
import { parsePackageLabel } from '../src/lib/labelOcr.js'
import { normalizeAttempts, reschedulePatch, withAttempt } from '../src/lib/attempts.js'

// Contoh Shopee dan J&T Express dari user: nomor terlihat milik pengirim.
const shopee = parsePackageLabel(`MES-BLW001
No. Resi: JP4429306655
Penerima: Pengirim: DuasatuAksesoris
HOME 6283116852017
Belawan kota, Sumatera Utara
MEDAN BELAWAN KOTA
MEDAN BELAWAN, SUMATERA UTARA
CASHLESS
Berat: 150 gr
COD: Rp26265
Batas Kirim: 13-12-2024
No. Pesanan: 241212ABC
Nama Produk: Aksesoris Rambut`)
assert.equal(shopee.name, 'HOME')
assert.equal(shopee.phone, '')
assert.deepEqual(shopee.senderPhones, ['083116852017'])
assert.equal(shopee.trackingNumber, 'JP4429306655')
assert.equal(shopee.codAmount, 26265)
assert.match(shopee.address, /Belawan/)
assert.doesNotMatch(shopee.address, /Aksesoris|Batas Kirim|13-12-2024/)

// Contoh Tokopedia dan SiCepat dari user: kolom penerima dipisah dari
// kolom pengirim, nomor tersamar, COD bukan ongkir.
const tokopediaFull = `tokopedia INV/20240301/MPL/20931885
TKSC-00000004RLJ
Layanan: SiCepat HALU Berat: 1 Kg Ongkir: Rp 7.500
Penerima: Jam** (********7555) Pengirim: MRbr33zee (********7570)
COD: Rp 29.910 Sudah termasuk Biaya Jasa Aplikasi
Penjual tidak perlu bayar apapun ke kurir`
const tokopediaRecipient = `Penerima: Jam** (********7555)
Karet Kuningan, Setia Budi, Kota Jakarta Selatan, Dki Jakarta
Setiabudi, Kota Administrasi Jakarta Selatan, DKI Jakarta, 12940`
const tokopedia = parsePackageLabel(tokopediaFull, {
  recipientText: tokopediaRecipient,
})
assert.equal(tokopedia.name, 'Jam**')
assert.equal(tokopedia.phone, '')
assert.equal(tokopedia.phoneHint, '7555')
assert.equal(tokopedia.trackingNumber, 'TKSC-00000004RLJ')
assert.equal(tokopedia.codAmount, 29910)
assert.match(tokopedia.address, /12940/)
assert.doesNotMatch(tokopedia.address, /Cakung|13950/)

// Label manual dengan pengirim dan penerima.
const manual = parsePackageLabel(`Penerima: Budi Santoso
0812-3456-7890
Jl. Merdeka No. 10 RT 03 RW 05
Kel. Sukamaju, Kec. Cilodong
Kota Depok, Jawa Barat 16415
COD Rp85.000
Pengirim: Toko Berkah 0813-9999-8888`)
assert.equal(manual.name, 'Budi Santoso')
assert.equal(manual.phone, '081234567890')
assert.equal(manual.codAmount, 85000)
assert.match(manual.address, /16415/)
assert.doesNotMatch(manual.address, /COD|Toko Berkah/)

// Format Kepada dan HP +62 dengan spasi.
const kepada = parsePackageLabel(`Kepada: Siti Aminah
+62 813 1111 2222
Alamat: Jl. Kenanga 5
Kec. Tebet, Jakarta Selatan 12810
Bayar di tempat 120.000
Dari: Toko Bunga`)
assert.equal(kepada.name, 'Siti Aminah')
assert.equal(kepada.phone, '081311112222')
assert.equal(kepada.codAmount, 120000)
assert.match(kepada.address, /Kenanga/)
assert.doesNotMatch(kepada.address, /Bayar|Toko Bunga|813/)

// Riwayat percobaan dan jadwal ulang paket lama.
const failed = withAttempt(
  { status: 'delivering', deliveryDate: '2026-12-17', attempts: [] },
  { status: 'failed', failureReason: 'Tidak ada orang' },
)
assert.equal(failed.attempts.length, 1)
assert.equal(failed.attempts[0].reason, 'Tidak ada orang')
const legacy = reschedulePatch(
  {
    status: 'failed',
    deliveryDate: '2026-12-16',
    failureReason: 'Alamat tidak ditemukan',
    attempts: [],
  },
  '2026-12-18',
)
assert.equal(legacy.status, 'pending')
assert.equal(legacy.deliveryDate, '2026-12-18')
assert.equal(legacy.attempts.length, 1)
assert.equal(normalizeAttempts([{ status: 'aneh' }]).length, 0)

console.log('Parser label dan riwayat percobaan lolos.')
