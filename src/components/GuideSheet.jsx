import Sheet from './Sheet'
import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { STATUS_ORDER } from '../lib/constants'

const STATUS_HELP = {
  pending: 'Paket tercatat dan belum masuk perjalanan.',
  delivering: 'Paket sedang dalam perjalanan ke penerima.',
  delivered: 'Paket sudah diterima penerima.',
  failed: 'Pengantaran gagal, misalnya penerima tidak ada.',
  returned: 'Paket dikembalikan ke penjual.',
}

export default function GuideSheet({ open, onClose, onOpenLabelScan, onAddManual, onOpenSettings }) {
  return (
    <Sheet open={open} title="Panduan singkat" onClose={onClose}>
      <div className="guide">
        <section>
          <h3 className="section-title">Mulai dari sini</h3>
          <div className="btn-row guide-actions">
            <button
              type="button"
              className="btn btn--accent"
              onClick={() => {
                onClose()
                onOpenLabelScan?.()
              }}
            >
              <Icon name="camera" size={16} />
              Foto resi
            </button>
            <button
              type="button"
              className="btn btn--dark"
              onClick={() => {
                onClose()
                onAddManual?.()
              }}
            >
              <Icon name="plus" size={16} strokeWidth={2.4} />
              Tambah paket manual
            </button>
          </div>
          <p className="note">
            Foto resi membaca label lalu Anda memeriksa formnya. Tambah paket
            manual mengisi form yang sama tanpa foto, penerima lama bisa
            dipilih dan pin wajib ditentukan.
          </p>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Alur singkat</h3>
          <ol className="guide-steps">
            <li>
              <span className="guide-step-icon">
                <Icon name="pin" size={19} />
              </span>
              <div>
                <strong>Tandai lokasi penerima</strong>
                <p>
                  Tap peta atau tombol tambah untuk menyimpan pin. Nama, alamat,
                  dan foto penerima/rumah/patokan (maksimal 5 foto) bisa diisi dari sheet Tambah pin atau data penerima. Ketuk foto untuk melihat besar, lalu geser atau pakai panah untuk foto berikutnya.
                </p>
              </div>
            </li>
            <li>
              <span className="guide-step-icon">
                <Icon name="package" size={19} />
              </span>
              <div>
                <strong>Masukkan paket hari ini</strong>
                <p>
                  Buka tab Penerima, gunakan mode Pilih untuk beberapa penerima,
                  lalu tekan Masukkan ke daftar antar hari ini dan periksa pratinjaunya. Nominal COD bisa diisi lewat Ubah
                  paket; total terkumpul dan belum ditagih muncul di daftar
                  paket.
                </p>
              </div>
            </li>
            <li>
              <span className="guide-step-icon">
                <Icon name="camera" size={19} />
              </span>
              <div>
                <strong>Foto resi untuk isi form otomatis</strong>
                <p>
                  Tekan Foto resi di Dashboard, Paket, atau Penerima, lalu foto
                  label atau pilih dari galeri. Foto dibaca di perangkat ini
                  dan tidak dikirim ke server; pemakaian pertama butuh
                  internet untuk mengunduh mesin pembaca teks sekitar 8 MB
                  sekali, lalu tersimpan di perangkat dan pemakaian
                  berikutnya memakai cache selama data situs tidak
                  dibersihkan. Foto resi diperkecil sebelum dibaca dan tidak
                  disimpan permanen. Nama, alamat, nomor HP,
                  COD, dan nomor resi yang terbaca mengisi form, tetapi belum
                  tersimpan. Periksa dan koreksi dulu karena OCR bisa salah
                  baca, nomor tersamar tidak diisi sebagai nomor HP, dan nomor
                  pengirim tidak dipakai sebagai nomor penerima. Titik pin
                  dari alamat hanya usulan dari OpenStreetMap, wajib diperiksa
                  dan dikonfirmasi di peta sebelum simpan. Setelah simpan ada
                  tombol Foto resi berikutnya untuk paket selanjutnya.
                </p>
              </div>
            </li>
            <li>
              <span className="guide-step-icon">
                <Icon name="route" size={19} />
              </span>
              <div>
                <strong>Atur rute dan navigasi</strong>
                <p>
                  Urutan rute mengikuti prioritas status lalu jarak terdekat.
                  Navigasi utama berjalan di dalam aplikasi: tekan Mulai
                  navigasi di Dashboard, detail paket, data penerima, atau
                  Rute hari ini. Google Maps hanya cadangan kecil bila rute
                  internal gagal atau Anda membutuhkannya. Navigasi internal
                  butuh internet untuk peta dan rute jalan, dan tidak
                  menampilkan kemacetan langsung. Saat membuka Peta, pin
                  pengiriman hari ini selalu aktif lebih dulu. Di halaman
                  navigasi ada tombol Hemat baterai: saat aktif dan tujuan
                  masih jauh, pembaruan GPS diperlambat dan animasi peta
                  dikurangi, lalu kembali presisi saat dekat belokan atau
                  tujuan. Penghematan bergantung perangkat dan browser, layar
                  tetap menyala seperti biasa. Paket gagal antar bisa
                  dijadwalkan ulang sekali ketuk ke besok atau tanggal lain
                  dari detail paket atau Dashboard, dan riwayat percobaan
                  antar tersimpan di detail paket serta riwayat penerima.
                </p>
              </div>
            </li>
            <li>
              <span className="guide-step-icon">
                <Icon name="check" size={19} />
              </span>
              <div>
                <strong>Selesaikan dan cadangkan</strong>
                <p>
                  Perbarui status, simpan foto bukti bila perlu, dan buat backup
                  rutin dari Pengaturan.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Aturan simpan</h3>
          <p className="note">
            Aksi satu ketuk di luar form langsung tersimpan dan memberi
            toast dengan Urungkan bila akibatnya besar; isian form baru
            tersimpan saat tombol Simpan ditekan dan menutup form yang
            berubah selalu bertanya dulu.
          </p>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Ikon di peta</h3>
          <div className="guide-keys">
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="pin" size={17} />
              </span>
              <div>
                <strong>Pin</strong>
                <span>Menampilkan semua pin penerima tersimpan.</span>
              </div>
            </div>
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="calendar" size={17} />
              </span>
              <div>
                <strong>Hari ini</strong>
                <span>Hanya pin yang diantar hari ini.</span>
              </div>
            </div>
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="eyeOff" size={17} />
              </span>
              <div>
                <strong>Sembunyikan pin</strong>
                <span>Menghilangkan semua pin penerima dari peta.</span>
              </div>
            </div>
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="locate" size={17} />
              </span>
              <div>
                <strong>Lokasi</strong>
                <span>Menampilkan posisi Anda saat ini.</span>
              </div>
            </div>
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="plus" size={17} />
              </span>
              <div>
                <strong>Tambah</strong>
                <span>Menaruh pin baru di tengah peta.</span>
              </div>
            </div>
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Penilaian penerima</h3>
          <p className="note">
            Setiap pengiriman yang selesai bisa Anda nilai di detail paket:{' '}
            <strong>Lancar</strong>, <strong>Oke</strong>, atau{' '}
            <strong>Bermasalah</strong>, dengan label alasan opsional.
            Penilaian keseluruhan penerima dihitung otomatis dari{' '}
            <strong>5 penilaian pesanan terakhir</strong> dan menentukan warna
            card di tab Penerima dan Paket: <strong>merah Bermasalah</strong>{' '}
            hanya bila minimal 2 dari 5 bermasalah,{' '}
            <strong>hijau Lancar</strong> bila minimal 3 penilaian tanpa
            bermasalah dan mayoritas lancar, <strong>oranye Oke</strong> bila
            sudah dinilai tapi belum memenuhi keduanya (baru 1x bermasalah
            belum merah), dan abu-abu Belum dinilai. Jadi satu pesanan buruk
            tidak langsung menghakimi penerima, dan penilaian lama yang
            keluar dari 5 terakhir membuat penerima bisa pulih jadi oke atau
            lancar. Penilaian tiap pesanan terlihat di tombol{' '}
            <strong>Riwayat</strong> pada data penerima. Penilaian ini
            pribadi, ikut backup JSON, tidak masuk ekspor CSV, dan tidak
            ditampilkan ke penerima. Di data penerima juga ada{' '}
            <strong>catatan pribadi kurir</strong> yang tidak ikut ekspor, dan
            tombol <strong>Arsipkan</strong> untuk penerima yang sudah pindah
            atau lama tidak memesan. Riwayatnya tetap tersimpan dan bisa
            dipulihkan dari filter Arsip. Saat menginput paket, aplikasi
            mengingatkan bila agregat penerima Bermasalah atau nomor HP
            sudah dipakai penerima lain. Mengetuk pin di tab Peta membuka
            sheet antar yang ringkas: hanya alamat, paket hari ini, dan
            tombol Telepon, WhatsApp, serta Navigasi.
          </p>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Status pengantaran</h3>
          <div className="guide-status-list">
            {STATUS_ORDER.map((key) => (
              <div key={key} className="guide-status">
                <StatusBadge status={key} />
                <p>{STATUS_HELP[key]}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="divider" />

<section>
          <h3 className="section-title">Contoh data dan backup</h3>
          <p className="note">
            Ingin mencoba dulu tanpa data asli? Buka Pengaturan (ikon roda
            gigi), bagian Data dan backup, lalu Muat contoh data. Contoh data
            bercampur dengan data Anda, jadi hapus lewat Hapus semua data di
            Pengaturan bila sudah selesai mencoba dan belum ada data asli
            yang perlu disimpan.
          </p>
          <p className="note">
            Backup: di Pengaturan bagian Data dan backup, tekan Ekspor backup
            untuk mengunduh file JSON berisi paket dan penerima, lalu simpan
            file itu di tempat aman. Impor backup mengganti data saat ini
            dengan isi file. Foto bukti dan foto penerima tidak ikut file
            backup, jadi backup rutin tetap penting tetapi foto hanya ada di
            perangkat ini.
          </p>
          {onOpenSettings ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                onClose()
                onOpenSettings()
              }}
            >
              <Icon name="settings" size={16} />
              Buka Pengaturan
            </button>
          ) : null}
        </section>

        <div className="divider" />

        <p className="note">
          Data tersimpan offline di perangkat ini. Foto bukti dan foto penerima
          tidak ikut file backup JSON, jadi simpan backup rutin dari Pengaturan.
        </p>
      </div>
    </Sheet>
  )
}
