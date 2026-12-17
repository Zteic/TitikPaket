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

export default function GuideSheet({ open, onClose }) {
  return (
    <Sheet open={open} title="Panduan singkat" onClose={onClose}>
      <div className="guide">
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
                  dan foto rumah/penerima bisa diisi dari sheet Tambah pin.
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
                  lalu tekan Antar paket. Nominal COD bisa diisi lewat Ubah
                  paket; total terkumpul dan belum ditagih muncul di daftar
                  paket.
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
                  Mulai navigasi dari halaman Rute.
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
          <h3 className="section-title">Ikon di peta</h3>
          <div className="guide-keys">
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="pin" size={17} />
              </span>
              <div>
                <strong>Pin</strong>
                <span>Menampilkan semua pin tersimpan.</span>
              </div>
            </div>
            <div className="guide-key">
              <span className="guide-key-icon">
                <Icon name="clock" size={17} />
              </span>
              <div>
                <strong>Jam</strong>
                <span>Hanya pin yang akan dikirim hari ini atau seterusnya.</span>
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
            Di tab Penerima, warna card menunjukkan penilaian Anda sebagai
            kurir: <strong>hijau Lancar</strong>, <strong>oranye Oke</strong>,{' '}
            <strong>merah Bermasalah</strong>, dan abu-abu Belum dinilai. Nilai
            dari detail penerima dengan satu ketuk, tambahkan label alasan
            bila perlu, dan gunakan filter warna untuk menyaring daftar.
            Penilaian ini pribadi, tidak dihitung otomatis dari data order,
            dan tidak ditampilkan ke penerima. Di detail penerima juga ada{' '}
            <strong>catatan pribadi kurir</strong> yang tidak ikut ekspor, dan
            tombol <strong>Arsipkan</strong> untuk penerima yang sudah pindah
            atau lama tidak memesan — riwayatnya tetap tersimpan dan bisa
            dipulihkan dari filter Arsip. Saat menginput paket, aplikasi
            mengingatkan bila penerima berating Bermasalah atau nomor HP
            sudah dipakai penerima lain.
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

        <p className="note">
          Data tersimpan offline di perangkat ini. Foto bukti dan foto penerima
          tidak ikut file backup JSON, jadi simpan backup rutin dari Pengaturan.
        </p>
      </div>
    </Sheet>
  )
}
