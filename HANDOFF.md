# Melanjutkan Jalanan Nusantara

Pembaruan 22 Desember 2026. Baca AGENTS.md untuk aturan kerja, PROGRESS.md
untuk hasil eksperimen dan ROADMAP.md untuk arah produk. Periksa `git status -sb`
dan `git log -8 --oneline` sebelum mengubah kode. Pertahankan perubahan lokal.
Gunakan instruksi pemilik yang berlaku di sesi aktif untuk izin akses dan publikasi.

## Posisi proyek

- `balap.html#latihan-rem` membuka Kopilot dengan panduan pengereman.
  `panduanRem` hanya memberi petunjuk saat jarak sensor kurang dari 60 m.
  `catatanRem` memakai peristiwa benturan untuk laju sebelum penalti dan
  kendali dari langkah sebelum roda melintas. Keduanya tidak mengubah simulasi.

- `balap.html#angkringan` memakai pose pratinjau di selatan sirkuit.
  Tombol Warung mengubah posisi pada salinan frame untuk renderer dan peta
  kabin. Jangan mengubah posisi simulasi. Periksa tampilan ponsel, pindah
  lokasi, ekspor PNG lalu tekan Balap langsung dari angkringan.

- Di `#garasi`, periksa tombol Metalik pada eksterior dan roda. Shader
  mencampur pantulan baur berwarna dan lapisan pernis menggunakan tekstur
  kota yang sama. Uji browser membandingkan hasil dari kamera tetap, memeriksa
  pemulihan cat standar serta memastikan pergantian cat tidak merekam ulang kota.
  Untuk mengulang foto kupe di ASET.md, matikan Metalik sebelum ekspor.

- Di `balap.html#roda`, bandingkan grafis standar dan ringan. Detail tambahan
  hanya untuk sisi luar roda depan kanan. Tapak mengikuti putaran roda,
  sedangkan kaliper terikat ke poros. Periksa PNG dan pemulihan sudut Garasi.

- `#dua-keputusan` dan `#dua-pengereman` memakai susunan pengembangan
  3210900066 dan 3210900833. Pencarian demonstrasi menggunakan rentang
  3210900000–3210900833. Pisahkan dari set uji baru. Periksa daftar waktu,
  pedal, tombol maju dan mundur serta Putar ½× setelah mengubah replay.

- Buka `balap.html#kabin-malam` lalu pilih Peta. Di `#lalu-lintas`, jalankan
  perbandingan dan gunakan Bedah keputusan AI → Lihat di kabin. Layar membaca
  pedal pada langkah simulasi yang sama dengan panel keputusan. Panah memakai
  posisi pada langkah itu. Pertahankan pemulihan tekstur papan setelah layar
  kabin digambar karena keduanya berbagi unit tekstur WebGL.
- Untuk galeri sebelum dan sesudah, gunakan dua folder hasil uji_sentuh.py
  dengan opsi --foto, lalu jalankan
  `python tools/banding_garasi.py folder_lama folder_baru Builds/kabin.html --kamera kabin`.

- Di `motor.html#filter` ganti penjaga pada detik 29,9 atau klik Sebelum jatuh.
  `motor.html#regresi` membuka kasus ketika filter gagal. Kedua contoh dibuat dari
  arsip oleh `python tools/motor/replay.py`. Set uji filter sudah digunakan.
- Periksa kamera Detail dan Mode foto motor di perangkat fisik. Pilih Sebelum
  jatuh, simpan PNG, lalu kembali ke pemutar. Jalankan `python tests/ukur_motor.py`
  untuk memeriksa lampu, putaran roda dan pemulihan gambar.

- Demo web di `docs/` dapat dijalankan dari `python tools/telemetri/pelatih_web.py --buka`.
  Jika localhost:8765 sudah melayani proyek, gunakan server tersebut.
- `balap.html#garasi` menampilkan kupe sebelum start. Roda depan berbelok,
  cakram berputar, kaliper mengikuti kemudi. Mode ringan dan kamera jauh
  memakai geometri sederhana. Garasi memerlukan WebGL. Tombol Hujan di
  Garasi hanya untuk pratinjau. Kamera Eksterior dan Kabin menyimpan sudut
  dan zoom terpisah. Animasi hujan memakai kanvas 2D tanpa memajukan lap.
  Saat mengubah posisi mata atau tudung instrumen, periksa kacaDepan di
  sirkuit.js dan proyeksiKaca di balap.js. Periksa Esc, PNG dan Balap serta
  orientasi mendatar di tests/uji_sentuh.py. Hujan di Garasi tidak mengubah grip balap.
- Untuk membuat galeri pembanding dari game, jalankan
  `python tests/uji_sentuh.py --foto Builds/Galeri-Baru` dengan folder baru.
  Tambahkan `--paket Builds/Jalanan-Nusantara-Web.zip` untuk versi offline.
  Mode foto ini mengurangi gerakan dan menguji penggeser di index.html.
  Jalankan lagi tanpa --foto untuk menguji gestur sentuh.
- Di Eksterior Garasi, rekamDistrik memakai unit tekstur 5. Salin enam
  arah dengan RGB karena kanvas dibuat tanpa alfa. Rotasi dan zoom tidak
  perlu merekam ulang. Periksa perubahan hujan, waktu dan mode ringan
  dengan tests/uji_browser.py. Jangan aktifkan perekaman per frame balap.
- `balap.html#garasi-malam` dan `#kabin-malam` membuka pratinjau hujan.
  Peta intensitas lampu pada unit 7 dibuat saat kota dimuat. Tekstur unit 6
  menyimpan pantulan aspal untuk kamera dekat saat basah. Jika menambah
  geometri sebelum akhirTanah, cek batas awal gambarKota di kamera terbalik
  dan jalur pembanding di tests/ukur_kota.py. Periksa juga pemulihan viewport.
- Untuk membandingkan dua folder hasil banding_lap.py --profil, pakai
  `python tests/banding_versi.py FOLDER_A FOLDER_B Builds/selisih-baru.csv`.
  Gunakan --kondisi malam, siang atau senja. Lap yang dibandingkan harus
  memiliki waktu simulasi, status spion, dimensi dan skenario yang sama.
- Uji isolasi pantulan jalan memakai `python tests/banding_genangan.py
  FOLDER_BARU --putaran 2`. Jaga profil lap bebas dari beban pengujian lain.
  Periksa perbandingan kamera Kejar dan Kabin di PROGRESS.md.
- `balap.html#lalu-lintas` menjalankan perbandingan dua lap. Setelah lap kedua,
  pilih Bedah keputusan AI. Peta membandingkan prediksi awal dengan rekaman.
  Di `#tiga-gaya`, profil angkot dan sedan masih berbasis aturan.
- Unity Tahap 1 memiliki pelek bersama, lampu rem dan pencatatan keputusan
  `-jnTrace`. Kabin Kota memiliki speedometer digital. Gunakan ZIP Uji terbaru
  dan `-jnSceneFile` bila ada beberapa versi scene. Kompilasi statis kedua jalur
  input berhasil. Play Mode dan build
  Windows belum terverifikasi. Impor URP kosong terhenti karena pemblokiran
  komponen Unity oleh Windows. Lihat tools/unity/LAPORAN_IMPOR.md.
  Pertahankan proteksi Windows. Jangan unduh Editor tambahan tanpa persetujuan.

## Prioritas lanjutan

1. Uji Garasi dan balap manual di layar laptop dan ponsel fisik. Periksa kontrol
   sentuh serta visibilitas saat menyalip di malam basah. Jalankan
   `python tests/uji_sentuh.py` untuk simulasi dua jari di enam ukuran layar.
   Uji ini memakai profil Chrome sementara dan membutuhkan websocket-client.
   Hasil emulasi belum mengukur kenyamanan atau kinerja HP fisik.
2. Periksa jeda jika terulang melalui `tests/ukur_lap.py --profil`.
   Gunakan direktori baru untuk seri `tests/banding_lap.py --profil --seed 211226`.
3. Bila toolchain resmi bisa diimpor, ikuti tools/unity/README.md, bangun ulang
   kedua scene dan uji kedua rival. Jalankan banding_fisika.py dan laporan_fisika.py
   pada CSV asli. Grafik dari tests/uji_laporan_fisika.py hanya contoh sintetis.
4. Lanjutkan model mobil skala nyata dan interior setir kanan setelah fondasi
   Unity dapat diuji. Jaga kesetaraan simulator sebelum pelatihan ML-Agents.

## Uji spion Kabin malam · 22 Desember

Delapan lap lokal di `Temp/spion22-seri1` sudah lengkap. Data ini mendahului
perubahan kabin dan tidak cocok dengan versi renderer baru. Dua putaran mencakup
Cakrawala dan Tiga Gaya pada lebar 1100 px dengan grafis penuh.
Saat spion aktif, jumlah interval di atas 50 ms bertambah pada dua pasangan,
berkurang pada satu pasangan dan tetap pada satu pasangan. Sampel ini
belum cukup untuk menyimpulkan spion menyebabkan jeda. Pertahankan spion.
Gunakan folder baru untuk seri berikutnya. Skrip banding_spion.py dan
perubahan ukur_lap.py serta ukur_lap.js masih lokal saat pemeriksaan.

## Pemeriksaan

Gunakan Python dengan dependensi dari requirements.txt dan pytest. Jalankan
perintah di AGENTS.md, termasuk uji Chrome dari sumber dan ZIP terbaru.
Paket lokal di Builds/ tidak masuk Git. Buat ulang melalui tools/rilis_web.py
dan tools/rilis_unity.py. Akses GitHub, kredensial, izin perangkat dan riwayat
percakapan tidak disimpan di berkas ini.
