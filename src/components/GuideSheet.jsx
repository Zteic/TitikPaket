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
    <Sheet open={open} title="Panduan TitikPaket" onClose={onClose}>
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

        <details className="guide-details" open>
          <summary>Alur singkat</summary>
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
                  paket; total terkumpul dan belum terkumpul muncul di daftar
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
        </details>

        <div className="divider" />

        <details className="guide-details">
          <summary>Aturan simpan dan ikon peta</summary>
          <h3 className="section-title">Aturan simpan</h3>
          <p className="note">
            Aksi satu ketuk di luar form langsung tersimpan dan memberi
            toast dengan Urungkan bila akibatnya besar; isian form baru
            tersimpan saat tombol Simpan ditekan dan menutup form yang
            berubah selalu bertanya dulu.
          </p>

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
          <p className="note">
            Kontrol mode pin di Peta tetap ikon saja tanpa angka. Saat
            diketuk, labelnya muncul sesaat lalu hilang. Mode sembunyikan
            pin memberi petunjuk di peta bahwa data tidak hilang. Setiap
            membuka Peta, pin antar hari ini kembali jadi pilihan awal.
          </p>
        </details>

        <div className="divider" />

        <details className="guide-details">
          <summary>Dashboard, istilah, dan titik awal</summary>
          <h3 className="section-title">Dashboard</h3>
          <p className="note">
            Dashboard adalah ringkasan tindakan: paket berikutnya dan
            peringatan penerima bermasalah di atas tombol berangkat,
            paket gagal yang perlu dijadwalkan ulang, lalu ringkasan
            hari ini. Angka statistik dan baris COD bisa diketuk untuk
            membuka daftar paket dengan filter yang sesuai. COD
            menjumlah: terkumpul ditambah belum terkumpul ditambah COD
            gagal atau retur yang tidak ditagih sama dengan total COD
            tercatat. Grafik 7 hari bisa diketuk per hari, dan tingkat
            berhasil adalah terkirim dibagi pengantaran yang sudah
            selesai diproses. Di jadwal mendatang, titik antar adalah
            jumlah alamat yang didatangi, sedangkan paket adalah jumlah
            koli.
          </p>
          <h3 className="section-title">Istilah yang dipakai</h3>
          <p className="note">
            Pin adalah titik lokasi penerima di peta. Paket adalah koli
            yang diantar, pesanan adalah satu pengantaran untuk penerima
            yang bisa berisi beberapa paket. Antar adalah pekerjaan
            mengantarkan, tanggal antar adalah tanggal pengantarannya,
            dan titik antar adalah satu alamat tujuan dalam rute. Rute
            hari ini adalah nama halaman urutan antar. Chip Semua status
            dan Semua aktif menyebut cakupannya, badge Belum diantar
            berbeda dari Belum dinilai.
          </p>
          <h3 className="section-title">Titik awal antar</h3>
          <p className="note">
            Di Pengaturan, titik awal bisa dipilih di peta atau diambil
            dari lokasi Anda dan diberi nama, misalnya Gudang. Titik
            awal tersimpan mengalahkan lokasi sekarang untuk urutan
            rute. Menghapus atau menggantinya selalu meminta konfirmasi
            dan bisa diurungkan dari toast. Jarak urutan dihitung garis
            lurus untuk menyusun urutan, bukan jarak jalan, dan posisi
            GPS lama diberi keterangan umurnya.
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
              Buka Pengaturan titik awal
            </button>
          ) : null}
        </details>

        <div className="divider" />

        <details className="guide-details">
          <summary>Penilaian penerima</summary>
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

        </details>

        <div className="divider" />

        <details className="guide-details">
          <summary>Status pengantaran</summary>
          <h3 className="section-title">Status pengantaran</h3>
          <div className="guide-status-list">
            {STATUS_ORDER.map((key) => (
              <div key={key} className="guide-status">
                <StatusBadge status={key} />
                <p>{STATUS_HELP[key]}</p>
              </div>
            ))}
          </div>
        </details>

        <div className="divider" />

        <details className="guide-details">
          <summary>Contoh data dan backup</summary>
          <h3 className="section-title">Contoh data dan backup</h3>
          <p className="note">
            Ingin mencoba dulu? Buka Pengaturan, bagian Data dan backup,
            lalu Muat contoh data. Data contoh berlabel Contoh pada kartu
            penerima dan paket, jadi tidak tertukar dengan data asli.
            Selesai mencoba, tekan Bersihkan data contoh di Pengaturan:
            hanya contoh dan fotonya yang dihapus, data asli tidak
            disentuh, dan masih ada tombol Urungkan.
          </p>
          <p className="note">
            Backup: tekan Buat backup JSON di Dashboard bagian Cadangan
            dan laporan, atau Ekspor backup JSON di Pengaturan. File
            berisi paket dan penerima untuk dipulihkan nanti, simpan di
            tempat aman. Impor backup di Pengaturan mengganti data saat
            ini dengan isi file. Foto bukti dan foto penerima tidak ikut
            file backup. Laporan CSV di Dashboard hanya tabel untuk
            dibaca, bukan backup. Lencana Backup basi muncul bila belum
            pernah backup atau backup terakhir lebih dari sepekan.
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
        </details>

        <div className="divider" />

        <p className="note">
          TitikPaket menyimpan data offline di perangkat ini. Foto bukti
          dan foto penerima tidak ikut file backup JSON, jadi buat backup
          rutin dari Dashboard atau Pengaturan. Panduan ini selalu bisa
          dibuka dari tombol Panduan di atas dan dari Pengaturan bagian
          Bantuan dan panduan.
        </p>
      </div>
    </Sheet>
  )
}
