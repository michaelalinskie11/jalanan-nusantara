# Progres Jalanan Nusantara

## 27 Desember 2026 · Pantulan dan etalase

Uji lokal Chrome tanpa jendela. Sebelum penambahan rak, jalankan
`python tests/ukur_pijar.py Builds/BandingPijar66 --putaran 2` untuk
membandingkan efek sebaran cahaya dengan kontrol pada lima kamera dan
dua skenario malam hujan. Pada 20 pasang lap median selisih 0 FPS.
Simpan percobaan baru dalam folder baru karena sumber ikut diperiksa.

Setelah penambahan isi rak, sebelum pintasan foto Etalase, dua seri
`python tests/banding_lap.py Builds/Kota69A --profil --seed 271226`
dan perintah yang sama dengan folder Kota69B serta `--balik` menghasilkan
60 lap per seri. Interval maksimum masing-masing 18,6 dan 18,2 ms.
Tidak ada interval di atas 50 ms pada kedua seri maupun uji sebaran.
Ini hasil laptop pengembangan. Pengujian belum mengukur waktu GPU
secara terpisah atau performa ponsel fisik.

## 27 Desember · Halte, pendopo dan latihan jarak

Di Halte Cakrawala, kedua arah perjalanan sekarang memakai atap limasan,
peta rute dan bangku kayu. Menjelang tikungan, empat papan nama ruas
mengarah ke jalur berikutnya. Pendopo menjadi lokasi foto di pelataran
sebelah dalam lintasan. Perubahan ini mempertahankan fisika, rute angkot
dan bobot jaringan saraf.

Saat menguji kamera Kejar pada malam hujan, satu lap lokal di Chrome
selesai bersih. Area WebGL 726 × 460 piksel. Dari 2.477 interval, persentil
ke-95 sebesar 16,9 ms dan interval terpanjang 17,4 ms. Jalankan
`python tests/ukur_lap.py --kamera Kejar --kondisi malam --profil`.
Satu lap tidak cukup untuk menyimpulkan performa jangka panjang atau
kelancaran di ponsel.

Pada latihan Jaga Jarak, percobaan tanpa masukan pemain berlangsung
1,2 detik di dalam rentang. Percobaan dengan input Rem terjadwal dalam
uji Chrome mencapai 3,0 detik. Keduanya memakai kondisi awal yang sama.
Ini contoh untuk memeriksa grafik. Hasil pemain dapat berbeda. AI lokal
memilih latihan dari daftar terbatas berdasarkan pengamatan di akhir
rentang terbaik.

## 22 Desember · Kelancaran lap di Chrome

Seri acak 211226 pada d4d674b selesai dalam dua sesi, 55 lap lalu 5 lap.
Seluruh 30 pasangan finis bersih. Dari 148.038 interval, 10 melebihi 50 ms,
semuanya pada Kabin malam basah grafis penuh. Maksimum 66,5 ms. Median selisih
FPS Tiga Gaya dikurangi Cakrawala tetap 0,0. Pada dua lap itu, callback terpanjang
yang bertepatan dengan interval puncak masing-masing 47,1 dan 29,6 ms.

Pengulangan Kabin malam dengan urutan dibalik mencatat 14 interval di atas
50 ms pada grafis penuh dan 5 pada grafis ringan. Spion tidak aktif dalam
mode ringan, sehingga jeda juga bisa terjadi tanpa spion. Beban sistem dapat
berubah antarsesi. Pengukuran Chrome tanpa jendela ini tidak mewakili ponsel.

Untuk membuat laporan interaktif dari seri baru, pilih nama keluaran yang belum ada.

```bash
python tests/banding_lap.py Temp/seri-baru --profil --seed 211226
python tests/laporan_lap.py Temp/seri-baru Builds/Kelancaran-baru.html
python tests/uji_laporan_lap.py
```

Laporan hanya memasangkan hasil dengan kamera, cahaya, mode dan ukuran gambar
yang sama. Gunakan filter **Jeda** untuk melihat pasangan dengan interval di atas
50 ms. Buka pasangan untuk membandingkan P95 dengan kerja pada awal interval
terlama. Laporan bisa dibuka tanpa server dan tidak memuat lokasi proyek.

## 22 Desember · Speedometer Kota

Kabin Unity menampilkan laju pemain menggunakan tiga digit tujuh ruas.
Kamera membaca SpeedKmh dan mengubah ruas yang berbeda. Tidak ada perubahan
pada fisika. Kompilasi statis lulus untuk dua jalur input. Pemeriksaan visual
dari kursi pengemudi dan uji Play Mode masih menunggu impor Unity berhasil.

Alat uji memilih scene berdasarkan jenis dan nama berkas. Jika ada beberapa
scene untuk jenis yang dipilih, gunakan `-jnSceneFile`. Periksa nama scene di log
sebelum memakai hasil pengukuran. PilihanScene.cs hanya masuk ZIP Uji.

## 22 Desember · Mode foto motor

Pada [contoh validasi](docs/motor.html#filter), klik **Sebelum jatuh** lalu
**Mode foto** di atas pemutar. Di detik 33,4 penjaga mengubah rem dari 7% ke 13%.
Laju pada gambar adalah laju saat keputusan dibuat, sebelum pedal diterapkan.
Kamera foto berputar mengelilingi motor dan menyembunyikan sinar sensor. Ekspor
PNG merender ulang adegan di browser, tersedia dengan atau tanpa telemetri.
Pengujian sentuh di Chrome mencakup pembatalan dan pengulangan gestur.

## 22 Desember · Kamera Detail motor

Lab Motor memiliki ban membulat, cakram dan kaliper terpisah, jok bertingkat,
knalpot, helm dan lampu rem sesuai perintah pedal. Kamera Detail mengikuti kemiringan.
Model motor pada arena mobil tetap sederhana. Jalankan
`python tests/ukur_motor.py --simpan Temp/audit-motor-baru` untuk membandingkan
gambar saat mengerem, membuka gas dan memundurkan waktu. Gunakan folder baru.
Hitungan piksel bergantung pada browser dan kartu grafis.

## 22 Desember · Dua keputusan rem

[Contoh validasi](docs/motor.html#filter) memperlihatkan motor yang selamat
setelah penjaga memperhitungkan riwayat laju, jarak dan pedal. Pada
[contoh uji](docs/motor.html#regresi) justru penjaga tanpa filter yang berhasil.
Kedua contoh memakai klon jalur aman yang sama. Grafik membandingkan pengukuran
dengan laju simulasi. Setelah pedal berbeda, posisi dan bacaan bisa ikut berbeda
meskipun angka acak yang ditambahkan tetap sama.

Dalam 30.000 pasangan lap sintetis, penjaga dua sigma jatuh delapan kali dan
filter sekali. Ada satu regresi. Lihat README untuk rincian per tingkat derau.
Replay lama uji ke-50 tetap tersedia. Uji Unity kembali terhenti saat kompilasi
karena kebijakan Windows memblokir NiceIO.dll.

## 21 Desember · Garasi dan kontrol sentuh

[Garasi 3D](docs/balap.html#garasi) mengizinkan inspeksi kupe sebelum start.
Roda memiliki delapan palang, cakram dan kaliper yang mengikuti kemudi.
Detail roda disederhanakan saat grafis ringan dan untuk kamera jauh di luar
Mode foto. Delapan lap Kejar dan Drone pada senja dan malam dengan roda lama
dan baru mencatat 60 FPS di Chrome tanpa jendela. Ini pengamatan lokal.

Pratinjau hujan memakai koordinat lokal permukaan mobil untuk tetes air dan
tidak memengaruhi daya cengkeram saat start. Kamera dan kondisi balap
dipulihkan saat menutup Garasi. Cahaya siang, senja atau malam tetap dipilih.
Pemeriksaan gestur menggunakan Chromium dengan profil baru, termasuk dua
titik sentuh, pelepasan di luar tombol, pembatalan dan jeda. Perangkat fisik
belum diuji.

## 21 Desember · Persiapan pengukuran Unity

Opsi `-jnTrace` pada uji Play Mode mencatat posisi dan perintah rival pada
setiap keputusan. Python menggunakan fungsi dinamika yang sama dengan
simulator latihan untuk membandingkan satu langkah dari posisi awal tersebut.
Laporan HTML menampilkan lokasi selisih posisi, arah dan laju di sirkuit.
Pilih titik di peta untuk memeriksa perintah dan posisi akhir.

Lihat [cara membuat laporan](tools/unity/README.md). Pengujian grafik memakai
contoh sintetis. Belum ada pengukuran Play Mode. Pengujian ulang simulator
sebelum dan setelah pemisahan fungsi dinamika memberikan hasil identik untuk
64 otak pada empat konfigurasi, termasuk aspal basah dan derau sensor.

## 21 Desember · Peta keputusan AI

Di [Arus rapat](docs/balap.html#lalu-lintas), bandingkan lap tanpa bantuan
dan lap dengan prediksi. Setelah lap kedua, pilih **Bedah keputusan AI**.
Titik putih mengikuti posisi replay dari satu detik sebelum keputusan
hingga waktu risiko. Jika lap berakhir lebih awal, panel tidak menghitung
selisih posisi pada dua waktu yang berbeda.

Panel kendaraan terdekat sekarang memeriksa perubahan sebelum menulis teks.
Pada satu lap Kabin malam per skenario, MutationObserver menghitung 21.012
perubahan menjadi 1.857 di Tiga Gaya dan 21.300 menjadi 1.810 di Cakrawala.
Waktu dan isi panel akhir cocok. Belum ada perbaikan konsisten pada durasi
callback. Uji Chrome mengulang waktu replay yang sama dan memeriksa bahwa
panel tidak ditulis ulang.

## 21 Desember · Roda dan lampu rem di Unity

Pada scene Kota, mobil pemain memakai empat pelek delapan palang dari satu
mesh yang dibuat oleh builder. Tiga lampu rem membaca torsi roda sehingga
gas mundur dan pengereman dapat dibedakan. Fisika kendaraan tetap sama.
Bangun ulang scene untuk melihat perubahan. Kedua jalur input lulus kompilasi
statis. Bentuk, pencahayaan, rotasi dan respons rem masih perlu diuji di Play Mode.
Lihat [panduan pengujian](tools/unity/README.md).

## 21 Desember · Kupe dan Tiga Gaya

![Kupe di depan bengkel](docs/kupe-cakrawala.png)

Atap mobil pemain kini melengkung dan kedua garis cat mengikuti panel bodi.
Di [Tiga Gaya](docs/balap.html#tiga-gaya), angkot dan sedan memakai tiga profil
berbasis aturan. Target jeda saat mengikuti kendaraan lain adalah 1,45 detik
untuk Santai, 0,95 untuk Agresif, dan 1,85 untuk Hati-hati. Jeda aktual dapat
berbeda saat mengerem. Batas tikungan dan polisi tidur tetap berlaku.

Jalankan `node tools/turnamen/uji_gaya.cjs Temp/gaya-baru.json` dengan nama
keluaran baru. Seed 3100520001–3100520100 diuji pada jalan kering, basah, dan
hujan yang berubah selama lap. Demo seed nol dihitung terpisah. Dengan prediksi
rem dan pemeriksaan batas lintasan, semua 300 pasang lap uji finis. Jumlah langkah
dengan koreksi setir berbeda pada 292 pasangan, jumlah langkah dengan intervensi
rem berbeda pada 52 pasangan. Ini perbandingan pada simulator yang sama dan
belum menunjukkan keunggulan keselamatan salah satu susunan.

### Pengukuran lap berpasangan

Jalankan dari akar repo dengan Chrome atau Edge lokal. Satu seri berisi 30 pasangan
lap pada lima kamera, siang dan senja kering serta malam basah, masing-masing
dengan grafis biasa dan ringan. Untuk mencoba satu bagian dulu, tambahkan
`--kamera Kejar --kondisi senja`. Jalankan ulang dengan folder yang sama untuk
melanjutkan. Gunakan folder baru bila mengubah sumber atau urutan.

```bash
python tests/banding_lap.py Temp/lap-a
python tests/banding_lap.py Temp/lap-b --balik
```

Urutan Cakrawala dan Tiga Gaya bergantian di setiap pasangan. Opsi `--balik`
membalik urutan itu. Alat membaca rata-rata FPS yang ditampilkan di ringkasan
lap dan menghitung median selisih berpasangan. Periksa juga interval di atas
50 ms di JSON karena rata-rata bisa menyamarkan jeda singkat.

Pada seri awal di Chrome tanpa jendela, 60 lap finis bersih. Rata-rata per
lap berkisar 53,2–60,0 FPS dengan median selisih 0,0 FPS. Audit lalu lintas
berjalan bersamaan selama sebagian pengukuran. Hasil ini belum mengukur
pengalaman bermain di layar laptop atau ponsel. Audit terpisah melalui
`uji_arus.cjs` menghasilkan 100 blok yang cocok dengan arsip.
Seri kedua dengan urutan terbalik juga mencatat 60 finis bersih, rentang
56,8–60,0 FPS dan median selisih 0,0 FPS.

### Meninjau jeda dari rekaman

Setelah finis, buka **Kelancaran**. Jika ada interval antarframe di atas
50 ms, tombol **Tinjau jeda** membuka posisi terakhir sebelum interval
terpanjang, dibulatkan ke bawah ke sepersepuluh detik. Rekaman memperlihatkan
keadaan simulasi tanpa mengulang gangguan browser. Jeda permainan dan hitung
mundur tidak masuk pengukuran. Di keluaran `ukur_lap.py`, kolom `jeda` berisi
`ms` dan `detik`, atau `null` jika tidak melewati ambang.

Pada seri ketiga, semua 60 lap finis bersih. Sebanyak 20 lap terakhir punya
interval di atas ambang, dengan maksimum 283,6 ms. Posisi tersebar di berbagai
bagian lap. Kamera Atas dan Sirkuit diuji terakhir sehingga efek urutan dan
beban komputer belum bisa dipisahkan dari efek kamera.

### Memisahkan waktu fungsi dari interval browser

```bash
python tests/banding_lap.py Temp/profil-baru --profil --seed 211226
python tests/ukur_lap.py --profil --tiga-gaya --kamera Kabin --kondisi malam
```

Seed mengacak urutan pasangan kamera, kondisi dan mode grafis tanpa mengubah
lalu lintas. Profil hanya disisipkan oleh server pengujian lokal. Gunakan
folder baru jika mengubah seed, versi kode, urutan atau opsi profil.

Nilai `p95` dalam milidetik menunjukkan batas waktu yang tidak dilampaui oleh
95% sampel. `callback` mencakup pembaruan simulasi dan tampilan pada satu
panggilan browser. Nilai `webgl` hanya mengukur waktu fungsi pengiriman
perintah gambar di JavaScript. GPU bisa tetap bekerja setelah fungsi selesai.
Kolom `terlama` memasangkan interval terpanjang dengan kerja pada awal
interval tersebut. `callbackDiAtas50` menghitung interval di atas 50 ms yang
juga memiliki waktu callback di atas 50 ms.

Di Chrome tanpa jendela, urutan acak 211226 menghasilkan 60 lap bersih dan
148.140 interval, maksimum 18,4 ms. Jeda seri sebelumnya belum terulang.
Hasil ini belum cukup untuk menyimpulkan penyebabnya atau menjamin FPS pada
perangkat lain.

## 21 Desember 2026 · Langit dan jalur hijau Cakrawala

| Sebelum | Sesudah |
| --- | --- |
| ![Senja awal](docs/awan-awal.png) | ![Senja dengan dua lapisan awan](docs/awan-senja.png) |

Cuplikan dari kamera Kejar pada detik ke-14. Di Tantang AI, dua lapisan awan
bergerak mengikuti waktu simulasi. Buka Mode foto, geser waktu ke depan lalu
kembali untuk melihat awan pada posisi yang sama. Replay motor dan Lab Evolusi
tetap memakai langit statis. Rumpun pandan di dekat kelapa dan debu di bahu
jalan hanya memengaruhi tampilan. Batas jalan dan grip tidak berubah.

## 21 Desember 2026 · Panel instrumen WebGL

![Kamera Kabin saat hujan malam](docs/kabin-digital.png)

Tekan V sampai kamera Kabin aktif. Angka di tengah dasbor mengikuti laju
dalam km/j dari data yang sama dengan indikator di layar, termasuk saat
meninjau replay. Jarum kiri dari sudut pengemudi menunjukkan gas dan jarum
kanan menunjukkan laju. Pada kamera Kejar, perhatikan sirip di bawah bumper
belakang dan lampu di sayap. Angka pengukuran geometri 20 Desember di bawah
berlaku untuk versi sebelum perubahan ini.

## 21 Desember 2026 · Scene Kota Unity

Buat ulang scene Kota dari sumber terbaru. Tekan V untuk beralih antara kamera
kejar dan kabin pemain. Setir kanan mengikuti input kemudi. Kaca memakai material
transparan dengan pantulan lingkungan. Tekan C untuk membandingkan warna cahaya,
kekuatan bayangan dan kilap aspal. Bayangan lembut bergantung pada pengaturan URP.

Kompilasi statis kedua jalur input lulus. Impor ulang URP kosong pada 21 Desember
keluar dengan kode 1 setelah pemblokiran Burst dan gangguan IL Post Processor.
Kamera, jarak pandang, pantulan serta respons cahaya masih perlu diperiksa di Play Mode.

## 20 Desember 2026 · Distrik Cakrawala

Demo WebGL lokal dapat dibuka dari [Cakrawala](docs/balap.html#cakrawala).
Pilih **Mulai balap** untuk mengikuti AI di tengah angkot dan sedan.
Setelah finis, buka **Mode foto** lalu **Momen pelatih**. Waktu yang dipilih
berasal dari evaluasi kendali lap. Sudut dan jarak bisa diubah sebelum menyimpan PNG.

- [Bandingkan siang dan senja](docs/index.html#cakrawala) dengan gambar sebelum pembaruan.
- [Lihat sumber tekstur](ASET.md) untuk aspal dan dinding yang disertakan secara offline.
- **Hujan** dan **Malam** menampilkan pantulan lampu pada aspal. Arah pantulan mengikuti
  kamera, termasuk spion. Grafis ringan melewati efek tambahan dan kamera spion.
- Tiga cuplikan pada detik 3, 14 dan 26 diperiksa dari Kejar dan Kabin. Marka dan
  tepi trotoar masih terlihat. Angkot di kejauhan tetap kecil. Ini penilaian visual
  dari cuplikan desktop, belum ada uji pengemudi di layar ponsel.

## Pemeriksaan gambar

Renderer melewati kelompok segitiga kota di luar bidang pandang kamera.
Mode pembanding menggambar semua kelompok pada rekaman dan konteks WebGL yang sama.
Di Chrome, seluruh 240 pasangan gambar cocok pada enam waktu replay di lima kamera,
empat kondisi (kering, senja, basah, hujan malam) dan dua tingkat grafis.
Cuplikan ini tidak mencakup semua posisi sepanjang lintasan.

Rata-rata per frame pada jalan kering, grafis standar, ukuran jendela 1100 × 870.
Jumlah pada Kabin mencakup spion.

| Kamera | Segitiga penuh | Setelah pemangkasan | Panggilan gambar penuh → setelah |
| --- | ---: | ---: | ---: |
| Kejar | 134.627 | 55.010 | 26 → 43 |
| Atas | 134.627 | 32.653 | 26 → 43 |
| Sirkuit | 134.627 | 128.329 | 26 → 28 |
| Kabin | 259.399 | 99.556 | 44 → 77 |
| Drone | 134.627 | 59.119 | 26 → 43 |

Panggilan gambar bertambah. Biaya tiap panggilan bergantung perangkat, jadi
pengurangan segitiga saja belum membuktikan FPS lebih tinggi.

Untuk mengulang dari akar proyek, jalankan perintah berikut untuk tiap kondisi
dengan dan tanpa opsi `--ringan`. Pilihan kondisi ada di `--help`.

```powershell
python tests/ukur_kota.py --kondisi malam
python tests/ukur_kota.py --kondisi malam --ringan
```

## Kelancaran lap

Buka **Kelancaran** sesudah finis. FPS rata-rata dihitung dari banyaknya interval
dibagi total durasi aktif. Persentil 95 menunjukkan batas durasi untuk 95% interval
terpendek. Waktu sebelum start, jeda dan replay tidak ikut dihitung.
Ulangi dengan demo AI dan kamera tetap agar dua lap mudah dibandingkan.

```powershell
python tests/ukur_lap.py --kondisi malam --kamera Kabin
python tests/ukur_lap.py --kondisi malam --kamera Kabin --ringan
```

Alat ini menjalankan Chrome atau Edge dalam profil sementara dan menyajikan hanya
halaman uji dan aset yang diperlukan lewat alamat loopback. Waktu mengikuti browser
asli. Hasil headless bisa berbeda dari pengalaman saat bermain di layar.

### Pengukuran lokal malam 20 Desember

Satu seri lengkap di Chrome headless. Jendela 1100 × 870 dengan area render
726 × 460 pada grafis standar dan 545 × 345 pada grafis ringan. Tes Python
berjalan di latar belakang. Seluruh lap di tabel finis bersih.

| Kondisi | Kamera | Waktu simulasi | FPS standar / ringan | Interval di atas 50 ms standar / ringan |
| --- | --- | ---: | ---: | ---: |
| Senja | Kejar | 41,3 s | 59,5 / 59,9 | 4 / 0 |
| Senja | Kabin | 41,3 s | 59,5 / 60,0 | 2 / 0 |
| Hujan malam | Kejar | 41,4 s | 59,6 / 59,7 | 2 / 1 |
| Hujan malam | Kabin | 41,4 s | 59,8 / 59,9 | 2 / 1 |

Seri kedua membalik urutan grafis (ringan lebih dahulu). Seluruh 16 lap dari
kedua seri finis bersih, dengan waktu simulasi yang sama untuk setiap kondisi.
Rata-rata setiap lap berada di rentang 59,0–60,0 FPS. Pada senja dari Kabin,
urutan hasil berubah dari 59,5 / 60,0 menjadi 59,7 / 59,0 FPS (standar / ringan).
Selama pengulangan, beban tes lain di latar belakang juga berubah.

Persentil 95 berada pada 16,8–16,9 ms. Variasi kecil antarlap ini belum
cukup untuk menyatakan satu pengaturan selalu lebih cepat. Pengukuran menghitung
interval callback animasi browser. Waktu komputasi GPU dan jumlah frame yang
benar-benar tampil pada monitor tidak terukur oleh alat ini.

## Unity

Kompilasi statis berhasil untuk dua jalur input. Impor proyek URP kosong juga
gagal sebelum scene game dibuat. Windows memblokir komponen toolchain.
[Laporan reproduksi](tools/unity/LAPORAN_IMPOR.md) tersimpan lokal.
Play Mode, kesesuaian fisika dan build Windows masih perlu diuji. Paket Unity
berisi sumber. Tidak ada perubahan perlindungan Windows.

Lihat [arah pengembangan](ROADMAP.md) untuk urutan pekerjaan berikutnya.

## Verifikasi distribusi malam 20 Desember

- 87 tes Python dan 42 tes Node lulus. Seluruh lima tes khusus rilis web
  juga diulang setelah panduan ZIP diperbarui.
- 11 skenario browser lulus pada sumber dan 11 pada ZIP. Halaman portofolio
  diuji terpisah pada sumber. Cakupan termasuk pengaturan ulang statistik,
  jeda sintetis 60 detik, ekspor foto, layar 390 piksel dan peta tanpa WebGL.
- Seluruh 18 berkas ZIP cocok dengan keluaran alat pengemasan. Paket offline
  menyembunyikan kontrol Ollama. Server lokal mengaktifkannya di halaman balap.
  Respons model Ollama tidak diuji ulang dalam pemeriksaan ini.

Untuk bermain lokal, jalankan `Mulai Jalanan Nusantara.cmd` lalu buka
[Distrik Cakrawala](http://localhost:8765/balap.html#cakrawala). Untuk bermain
offline, ekstrak `Builds/Jalanan-Nusantara-Web.zip` lalu buka `index.html`
di browser. Tambahkan `#cakrawala` di akhir alamat setelah membuka berkas.

## 22 Desember 2026 · Kabin di Garasi

Garasi memakai model kabin setir kanan yang juga dipakai saat balapan.
Lantai dan panel pintu kini menutup celah di ruang kaki. Hujan di Garasi
bergerak pada lapisan 2D dan berhenti ketika pengguna keluar. Efek ini
masih pendekatan layar. Sudut penyeka belum mengikuti geometri kaca 3D.

Chrome menguji sumber dan ZIP offline, termasuk ekspor, Esc, mulai balap,
kontrol sentuh pada enam ukuran layar, Lab Evolusi dan pemulihan peta tanpa
WebGL. Audit kota untuk empat kondisi dalam dua tingkat grafis cocok dengan
jalur pembanding pada kelima kamera. Uji motor, 96 tes Python dan 44 tes Node
lulus. Emulasi belum membuktikan kenyamanan di ponsel fisik.

Galeri lokal tersedia di `Builds/Galeri-Garasi/index.html`. Ekspor memakai
pengurangan gerakan agar penyeka diam. Sembilan PNG dari sumber dan ZIP
identik. Pada foto kabin basah ada selisih satu tingkat warna di satu piksel
saat malam, dua belas saat senja dan sembilan saat siang. Penyebabnya belum
dipastikan. Skrip dan CSS cocok setelah normalisasi akhir baris.

## 22 Desember 2026 · Pantulan kota pada kupe

Garasi merekam lingkungan dari pusat mobil ke enam sisi tekstur kubus.
Pada percobaan pertama kaca terlalu gelap. Mengganti format salinan dari
RGBA ke RGB sesuai kanvas tanpa alfa membuat refleksi terlihat. Saat senja
terlihat siluet pohon dan gedung di kaca samping. Saat malam, lampu gedung
tampak di kap. Pantulan ini memakai satu titik pandang untuk seluruh bodi,
sehingga posisi objek dekat hanya perkiraan.

Chrome memeriksa jumlah salinan saat mengganti cuaca dan cahaya serta
saat memutar kamera, pada sumber dan ZIP. Mode ringan dan kamera kabin
melewati efek ini. Audit kamera kota, replay motor, gestur sentuh, tes
Python dan Node lulus. Biaya awal perekaman di HP fisik belum diukur.

Untuk membandingkan dua versi, ekspor masing-masing dengan opsi
`tests/uji_sentuh.py --foto` ke folder terpisah. Contoh lokal berikut
menghasilkan HTML mandiri. Pilih nama baru jika berkas sudah ada.

```bash
python tools/banding_garasi.py Builds/Galeri-Garasi Builds/Pantulan-Cakrawala Builds/Pantulan-Cakrawala.html
```

## 22 Desember 2026 · Hujan malam di Cakrawala

Di [Garasi malam](docs/balap.html#garasi-malam), perhatikan bayangan jendela
di tanah ketika kamera bergerak. Kamera kedua melihat kota dari bawah jalan.
Tingkat pantulan berubah mengikuti sudut pandang, alur ban dan pola permukaan.
Pantulan ini juga aktif saat balap dari Kejar dan Kabin dengan grafis penuh,
serta saat mengambil foto. Spion tetap memakai jalur sederhana. Lampu ruko,
halte dan gerobak memakai peta warna yang dibuat saat memuat kota. Efek
ini belum memperhitungkan dinding yang menghalangi cahaya.

Di [Kabin](docs/balap.html#kabin-malam), dua bilah mengikuti bidang kaca
ketika kamera menoleh. Tetes dalam jangkauan bilah muncul kembali mengikuti
waktu sejak sapuan terakhir. Proyeksi memakai bidang datar. Bilah luar
pada model Garasi masih diam pada posisi parkir.

### Dua seri pengukuran malam

Jalankan `python tests/banding_lap.py FOLDER --profil --seed 211226 --kondisi malam`
di setiap versi. Untuk versi awal gunakan sumber game `19b1cb1` dan pengukur
`36c9675`. Kedua seri memakai pengukur yang sama. Pengukur lama menemukan
dua pemanggilan gambarHujan setelah animasi Garasi ditambahkan dan gagal
memasang profil. Alat baru hanya memasang profil pada pemanggilan balapan.

Seri awal dan akhir masing-masing menyelesaikan 20 lap di Chrome lokal,
dengan lima kamera, grafis penuh dan ringan, Cakrawala dan Tiga Gaya.
Semua lap finis bersih. Perbandingan memeriksa resolusi, status spion dan
waktu simulasi per pasangan. Angka di bawah berasal dari jam nyata browser.

| Ukuran | Awal | Dengan pantulan dan lampu baru |
| --- | ---: | ---: |
| Rentang FPS rata-rata per lap | 59,5–60,0 | 59,7–60,0 |
| Jumlah interval di atas 50 ms | 11 | 6 |
| Interval terpanjang | 233,3 ms | 183,3 ms |

P95 waktu pemanggilan WebGL naik pada keempat lap grafis penuh yang
memakai pantulan jalan. Median perubahan pada Kejar +0,65 ms dan pada
Kabin +0,70 ms. Pengukuran ini mencakup pemanggilan JavaScript dan belum
mencakup semua pekerjaan GPU. Urutan pengujian kedua versi terpisah dan
jeda panjang masih muncul di kamera Atas yang tidak memakai pantulan.
Data ini belum cukup untuk menyatakan versi baru lebih lancar.

Laporan lokal di `Builds/Malam-Awal-19b1cb1.html`,
`Builds/Malam-Genangan-22.html` dan `Builds/Perbandingan-Hujan-22.csv`.
Gunakan `python tests/banding_versi.py FOLDER_A FOLDER_B KELUARAN.csv`
untuk mengulang perbandingan. Berkas hasil lokal tidak masuk Git.

### Pantulan aktif dan mati pada versi yang sama

Perintah `python tests/banding_genangan.py FOLDER_BARU --putaran 2`
mengubah salinan renderer di server uji lokal saja. Kedua kondisi memakai
grafis penuh. Spion aktif di Kabin, lalu lintas dan pencahayaan tetap sama
dalam tiap pasangan. Urutan aktif dan mati dibalik pada putaran kedua.

Pada 16 lap Chrome lokal dengan area gambar 726 × 460 piksel, masing-masing
lap tercatat 60,0 FPS tanpa interval di atas 50 ms. Nilai maksimum 18,7 ms.
Dalam empat pasangan per kamera, median perubahan P95 pemanggilan WebGL
ketika pantulan aktif adalah +0,15 ms pada Kejar dan +0,10 ms pada Kabin.
Biaya yang terukur di sini berbeda dari selisih dua versi di atas. Beban
laptop dapat berubah di antara seri. Belum ada hasil layar penuh atau HP fisik.

Audit pemangkasan geometri kota lulus untuk lima kamera, empat kondisi
dan kedua tingkat grafis. Pengujian lain yang lulus mencakup 100 tes
Python, 46 tes Node, replay motor, perbandingan di portofolio, uji browser
pada sumber dan ZIP serta simulasi sentuhan enam ukuran layar.
