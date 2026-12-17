# KurirPin: Pin Point Kurir

Aplikasi PWA offline untuk kurir paket: tandai lokasi penerima di peta
OpenStreetMap, susun daftar pengantaran harian dan rute terdekat, navigasi
utama di dalam aplikasi dengan petunjuk suara (Google Maps hanya cadangan
kecil; navigasi internal butuh internet untuk peta dan rute jalan dan tidak
menampilkan kemacetan langsung), catat status dan foto bukti, serta kelola nominal COD
per paket (total terkumpul dan belum ditagih tampil di daftar paket),
foto resi yang dibaca OCR di perangkat untuk mengisi form penerima dan
paket, jadwal ulang paket gagal dengan riwayat percobaan, serta mode
hemat baterai navigasi. Form yang berubah selalu bertanya sebelum
ditutup, aksi merusak bisa diurungkan dari toast, pin yang baru
disimpan selalu tampil di peta, navigasi punya tombol Sudah tiba
manual, dan kegagalan simpan penyimpanan ditampilkan sebagai
peringatan persisten. Paket juga bisa ditambah manual tanpa foto dari
tab Paket, penerima baru dari tab Penerima, dan penerima dimasukkan ke
daftar antar hari ini dengan pratinjau sebelum dibuat. Pencarian dan
filter tab Paket serta Penerima bertahan saat ganti tab, cakupan
pencariannya ditulis di layar, sheet antar punya aksi terkirim dan
gagal langsung, dan navigasi menampilkan telepon, WhatsApp, foto
patokan, catatan, jumlah paket, serta nomor resi tujuan.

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

Tombol Foto resi membuka kamera atau galeri dan membaca label memakai
Tesseract.js bahasa Indonesia dan Inggris yang dimuat malas dari CDN
resmi tesseract.js saat fitur pertama dipakai, jadi bundle awal tetap
ringan dan tidak ada file data bahasa besar di repo. Foto tidak dikirim
ke server mana pun. Hasil bacaan hanya mengisi form untuk diperiksa
kurir, tidak langsung tersimpan; nomor tersamar tidak diisi sebagai
nomor HP dan nomor pengirim tidak dipakai sebagai nomor penerima.
Usulan titik dari alamat memakai Nominatim OpenStreetMap dan wajib
dikonfirmasi kurir di peta sebelum simpan. Setelah satu paket tersimpan
ada tombol Foto resi berikutnya. Paket gagal bisa dijadwalkan ulang ke
besok atau tanggal pilihan, riwayat percobaan antar ikut backup JSON.
Mode hemat baterai navigasi memperlambat GPS saat jauh dan kembali
presisi dekat belokan atau tujuan; penghematan bergantung perangkat dan
browser.

## Deploy (GitHub Pages)

Push ke `main` menjalankan workflow `.github/workflows/deploy.yml` yang
membangun aplikasi dengan base path `/TitikPaket/` dan men-deploy-nya ke
GitHub Pages. Aktifkan dulu di GitHub: Settings → Pages → Source:
GitHub Actions. Setelah itu aplikasi bisa diakses di
https://zteic.github.io/TitikPaket/ . Situs Pages bisa dibuka siapa pun
yang tahu URL-nya, tetapi data aplikasi tersimpan lokal di browser
masing-masing pengunjung.
