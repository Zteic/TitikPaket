# KurirPin — Pin Point Kurir

Aplikasi PWA offline untuk kurir paket: tandai lokasi penerima di peta
OpenStreetMap, susun daftar pengantaran harian dan rute terdekat, navigasi
dengan petunjuk suara, catat status dan foto bukti, serta kelola nominal COD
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
(localStorage); foto bukti dan foto penerima tersimpan di IndexedDB dan tidak
ikut file backup JSON. Buat backup rutin dari Pengaturan di halaman Rute,
dan ekspor laporan CSV dari halaman Laporan & jadwal.

Nominal COD lama yang tertulis di catatan paket (mis. `COD Rp85.000`) otomatis
dibaca menjadi nominal terstruktur saat data dimuat.

Setiap penerima bisa dinilai manual oleh kurir dalam tiga tingkat — Lancar
(hijau), Oke (oranye), Bermasalah (merah), atau belum dinilai (abu-abu) —
lengkap dengan label alasan opsional. Warna card di tab Penerima mengikuti
penilaian itu dan bisa disaring per warna. Penilaian bersifat pribadi,
tidak dihitung otomatis dari data order, ikut backup JSON, dan tidak masuk
ekspor CSV.
