# KurirPin: Pin Point Kurir

Aplikasi PWA offline untuk kurir paket: tandai lokasi penerima di peta
OpenStreetMap, susun daftar pengantaran harian dan rute terdekat, navigasi
utama di dalam aplikasi dengan petunjuk suara (Google Maps hanya cadangan
kecil; navigasi internal butuh internet untuk peta dan rute jalan dan tidak
menampilkan kemacetan langsung), catat status dan foto bukti, serta kelola nominal COD
per paket (total terkumpul dan belum ditagih tampil di daftar paket).

## Menjalankan

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk memeriksa hasil produksi:

```bash
npm run lint
npm run build
npm run preview
```

## Data

Paket, penerima, dan pengaturan tersimpan offline di perangkat
(localStorage); foto bukti dan foto penerima (maksimal 5 foto patokan per penerima,
ketuk untuk lihat full-screen dan geser ke foto lain) tersimpan di
IndexedDB dan tidak ikut file backup JSON. Buat backup rutin dari Pengaturan (ikon roda gigi di kanan atas),
dan ekspor laporan CSV dari halaman Laporan & jadwal.

Nominal COD lama yang tertulis di catatan paket (mis. `COD Rp85.000`) otomatis
dibaca menjadi nominal terstruktur saat data dimuat.

Setiap pengiriman selesai bisa dinilai kurir per pesanan: Lancar, Oke,
atau Bermasalah, lengkap dengan label alasan opsional. Penilaian
keseluruhan penerima adalah agregat 5 penilaian pesanan terakhir: merah
Bermasalah hanya bila minimal 2 dari 5 bermasalah, hijau Lancar bila
minimal 3 penilaian tanpa bermasalah dan mayoritas lancar, oranye Oke
bila sudah dinilai tapi belum memenuhi keduanya, abu-abu bila belum
dinilai. Warna card di tab Penerima dan Paket mengikuti agregat itu dan
bisa disaring per warna di tab Penerima; penilaian tiap pesanan terlihat
di sheet Riwayat dari data penerima. Penilaian bersifat pribadi, ikut
backup JSON, dan tidak masuk ekspor CSV. Rating manual lama (sebelum
v0.8) dipertahankan sebagai penilaian awal sampai pesanan dinilai.

Setiap penerima juga bisa diberi catatan pribadi kurir (terpisah dari
catatan paket, tidak tampil di card, tidak ikut ekspor CSV) dan diarsipkan
bila sudah pindah atau lama tidak memesan, tanpa menghapus riwayatnya.
Penerima terarsip tersembunyi dari daftar utama dan bisa dipulihkan dari
filter Arsip; membuat paket baru untuknya memulihkannya otomatis. Saat
menginput paket, aplikasi memberi peringatan bila agregat penerima
Bermasalah atau nomor HP sudah dipakai penerima lain. Sheet penerima dari
tab Peta adalah mode antar yang ringkas (alamat, paket hari ini,
Telepon/WhatsApp/Navigasi), sedangkan dari tab Penerima menampilkan data
lengkap.

## Deploy (GitHub Pages)

Push ke `main` menjalankan workflow `.github/workflows/deploy.yml` yang
membangun aplikasi dengan base path `/TitikPaket/` dan men-deploy-nya ke
GitHub Pages. Aktifkan dulu di GitHub: Settings → Pages → Source:
GitHub Actions. Setelah itu aplikasi bisa diakses di
https://zteic.github.io/TitikPaket/ . Situs Pages bisa dibuka siapa pun
yang tahu URL-nya, tetapi data aplikasi tersimpan lokal di browser
masing-masing pengunjung.
