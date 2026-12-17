# TitikPaket: Pin Penerima dan Rute Antar Kurir

Aplikasi PWA offline untuk kurir paket. Nama produknya TitikPaket di
header, manifest, panduan, dan nama file unduhan. Kunci penyimpanan
lama di perangkat tidak diganti, jadi data yang sudah tersimpan tetap
terbaca.

Flow akhir setelah tiga rilis perbaikan UX:

- Masuk paket lewat Foto resi (OCR di perangkat, hasil hanya mengisi
  form, pin wajib diperiksa dan dikonfirmasi), Tambah paket manual,
  Penerima baru, pin penerima di Peta, atau Masukkan ke daftar antar
  hari ini dari Penerima dengan pratinjau. Pin adalah titik lokasi
  penerima, paket adalah koli, pesanan adalah satu pengantaran yang
  bisa berisi beberapa paket, dan titik antar adalah satu alamat
  tujuan dalam rute.
- Form yang berubah selalu bertanya sebelum ditutup, aksi merusak
  bisa diurungkan dari toast, simpan tidak menimpa data penerima atau
  galeri foto tanpa pratinjau, pin target selalu tampil di Peta, dan
  kegagalan simpan penyimpanan ditampilkan sebagai peringatan
  persisten. Pencarian dan filter tab Paket serta Penerima bertahan
  saat ganti tab dan cakupannya ditulis di layar.
- Setiap membuka Peta, pin antar hari ini jadi pilihan awal. Kontrol
  mode pin tetap ikon saja tanpa angka, labelnya muncul sesaat saat
  diketuk, dan mode sembunyikan pin memberi petunjuk bahwa data tidak
  hilang. Sheet antar fokus untuk mengantar (telepon, WhatsApp, foto
  patokan, terkirim, gagal), sedangkan riwayat pesanan hanya dibuka
  dari navbar Penerima.
- Navigasi internal adalah aksi utama di semua titik masuk, lengkap
  dengan telepon, WhatsApp, foto patokan, catatan, jumlah paket, nomor
  resi, tombol Sudah tiba manual, konfirmasi COD, penilaian setelah
  terkirim, dan tawaran jadwal ulang plus lanjut setelah gagal.
  Google Maps hanya cadangan kecil berlabel. Rute hari ini menyusun
  urutan dari titik awal tersimpan atau lokasi sekarang; titik awal
  bisa dipilih di peta, diberi nama misalnya Gudang, diganti atau
  dihapus dengan konfirmasi dan Urungkan, dan keterangannya jelas
  bahwa titik awal mengalahkan lokasi sekarang. Jarak urutan adalah
  garis lurus untuk menyusun urutan, bukan jarak jalan, dan posisi GPS
  lama diberi keterangan umurnya.
- Dashboard adalah ringkasan tindakan: paket berikutnya (jarak garis
  lurus, jumlah paket, COD, alasan urutan) dan peringatan penerima
  bermasalah di atas tombol berangkat, paket gagal dengan Lihat semua,
  lalu ringkasan hari ini. Statistik dan baris COD bisa diketuk menuju
  daftar paket dengan filter sesuai. COD menjumlah: terkumpul
  ditambah belum terkumpul ditambah COD gagal atau retur yang tidak
  ditagih sama dengan total COD tercatat. Grafik 7 hari bisa diketuk
  per hari dan tingkat berhasil didefinisikan di layar. Jadwal
  mendatang membedakan titik antar dan paket (koli). Dashboard kosong
  punya tombol Foto resi dan Tambah paket manual.
- Panduan berlapis dengan tombol aksi, mudah ditemukan dari tombol
  Panduan di header dan bagian Bantuan dan panduan paling atas di
  Pengaturan. Pengaturan berurutan bantuan, titik awal, data dan
  backup, tampilan (termasuk tema Ikuti perangkat), lalu zona
  berbahaya hapus data paling bawah. Data contoh berlabel Contoh dan
  bisa dibersihkan sendiri tanpa menghapus data asli. Lencana Backup
  basi muncul bila belum pernah backup atau backup terakhir lebih
  dari sepekan. Sheet bisa digeser turun untuk ditutup dengan jalur
  yang sama seperti tombol tutup, jadi dirty check form tetap
  melindungi isian. Toast antre dan tidak saling menimpa, koordinat
  mentah tidak ditampilkan di sheet, foto viewer punya penunjuk
  posisi dan zoom, catatan pribadi punya penghitung karakter, dan
  target sentuh kontrol kecil minimal sekitar 44 piksel.

## Menjalankan

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk memeriksa hasil produksi:

```bash
npm run lint
npm run test:parser
npm run test:ux
npm run test:ux2
npm run test:ux3
npm run build
npm run preview
```

## Data

Paket, penerima, dan pengaturan tersimpan offline di perangkat
(localStorage); foto bukti dan foto penerima (maksimal 5 foto patokan
per penerima, sejajar tidak ditumpuk, ketuk untuk lihat full-screen,
geser atau panah untuk foto lain, zoom tersedia) tersimpan di
IndexedDB dan tidak ikut file backup JSON. Buat backup JSON dari
Dashboard bagian Cadangan dan laporan atau Pengaturan bagian Data dan
backup. Laporan CSV dari Dashboard hanya tabel untuk dibaca, bukan
backup. File unduhan bernama titikpaket-backup dan titikpaket-laporan;
backup lama tetap bisa diimpor.

Nominal COD lama yang tertulis di catatan paket (mis. `COD Rp85.000`)
otomatis dibaca menjadi nominal terstruktur saat data dimuat.

Setiap pengantaran selesai bisa dinilai kurir per pesanan: Lancar,
Oke, atau Bermasalah, lengkap dengan label alasan opsional. Penilaian
keseluruhan penerima adalah agregat 5 penilaian pesanan terakhir:
merah Bermasalah hanya bila minimal 2 dari 5 bermasalah, hijau Lancar
bila minimal 3 penilaian tanpa bermasalah dan mayoritas lancar,
oranye Oke bila sudah dinilai tapi belum memenuhi keduanya, abu-abu
Belum dinilai. Warna card di tab Penerima dan Paket mengikuti agregat
itu dan bisa disaring per warna di tab Penerima; penilaian tiap
pesanan terlihat di Riwayat dari data penerima. Penilaian bersifat
pribadi, ikut backup JSON, dan tidak masuk ekspor CSV. Rating manual
lama (sebelum v0.8) dipertahankan sebagai penilaian awal sampai
pesanan dinilai. Badge Belum diantar adalah status paket, berbeda
dari Belum dinilai.

Setiap penerima juga bisa diberi catatan pribadi kurir (terpisah dari
catatan paket, tidak tampil di card, tidak ikut ekspor CSV) dan
diarsipkan bila sudah pindah atau lama tidak memesan, tanpa menghapus
riwayatnya. Penerima terarsip tersembunyi dari daftar utama dan bisa
dipulihkan dari filter Arsip; membuat paket baru untuknya
memulihkannya otomatis. Saat menginput paket, aplikasi memberi
peringatan bila agregat penerima Bermasalah atau nomor HP sudah
dipakai penerima lain.

Tombol Foto resi membuka kamera atau galeri dan membaca label memakai
Tesseract.js bahasa Indonesia dan Inggris yang dimuat malas di luar
bundle awal dan di luar precache PWA, jadi bundle awal tetap ringan.
Foto tidak dikirim ke server mana pun. Hasil bacaan hanya mengisi form
untuk diperiksa kurir, tidak langsung tersimpan; nomor tersamar tidak
diisi sebagai nomor HP dan nomor pengirim tidak dipakai sebagai nomor
penerima. Usulan titik dari alamat memakai Nominatim OpenStreetMap dan
wajib dikonfirmasi kurir di peta sebelum simpan. Setelah satu paket
tersimpan ada tombol Foto resi berikutnya. Paket gagal bisa
dijadwalkan ulang ke besok atau tanggal pilihan, riwayat percobaan
antar ikut backup JSON. Mode hemat baterai navigasi memperlambat GPS
saat jauh dan kembali presisi dekat belokan atau tujuan;
penghematan bergantung perangkat dan browser.

## Deploy (GitHub Pages)

Aplikasi live di https://zteic.github.io/TitikPaket/ dari branch
gh-pages, dibangun dengan base path `/TitikPaket/`. Situs Pages bisa
dibuka siapa pun yang tahu URL-nya, tetapi data aplikasi tersimpan
lokal di browser masing-masing pengunjung. Setelah update, lakukan
hard refresh bila PWA masih menampilkan versi lama dari cache.
