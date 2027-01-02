# Melanjutkan Jalanan Nusantara

Pembaruan 30 Desember 2026. Baca AGENTS.md untuk aturan kerja, PROGRESS.md
untuk hasil eksperimen dan ROADMAP.md untuk arah produk. Periksa `git status -sb`
dan `git log -8 --oneline` sebelum mengubah kode. Pertahankan perubahan lokal.
Gunakan instruksi pemilik yang berlaku di sesi aktif untuk izin akses dan publikasi.

## Mulai di sini · 2 Januari 2027

**G542 di Jelajah**. Buka Builds/G542/G82.blend untuk inspeksi.
Untuk regenerasi jalankan tools/blender/optik_g82.py dari G525 dengan
folder keluaran baru. Detail perintah di tools/blender/README.md.
Gril diperdalam, bukaan udara diperbesar, sudut bumper dan splitter
dibentuk ulang. Cat hijau web lebih dingin. Cek pantulan pelek dan
alur ban di kamera dekat. Prioritas selanjutnya sambungan bahu belakang
ke lampu serta pantulan kap di jalan. Gunakan gambar uji secara internal.

**Arsip G541**. Sumber lama Builds/G541/G82.blend dan
tools/blender/optik_g82.py yang dijalankan di atas G525. Model web
docs/kupe-jelajah.js identik dengan Builds/kupe541.js dan kupe540.js.
Pakai G541 untuk studio karena G540 memiliki kesalahan resolusi render.
Lihat tools/blender/README.md. Sesi Blender interaktif tidak diubah.

Perubahan meliputi gril dua lapis, lensa, lampu rem tengah, detail spion,
garis ambang kaca, panel belakang, knalpot berongga dan model ringan.
Web540J2 dan Web540K memuat 49 dan 4 tampilan dari Web540.zip.
Setelah timeout Chrome, uji diselingi jeda untuk memproses tugas browser.
Jangan tampilkan gambar percobaan tanpa permintaan pemilik.
Periksa transisi panel di ujung luar lampu belakang serta pantulan kap
dan sepatbor. Performa ponsel fisik belum diuji.

**G525 di Jelajah**. Model Blender kini dipakai di kota.html melalui
kupe-jelajah.js, termasuk roda, kaliper, gril, kedua pelat dan rem.
Model prosedural tetap untuk jalur cadangan dan arena. Lihat perintah
reproduksi di tools/blender/README.md. Web525.zip lulus di Chrome lokal
dengan 49 tampilan Web525J2 dan 4 sudut Web525K. Gambar untuk evaluasi
internal. Lampu, garis panel, spion dan pantulan masih perlu ditingkatkan.
Belum ada bukti kesetaraan dengan foto atau hasil di ponsel fisik.

Menu → Perjalanan tersimpan memakai satu slot lokal per penyimpanan
browser. Simpan manual menimpa slot. Muat mengembalikan posisi, lalu
lintas, rute dengan singgah, titipan, minuman, waktu, cuaca dan kamera.
Kendaraan mulai diam. Tes Chrome mengulang titipan sampai terkirim
setelah simpan, reset dan muat. Tes Node memeriksa penolakan data rusak.

## Riwayat · 2 Januari 2027

**G523, uji internal**. Pemilik meminta agar gambar percobaan tidak
ditampilkan sampai model mendekati acuan. Periksa secara internal.
MCP membaca sumber MCP520. Blender latar menjalankan panel_g82.py.
Rangka quad Catmull-Clark baru untuk kulit utama, ambang kaca, sambungan
kap dan pintu. Lebar kulit 1,887 m, puncak atap z 1,393 m dan jarak
sumbu 2,857 m setelah pembulatan. Sumber lokal Builds/G82-ukuran.jpg.
Selanjutnya perhalus rumah lampu, spion, pertemuan kaca dan sepatbor
serta pantulan. Evaluasi garis luar terhadap acuan sebelum ekspor web.
Versi web belum menggunakan revisi studio. Fisika tetap.

## Riwayat · 30 Desember 2026

**MCP520**. Versi studio terkini ada di Builds/MCP520/M4-520.blend.
Buka Bandingkan.html di folder tersebut untuk foto atau versi MCP519
dan Selisih.html untuk menumpuk gambar depan. Kamera di frame 1–3.
Jalankan Buka-MCP.cmd hanya jika belum ada server Blender di port 9876.
Reproduksi dari G82-MCP.blend dengan tools/blender/profil_520.py.
Posisi roda depan, kaliper, lengkung sepatbor, sudut bumper, proyektor
dan kamera depan disesuaikan untuk foto. Posisi roda khusus studio,
jangan salin ke fisika. Model web tetap versi sebelum revisi studio.
Periksa berikutnya lipatan bumper, proporsi spion dan pantulan kaca.

**M4 MCP519**. Blender 4.5.18 terhubung melalui MCP for Blender 2.0.0
di 127.0.0.1 port 9876. Server stdio Codex bernama blender didaftarkan
dengan uvx dan telemetri nonaktif. Add-on blender_mcp dijalankan dengan
--addons untuk sesi khusus. Buka Builds/MCP519/G82-MCP.blend dengan
Builds/MCP519/Buka-MCP.cmd jika belum ada sesi. Pastikan nama berkas
aktif sebelum menyunting. Jangan menyalakan dua server pada port sama.

Lihat Builds/MCP519/Bandingkan.html dan Selisih.html (penggeser foto).
Final.png adalah tampak depan terbaru. Depan.png versi awal. Kamera
ada di frame 1, 2 dan 3. Perubahan khusus studio termasuk sudut dan
posisi roda. Jangan pakai posisi itu untuk fisika. Selisih roda depan
terhadap foto masih terlihat. Bentuk bumper dan kaca perlu diperdalam.
Skrip reproduksi studio_mcp.py memakai Foto518/Studio.blend.
Jangan publikasikan foto acuan. Model web belum berubah.

**Studio foto M4**. Buka Builds/Foto518/Bandingkan.html untuk acuan
dan render depan, belakang, samping, atau Builds/Foto518/Studio.blend.
Centang perbandingan untuk melihat Foto513 dari depan atau belakang.
Foto518 memperbarui bingkai gril, dudukan emblem, sudut bumper dan
pantulan kaca. Tampak samping hanya tersedia di versi baru.
Foto513 mengubah geometri
pelek bercabang, bahu bumper, bingkai lampu depan, kaca optik, posisi
pelat belakang, rumah lampu dan serat merah. Kaliper tetap terpisah.
Hasil lokal Blender Cycles, melalui bpy. MCP belum tersambung.
Skrip tools/blender/foto_g82.py mengolah salinan M4-494.blend.
Perubahan studio belum mengubah kota.html. Jangan menerbitkan foto
acuan. Berikutnya periksa sudut samping, transisi bahu bumper dan
pantulan panel kaca sebelum integrasi ke Jelajah.

**M4 Jelajah di Blender**. Pemilik meminta pembentukan ulang bodi,
headlamp dan stoplamp langsung di Blender. Blender 4.5.18 berhasil
berjalan di latar. Buka Builds/M4-494.blend untuk eksterior lengkap
dan Builds/Profil494.blend untuk menyunting titik kontrol. Ikuti
tools/blender/README.md. Berkas lokal bisa dibuat ulang dari g82.py
dan ambil_kupe.py --jelajah. Jangan ubah blok BEGIN BLENDER G82 manual.
Game memakai profil dan jalur LED hasil ekspor Blender pada mesh
prosedural. Segitiga pratinjau bukan sumber ekspor ke web.

Versi M494 mengubah bahu, atap, sudut bumper, dua DRL per sisi dan
lampu belakang melengkung termasuk rem. Buka kota.html#m4 dan
kota.html?cat=kuning#m4. Bandingkan Builds/M494K/gril.png dan buritan.png
dengan M491K. Masih perlu memperhalus pertemuan bumper belakang dengan
sepatbor, kedalaman lensa dan sorotan kap. Belum fotorealistis.
Pertahankan fisika, posisi poros dan ekspor Studio lama.

### Riwayat sebelum Blender

**Jelajah M4 G82**. Buka `kota.html#m4` untuk hijau dari belakang
atau `kota.html?cat=kuning#m4` untuk kuning dari depan. Geser saat
diam untuk mengitari mobil. Tekan W untuk kembali berkendara.
Commit 9b47b46 memperbarui profil bodi. Lanjutan 257c525 dan a0671ef
memperinci gril, lampu, sambungan kap, pelek bercabang, kaliper dan
cakram. Pertahankan profil ini. Fisika dan ekspor Studio tetap sama.
Paket lokal Builds/M491.zip menyambungkan garis pintu sampai ambang
jendela dan meredam pantulan kaca dari depan di kualitas penuh dan hemat.
Bandingkan roda.png dan gril.png di Builds/M489K dan Builds/M491K
(opsi --kuning di tests/ukur_jelajah.py). Model prosedural masih tampak
bersudut. Berikutnya perhalus gagang pintu dan sorotan pernis kuning
di kap saat siang. FPS HP belum diukur.

### Riwayat sebelum perubahan profil M4

**M4 di Gang Batik**. Buka kota.html#m4 siang, geser horizontal saat
mobil diam di kamera Kejar. Gas, mundur, Escape atau klik ganda mengakhiri
orbit. Mesh utama memakai normal halus dan pantulan kubus 128 px per
sisi pada kualitas penuh. Saat berpindah, perbarui satu sisi per frame
kecuali lompatan posisi atau perubahan cuaca. Periksa FPS di perangkat
fisik. Peta pantulan berisi lingkungan statis. Mode hemat memakai jalur
analitis. Perbandingan lokal Builds/M483 dan Builds/M485. Profil bodi
tetap, belum memakai Blender atau MCP.

**M4 di Jelajah dan perajin batik**. Model asli dipertahankan. Lampu
posisi dan rem memakai seratM4, ujung knalpot berongga, dudukan pelat
dan pemanas kaca khusus kotaBebas. Cek batik.png dan remm4.png dari
Builds/G8281. Ekspor geometri Studio tetap memakai tampilan sebelumnya.
Tiga perajin menelusuri lingkaran pada gawangan dengan canting. Cek
canting.png dan cantinggerak.png. Berikutnya cek tampak tiga perempat,
pantulan pernis dan detail roda. Jangan ubah profil bodi tanpa arahan.

**Gang Batik**. Buka kota.html#batik menghadap barat dari Jl. Pahlawan,
terus lewat Jl. Kenanga ke Kampung Pisang. Tujuan 11 di peta. Ruas baru
sepanjang 50 m menggantikan menara pada blok antara Kenanga dan Pahlawan. Gawangan
memakai motif kawung prosedural pada koordinat lokal sebelum deformasi.
Cek batik, batiksiang, kawung dan kawungangin di tests/ukur_jelajah.py.
Belum ada interaksi pembelian kain.

**Jendela saji Gang Lampion**. Lima kios terbuka sekarang punya rak tiga
tingkat, barang berlabel dan pedagang yang menjangkau baki. Toko bertenda
tetap berkaca. Pedagang memakai mesh bersama dan tidak muncul pada mode
ringan. Cek `kusen.png` dan `kios1.png` sampai `kios4.png` dari
`tests/ukur_jelajah.py`. Pertahankan jarak rak dari ruko blok tetangga.
Anglo sate, panci bakso, dispenser es teh, botol dan mangkuk mengikuti
jenis kios. Pembeli di kedai kopi, sate dan es teh menunjuk barang dari
teras. Mereka hanya muncul dalam radius 18 m pada mode detail tanpa hemat.
Animasi bersifat dekoratif. Berikutnya cek transisi jarak dan ukur biaya
gambar warga sebelum menambah kerumunan.

**Fasad Gang Lampion**. Pantulan kasar lampion mengikuti arah kamera dan
riak saat malam basah dengan sebaran aktif. Lima tenda, umpak batu, pintu
berpanel, serat kayu serta stoples di meja kini ada di `docs/sirkuit.js`.
Bandingkan `kusen.png` untuk tampak dekat dan `lampion.png` untuk malam
dari `tests/ukur_jelajah.py`. Stoples memakai warna isi dan sorot tiruan.
Kedai di gang ini masih dekoratif. Pemesanan tetap di Kedai Melati.
Ukur biaya GPU pada perangkat fisik bila tersedia.

**Gang Lampion dan titik singgah**. Buka kota.html#lampion, berkendara
ke timur melintasi Pahlawan menuju Kedai Melati. Gang baru ada di tujuan
10. GPS memakai graf pertemuan jalan dan gang. Pilih tujuan, lalu buka M
lagi dan ketuk ruas kosong. Singgah menyimpan satu titik perantara, Ganti
mengganti tujuan sekaligus membatalkan titipan. Lewati menghapus titik
perantara. Garis putus-putus menunjukkan sisa rute setelah singgah.
Uji di tests/ukur_jelajah.py mencakup perjalanan titipan. Lanjutkan
dengan variasi material fasad dan pantulan lampion di jalan saat hujan.
Bagian di bawah ini arsip sesi sebelumnya.

**Pin jalan di Jelajah**. Tekan M atau Peta kota, ketuk jalan di luar nomor
tujuan, periksa pratinjau dan jarak, lalu tekan Mulai rute. Shift + klik
memilih jalan di bawah nomor. Kembali mempertahankan titipan buah.
Tombol tujuan bernomor tetap langsung mengaktifkan rute. Koordinat pin
diproyeksikan ke garis tengah jalan atau gang terdekat.

Termasuk kamera kabin tegak (60b1ab8) dan arus ke kisi di dua gang
(0a9f6fa). Sakelar Aliran selokan ada di Efek visual. Paket lokal
Builds/Pin61.zip dan tangkapan Pin61-390.png serta Pin61-844.png.
Uji 32 gambar dan titipan memakai Pin60, hanya CSS mendatar berubah
di Pin61. Sentuhan diuji melalui emulasi Chrome, belum HP fisik.
Jaga Jarak, Pendopo, motor dan Lab Evolusi lulus. Untuk berikutnya,
cek penanda di dekat persimpangan dan pertimbangkan rute dengan titik
singgah. Bagian berikut merupakan arsip sesi sebelumnya.

**Gelas kabin · a975729 dan 0a235ac**. Buka `kota.html#kedai` dan tekan E.
Pada 1,6 detik terakhir penjual menggeser minuman ke meja. Tekan E lagi
saat siap untuk menaruh gelas bertutup di dudukan sisi penumpang. Peralihan
dari meja ke kabin memakai dua animasi terpisah. Pesanan berikutnya
menggantikan gelas lama. Reset mengosongkannya. Gang Pisang dan Melati
mendapat kanstin, kisi drainase dan unit AC luar.

Paket lokal `Builds/Gelas55.zip`. Periksa serah.png, pesanan.png dan gelas.png
di Builds/Gelas55. Lulus tes Node kota, 30 cuplikan, tiga minuman,
pergantian kamera, reset, Pendopo, Jarak dua kali, motor, Lab Evolusi dan
lima kamera malam. Tombol dicoba di Chrome 390 × 844 dan 844 × 390.
Visibilitas gelas dicek di desktop. HP fisik belum diuji.

Berikutnya periksa keterlihatan gelas pada layar tegak dan tambahkan
aliran hujan menuju kisi drainase. Pertahankan bentuk BMW dan kendali.

### Pesanan Kedai Melati · 1f2e7c2 dan 1e55924

Buka `kota.html#kedai`
atau pilih nomor 9 di peta. Nomor 4 di Jl. Merdeka kini bernama Kopi Merdeka.
Saat berhenti gunakan E atau tombol layar untuk memesan dan mengambil kopi
tubruk, kopi susu atau teh manis. Gratis, empat detik simulasi. Uap mengikuti
cangkir pelanggan dan minuman siap ambil. Memesan sambil membawa buah
tidak membatalkan titipan. Memilih tujuan lain di peta tetap membatalkannya.

Paket `Builds/Kopi52.zip`, cuplikan `Builds/Kopi52/pesanan.png`. Lulus
Node kota, 28 cuplikan, ketiga pesanan, Pendopo, Jarak dua kali, motor,
Lab Evolusi dan lima kamera malam. Tombol dicoba di Chrome emulasi layar
390 × 844 dan 844 × 390. HP fisik belum diuji.

### Kedai Kopi · a069fb1 dan 4a6f78d

Buka `kota.html#kedai` untuk melihat
penjual mengangkat teko dan pelanggan minum dari dalam mobil. Ini animasi
berulang, belum ada transaksi. Untuk berangkat sepanjang gang gunakan #kabin.
Air mengalir di tepi kaca. Matikan hujan saat wiper bergerak dan tutup menu.
Bilah menyelesaikan siklus, berhenti di bawah dan sisa air memudar dalam
empat detik waktu simulasi. Tombol Air kaca & wiper menyembunyikan efek.

Paket `Builds/Kedai50.zip`, cuplikan di `Builds/Kedai50` termasuk kedai,
minum, reda dan parkir. Lulus uji Node perubahan cuaca dan 27 cuplikan.
Pendopo, Jarak dua kali, motor, Lab Evolusi dan lima kamera malam lulus
sebelum penambahan tautan #kedai. Tautan dan parkir wiper diperiksa di
Chrome desktop pada paket akhir. Sekitar 60 FPS selama empat detik diam
di #kedai, 991 × 511. HP fisik belum diukur.

### Hujan kabin · 328b35b dan 990f90f

Buka `kota.html#kabin` saat hujan
malam. Bandingkan Air kaca & wiper serta Cahaya kabin lewat menu efek.
Dua bilah berputar pada bidang kaca. Titik air pulih sesuai waktu sejak
sapuan terakhir. Siklus tetap 1,82 detik, tanpa simulasi aliran air penuh.
Gang Melati punya papan kedai, meter listrik, kabel, talang dan pipa.

Paket lokal `Builds/Wiper47.zip`. Di folder Wiper47 bandingkan kabinmalam,
wiperbawah, tanpawiper dan tanpalis. Lulus 23 cuplikan, Node kota, Pendopo,
Jarak dua kali, motor, Lab Evolusi dan lima kamera malam. Chrome desktop
991 × 511 sekitar 60 FPS selama empat detik di #kabin dengan gas dua detik
sampai 36 km/j, kedua efek aktif. Belum diukur pada HP fisik.

### Kabin jelajah · 4c4a462 dan 83910e7

Buka `kota.html#kabin` di Gang
Melati. V atau tombol kamera berganti Kejar → Kabin → Drone. M membuka
peta tujuan. Layar dalam mobil menampilkan minimap, nama jalan, gigi
dan laju atau sisa jarak. Kamera Kejar berubah jarak bertahap di mulut gang.
Bayangan kelapa dan pandan memakai pergeseran perkiraan di kanal hijau
peta bayangan matahari. Kanal merah untuk benda diam. PBR menambah
relief nat dan retakan, lumut serta respons permukaan plester basah.

Paket lokal `Builds/Kabin44.zip`. Lihat `Builds/Kabin44/kabinnavigasi.png`.
Lulus 20 cuplikan, navigasi kabin, pergantian kamera, Node kota, Pendopo,
Jarak dua kali, motor, Lab Evolusi dan lima kamera malam. Chrome desktop
991 × 511 sekitar 60 FPS selama empat detik dengan gas dua detik sampai
36 km/j di #kabin. Belum ada hasil HP fisik.

### Interior dan angin · 7022c46 dan 35fbf38

Buka `kota.html#melati`.
Sepuluh bukaan dengan rak, gorden, lampu meja atau buku terlihat dari
jalan. Rumah belum bisa dimasuki. Halaman berpagar ada di balik jemuran.
Tag vertex 50–58 menggerakkan kain dan 60–68 untuk kelapa dan pandan.
Mode ringan atau irit menghentikan angin. Bayangan statis tetap diam.
Kamera Kejar mendekat ketika berputar di gang agar tidak masuk ke dinding.

Paket `Builds/Angin42.zip`. Lihat etalase, etalasemalam, jemuran dan
hembusan di `Builds/Angin42`. Lulus 19 cuplikan termasuk Kabin khusus uji,
Node kota, Pendopo, Jarak dua kali, motor, Lab Evolusi dan lima kamera malam.
Chrome desktop 991 × 511 sekitar 60 FPS dalam empat detik di #melati
dengan gas dua detik hingga 36 km/j. HP fisik belum diukur.

### Gang Melati · 57eedc6 dan 06363ca

Buka `kota.html#melati` atau pilih
tujuan 8 di peta. Gang kedua menghubungkan Jl. Pahlawan dan Jl. Cendana
pada z=30. Data ruasGang mengatur navigasi, peta, batas jalan, bukaan
trotoar, aspal dan shader basah. Kedua gang punya dekorasi khusus.
Ada teras berkanopi, pot, jemuran dan dua warga baru. Bahu, kerah, tas,
sepatu dan lutut warga diperinci. Bayangan teras memakai gradasi statis.

Paket lokal `Builds/Melati39.zip`. Lihat `Builds/Melati39/melati.png`
dan `melatimalam.png`. Lulus tes Node kemudi dua arah dan rute antargang,
13 cuplikan jelajah, Pendopo siang dan malam, Jarak dua kali, motor,
Lab Evolusi dan lima kamera malam. Sampel Chrome desktop 991 × 511 sekitar
60 FPS selama empat detik saat diam di #melati. HP fisik belum diukur.

Balap tetap terpisah. Bila menambah ruas yang bersambung
langsung, perluas pencarian rute yang sekarang membandingkan satu jalan
pintas di antara akses jalan utama.

### Gerak warga · 20845af dan 3ec0b07
Pengayuh menoleh dan mengulurkan tangan kanan menjelang kedua putaran,
lalu kembali memegang setang. Warga melambat saat berbalik, melirik mobil
dan becak, serta mengayun kedua tangan saat kering. Saat hujan satu tangan
memegang payung. Lihat `Builds/Gerak36/isyarat.png` pada detik simulasi 5,5
dan paket `Builds/Gerak36.zip`. Angka FPS di bawah hanya untuk versi lama.
Lulus uji Node kota, 11 cuplikan WebGL, Pendopo siang dan malam, Jarak
dua kali, motor, Lab Evolusi dan lima kamera malam di Chrome desktop.

### Kampung Pisang · 2a1375e dan 6320a20
Jelajah bebas tetap utama. Teras, pot, warung berkanopi, balkon servis,
gardu dengan penjaga dan dua pejalan kaki sudah ada. Becak parkir tetap
menandai rumah titipan. Becak lain berkeliling dengan pengayuh dan roda
yang mengikuti jarak. Perilaku ini berbasis aturan. Jalur tertutup
berada di dalam gang, tanpa melintasi simpang. Jika dihalangi, becak
menunggu sampai lajur bebas. Belum ada manuver menyalip atau mencari rute lain.

Bandingkan gambar gang malam, siang dan rumah melalui `Builds/Banding35.html`
bersama folder Pisang33 dan Pisang35. Paket lokal `Builds/Pisang35.zip`.
Lulus uji kemudi, berhenti dan berangkat kembali, pengantaran buah, sepuluh
cuplikan jelajah, Pendopo, Jarak, motor, Lab Evolusi dan lima kamera malam.
Sampel empat detik di Chrome desktop 991 × 511, berhenti di #kampung,
sekitar 60 FPS pada kedua ZIP. Ponsel fisik belum diukur. Lihat ASET.md
untuk atribusi dan rincian roda.

### Arsip 29 Desember 2026

**Checkpoint perpindahan akun · main di 656a187.** GitHub Pages sudah
menyajikan kota.html, kota.js, sirkuit.js dan aset-kampung.js yang sama
dengan lokal. [Masuk gang](https://michaelalinskie11.github.io/jalanan-nusantara/kota.html?v=656a187#kampung)
atau [mulai titipan](https://michaelalinskie11.github.io/jalanan-nusantara/kota.html?v=656a187#titipan).
Lihat [hasil CI](https://github.com/michaelalinskie11/jalanan-nusantara/actions/runs/52532699929).
Periksa perubahan lokal dokumen sebelum mengedit. Jangan reset folder ini.

**Urutan kerja yang disarankan untuk sesi berikutnya**

1. Pertahankan jelajah bebas sebagai mode utama, bentuk BMW dan balap AI opsional.
   Bandingkan gang siang dan malam dari mobil. Lihat Builds/Pisang33/gangsiang.png
   dan gang.png. Teras masih berulang, dinding belakang ruko datar dan becak statis.
2. Buat gang terasa dihuni dengan variasi halaman, lampu teras dan aktivitas
   warga. Lanjutkan ke becak bergerak dengan jalur aman dan respons terhadap
   kendaraan. Jangan menyebutnya AI terlatih. Perluasan berikutnya bisa
   berupa gang kedua setelah memeriksa ruang bebas dan rute.
3. Di docs/kota.js, rute() saat ini khusus satu gang. Jika menambah ruas,
   perbarui diJalan, muat, peta, petunjuk dan uji rute sekaligus. Sesuaikan
   jarakJalan di shader, bukaan trotoar dan objek yang bisa menutup jalan.
4. Uji gabungan setelah integrasi. Jalankan node tests/uji_kota.cjs,
   python tools/rilis_web.py --out Builds/SesiBaru.zip lalu
   python tests/ukur_jelajah.py Builds/SesiBaru.zip Builds/SesiBaru.
   Pakai nama baru tiap sesi. Audit balap tidak mencakup jelajah.

Graphify lokal sudah terpasang. Peta PetaNiaga31 mendahului Kampung Pisang.
Jika perlu, buat ulang dengan python Temp/peta_kode.py PetaKampungBaru
setelah mengecualikan aset-kampung.js yang dihasilkan otomatis. Pertahankan
GRAPHIFY_BACKEND=none dan --code-only. Hindari layanan berbayar.

### Kampung Pisang dan titipan · 9d86bb3 dan 42f073c

Mulai di `kota.html#kampung` atau `kota.html#titipan`. Gang dua arah
sepanjang 50 m menyambung Melati dan Kenanga pada z = −28. Balai di
blok barat daya diganti dengan jalan ini. Balai di utara masih ada.
Di Pasar Barat, tekan E atau tombol antar saat berhenti, belok kiri ke
gang, lalu berhenti di depan rumah dekat becak dan serahkan titipan.
Memilih tujuan lain membatalkan pengantaran. Belum ada dialog LLM.

Lihat ASET.md dan tools/impor_kampung.py untuk tiga GLB Asia 3D Assets.
Jangan edit aset-kampung.js manual. Pertahankan kredit CC BY 4.0. Perangkat
dengan delapan unit tekstur memakai warna dasar. Uji fisik HP masih tertunda.
Perhatikan pintu gang, jalur warga dan tepi trotoar saat memperluas peta.

Builds/Pisang33.zip dan Builds/Banding33.html lokal. Letakkan pembanding
di sebelah folder Dulu33 dan Pisang33. Tiga sudut versi lama ditempatkan
langsung di dalam blok yang dulu tertutup. Tes ukur_jelajah.py kini
merekam sepuluh sudut dan menguji pengantaran dengan input kendali.
Sampel Chrome desktop selama 3,4 detik di gang mencapai 59,4 FPS pada
991 × 511 piksel. Semua pasangan gambar audit arena balap cocok kali ini.
Ide lanjutan berupa gang kedua, suara lingkungan atau becak bergerak.

### Pasar dan hujan · a574c6b, 65859ac, 3b166c6

Buka kota.html dan arahkan peta ke Pasar Timur. Lihat atap, lampu
gantung, papan buah, pedagang dan muatan pikap. Dua sedan memakai model
pikap hanya saat digambar. Jalur dan batas tabrakan tetap sama. Gerakan
tangan pedagang mengikuti jam simulasi. Belum ada transaksi atau AI pedagang.

Paket lokal Builds/Niaga31.zip. Buka Builds/Banding31.html di sebelah
folder Dulu31 dan Niaga31. tests/ukur_jelajah.py merekam tujuh sudut,
termasuk los dan angkutan. Sampel Chrome di Jl. Pasar selama 6,4 detik
mencatat 60 dan 59,9 FPS pada 991 × 511. Laju akhir nol di kedua versi,
sehingga ini bukan pengukuran sepanjang perjalanan. Belum diuji di HP fisik.

Audit balap malam pernah berbeda pada Kabin lalu Kejar, dan Kabin pada
renderer 5b79b11. Setelah menambah gl.finish sebelum membaca gambar,
kelima kamera cocok dalam satu audit malam. Penyebab belum dipastikan.
Periksa kolom selisih di JSON jika terjadi lagi. Tes tetap gagal bila
pasangan awal berbeda. Jaga Jarak, Pendopo, motor dan evolusi lulus.

Graphify lokal untuk tujuh sumber JavaScript utama ada di
Builds/PetaNiaga31/graphify-out/graph.html. Keluaran tidak dilacak Git.
Gunakan modul Python Graphify dengan GRAPHIFY_BACKEND=none dan
extract --code-only. Jangan aktifkan penamaan kelompok via layanan luar.
Skrip lokal Temp/peta_kode.py menerima nama folder baru. Hubungan INFERRED
harus diverifikasi ke kode. Prioritas lanjutkan variasi gerakan dan
interaksi los, lalu uji bayangan atap dari jalur pejalan kaki.

### Jalanan dan kamera · 38bb4e0 dan 9c7b21d

Mulai dari kota.html. Cek selasar kiri, tirai di atas kios, bayangan kaki
dan perubahan payung saat hujan dimatikan. Warga memakai 12 lintasan
trotoar tetap, tanpa penyeberangan atau interaksi dengan lalu lintas.
Detail kota mematikan warga, mode hemat memperpendek jarak gambarnya.
Kamera dinamis mengikuti setir dan percepatan. Bentuk BMW tetap.

Bandingkan dengan versi 4b761e5 melalui Builds/Banding30.html lokal.
Simpan folder Dulu30 dan Kini30 di sebelahnya. Gunakan
`python tests/ukur_jelajah.py Builds/Cakrawala30.zip Builds/NamaBaru`
untuk empat sudut tetap dan satu belokan dari input gas dan setir.
Jam sintetis hanya untuk gambar. Uji kamera melalui tests/ukur_kejar.cjs.
Sampel Chrome 6,4 detik mencapai 60 FPS sebelum dan setelah penambahan
warga di Merdeka, sebelum rute pasar ditambahkan. Belum ada angka FPS
final di pasar atau ponsel fisik. Audit lima kamera dan uji WebGL
Pendopo, Jaga Jarak, motor serta evolusi lulus.

Lanjutkan dengan gestur tangan saat kering, variasi aktivitas di los
Pasar Timur dan permukaan dinding kosong dekat simpang. Periksa perubahan
di kamera bergerak, terutama ketika warga berbalik di ujung trotoar.

### Hasil visual jelajah · 90cfa42 dan 20e40fc

Mulai dari `kota.html` di Jl. Merdeka. Sisi dalam kini punya deretan kios
berkanopi, rak, parit, kabel dan jendela samping. Shader jelajah memakai
kemiringan agregat untuk menggeser pantulan, serta cahaya ruko dan tiang
untuk pernis. Bentuk BMW dan simulasi tetap. Lihat `Builds/Banding29.html`
lokal bersama delapan PNG Awal29 dan Akhir29. Waktu render 3 detik, 880 × 540.
Kamera dipasang langsung melalui salinan sementara, sehingga HUD tidak ikut
berpindah. Posisi (x, z, arah radian) Merdeka (−75, −57,5, 0), Kenanga
(−52, −55, 0,84), Pasar Timur (102, 8, 1,57). Merdeka juga dicek siang kering.

Paket lokal `Builds/Jelajah-Visual29.zip`. Uji browser ZIP, uji_kota.cjs,
101 tes Python dan 57 tes Node lulus. Dalam Chrome desktop, satu sampel
6,4 detik menahan W dari start, kualitas otomatis mati, 991 × 511 piksel
render, kedua versi membulat ke 60 FPS. Belum mewakili perjalanan panjang
atau ponsel fisik. Uji ZIP untuk mode lama terpisah dari cek index.html.

Lanjutkan dengan mengurangi sorotan berlebih pada papan dan paving depan
gerobak, variasikan isi kios dan gelap-terang ruang atas. Pasar Timur masih
punya dinding kosong di sisi dalam. Cek sambungan di tikungan sambil mengemudi.
Pertahankan bentuk BMW. Instruksi awal berikut tetap menjadi acuan arah.

### Arahan terakhir pemilik · realisme jelajah bebas dulu

Pemilik sudah melihat hasil dan menilai kualitas visual keseluruhan masih
jauh dari kedua referensi. **Langsung kerjakan peningkatan grafis di
`docs/kota.html` sebelum memperluas peta, membuat mode baru, atau menyentuh
Unity dan bentuk BMW.** Teks untuk akun berikutnya ada di
[PROMPT-LANJUT.md](PROMPT-LANJUT.md). Arahan ini mengungguli antrean lama.

**Titik awal yang sudah terbit** pada commit `c764319` dan `481c0e8`.
[Mainkan jelajah bebas](https://michaelalinskie11.github.io/jalanan-nusantara/kota.html).
GitHub Pages dan CI lulus untuk c764319. Ada delapan blok, enam tujuan
opsional dan lalu lintas. Kontrol sentuh diperiksa melalui emulasi Chrome.
FPS ponsel fisik belum diketahui. Cuplikan lokal `Builds/JelajahCakrawala.jpg`
menunjukkan kamera Kejar di Jl. Merdeka. Jika tidak tersedia di akun lain,
ambil langsung dari game. Sampul situs dan gambar Garasi memakai adegan
yang berbeda. Jangan gunakan keduanya untuk menilai hasil jelajah.

**Pekerjaan pertama saat pindah akun**

1. Cek kondisi repo dan baca aturan proyek. Buka kedua referensi secara
   visual dan bandingkan dengan gameplay asli. Lihat
   [Bajaj Jakarta 3D](https://mrcreate.studio/contoh/bajaj/) untuk skala
   trotoar, kerapatan ruko, warung yang terasa dihuni, kabel, kanopi dan
   sorot lampu kuning saat hujan. Pelajari [Threejs-Punk](https://andersonmancini.dev/projects/threejs-punk)
   dan [cuplikannya](https://andersonmancini.dev/images/thumbs/cyberpunk.webp)
   untuk kedalaman kota, material basah, pantulan, kabut dan respons cahaya
   pada kendaraan. Buat desain khas Nusantara sendiri.
2. Rekam kondisi awal di Jl. Merdeka dari posisi awal (−75, −57,5)
   menghadap timur, Kejar, malam hujan. Belok kiri di Jl. Kenanga menuju
   Jl. Sudirman, lalu lihat Pasar Timur. Soroti bagian yang paling datar.
   Gunakan posisi, waktu animasi, cuaca, ukuran layar dan kualitas yang
   sama untuk pembanding sesudahnya. Simpan cuplikan asli di Builds.
3. **Implementasi pertama** di `docs/sirkuit.js` pada cabang `data.kotaBebas`.
   Di cuplikan awal, sisi kiri Jl. Merdeka memiliki bidang rumput kosong,
   dinding samping polos dan deret jendela seperti pita warna. Isi ruang
   itu dengan fasad berlapis, kusen dan ceruk berjendela, etalase berisi
   barang, selasar kios, drainase serta variasi bahan dan usia. Gunakan
   instancing untuk detail berulang. Jaga bukaan persimpangan, visibilitas
   kamera, trotoar dan jalur NPC. Terapkan juga pada ruas dalam.
4. Lanjutkan dengan tekstur skala nyata dan cahaya. Bedakan aspal kasar,
   jejak ban dan genangan lewat normal serta roughness. Pantulan mengikuti
   sumber cahaya dan kendaraan saat bergerak. Jaga tulisan neon terbaca,
   pijar selektif, sorot lampu lembut di hujan, bayangan kontak ban dan
   sudut ruko. Perbaiki pernis, kaca dan respons cat pada cahaya tanpa
   mengubah geometri BMW. Periksa juga siang kering agar detail bahan terbaca.
5. Lihat hasil saat diam, bergerak dan belok. Periksa kedipan, tembus objek,
   hujan, percikan, ketajaman gambar dan perubahan kualitas otomatis.
   Bandingkan FPS nyata pada perangkat yang tersedia dengan kondisi setara.
   Pertahankan 15 sakelar efek, dukungan offline dan mode hemat. Laporkan
   keterbatasan dengan jujur. Daftar fitur yang sudah ada di bagian
   “Mandat grafis pemilik” adalah acuan teknis, bukan bukti target tercapai.

**Cara kerja**. Utamakan perubahan yang terlihat dari kursi pemain. Periksa
visual seperlunya selama membangun, lalu jalankan pengujian gabungan setelah
fitur menyatu. `tests/ukur_kota.py` mengukur arena balap lama. Buka juga
`kota.html` dan index.html dari ZIP langsung. Jalankan `node tests/uji_kota.cjs`,
cek halaman lain yang memakai renderer bersama sesuai AGENTS.md, bangun
paket dengan `python tools/rilis_web.py --out Builds/Jelajah-Visual.zip`.
Perbarui handoff dengan hasil, gambar pembanding, batasan dan commit aktual.
Ikuti izin publikasi di AGENTS.md. Jam berhenti, sisa limit dan jadwal sesi
lama tidak otomatis berlaku pada akun baru.

**Perubahan arah pemilik, berlaku di atas catatan balap sebelumnya.**
Fokus utama sekarang dunia terbuka bergaya Indonesia. Mulai dari
`docs/kota.html`, bukan lap Cakrawala. Balapan melawan AI hanya pilihan.
Versi saat ini baru satu distrik terbatas dengan lima jalan utara–selatan
dan tiga jalan timur–barat. Pertahankan jelajah tanpa timer, finis atau
Kopilot paksa. Jangan mengganti fisika simulator AI saat mengubah jelajah.
Rujukan Bajaj Jakarta untuk suasana jalan, Threejs-Punk untuk kedalaman
kota, pencahayaan dan kebebasan memilih rute.

- `docs/kota.js` memuat kendaraan, lalu lintas, peta dan tujuan opsional.
  `data.kotaBebas` memilih percabangan khusus di `docs/sirkuit.js`. Jika
  memperluas peta, selaraskan ruas, trotoar, shader jarakJalan, lintasan NPC,
  batas tabrakan dan navigasi. Saat ini jarak antarjalan 50 dan 60 m.
- Jalankan `node tests/uji_kota.cjs`. Periksa WASD, tahan S untuk mundur,
  M untuk peta, V untuk kamera, Escape untuk jeda. Cek juga sentuhan.
- ZIP `Builds/Jelajah-Cakrawala.zip` dibuka lewat index.html untuk jelajah.
  Gunakan balap.html untuk semua tautan balapan lama. Menu Balap vs AI
  saat ini membuka tantangan waktu setelah demo, belum duel langsung.
- Setelah kualitas visual distrik ini memadai, perluas kawasan dan aktivitas
  lokal. Perubahan bentuk BMW tetap ditunda.

### Arsip mode balap sebelum jelajah bebas

Balai pasar beratap limasan mengisi ruang di belakang los kuliner.
Ruas timur menyisakan koridor pendopo. Gerbang start memakai pola kotak
di kedua sisi tulisan. Kamera tegak membatasi skala lensa sesuai lebar.
Periksa #main lewat tombol Main sekarang pada index.html di ZIP, atau
balap.html?cat=giok#main pada situs. Di layar 320 × 640 pastikan tulisan
NUSANTARA terbaca dan semua tombol kemudi terlihat. Di 844 × 390 cek
baris tombol gas dan rem. Paket lokal terbaru Builds/Cakrawala-Malam.zip.
Perbandingan lima kamera malam ada di Builds/Balai29-malam.json.
Perangkat seluler fisik belum diukur.

Prioritas terbaru pemilik. Dahulukan kemiripan visual saat berkendara dan
pembangunan fitur web. Simpan pengujian lengkap sampai fitur sudah menyatu.
Gunakan tombol Main sekarang di sampul Pasar malam atau pada halaman balap.
Di #main, Efek berbagi sakelar dengan konfigurasi A/B dan Data lap
mengembalikan panel samping. Periksa Kopilot hingga finis di lebar
390 dan 1100 px. Cek kios kuliner dan rusun di ruas timur dan barat.
Sampul dari kamera Kejar dijelaskan di ASET.md. Jaga salinan paket
tetap bisa dibuka tanpa server dari index.html.
Rujukan kedua [Bajaj Jakarta 3D](https://mrcreate.studio/contoh/bajaj/)
untuk skala ruko, kaki lima, ritme tiang, kabel, hujan di bawah lampu
dan kemudahan akses efek. Pertahankan mobil, lalu lintas, fisika dan kontrol
Cakrawala. Pakai Threejs-Punk untuk kedalaman kota, kontras dan pantulan.
Cuplikan lokal Builds/Pasar29.jpg memperlihatkan los pasar, sorot hangat
dan pantulan kasar. Sesudah cuplikan, posisi kios dan garis hujan disesuaikan.
Periksa juga ruas pendek, kepadatan kios di tikungan dan beban GPU ponsel.
Buka `docs/balap.html?cat=giok#main` untuk Kopilot malam hujan di Cakrawala.
Bandingkan dari kamera Kejar dengan [pratinjau resmi](https://andersonmancini.dev/images/thumbs/cyberpunk.webp).
Cuplikan lokal Builds/MalamAwal.jpg dan Builds/MalamBaru29.jpg memakai
posisi sama, tanpa antarmuka. Perubahan lokal mencakup kamera lanskap,
menara dekat, taman, neon ketupat, hamburan udara dan pantulan.
Yang masih kurang terlihat adalah kilau cat dan pijar lampu di udara.
Jangan anggap hasil visual atau performa HP sudah setara referensi.

Arahan pemilik 29 Desember sore. Fokus pada game web dan daftar grafis
Cakrawala. Tunda Unity. BMW tetap di antrean nanti setelah tugas lain.
Saat dilanjutkan, sempurnakan sesuai M4 G82 standar pabrik tanpa modifikasi
kustom. Rujukan ukuran BMW M4 Coupe Januari 2024, 4801 x 1887 x 1397 mm,
jarak poros visual 2857 mm, fisika tetap 2,7 m.
[Sumber dimensi BMW](https://www.press.bmwgroup.com/united-kingdom/article/attachment/T0439398EN_GB/611178#page=1).

Untuk perbandingan di Garasi, buka Efek visual, pilih B, matikan
Pantulan basah lalu pilih Lihat di Garasi. Cek A dan B saat kamera tetap.
Selesai atau Escape pertama mengembalikan kontrol Garasi.

Periksa #tiang dan #ruko pada layar 320 x 640 dan 640 x 320.
Panel atas dua baris. Cek tombol Papan dan empat waktu pada Garasi.

Trayek angkot C1 mengikuti tiket dan halte. Papan dan motif samping
berbagi atlas kanan bawah menu toko. Jangan mengubah atlas GLB di kiri.
Cek tests/ukur_kupe.py untuk tiga lampu rem di angkot dan sedan,
posisi lurus dan serong. Gunakan #angkot untuk tiket dan #halte untuk sein.

Kualitas otomatis kini bertahap Penuh, Hemat dan Minimum. Mode minimum
menonaktifkan pantulan planar dan membatasi lebar 720 px. Empat jeda
berturut-turut di atas 250 ms memicu evaluasi lebih awal. Tes ukur_efek
juga mencakup satu jeda panjang, pemulihan dan kendali manual. Gedung
memiliki lis dan peneduh opsional, emisi mengikuti tirai tiap ruang.

Kejar mengikuti perubahan arah linier di antara frame. Ulangi
node tests/ukur_kejar.cjs untuk 20 sampai 120 FPS, kedua poros dan
tiga polisi tidur. Hujan Kejar memakai garis 3D serta lapisan dekat.
Mode hemat dan ringan memakai garis 2D. Uji mundur di tests/ukur_kupe.py.
Delapan lap desktop di Builds/ABRuang29, P95 JS WebGL 1,6 ke 1,8 ms,
tanpa interval di atas 50 ms. Belum diukur pada ponsel fisik.

Jalankan python tests/uji_gpu.py di Chrome dan opsi --browser di Edge.
Sepuluh profil menyimulasikan hilangnya ekstensi dan target bloom.
Log simpangan mengukur rata-rata selisih mutlak kanal RGB layar penuh.
Kadang terukur sekitar 0,15 tingkat dari 255 setelah pergantian mode.
Uji kupe sempat gagal sekali di siang basah jarak 9 m dan lulus saat
diulang. Penyebab belum pasti. Jangan longgarkan tes kupe. Percobaan
target pantulan langsung masih menunjukkan variasi dan tidak menaikkan
FPS di 16 lap desktop. Tetap gunakan salinan viewport. Sebaran cahaya
memakai empat sampel untuk baur siang dan malam kecuali mode hemat.

Buka balap.html#tiang untuk parkir antara -8 dan +8 m dari tiang.
Periksa perubahan bayangan di kedua sisi. Kontak dan Bayangan lampu
bisa diuji sendiri-sendiri. Proyeksi analitis bodi dan atap mendekati
bentuk kendaraan. Tes ukur_efek memakai tombol Tiang dan 11 efek.
Sampul portofolio kini memakai giok. Ekspor pembanding tanpa pantulan
juga tersedia melalui tests/uji_sentuh.py --sampul dengan folder baru.

Di #ruko cek Warung Nasi dan Kedai Kopi, termasuk kaki bangku dengan
Oklusi. Gerobak sate di x=25 agar pintu kedai bebas. Uji #kuliner.
Di #garasi aktifkan hujan untuk memeriksa pembelokan pantulan oleh tetes
kaca. PBR juga mengatur normal dan kekasaran kulit serta logam kabin
lewat tekstur mikro bersama. Shader WebGL saja, bentuk M4 dipertahankan.

Efek visual memiliki tiga kelompok. Ubah B lalu tekan A untuk melihat
perbedaannya pada gambar yang dijeda. Salin menimpa set lain untuk sesi
ini saja. Mode ringan tetap global. Laporan FPS mencatat set, pilihan
pengguna serta penggunaan pijar layar per bagian. Pilihan pengguna bisa
berbeda dari efek yang terlihat karena cuaca atau mode ringan.

Tetes aspal mengendalikan cipratan titik dan riak pantulan. Pertahankan
rumus petak satu meter, modulo positif 31 dan jam 1,73 di pusatTetes
dan shader secara bersamaan. Cek juga sisi jalan dengan koordinat negatif.

Sorot lampu memakai irisan memanjang dari samping dan delapan penampang
melintang saat kamera sejajar. Uji tests/ukur_efek.py membaca piksel pusat
dari tiga sudut. Ini pendekatan geometri dengan uji kedalaman per irisan.

Pijar malam memakai kanal alfa untuk emisi terlihat dan dua tahap kabur
pada seperempat resolusi (maksimum 384 px). Mode hemat melepas target dan
memakai halo lokal. Jalankan tests/ukur_efek.py untuk memeriksa emisi,
oklusi serta pelepasan target saat kualitas turun dan pemulihannya.
Interval buatan di sana tidak mengukur FPS ponsel.

Buka balap.html#ruko, tekan Papan lalu Tur untuk membaca enam daftar.
Papan memakai separuh kanan atlas 1024 × 2048. UV lama dikalikan 0,5 di
shader untuk sumbu U. Biarkan ekspor Studio membaca 512 px sebelah kiri.
Bandingkan hasil GLB dengan docs/kupe.glb setiap kali atlas berubah.

Di Efek visual lihat resolusi utama dan pantulan saat hujan. Mode hemat
mempertahankan pantulan hingga 320 px. Setelah lap aktif buka Kelancaran
dan tekan Unduh laporan FPS. JSON memisahkan bagian berdasarkan kamera,
mode dan resolusi. Gunakan tests/ukur_efek.py untuk uji penurunan dan
pemulihan kualitas. Interval sintetis bukan ukuran FPS perangkat.

Pertahankan penundaan bentuk BMW. Pemangkasan pada commit 8445d1c memakai
batas 48 balok berurutan dan bidang masing-masing kamera. Batas kualitas
tetap 6462 atau 5860 instans, tetapi hanya kelompok yang terlihat dikirim.
Pembanding di tests/ukur_kota.py mengembalikan bidang kosong untuk menggambar
semua kelompok pada jalur acuan. Di Chrome, Kejar malam turun dari 12924
menjadi rata-rata 6445 instans termasuk pantulan. Delapan lap A/B desktop
tetap 60 FPS. Jangan mengklaim peningkatan FPS atau hasil HP dari data ini.

Gunakan tests/banding_genangan.py dengan folder baru. Uji menggunakan tombol
pantulan asli dengan adaptasi otomatis dimatikan, lalu memastikan rekamAir
benar-benar dipanggil sesuai mode. Hasil lokal di Builds/Genangan29.
Median selisih P95 panggilan WebGL saat pantulan aktif sebesar +0,6 ms Kejar
dan +0,5 ms Kabin. Angka itu belum mencakup seluruh waktu GPU.

### Mandat grafis pemilik, 28 Desember pukul 19 WIB

**Arahan 21.33 WIB**. Pemilik masih menilai M4 kurang mirip dan meminta
penyempurnaan mobil ditunda. Pertahankan mobil saat ini. Tunggu arahan baru
sebelum mengubah bentuk lagi. Kelak bandingkan pilar, siluet bagasi, bumper,
lampu dan bukaan roda dengan foto BMW. Beberapa gambar portofolio masih
mendokumentasikan kupe jingga versi lama.

**Status pekerjaan grafis malam ini**. Daftar asli pemilik tetap di bawah.

- Jalankan `python tests/ukur_efek.py` dari root. Garasi malam basah menguji
  sepuluh sakelar secara terpisah. Semua menghasilkan perubahan dan pulih
  dengan nol beda kanal dalam uji lokal. Interval sintetis 40 lalu 16 ms
  mengubah lebar render 1151 → 851 → 1151. Ini uji pengendali, bukan FPS HP.
- Panel Efek visual berisi 15 sakelar. Mode ringan menonaktifkan beberapa
  efek berat meski preferensi tersimpan. ANGLE_instanced_arrays mengulang
  balok, trotoar, tiang dan kabel. Bagian lengkung khusus tetap berupa mesh.
  Hitungan Kejar kering 6462 salinan, 5860 saat hemat. Pantulan planar
  menggambar kota sekali lagi. Cadangan tanpa ekstensi memakai mesh gabungan.
- `tests/ukur_kota.js` menghitung panggilan instancing dan menonaktifkan
  adaptasi sewaktu memutar jam sintetis. `tests/ukur_kota.py` menguji kering,
  senja, fajar, malam dan basah dengan dan tanpa --ringan. Lima kamera,
  300 pasangan gambar cocok. Data lokal Builds/Uji142-*.json.
- MSAA menimbulkan beda piksel pada dua gambar malam identik di laptop ini.
  Renderer memakai supersampling untuk kualitas standar. Periksa kembali
  pada GPU lain. Kontrol kualitas otomatis menyusutkan resolusi dan detail
  opsional ketika laju turun di bawah 34 FPS, lalu pulih setelah stabil.
- Tekstur prosedural memakai R untuk derau, GB untuk normal XY dan A untuk
  kekasaran. GGX membutuhkan OES_standard_derivatives. Ada bata, retak,
  pintu gulung dan karat pada cat NPC tertentu. Belum semua material khusus
  seperti kaca, kain dan interior memiliki peta PBR masing-masing.
- Bloom memakai halo aditif pada sumber emisi yang dipilih. Sorot udara
  memakai lima irisan per kerucut, bayangan lampu memakai proyeksi kontak,
  oklusi dinding memakai tinggi dan lis. Belum ada blur HDR layar penuh,
  shadow map tiap lampu atau SSAO. Cek juga kebocoran cahaya di balik objek.
- Efek kamera dinamis hanya Kejar. Guncangan mengikuti polisi tidur,
  lag ketika belok dan FOV sesuai laju. Gerak dikurangi bila pengguna
  mengaktifkan prefers-reduced-motion. Hujan, cipratan aspal dan roda
  punya kontrol berbeda. Mode foto, fisika dan kendali tetap terpisah.
- Prioritas verifikasi berikutnya ialah perangkat Android/iOS fisik dan
  performa dalam balapan nyata. Jangan menyebut hasil desktop sebagai FPS HP.
  Paket terbaru ada di Builds/Jalanan-Nusantara-M4-Web.zip.

Mobil utama di WebGL dan Studio sekarang interpretasi BMW M4 G82 giok.
Bodi dibuat sendiri dalam kulitG82, panelM4 membentuk geometri final.
Sumbu visual berada di +/-1,4285 m, wheelbase simulasi tetap 2,7 m.
CAT jingga tetap penanda material ekspor. GLB memilih giok secara bawaan.
Lihat foto resmi BMW Media T0439308DE. Cek #garasi, ketiga cat Studio,
pelat, kisi, lampu rem, pelek dan penyelarasan kamera roda setelah revisi.
Model masih bergaya game, belum identik dengan kendaraan produksi.

Kemajuan 19.30 WIB. Chrome menghitung 5764 instans pada Fajar.
ANGLE_instanced_arrays untuk balok dan kabel, cadangan buffer gabungan.
Panel Efek visual mengatur warna film, Kejar, hujan, kontak, percikan,
pantulan, sebaran dan kualitas otomatis. Uji browser, ZIP, 101 Python dan
57 Node lulus. Uji perangkat fisik, PBR, bloom selektif, volumetrik dan
bayangan lampu belum lengkap. Konsep lokal Builds/Konsep-Hujan-Nusantara.png.
Pemilik meminta kupe oranye diganti BMW M4 G82 sebagai mobil utama.

Prioritas lintas akun sampai selesai. Game balap 3D di jalan Indonesia,
visual orisinal khas Nusantara dengan mutu acuan Three.js. Pertahankan cara
main, kontrol, fisika, AI, waktu dan hasil replay. Kerjakan pada renderer
bersama docs/sirkuit.js dan antarmuka balap. Jangan tandai selesai hanya
karena ada efek yang tampak mirip. Perbarui status dengan bukti uji.

1. Procedural instancing untuk ruko, jendela, tiang listrik, kabel, gerobak
   dan trotoar. Ribuan salinan dari sedikit mesh dasar dengan variasi tinggi,
   warna dan usia. Saat audit awal kota prosedural masih berupa buffer gabungan.
2. PBR buatan kode untuk seluruh objek, termasuk bata, plester retak, karat
   pada rolling door dan sebagian NPC, aspal kasar serta cat kendaraan biasa.
   Wajib normal map dan roughness map. Tekstur warna saja belum cukup.
3. Pantulan planar pada aspal basah untuk gedung, lampu dan kendaraan.
   Pertahankan genangan tajam dan permukaan kasar lebih buram. Sudah ada
   jalur genangan dan riak, periksa cakupan objek serta perbedaan kekasaran.
4. Bloom selektif dari emisi papan warung, jendela, lampu jalan dan lampu
   belakang. Piksel terang nonemisi tidak boleh meluber. Pijar lokal masih parsial.
5. Cahaya volumetrik lampu jalan dan lampu depan di udara lembap,
   makin jauh makin tipis. Kabut jarak saja belum memenuhi permintaan.
6. Grading film dengan bayangan biru, sorotan hangat, kontras meningkat,
   vignette lembut dan film grain tipis.
7. Hujan miring mengikuti laju, cipratan di aspal dan semburan roda.
   Sudah ada riak dan percikan kendaraan. Uji ulang saat diam dan melaju.
8. Kamera dengan FOV melebar sesuai laju, getaran kecil di jalan rusak
   dan sedikit keterlambatan saat belok. Uji reset, replay, foto dan spion.
9. Bayangan lembut lampu jalan dan ambient occlusion di bawah kendaraan
   dan sudut gedung. Bayangan kontak ban sudah ada, cakupan lain perlu audit.
10. Ukur FPS ponsel. Saat turun, kurangi resolusi dan jumlah instans otomatis.
    Sediakan tombol hidup/mati per efek untuk perbandingan langsung.
    Mode ringan manual dan emulasi desktop belum membuktikan performa HP fisik.

Saat pindah akun, baca daftar ini sebelum arsip lama. Untuk tiap tahap catat
fitur yang aktif, batas mode ringan, lokasi uji, hasil sebelum/sesudah dan
sisa pekerjaan. Cek Kejar dan Kabin malam basah, lima kamera, Lab Evolusi,
motor, sentuh, ZIP offline serta kesesuaian ekspor Studio menurut AGENTS.md.

Cek `studio.html?cat=giok&cahaya=senja#tumpal` untuk palang pelek.
Tautan Studio menyimpan sudut preset terakhir, cat dan cahaya.
Satu kupe.glb memuat tiga varian. Setelah ekspor perbarui kedua
parameter versi di studio.html untuk menghindari cache lama.

Navigasi kabin menampilkan jumlah putaran, nama belokan dan jarak.
Klik peta atau tekan Enter saat fokus di peta untuk petunjuk besar.
Dalam mode penumpang, peta menampilkan nomor angkot dan lajunya.

Uji sorot kupe di tepi jalan dan percikan ban kendaraan lain dengan
`tests/ukur_kupe.py`. Cek mode ringan serta pemulihan waktu di Kejar
dan Kabin. Percikan di depan berasal dari angkot dan sedan terdekat.

Setelah finis, pilih Kamera tikungan atau Sorotan tikungan di mode foto.
Tiap kamera tetap di bahu dalam dan menoleh mengikuti kupe. Uji stop
di tengah tayangan dan perpindahan ke Momen pelatih. Putar satu tikungan
menggunakan jendela 1,5 detik sebelum dan sesudah sudut pada kecepatan 0,5x.

`#konsisten` adalah tantangan Jaga ritme. Pemanasan di lap pertama,
target dari lap kedua, penilaian per ruas lap ketiga. Selisih mutlak
maksimal 0,5 s dan ada input pemain pada ruas yang sama di dua lap.
Perbandingan memakai percobaan bersih dengan kendali pemain, disimpan
di memori hingga pengaturan berubah. Uji juga tanpa kendali pemain.

Beranda menampilkan tiga pintasan bergambar dan empat sampul Garasi.
Untuk membuat ulang sampul, jalankan `tests/uji_sentuh.py --sampul` dengan
folder baru. Periksa semua lokasi sebelum mengganti berkas WebP.

`#angkot` mengikuti satu dari tiga angkot di skenario Halte mode demo, dengan
jendela 3D khusus dan laju angkot. Hasil lap tetap mengikuti kupe.
Periksa detik 7 dan 12, tombol Kamera, Naik angkot dan kembali ke Kopilot.
Pilih momen halte di rekaman untuk berpindah angkot, lalu unduh tiket PNG.
Di mode basah cek tetes di kaca dalam ketiga arah pandang jendela.
Kedai memakai lampu gantung, bengkel memakai tabung.

`#ruko` membuka kamera trotoar di warung nasi. Uji Tur, Jeda, pilihan toko,
foto hujan dan Eksterior untuk kembali ke kupe. Menggeser kamera atau
meninggalkan tab menghentikan tur. Mode ringan menyederhanakan kaca toko.

Ruko memiliki bentuk teritis berbeda, jalur paving dan etalase nasi bungkus
serta ketupat. Jalankan `tests/ukur_halte.py` dengan direktori keluaran baru.
Periksa foto etalase--4 dan etalase-35. Posisi 35 ada di dekat halte.

Empat tugu mengikuti urutan Jl. Kelapa, Jl. Pasar, Jl. Merdeka, Cakrawala.
Bandingkan tugu-0 hingga tugu-3 dalam hasil ukur_halte.py pada siang dan
malam. Latihan rem menampilkan nama serta lingkaran peta dalam 60 m terakhir.

`#latihan-rem` memuat rekaman empat tikungan. Selesaikan satu lap bersih
tanpa lalu lintas dan ulangi. Penanda lap lalu mengacu pada progres di
garis tengah, tanpa mengubah kendali. Ganti cuaca untuk menghapus acuan.
Tes Chrome memeriksa kedua percobaan dan perubahan cuaca.

Di Garasi pilih Foto 4 waktu untuk satu PNG dengan sudut dan cuaca tetap.
Pastikan cahaya awal kembali setelah ekspor. Cek tata letak pada 320 x 640,
390 x 844 dan orientasi mendatar.

`#sehari` mengikuti jarak rekaman Jelajah dengan fase baru setiap 480 m.
Di ringkasan, pilih salah satu waktu untuk kembali ke awal fase tersebut.
`#jelajah` tetap memakai jadwal satu suasana per putaran. Uji perpindahan
cahaya manual dan otomatis saat memutar ulang ke belakang.

Lihat gunung di timur dari `#fajar` dan bandingkan saat hujan. Bayangan
kupe bergeser menurut waktu, titik kontak tetap mengikuti keempat ban.
Periksa Roda dari sudut 0 dan 30 dan -30 derajat di atas garis start.

`#fajar` membuka Garasi dari belakang kupe menghadap timur. Pilihan Fajar
di lintasan dan Garasi saling mengikuti. Peta bayangan pagi memakai arah
yang sama dengan matahari dan pantulan. Uji juga `tests/ukur_kota.py --kondisi fajar`
dengan dan tanpa `--ringan`. Parameter pagi ada di akhir renderMobil.

`#kuliner` memakai lap Lintas hujan. Album foto memeriksa jarak dan
proyeksi ujung kanopi. Jepret membandingkan luas bidang di depan papan
dengan dan tanpa uji kedalaman, kemudian menggambar ulang adegan.
Uji angkot yang menghalangi papan di tests/ukur_kupe.py. Periksa juga
Cari sendiri dan Bantu bidik di layar sempit.
Foto dipertahankan di memori halaman per jenis dagangan. Uji ganti foto,
beralih ke kabin, arah membelakangi gerobak dan ekspor kartu pos PNG.

Versi Kota85 memiliki atap limasan bertingkat di cakrawala dan gerobak
berbeda untuk pecel lele, es teh, sate dan angkringan. Foto gerobak
dihasilkan oleh tests/ukur_halte.py. Posisi pecel lele bergeser ke
x = −91 agar tidak tertutup tiang. Audit lima kamera, Kabin sempit,
replay motor, Studio, Chrome sumber, ZIP dan tes otomatis lulus.

Jejak AI memakai posisi, progres dan langkah dari demo Lintas hujan.
Tombol di bawah waktu lap menyalakan cincin di peta. Selisih di HUD
bersifat kumulatif, sedangkan tabel menunjukkan durasi setiap sektor.
Periksa kembali ke awal replay, Ulang, perubahan cuaca dan mode foto.

Pencahayaan trim kabin malam memakai posisi lampu dan peta warna ruko
di shader. Periksa dengan tests/ukur_kabin.py termasuk --sempit.
Tantang waktu AI kini membandingkan empat sektor. Durasi diukur sejak
pertama melewati tiap batas, menggunakan langkah simulasi. Tombol jarak
membuka awal sektor pemain. Uji ZIP Sektor79 dan sumber lulus.

Panel Tantang waktu AI menampilkan target dan waktu pemain berdampingan.
Di `balap.html#lintas-hujan` selesaikan demo, putar mundur lewat Foto
percikan lalu tantang waktu AI. Target memakai langkah finis asli.
Lap tanpa masukan atau tanpa finis bersih tidak diberi waktu pemain.
Sampul tiga foto memakai `tests/uji_sentuh.py --sampul` dan cek_sampul
di tests/uji_browser.py. ZIP lokal Lintas78 menggantikan versi 77.
Uji fokus pada 320, 390 dan 1100 px lulus di sumber dan ZIP. Chrome
menyelesaikan 40 pemeriksaan WebGL ZIP, fallback dan kontrol sentuh.

Prioritas hari ini sampai pukul 22.00 WIB sesuai permintaan pemilik.
Utamakan desain dan gameplay. Ide berikutnya adalah panduan waktu
sektor langsung saat mengemudi dan detail lingkungan di dekat tikungan.
Hindari seri benchmark panjang tanpa hipotesis khusus.

### Arsip 27 Desember 2026

Pemilik meminta jeda sekitar 21.30 WIB. Versi publik terakhir yang
terverifikasi di sesi ini adalah `18abf0c`. CI dan Pages lulus.
Perubahan lokal belum di-commit meliputi sampul tiga foto, aset
`docs/etalase-malam.webp`, ekspor --sampul dan Tantang waktu AI.
Jangan menimpa perubahan lokal. Uji awal tantangan 390 dan 1100 px serta
sampul lulus. Tes browser sumber sampai fallback lulus, hasil akhir
rangkaian ZIP Builds/Jalanan-Nusantara-Lintas-Hujan77.zip, sentuh,
pytest dan Node belum dikonfirmasi saat jeda (sesi 14896).
Periksa hasil yang tersedia lalu selesaikan pengujian yang kurang.
Tinjau diff dan remote sebelum commit per fitur dan push.

Besok prioritaskan pekerjaan desain dan gameplay. Hindari pengulangan
seri panjang tanpa hipotesis khusus. Lintas75A dan Lintas75B di Builds
mencakup 120 lap. Satu interval 83,3 ms pada Atas siang grafis penuh
di Cakrawala detik 1,9 tidak terulang saat urutan dibalik. Penyebab
belum diketahui. Ponsel fisik belum diuji.

Buka `balap.html#lintas-hujan`, pilih Mulai perjalanan dan Foto percikan.
Kamera Kejar serta foto eksterior memakai titik WebGL untuk percikan dan
shader aspal untuk jejak ban basah. Efek mati di grafis ringan, Kabin,
Garasi dan saat mobil berhenti. Uji pemulihan persis dengan ukur_kupe.py,
lalu delapan kombinasi ukur_kota.py. Versi awal dengan bidang transparan
memberi selisih kecil saat mengulang gambar dan sudah diganti.

Pemilik menegaskan sasaran jangka panjang berupa kualitas grafis dan pengalaman
berkendara setara [Threejs-Punk](https://andersonmancini.dev/projects/threejs-punk)
dengan desain khas Nusantara. Prioritaskan suasana malam hujan, pencahayaan,
material kendaraan, eksplorasi dan kelancaran di perangkat nyata. Jaga agar
game tetap bisa dimainkan offline dan mode ringan tetap tersedia.

Kelapa dan heliconia terlihat di foto kelapa dari tests/ukur_halte.py.
Tautan `balap.html#etalase` membuka Garasi saat hujan malam di depan
kedai kopi. Periksa tombol Peta, Etalase, Pendopo, PNG dan Balap.
Gunakan zoom bawaan 1 saat foto replay tidak memiliki properti zoom.
Di grafis penuh, isi rak diproyeksikan di belakang kaca berdasarkan
arah pandang. Mode ringan memakai kaca sederhana. Uji gambar etalase
dari tiga posisi kamera lewat tests/ukur_halte.py.
Bandingkan juga selatan-hujan dan utara-hujan untuk sebaran pantulan lampu.
Di #jarak, ulangi lap Kopilot sambil mengerem pada percobaan kedua. Tombol
Perbedaan pedal pertama membandingkan nilai dan pengendali pada awal interval.
Pelatih tetap menjelaskan pedal sebelumnya saat mobil keluar rentang.

Pendopo berada di sisi dalam tikungan tenggara. Lihat
`balap.html#pendopo` dan `balap.html#pendopo-malam`. Lokasi foto memakai
koordinat 78 dan −47,5. Uji kamera Peta, pindah ke Warung, kembali ke
Pendopo, ekspor PNG, lalu tekan Balap. Posisi kendaraan dalam simulasi
harus kembali ke garis start. Paving pelataran berada sebelum akhirTanah
agar kamera di bawah jalan bisa menangkap pantulan.

Di `#jarak`, selesaikan lap lalu pilih Ulang tanpa mengganti pengaturan.
Percobaan sebelumnya tampil sebagai garis biru putus-putus. Selaraskan
menurut waktu simulasi dengan skala lap terbaru, jangan menormalkan
kedua kurva ke persentase lap. Bandingkan ringkasan kedua lap, Perbesar
momen dan Seluruh lap. Pembanding dihapus saat konfigurasi diubah.
Simbol <12 m dan >25 m hanya muncul bila pembulatan satu desimal bisa
membuat pembacaan di luar rentang terlihat tepat pada batas.

Atlas baris 7 dan 10 berbagi ruang antara rambu lama dan empat nama
jalan. `tests/ukur_halte.py` menghasilkan empat foto halte dan empat
foto dari Kejar menjelang rambu. Lihat ASET.md untuk ekspor WebP sampul.
Uji kelancaran di PROGRESS.md mencakup satu lap malam di Chrome desktop.
Uji perangkat fisik jika ada. Pertahankan fisika dan model AI saat mengubah grafis.

Halte C1 kini beratap limasan dengan bangku kayu dan nama pemberhentian
fiktif. Baris 11 atlas memuat papan Cakrawala dan peta rute. Jangan
menggeser baris emblem dan pelat. Ekspor ulang kupe setelah perubahan
atlas cocok byte demi byte. Riak genangan memakai waktu simulasi, kisi
drainase mengikuti kanstin. Jalankan `python tests/ukur_halte.py Temp/halte-baru`
untuk membuat empat gambar dengan kamera uji dan memeriksa riak saat
waktu dimundurkan. Delapan kombinasi ukur_kota, ukur_kupe, ukur_motor
dan uji_sentuh lulus setelah perubahan.

Di #jarak, Tinjau momen membuka sampel pertama setelah durasi terlama,
Tinjau durasi terlama membuka sampel terakhir dalam rentang. Perbesar
momen memusatkan grafik dan waktu rekaman. Awalan “Jaga jarak · ” membatasi
pilihan Ollama ke latihan yang sesuai dengan fakta ringkasan. Uji server
lokal di Chrome dengan qwen3.5:4b berhasil. Jangan memakai pedal frame
penutup karena pedal disimpan pada awal interval.

Latihan Jaga Jarak di `docs/balap.html#jarak` memakai angkot pertama,
termasuk bila ada sedan yang lebih dekat. Target permainan 12–25 m
antarpusat selama 3 detik. Di Kopilot, pemain bisa mengatur pedal.
Jika pemain membiarkan AI mengemudi, hasil tetap mengukur gerak kupe.
Simulasi dan bobot AI tidak diubah. `latihanJarak` menambahkan sampel
ke riwayat selama lap. Reset membuat riwayat baru. Sampel pertama masuk
rentang berdurasi nol. Keluar rentang atau hilang pantauan memutus durasi.

Setelah lap, pilih Tinjau durasi terlama lalu geser grafik jarak ke awal.
Pastikan rekaman, jarak, penghitung dan waktu ikut berubah. Garis kosong
berarti tidak terpantau. Periksa jeda, foto dan kembali ke skenario Halte.
Versi awal tanpa grafik diuji lengkap di Chrome untuk docs dan Builds/Jarak49.zip.
Versi Pendopo lulus di Chrome pada docs dan Builds/Pendopo63.zip. Uji sentuh ZIP dan ekspor sampul dua kali juga lulus. Seluruh 101 tes Python dan 57 tes Node lulus. ZIP lokal tidak masuk Git.
Prioritas berikutnya bisa berupa latihan mengatur pedal dari grafik jarak
atau detail lingkungan halte. Aksesori Kejar sudah selesai di 08937bf.

Grafik Pedal kupe di #menyalip memakai hasil.frames[i][5] dan
saran[i].manualGas. Tidak ada input pada frame posisi terakhir. Ringkasan
manuver menghitung interval [awal, akhir), grafik juga menampilkan konteks
satu detik sebelum dan sesudahnya. Pemilihan manuver baru membatalkan
penantian jawaban lama. Tombol latihan khusus manuver hanya tampil di
server lokal tools/telemetri/pelatih_web.py. Pertahankan awalan
"Manuver menyalip · " dan uji kesesuaian pilihan dengan fakta pengereman
dan input pemain. Chrome docs dan Builds/Kopilot48.zip, 101 tes Python
dan 55 Node lulus. Uji Chrome ke Ollama qwen3.5:4b pada server sementara
berhasil dalam 7 detik setelah sebelumnya mendapat 503 dan timeout
saat percobaan diagnostik. Waktu muat model bisa bervariasi.

Berikutnya periksa latihan pada perangkat fisik jika tersedia. Jaga
fisika dan model AI. Periksa git status dan git log sebelum mengedit.

Latihan menyalip di balap.html#menyalip memakai susunan Halte, hujan,
Kopilot dan kamera Kabin. Di akhir lap pilih manuver di Tinjau saat
menyalip, bandingkan tiga titik atau Putar ½×. Stop ½× di kontrol balap
menghentikan tinjauan. catatanSusul mengikuti satu kendaraan. Angka
lateral diukur antarpusat, bukan jarak bebas antarbodi. Uji di docs
dan Builds/Menyalip46.zip lulus, 101 tes Python dan 55 Node lulus.

Pengukuran lokal pada 6a5aaee di Builds/Cakrawala44.html (banding_lap.py
--profil --seed 211226). Seluruh 60 lap selesai, 148.139 interval, tidak
ada yang melebihi 50 ms. Ini sebelum penambahan latihan menyalip.
Seri awal Malam42 mencatat satu interval 300 ms di Sirkuit malam penuh
Tiga Gaya. Tidak terulang di Ulang44 dengan urutan dibalik. Penyebab
belum diketahui. Jangan anggap ini hasil uji ponsel.

Halte dan sorot malam sudah di main di f94e7c4. Dua fitur berikutnya
menautkan pelatih ke rekaman lampu merah (0e43a43) dan pendekatan
angkot. Chrome lulus pada docs dan Builds/Kopilot39.zip, termasuk #lampu
dan #halte di 390 dan 1100 px. 101 tes Python dan 54 tes Node lulus.
Ollama qwen3.5:4b diuji lokal dengan dua ringkasan contoh lampu dan satu
contoh angkot berhenti di halte.
Teks fokus di docs/balap.js juga dipakai untuk memilih daftar latihan
di tools/telemetri/pelatih_web.py. Pertahankan kesesuaian kedua sisi.
Skenario Halte bawaan memperlihatkan angkot yang sudah berhenti saat
kupe mendekat. Pemeriksaan posisi belum mendeteksi penghalang.

Les lampu dan halte sudah di main di f58841b. Uji awal Kabin malam basah
ada di tests/ukur_kabin.py (--simpan dengan folder baru). Gambar lokal
di Builds/Kabin40-audit. Tiga posisi sintetis pada 960 × 540 membandingkan
gambar dengan dan tanpa angkot, waktu sama. Dasbor tetap identik dalam
area sampel, kendaraan belakang tampak di spion, saat sejajar hanya
sebagian bodi terlihat di tepi kanan. Perbedaan piksel juga mencakup
pantulan dan bayangan. Ini belum mengukur kenyamanan pemain.

Uji tests/ukur_kabin.py --sempit pada kanvas 390 × 380 tanpa spion
menemukan titik buta. Angkot 4 m di samping saat sejajar menghasilkan
nol piksel berbeda pada ambang 16 per kanal RGB. Posisi 12 m di depan
terlihat. Lihat Builds/Kabin40-sempit. Ini pengujian lapisan WebGL dan
hujan tanpa HUD, jadi uji juga antarmuka lengkap di browser.

Indikator Kiri dan Kanan aktif di Kabin dengan lalu lintas. Di #halte,
tinjau detik 7,4 atau tekan Kanan di bagian Kendaraan di samping.
Tombol membuka titik tengah rentang terlama per sisi. Periksa saat
memundurkan waktu, pindah ke Drone, mode ringan dan layar sempit.
Chrome lulus di docs dan Builds/Tinjau42.zip, 101 tes Python dan 54 Node
lulus. Indikator dan tinjauan di main pada 767e2cc.

Pada kanvas Kabin kurang dari 560 px, HUD ringkas menggabungkan laju,
pengendali pedal dan persentase gas atau rem. Uji #halte juga mencakup
320 px. Tujuh tambalan visual memakai material aspal 8, sebelum akhirTanah.
Tidak ada perubahan grip, marka, sensor atau model. Uji kupe, motor,
Kabin dua ukuran, gestur, delapan kombinasi kota, Chrome docs dan
Builds/Aspal44.zip serta 101 tes Python dan 54 Node lulus. GLB hasil
ekspor identik dengan ekspor lokal Sorot38.

### Arsip 26 Desember

Pemilik berpindah akun karena limit. Lanjutkan dalam Bahasa Indonesia.
Prioritas Web 3D dengan kendaraan realistis, jalan Indonesia dan AI lokal.
Three.js Punk menjadi referensi kualitas visual dan gameplay. Pertahankan
desain orisinal Nusantara, gunakan alat gratis, dan hindari unduhan besar.
Jangan mengandalkan akses akun sebelumnya atau skrip sementara di Temp.

### Versi publik terakhir yang sudah diuji

Commit `8f63a53` di main sudah terbit. [Studio saat senja](https://michaelalinskie11.github.io/jalanan-nusantara/studio.html?cahaya=senja#lampu)
dan [Jelajah](https://michaelalinskie11.github.io/jalanan-nusantara/balap.html?cat=giok#jelajah)
memakai dua jalur render berbeda. [CI lulus](https://github.com/michaelalinskie11/jalanan-nusantara/actions/runs/51958865635).
Chrome desktop dan simulasi 390 px sudah membuka kamera Lampu. Ponsel fisik belum diuji.

- Studio memakai model-viewer dari CDN, `docs/kupe.glb?v=lensa4` dan
  `docs/senja.hdr`. Ada tiga cat dengan pernis berbeda, kaca tembus pandang,
  setir kanan, jok beralur, kap dan sepatbor baru serta empat lensa cembung.
  Coba #kabin, #dasbor, #jok, #lampu, #emblem, #pelat dan #pelek.
  Instrumen Studio statis. Warna pilihan diteruskan ke game melalui ?cat=.
  Pilihan cahaya Studio tidak mengubah cuaca balapan.
- Game memakai WebGL sendiri di `docs/sirkuit.js`. Dasbor, spion dan setir
  dinamis sudah ada. Game belum memuat GLB atau peta HDR Studio.
  Jangan mengklaim visual keduanya sudah sama. Jaga game tetap bisa offline.

### 27 Desember · sorot lampu malam

Sorot lampu kupe mengenai panel bawah kendaraan di depan pada malam hari.
Uji sorot 20 kasus, kupe, motor, sentuh, delapan kombinasi kota dan validasi
GLB selesai. Satu lap malam Kejar dan Kabin masing-masing 60 FPS.
Uji Chrome selesai pada docs dan Builds/Sorot38.zip setelah jeda.
100 tes Python dan 54 tes Node lulus. Gambar di Builds/malam38awal-1.png
dan malam38akhir-1.png (sebelum koreksi kecil batas dekat sorot).

### Lanjutan lokal · trotoar halte

Setelah push 08937bf, satu fitur lokal. Di balap.html#halte periksa dua
jalur pemandu, cabang ke bangku dan kisi drainase. lantaiHalte dan halte
berbagi posisiHalte. Pertahankan detail lantai sebelum akhirTanah.
Uji kota delapan kombinasi, kupe, motor, sentuh, Chrome pada docs dan
Builds/Halte37.zip, 100 tes Python dan 54 tes Node lulus. Ekspor GLB
identik dengan ekspor lokal sebelum perubahan halte. Belum mengukur FPS
versi ini. Berikutnya cek visibilitas saat menyalip di malam basah.

### Aksesori kupe · terbit di 08937bf

Kamera Kejar dan foto eksterior sampai 7 m memakai lis, wiper dan
reflektor Garasi pada grafis penuh. Garasi tetap rinci di semua jarak.
Pantulan aspal tetap memakai model sederhana. Lensa transparan tetap
khusus Studio. Ulangi tests/ukur_kupe.py untuk memeriksa gambar basah
dengan dan tanpa aksesori serta respons rem.

Uji kupe lulus pada 12 kombinasi. Aksesori menambah satu panggilan gambar
dan 1.880 segitiga saat aktif. Uji motor, sentuh, delapan kombinasi kota,
54 tes Node, 100 tes Python dan Chrome pada docs serta Builds/Kupe-integrasi36.zip
lulus. Pytest memberi satu peringatan saat menyimpan cache nodeids.
Berikutnya periksa visibilitas saat menyalip di jalan malam basah dan
lanjutkan detail lingkungan Indonesia. Ponsel fisik belum diuji.

Satu lap Cakrawala malam di Kejar sebelum dan sesudah perubahan mencatat
60,0 FPS dan 0 interval di atas 50 ms pada keduanya. P95 panggilan JS WebGL
0,7 lalu 0,8 ms. Ini belum mengukur seluruh kerja GPU atau kinerja ponsel.
Ekspor ulang lulus periksa.py. Atlas identik, selisih absolut terbesar
pada data float mesh di bawah 3 × 10⁻¹⁷. GLB publik dipertahankan.

### Arsip tugas saat pindah akun

Integrasi bertahap sudah dimulai di workspace lokal setelah versi publik di atas.
Jangan mengulang pemindahan kap dan sepatbor. Periksa status Git sebelum lanjut.

**Hasil lokal 26 Desember** — Delapan kombinasi ukur_kota (empat cuaca,
normal dan ringan), ukur_kupe, ukur_motor, uji_sentuh serta uji_browser pada
docs dan `Builds/Kupe-integrasi35.zip` lulus. ZIP hanya lokal. Semua 54 tes
Node dan 97 tes Python cepat lulus. Tiga tes Python lambat belum dijalankan
untuk perubahan ini. Belum ada pengukuran FPS baru. Tahap ini satu fitur
lokal setelah push terakhir. Lanjutkan poin 2, lalu ikuti aturan push di AGENTS.md.

1. Profil kap dan bibir sepatbor sudah dipindahkan dari substitusi di
   `tools/blender/ambil_kupe.py` ke `bodi(c,detail)` di `docs/sirkuit.js`.
   Jalur detail=false untuk mobil lain tetap sama. Ekspor ulang dari Chrome
   menghasilkan GLB identik byte demi byte dengan versi publik. Pemeriksaan
   sintaks JS dan kota kering normal lulus. Jangan menghapus panel di bawah kaca
   atau menyalin penyesuaian kabin khusus ekspor ke kamera balap.
2. Aksesori saat ini hanya digambar di Garasi dengan grafis penuh. Pertimbangkan
   Kejar (mode 1) dan foto dekat. Ukur biaya dan pertahankan grafis ringan.
   Lensa GLB transparan karena material BLEND. Menyalin warna ke shader
   buram bisa menutup lampu. Periksa lampu rem dan pantulan jalan basah.
3. Ikuti `tools/blender/README.md` untuk ambil ulang, ekspor dan validasi
   dengan nama keluaran baru. Pastikan `python tools/blender/periksa.py docs/kupe.glb`
   tetap lulus. Jika GLB berubah, perbarui versi URL penampil dan unduhan.
   Blender lokal terkendala kebijakan Windows. Ekspor Python berfungsi tanpa
   Blender. Jangan mengubah pengamanan Windows. Unity Play Mode juga masih tertunda.
4. Setelah perubahan renderer jalankan `python tests/ukur_kupe.py`,
   `python tests/ukur_motor.py`, `python tests/uji_sentuh.py` dan
   `python tests/ukur_kota.py --kondisi kering` untuk kering, senja, basah,
   malam masing-masing dengan dan tanpa `--ringan`. Jalankan berurutan
   agar laptop tidak kewalahan. Periksa lima kamera, Lab Evolusi dan replay
   motor. Jalankan tes Node dan Python sesuai AGENTS.md, lalu uji browser
   pada docs dan ZIP yang dibuat ulang. Jangan menyebut hasil CI lama sebagai
   bukti integrasi yang baru.

Setelah itu lanjutkan lingkungan jalan Indonesia, pencahayaan malam dan
pengembangan kopilot AI lokal. Pertahankan fisika dan bobot AI selama pekerjaan grafis.

## Arsip posisi proyek · 22 Desember 2026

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
