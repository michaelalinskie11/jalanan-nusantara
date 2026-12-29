# 🛣️ Jalanan Nusantara

[![tes](https://github.com/michaelalinskie11/jalanan-nusantara/actions/workflows/tes.yml/badge.svg)](https://github.com/michaelalinskie11/jalanan-nusantara/actions/workflows/tes.yml)

Game simulator berkendara di kota khas Indonesia yang dihidupkan oleh AI
(Reinforcement Learning, Imitation Learning, LLM, Computer Vision).

## Distrik Cakrawala

[![Kupe melintasi pasar malam di Cakrawala](docs/jalan-pasar.webp)](https://michaelalinskie11.github.io/jalanan-nusantara/kota.html)

[Jelajah bebas](https://michaelalinskie11.github.io/jalanan-nusantara/kota.html)
membuka distrik pertama tanpa batas waktu. Gunakan WASD atau panah untuk
mengemudi, tahan S untuk mundur, Spasi untuk rem dan V untuk kamera.
Tekan M untuk memilih tujuan atau ikuti jalan sesukamu. Menu menyediakan
pilihan cuaca, waktu dan tantangan catatan waktu AI. Di ZIP terbaru,
index.html membuka jelajah dan balap.html membuka simulator lap.

### Balap opsional

[Main sekarang di tengah hujan malam](https://michaelalinskie11.github.io/jalanan-nusantara/balap.html?cat=giok#main).
Pilih **Mulai balap** dan ikuti Kopilot melewati ruko, pendopo dan pasar.
Tekan WASD atau tombol arah untuk mengambil alih. Lepas untuk menyerahkan
kendali kembali. **Efek** menampilkan pengaturan visual dan FPS saat melaju.
Pilih **Data lap** untuk melihat catatan waktu dan saran kendali.

[Putar kupe di malam hujan](https://michaelalinskie11.github.io/jalanan-nusantara/balap.html#garasi-malam)
atau [lihat dari kursi pengemudi](https://michaelalinskie11.github.io/jalanan-nusantara/balap.html#kabin-malam).
Geser pembatas pada [perbandingan visual](https://michaelalinskie11.github.io/jalanan-nusantara/#malam)
untuk melihat perubahan dari kamera yang sama.

Di Garasi, pilih **Peta** untuk melihat dasbor dari dekat. Penanda jingga
menunjukkan mobil dan tanda kuning menunjukkan polisi tidur. Untuk melihat
alasan AI mengerem, buka [Lalu lintas](docs/balap.html#lalu-lintas),
selesaikan perbandingan, lalu pilih **Bedah keputusan AI → Lihat di kabin**.
Geser waktu di Mode foto untuk mengikuti perubahan pedal. Tulisan **PREDIKSI**
muncul saat prediksi lalu lintas ikut membatasi pedal dan mobil mengerem.
Gunakan **Luar mobil** untuk kembali ke sudut foto sebelumnya.

Jika ada beberapa prediksi, pilih waktunya di **Prediksi risiko** atau gunakan
tombol panah di Mode foto. **Putar ½×** memutar rekaman dari satu detik sebelum
keputusan (atau awal lap) sampai waktu risiko yang diprediksi, paling jauh
hingga akhir lap. Pindahkan penggeser waktu untuk menghentikan pemutaran.
Mobil mengikuti rekaman asli sepanjang pemutaran.

Coba [Dua keputusan](docs/balap.html#dua-keputusan) di jalan basah atau
[Dua pengereman](docs/balap.html#dua-pengereman) saat hujan makin deras.
Mulai balap, lalu pilih **Bedah keputusan AI** di ringkasan lap. Bandingkan
laju dan posisi pedal di kedua momen. Perubahan laju mencakup seluruh
perjalanan di antaranya, termasuk tikungan dan kendali lain.
Kedua contoh dipilih untuk memperlihatkan perilaku AI. Keduanya tidak
dipakai untuk mengukur tingkat keberhasilan model.

Saat hujan, perhatikan warna papan toko dan kendaraan yang terpantul di jalan.
Kamera Kejar dan Kabin, Garasi, serta Mode foto memakai pandangan dari
bawah aspal untuk menggambar pantulan. Permukaan yang lebih kasar memecah
pantulan. Lampu kios menerangi trotoar di sekitarnya. Grafis ringan melewati
penggambaran kota tambahan. Di kabin, tetesan di jalur penyeka menghilang
saat bilah melintas dan muncul kembali. Waktunya mengikuti rekaman lap.

[![Gerobak sate dan angkot saat senja di Cakrawala](docs/cakrawala-senja.png)](docs/balap.html#cakrawala)

### Studio kupe 3D

[Putar kupe di Studio](docs/studio.html) atau [unduh GLB](docs/kupe.glb)
untuk diedit di Blender. Studio memakai model Garasi dengan bahan logam,
kaca gelap, dan lapisan pernis. Pilih Jingga tembaga, Merah Lasem atau
Hijau giok, lalu tekan **Bawa ke Cakrawala**. Tautan menyimpan pilihan cat
sehingga bisa dibagikan langsung, misalnya [Jelajah dengan kupe hijau](docs/balap.html?cat=giok#jelajah).
Game memakai warna bodi dan pencahayaan WebGL sendiri. Material PBR tersedia
di Studio dan di pembaca GLB yang mendukung variasi material.
Periksa [emblem depan](docs/studio.html#emblem), [pelat belakang](docs/studio.html#pelat)
atau [pelek dan kaliper](docs/studio.html#pelek). Tekan **Putar** untuk kembali
ke tampilan seluruh bodi dan mengitarinya.
Lihat [cara membuat ulang aset](tools/blender/README.md).

### Latihan lampu merah

Buka [Lampu merah](docs/balap.html#lampu) dan pilih **Mulai latihan**.
Kopilot dan angkot berhenti di depan penyeberangan. Lampu berubah dari
merah ke hijau setelah 11 detik simulasi. Tekan jeda untuk menghentikan
penghitung. Di mode Manual, rem sebelum bumper melewati garis putih.
Menerobos saat merah mengakhiri latihan. Pilih momen berhenti atau lampu
hijau di rekaman untuk memeriksa jarak ke garis.

Latihan ini memakai satu fase merah di awal lap. Aturan pengereman
ditambahkan pada kendali jaringan saraf tanpa melatih ulang model.
Pengecualian batas berhenti hanya berlaku di dekat garis selama merah.

### Berburu gerobak

[Mulai tur kuliner](docs/balap.html#kuliner), tonton lap sampai finis,
lalu pilih **Album kuliner**. Setiap nama gerobak membuka sudut awal
yang bisa kamu ubah. **Cari sendiri** memulai pencarian dari garis start.
Pilih gerobak lalu geser waktu dan sudut, atau gunakan **Bantu bidik**
untuk satu sasaran. Tombol **Jepret** memeriksa posisi kanopi dan
memperkirakan bagian papan nama yang terlihat dengan bantuan kedalaman
WebGL. Foto diterima saat sedikitnya 40% papan terlihat setelah pembulatan.
Pilih gambar untuk mengunduh PNG atau kumpulkan ketiga foto dan pilih
**Simpan kartu pos**. Koleksi hanya bertahan selama halaman tetap terbuka.

### Lintas hujan

[Tonton kupe melintasi kota malam](docs/balap.html#lintas-hujan) bersama
angkot dan sedan dengan tiga gaya berkendara. Kamera Kejar menampilkan
percikan ban dalam grafis penuh. Sesudah lap, pilih **Foto percikan**
untuk meninjau pengereman di jalan basah. Saat ada beberapa momen,
pilihan mengikuti hasil kali laju, kekuatan rem, dan tingkat kebasahan.
Coba geser waktu dan putar sudut kamera sebelum menyimpan PNG.

Setelah demo finis bersih, pilih **Tantang waktu AI** untuk mencoba
lap yang sama bersama Kopilot. Waktu target tetap terlihat di bawah jam.
Ambil alih setir, gas, atau rem minimal sekali dan finis bersih agar
waktumu dibandingkan. **Ulang** mempertahankan target. Mengganti cuaca
atau skenario menghapusnya.

Ringkasan lap bersih menampilkan empat sektor. Pilih rentang jarak
untuk membuka rekamanmu di awal sektor. Selisih dihitung dari waktu
pemain dikurangi waktu AI. Angka negatif berarti kamu lebih cepat.

Saat balapan, **Jejak AI** menampilkan cincin hijau di peta dan selisih
progres pada waktu yang sama. Setelah setiap 160 m, tampilan kecepatan
menunjukkan selisih waktu kumulatif sejak start. Tabel akhir menghitung
setiap sektor secara terpisah. Jejak berasal dari demo yang baru ditonton
dan tidak ikut bertabrakan atau memengaruhi keputusan lalu lintas.

### Foto di depan kedai kopi dan pendopo

[Etalase saat hujan malam](docs/balap.html#etalase) memarkir kupe di
depan kedai kopi. Putar kamera untuk melihat rak di balik kaca dan
pantulan lampu di aspal. Detail isi rak dan genangan aktif di grafis penuh.

Lihat [pendopo saat senja](docs/balap.html#pendopo) atau
[pendopo saat hujan malam](docs/balap.html#pendopo-malam).
Gunakan **Pendopo**, **Warung** atau **Etalase** untuk berpindah tempat parkir.
Klik lagi lokasi aktif untuk kembali ke garis start. **PNG** menyimpan
foto tanpa panel. **Balap** mengembalikan mobil ke posisi awal simulasi.
Empat papan hijau menunjukkan nama jalan fiktif setelah belokan.

### Angkot berhenti di Halte Cakrawala

Buka [Halte Cakrawala](docs/balap.html#halte) lalu pilih **Mulai perjalanan**.
Perhatikan sein angkot di sisi trotoar dan papan halte yang menghadap jalan.
Saat angkot berhenti, kopilot tetap memperhitungkan posisinya sebelum menyusul.
Pilih **Halte selatan** atau **Halte utara** pada rekaman setelah lap untuk
melihat posisi kendaraan saat pemberhentian dimulai.

Kedua halte C1 beratap limasan. Papan rute menampilkan lima pemberhentian
fiktif sebagai dekorasi. Saat hujan pada grafis penuh, riak di genangan
mengikuti waktu simulasi. Untuk memeriksa kedua halte dari sisi jalan,
jalankan `python tests/ukur_halte.py Temp/foto-halte` dengan folder baru.

Di kamera **Kabin** dengan lalu lintas aktif, tanda **Kiri** dan **Kanan**
menunjukkan kendaraan di samping, termasuk pada layar sempit tanpa spion.
Indikator memakai posisi pusat kendaraan antara 7 m di belakang dan 4,5 m
di depan dengan selisih lateral 1,5–6 m. Ini bantuan visual dalam game.
Indikator tidak memprediksi tabrakan atau menentukan kapan aman menyusul.
Setelah lap, pilih **Kendaraan di samping** untuk meninjau rentang terlama
per sisi dari kamera Kabin. Rentang dihitung dari sampel rekaman setiap
0,1 detik. Jika dua kendaraan bergantian tanpa jeda, indikator tetap menyala.

Buka [Jaga jarak](docs/balap.html#jarak) untuk mengikuti angkot pertama
selama tiga detik berturut-turut. Dalam mode Kopilot, gunakan Gas dan Rem
untuk menyesuaikan laju. Rentang 12–25 m dihitung antarpusat kendaraan
sebagai sasaran permainan. Pilih **Tinjau durasi terlama** sesudah lap
untuk melihat posisi akhir rentang terbaik, termasuk saat target belum tercapai.
**Perbesar momen** memusatkan grafik pada pendekatan terbaik dan dua detik
di kedua sisinya jika tersedia. **Tinjau momen** pada Pelatih Lap menunjukkan
sampel pertama setelah keluar rentang beserta pedal pada langkah sebelumnya.
Jika angkot tidak terpantau, garis terputus. Di server pelatih lokal, Ollama
memilih latihan berdasarkan ringkasan tersebut. Melepas kedua tombol pedal
di Kopilot menyerahkan gas dan rem kembali ke AI.

Setelah lap berakhir, tekan **Ulang** tanpa mengubah setelan latihan.
Garis biru putus-putus membandingkan percobaan sebelumnya pada waktu
simulasi yang sama. Grafik mengikuti durasi lap terbaru dan berhenti
menampilkan nilai lama setelah rekamannya habis. Pembanding hanya disimpan
di memori halaman dan dihapus saat skenario atau cuaca diubah.

Grafik pedal menunjukkan gas di atas garis tengah dan rem di bawahnya.
**Perbedaan pedal pertama** menuju saat pertama besaran pedal atau
pengendalinya berbeda dalam waktu yang direkam kedua lap. Geser waktu
untuk membaca tindakan AI atau pemain mulai dari titik itu. Saat lap
berakhir, tidak ada perintah pedal baru.

Buka [Latihan menyalip](docs/balap.html#menyalip) untuk mencoba Kopilot
di Halte Cakrawala pada malam hujan. Kamera Kabin aktif jika WebGL tersedia.
Perhatikan sein angkot sebelum berhenti dan indikator saat sudah sejajar.
Di akhir lap, **Putar ½×** memutar ulang pendekatan dan satu detik setelah
manuver jika rekamannya cukup. Tekan **Stop ½×** di kontrol balap untuk
berhenti di posisi saat ini.

Pada grafik **Pedal kupe**, gas berada di atas garis tengah dan rem di
bawahnya. Pita kuning menandai langkah ketika kamu mengambil alih pedal.
Geser penunjuk untuk melihat kendali setiap 0,1 detik. Garis putus-putus
menandai posisi sejajar. Waktu pada grafik mengacu pada awal langkah.

**Latih manuver ini dengan Ollama** muncul bila game dibuka dari peluncur
lokal. Model menerima ringkasan manuver yang dipilih, termasuk lama
pengereman dan kendali pemain dari Mendekat hingga Melewati. Grafik juga
menampilkan satu detik di masing-masing sisi bila datanya tersedia.
Mengganti pilihan membatalkan penantian di browser. Model mungkin masih
menyelesaikan pilihan lama. Grafik dan ringkasan tetap tersedia tanpa Ollama.

Bagian **Tinjau saat menyalip** mengikuti kendaraan yang sama dari depan
ke belakang. Pilih angkot atau sedan, lalu tekan **Mendekat**, **Sejajar**,
atau **Melewati**. Acuannya arah kendaraan yang dilewati. Rekaman harus
melintasi batas 6 m di depan dan 6 m di belakang dengan arah hampir sama.
Saat sejajar, angka menunjukkan selisih lateral pusat kedua kendaraan
pada sampel terdekat. Lebar bodi tidak dikurangkan. Manuver yang belum
selesai atau terjadi di tikungan tajam bisa tidak masuk daftar.

Angkot mengikuti aturan berhenti tiga detik di lajur yang sama. Pengawas AI
menyalin tujuan dan sisa waktu tunggu saat memprediksi lalu lintas. Penumpang
belum disimulasikan. Susunan awal khusus skenario ini memberi jarak pandang
ke halte pertama. Mode Jelajah tetap memakai arus biasa.

Pada grafis standar, angkot dalam jarak 34 meter dari mobil pemain
menampilkan detail pintu, wiper, lampu, dan pelek. Tekan **V** untuk
berganti kamera saat meninjau rekaman. Sein mengikuti waktu simulasi
sehingga kedipannya ikut berhenti saat dijeda.

### Jelajah Cakrawala

Buka [Jelajah](docs/balap.html#jelajah) dan pilih **Mulai jelajah**. Kopilot
mengemudi tiga putaran di sirkuit yang sama. Ambil alih setir atau pedal
kapan saja, lalu lepaskan agar AI melanjutkan. Angkot dan sedan tetap bergerak
saat mobil melewati garis start. Kontak mengakhiri perjalanan.

**Cahaya per putaran** mengganti suasana dari siang ke senja lalu malam
saat melintasi garis start. Rekaman mengikuti putaran yang sedang ditinjau.
Memilih Senja atau Malam sendiri menonaktifkan pergantian otomatis.
Pencahayaan tidak mengubah grip jalan.

Pilih putaran di bawah grafik untuk meninjau rekaman dari awal putaran itu.
Durasi kendali pemain mencakup setir atau pedal. Rem prediktif mencatat waktu
saat pengawas AI menambah pengereman. Aktifkan **Latihan rem** untuk melihat
laju di tiap polisi tidur. Waktu tur tidak masuk rekor satu putaran.

Koreksi AI dihitung ketika penghindar lalu lintas mengubah usulan setir
jaringan saraf. Pilih **Lihat koreksi setir terlama** untuk membuka foto
kabin di tengah rentang koreksi terpanjang dalam satu putaran. Geser waktu
untuk memeriksa posisi angkot dan sedan sebelum dan sesudah momen itu.

Jam di atas spidometer kembali ke nol setiap melewati garis start. Setelah
finis, bandingkan putaran kedua dan ketiga per ruas 160 meter. Pilih waktu
untuk melihat awal ruas yang sama pada kedua putaran. Selisih dihitung dari
langkah simulasi 0,1 detik. Lalu lintas terus bergerak, sehingga perbandingan
ini tidak mengisolasi pengaruh pencahayaan atau kemampuan pengemudi.

### Latihan rem bersama kopilot

Buka [Latihan rem](docs/balap.html#latihan-rem). Biarkan AI mengurus setir,
tekan W untuk gas atau S untuk rem, lalu lepaskan untuk mengembalikan pedal
ke AI. Tombol **Latihan rem** juga dapat diaktifkan di tengah lap. Panduan
mengasumsikan laju tetap selama setengah detik sebelum rem penuh, grip
tetap, dan jalan lurus. Tikungan dan perubahan cuaca bisa mengubah hasil.

Di akhir lap, pilih salah satu polisi tidur di bawah grafik. Setiap tombol
menampilkan laju saat pertama kali melintas ke arah balap dan siapa yang
mengatur pedal pada langkah itu. Saat terjadi benturan, tombol menunjukkan
laju sebelum penalti. Grafik pada langkah yang sama sudah memuat laju setelah
penalti. Hasil bagus dengan pedal AI tetap dicatat sebagai kendali AI.

### Garasi

Buka [Garasi 3D](docs/balap.html#garasi) untuk melihat kupe dari dekat.
Pilih **Warung** atau buka [Angkringan malam](docs/balap.html#angkringan)
untuk memotret mobil di tepi jalan. Coba nyalakan hujan dan putar kamera
untuk melihat pantulan papan di kaca. Tekan **Warung** lagi untuk kembali.
Posisi parkir hanya berlaku di Garasi. Balapan tetap dimulai di posisi semula.

Buka [tampak depan kupe](docs/balap.html#metalik) dan tekan **Metalik** untuk membandingkan cat standar dan metalik pada sudut
yang sama. Coba putar mobil saat senja untuk melihat cahaya di lekukan kap.
Pilihan ini khusus pratinjau Garasi dengan grafis standar dan dukungan
pantulan kota. Saat masuk kabin atau memakai grafis ringan, tombol disembunyikan.
Nama PNG menyertakan `metalik` saat efeknya aktif.

Di kamera Kejar dan foto eksterior selama tinjauan, mobil memantulkan
warna langit, awan dan sorot lampu di sepanjang rute. Warna ruko malam
diperkirakan dari peta cahaya jalan. Efek ini tidak menangkap gambar
kendaraan sekitar atau tulisan toko. Grafis ringan dan perangkat tanpa
dukungan turunan permukaan tetap memakai tampilan dasar.

Tekan rem di kamera Kejar untuk melihat lampu kiri, kanan, dan lampu tengah
di spoiler menyala. Jalankan `python tests/ukur_kupe.py` untuk membandingkan
ketiga area tersebut pada pose tetap di Chrome, termasuk sesudah pedal dilepas.

Pilih [Roda](docs/balap.html#roda) untuk melihat roda depan kanan. Geser gambar
untuk melihat tepi ban, atau pilih **Lurus** untuk memeriksa cakram dari samping.
Grafis standar menambahkan alur tapak, katup, guratan cakram dan baut kaliper
ketika kamera ini aktif. Pengaturan sudut dan zoom disimpan terpisah untuk
roda, kabin dan eksterior selama halaman masih terbuka.
Pilih **Eksterior** untuk mengitari mobil atau **Kabin** untuk duduk di sisi
kanan. Seret gambar untuk menoleh dan atur Zoom. Tiap kamera mengingat sudut
dan zoom selama halaman terbuka. **Lurus** mengembalikan pandangan ke depan.
Spion tengah terlihat saat menghadap depan di layar lebar dengan grafis penuh.

Tekan tombol waktu untuk berganti antara siang, senja dan malam. Nyalakan
**Hujan** untuk melihat penyeka kaca dari dalam kabin. Gerakan pratinjau
berhenti jika perangkat meminta pengurangan animasi. Pilih **PNG** untuk
menyimpan gambar tanpa panel, **Esc** untuk kembali atau **Balap** untuk
memulai demo AI.
Tombol Hujan di Garasi hanya mengubah pratinjau. Saat WebGL mendukung
turunan permukaan, grafis biasa juga menampilkan butiran air di kaca dan cat
dalam Garasi dan Mode foto. Pilihan cuaca balap tetap terpisah.

Di Garasi, pilih **Eksterior** dan **Senja**, lalu geser perlahan melewati
kaca samping. Pantulan gedung dan pohon bergerak mengikuti sudut pandang.
Pada malam hari, coba lihat cahaya jendela di kap mobil. Grafis penuh
memakai enam gambar kota dari satu titik di dekat pusat mobil. Benda dekat
bisa tampak bergeser pada pantulannya. Mode ringan dan balapan mempertahankan
pantulan sederhana pada bodi.

Buka [Cakrawala](docs/balap.html#cakrawala) dan tekan Mulai balap. Pilih Senja
untuk kembali ke siang atau N untuk malam. [Bandingkan visual](docs/index.html#cakrawala)
dan baca [arah pengembangan](ROADMAP.md), [catatan pengujian](PROGRESS.md)
serta [sumber tekstur](ASET.md). Gambar ini diambil dari renderer WebGL.

### Gaya pengemudi

Di [Arus rapat](docs/balap.html#lalu-lintas), jalankan lap pertama lalu pilih
**Uji dengan bantuan**. Setelah finis, pilih **Bedah keputusan AI** di bawah
grafik. Bandingkan usulan jaringan dengan pedal aktual. Gunakan **Sebelum**,
**Keputusan**, dan **Hasil** untuk meninjau posisi dan laju. Risiko yang
diperkirakan tanpa pembatasan pedal belum tentu terjadi di lap yang direkam.
Peta menghadap ke kanan sesuai arah mobil saat keputusan dibuat. Garis
jingga putus-putus menunjukkan prediksi awal dan tanda silang menandai
titik risiko. Garis hijau menunjukkan rekaman aktual. Selisih dalam meter
adalah jarak antara dua posisi mobil pada waktu yang sama, bukan jarak
aman dari angkot atau sedan.

Di [Tiga Gaya](docs/balap.html#tiga-gaya), perhatikan angkot dan sedan terdekat.
Pengemudi santai, agresif dan hati-hati memakai aturan berbeda untuk akselerasi,
laju tujuan dan jarak mengikuti. Mobil jingga tetap memakai jaringan saraf dan
bantuan yang kamu pilih. Untuk membandingkan, ubah **Susunan kendaraan** kembali
ke **Distrik Cakrawala**. Posisi dan laju awalnya sama.

### Hujan malam dan kelancaran

Pilih **Hujan** dan **Malam** dengan grafis standar untuk melihat lampu kendaraan
memantul di aspal. Tekan V untuk berpindah kamera. Buka **Kelancaran** di ringkasan
lap untuk melihat FPS rata-rata dan interval frame. Bandingkan dengan **Grafis ringan**
pada rute dan kamera yang sama. Data pengukuran hanya ada di halaman selama sesi bermain.

### Mode foto

[![Kupe jingga melewati halte Cakrawala](docs/cakrawala-foto.png)](docs/balap.html#cakrawala)

Setelah lap selesai, buka **Mode foto** di bawah area balap. Geser waktu ke saat
menyalip atau tekan **Momen pelatih** untuk menuju sorotan dari telemetri. Putar
kamera dengan menyeret layar, lalu pilih jarak dan **Simpan PNG**.
Ekspor memakai resolusi kanvas saat itu. Matikan Grafis ringan untuk foto lebih tajam.
Foto memuat efek cuaca tanpa panel, peta, dan garis bantuan AI.

## Coba dari kursi pengemudi

[![Kabin setir kanan saat hujan malam](docs/kabin-preview.png)](docs/balap.html#hujan-reda)

Buka [Tikungan licin](docs/balap.html#hujan-reda), tekan V sampai kamera Kabin, lalu mulai lap.
Tekan N untuk malam dan F untuk layar penuh. Spion menampilkan jalan di belakang
saat lebar area 3D minimal 560 piksel dan grafis ringan tidak aktif. Setelah finis,
pilih titik pada grafik laju, grip dan rem untuk meninjau rekaman. Gunakan pengatur
waktu di bawah grafik jika memakai keyboard.

Pelatih Ollama hanya tersedia lewat server lokal. Saat model baru dimuat, pilih
**Berhenti menunggu** jika ingin lanjut bermain. Permintaan yang sudah masuk ke
Ollama mungkin masih diproses.

 Coba ulang dengan **Setir + prediksi rem**.
Saat jalan mengering, prediksi dengan grip tetap membuat mobil memotong rumput. Pilihan
**Prediksi perubahan grip** memperkirakan perubahan dari dua pengukuran terakhir.
Pada contoh pengembangan ini AI finis dalam 39,9 detik. Bobot jaringan tetap sama.
Perubahan ini hanya berlaku pada bantuan prediksi di lalu lintas WebGL.

### Saat cuaca berubah di tengah tikungan

Dalam audit awal, 67 dari 240.000 lap sintetis gagal. Setelah melihat hasil tersebut,
aku menguji prediksi perubahan grip pada 40.000 susunan kendaraan lain, masing-masing
dengan tiga pola hujan. Kedua cara mendapat cuaca dan lalu lintas yang sama.

| Pola | Gagal dengan grip tetap dalam prediksi | Gagal dengan prediksi perubahan grip |
| --- | ---: | ---: |
| Mulai hujan | 14 | 2 |
| Hujan reda | 8 | 0 |
| Hujan lokal | 19 | 2 |

Sebanyak 37 lap terselamatkan dan tidak ada lap sukses yang berubah menjadi gagal.
Empat kegagalan berasal dari dua susunan kendaraan. AI memotong rumput pada detik
9,9 (848467885) dan 29,8 (963085308). Keduanya terjadi pada hujan lokal dan hujan
yang terus turun, sebelum kedua pola hujan tersebut mulai berbeda.
Hasil ini terbatas pada simulator dan jadwal sintetis. Mobil sekitar memakai aturan.

Pengulangan pada 18.000 susunan berikutnya menghasilkan 19 kegagalan dengan cara
lama dan 2 dengan prediksi perubahan grip dari 54.000 lap per metode. Semua lap
yang sebelumnya berhasil tetap berhasil dalam sampel tambahan ini. Lihat
[arsip tambahan](tools/turnamen/hasil/tren_tambahan.json). Blok pertama di sana
setara dengan blok ke-401 jika menjalankan perintah tren di bawah dengan 580 blok.

Untuk memeriksa ulang semua blok yang memuat kegagalan dan sampel blok lain, jalankan
`node tools/turnamen/cek_cuaca.cjs`. Untuk simulasi lengkap gunakan nama keluaran baru.
Jika batas menit tercapai, ulangi perintah yang sama untuk melanjutkan arsip tersebut.

```bash
node tools/turnamen/uji_cuaca.cjs cuaca-baru.json 800 105
node tools/turnamen/uji_tren.cjs tren-baru.json 400 100
```

### Saat sensor AI meleset

Buka [demo sensor](docs/balap.html#sensor-grip) dan mulai lap. Pada hujan tetap,
mobil bersenggolan pada detik 10,8. Tekan **Uji dengan filter** di akhir lap.
Dengan susunan kendaraan yang sama, mobil finis dalam 41,2 detik. Tinjau grafik untuk
membandingkan grip fisik dengan pembacaan AI. Ini contoh pengembangan yang diadaptasi
dari kasus hujan reda. Demo mempertahankan hujan selama satu lap agar kondisi jalan
mudah dibaca.

Sensor menerima grip satu langkah terlambat (0,1 detik) dengan gangguan acak hingga
satu poin persentase, dibatasi antara 70% dan 100%. Pengukuran pertama memakai
kondisi awal. Filter memakai hingga lima sampel, menghaluskan nilai yang hampir
tetap dan menaksir perubahan dengan regresi linier saat nilainya bergerak lebih jauh.
Mobil sekitar dan simulasi fisika memakai grip sebenarnya.

Pada audit awal 75.000 lap, tren dengan sensor terganggu menyelamatkan 29 lap
tetapi menggagalkan 23 lap yang berhasil saat prediksi menganggap grip tetap.
Berikut hasil uji filter pada 40.000 susunan baru per pola. Tabel menghitung **lap gagal**.

| Cuaca | Grip tetap dalam prediksi | Tren mentah | Tren tersaring |
| --- | ---: | ---: | ---: |
| Turun | 37 | 37 | 2 |
| Reda | 40 | 49 | 15 |
| Lokal | 46 | 50 | 9 |

Dari 120.000 lap per metode, filter memperbaiki seluruh 136 kegagalan tren mentah,
tetapi menimbulkan 26 kegagalan lain. [Putar contoh regresi](docs/balap.html#batas-filter).
Pada kondisi ini filter membuat mobil memotong rumput pada detik 10,2. Tekan **Uji tanpa filter**
dan mobil finis dalam 39,0 detik. Ringkasan menampilkan kedua hasil. Tombol tinjauan
melompat ke langkah pertama saat selisih setir atau pedal melebihi 0,01. Filter tetap opsional.
Hasil simulator ini hanya berlaku pada model derau yang diuji.

```bash
node tools/turnamen/uji_sensor_grip.cjs sensor-baru.json 250
node tools/turnamen/uji_filter_grip.cjs filter-baru.json 400
node tools/turnamen/cek_sensor_grip.cjs
```

Perintah terakhir mengulang blok yang memuat kegagalan dan sebagian blok bersih
dari arsip bawaan. Gunakan nama baru untuk dua perintah pertama.

**Seberapa sering contoh itu terjadi?** Dengan 20.000 urutan derau pada masing-masing
contoh, kedua metode finis 19.441 kali pada hujan tetap dan 19.498 kali saat hujan reda.
Pada hujan tetap, 559 sisanya hanya finis dengan filter. Saat hujan reda, 425 hanya
finis dengan filter, 73 hanya tanpa filter dan 4 gagal bersama. Ini hanya dua susunan
kendaraan tetap. Lihat hasilnya di bawah perbandingan kedua lap.

Ulangi melalui `node tools/turnamen/ulang_sensor.cjs hasil-baru.json`. Buat ulang tabel
web dari arsip bawaan dengan `node tools/turnamen/ulang_sensor.cjs --web`.

### Paket lokal

Untuk membuat paket offline, jalankan `python tools/rilis_web.py`, ekstrak ZIP dari
`Builds` dan buka `index.html`. Uji paket dengan
`python tests/uji_browser.py --paket Builds/Jalanan-Nusantara-Web.zip`.
Untuk Unity, jalankan `python tools/rilis_unity.py`. Salin folder `Assets/_JalananNusantara`
dari paket ke Assets proyek Universal 3D baru di luar OneDrive. Menu **Jalanan Nusantara**
menyediakan **Buat Scene Tahap 1** dan **Buat Scene Kota**. Keduanya masih perlu diuji di Editor.

Untuk memeriksa sumber C# dengan Roslyn bawaan Unity 6000.7 di Windows, jalankan
`python tools/cek_csharp.py`. Pemeriksa memakai Unity Hub 6000.7.1f1 secara bawaan.
Tambahkan `--input-baru` untuk jalur Input System dari template URP. Untuk instalasi
lain, berikan lokasi Editor/Data sesuai [panduan pemeriksaan Unity](tools/unity/README.md).
Scene Kota memakai foto aspal dan beton. Aspal prosedural menjadi cadangan jika
foto tidak tersedia. Tekan V untuk kamera kabin dan C untuk hujan.
Perubahan material tidak mengubah collider. Uji Input System baru, impor aset, dan jalannya scene tetap
memerlukan proyek di Editor.

![60 mobil AI berevolusi dari "tidak bisa menyetir" sampai menemukan garis balap sendiri](tools/evolusi/hasil/evolusi.gif)

*60 mobil dengan otak jaringan saraf kecil belajar menyetir lewat seleksi alam, tanpa diajari.*

🌐 **[Halaman proyek](https://michaelalinskie11.github.io/jalanan-nusantara/)** · **[coba dashboard telemetrinya langsung di browser](https://michaelalinskie11.github.io/jalanan-nusantara/dashboard.html)**, tanpa install apa pun.

### ✨ Sorotan

| | Apa | Teknik AI / data | Hasil |
|---|---|---|---|
| 🎯 | [Evolusi gas & rem saja](#-evolusi-gas--rem-saja) | Pure pursuit + algoritma genetika | 34,40 s, 0,6 s dari batas; buatan tangan 42,0 s |
| 🧬 | [Evolusi pembalap AI](#-evolusi-pembalap-ai-python-algoritma-genetika) | Algoritma genetika + jaringan saraf | 38,2 s dalam 150 generasi; sempat ketahuan *reward hacking* (2x!) |
| 🏎️ | [Garis balap optimal](#️-garis-balap-optimal-python-optimasi-numerik) | Optimasi numerik (L-BFGS-B) + hibrida evolusi | 33,78 s dari start diam (optimizer lama 37,72 s) |
| 🏆 | [Turnamen AI + DAgger](#-turnamen-ai) | Behavior cloning, DAgger, evolusi, optimasi | Klon yang gugur di tikungan 1 diselamatkan DAgger: finish 42,3 s |
| 📊 | [Telemetri ala F1](#-telemetri-ala-f1-python-bisa-dipakai-tanpa-unity) | Analisis data, deteksi zona otomatis | Menemukan 4/4 kesalahan yang sengaja ditanam |
| 🌐 | [Dashboard interaktif](#-dashboard-interaktif) | Visualisasi data (SVG + JS, tanpa library) | Satu file HTML 75 KB, ghost tersinkron. [Demo langsung](https://michaelalinskie11.github.io/jalanan-nusantara/dashboard.html) |
| 🏁 | [Bang Pelatih](#-bang-pelatih-pelatih-balap-ai-model-lokal-offline) | LLM lokal (Ollama) + grounding | Tidak mengarang angka; bisa bicara (TTS offline) |
| 🛵 | [Mode motor](#-mode-motor-otak-sama-badan-beda) | Evolusi dengan fisika miring | Motor 37,2 s vs mobil 36,6 s; menemukan 2 celah simulasi |
| 🏍️ | [Replay motor AI 3D](docs/motor.html) | DAgger, WebGL, uji sensor | Coba beri gangguan pada sensor dan perhatikan kapan AI mengerem |
| 🎮 | [Game Unity](#isi-starter-kit) | WheelCollider, lap timer, ghost car, rival AI | Ditulis, menunggu diuji di Unity |

Semua alat Python memakai **fisika & sirkuit yang sama**, jadi hasilnya bisa dibandingkan satu sama lain.

### 🧪 Tes otomatis
Setiap push ke `main`, GitHub Actions menjalankan 101 tes Python dan 57 tes JavaScript. Tes ini memeriksa
konsistensi fisika, paritas rumus C# dengan Python, keputusan AI di replay, pelanggaran batas jalan,
dan hasil latihan. Kompilasi statis lulus dengan kedua jalur input. Pengujian Play Mode masih tertunda karena Windows memblokir komponen build Unity.
```bash
pip install pytest
pytest                     # seluruh tes Python
pytest -m "not lambat"     # lewati tes bertanda lambat
python tests/uji_browser.py  # opsional, Chrome atau Edge lokal dengan WebGL
python tests/uji_sentuh.py   # opsional, perlu websocket-client dan Chrome atau Edge
python tests/uji_sentuh.py --paket Builds/Jalanan-Nusantara-Web.zip
node --test tests/replay.test.cjs tests/lab-ai.test.cjs tests/balap.test.cjs  # cek keputusan AI browser terhadap rekaman Python
```

## Status: Tahap 1, mobil bisa dikendarai di sirkuit kota

| Tahap | Target | Status |
|---|---|---|
| 1 | Mobil bisa dikendarai di sirkuit sederhana | 🚧 sedang dikerjakan |
| 2 | Mobil AI belajar menyetir sendiri (ML-Agents) | ⏳ |
| 3 | Perempatan dengan NPC lalu lintas hasil RL | ⏳ |
| 4 | Penumpang ojol berbasis LLM + suara | ⏳ |
| 5 | Kota procedural + kesulitan adaptif | ⏳ |
| 6 | Rilis demo di itch.io | ⏳ |

---

## Isi starter kit

```
Assets/_JalananNusantara/
├── Scripts/
│   ├── VehicleController.cs   fisika mobil (WheelCollider). Menerima input via SetInput()
│   ├── PlayerVehicleInput.cs  baca keyboard/gamepad, lalu kirim ke VehicleController
│   ├── CameraFollow.cs        kamera orang ketiga
│   ├── VehicleHUD.cs          speedometer + bantuan kontrol
│   └── Race/
│       ├── Checkpoint.cs      gerbang trigger di jalan
│       ├── RaceTrack.cs       daftar checkpoint berurutan per sirkuit
│       ├── LapTracker.cs      waktu lap, split, rekor, deteksi salah arah
│       ├── LapRecording.cs    format data rekaman lap (JSON)
│       ├── GhostRecorder.cs   rekam posisi + input 20x/detik
│       ├── GhostPlayer.cs     putar ulang lap terbaik sebagai mobil transparan
│       └── RaceHUD.cs         timer, rekor, selisih hijau/merah per checkpoint
└── Editor/
    └── Tahap1SceneBuilder.cs  1 klik: sirkuit, gedung, polisi tidur, cone, gapura,
                               checkpoint, mobil, ghost, kamera
```

### 🏁 Fitur balapan
- **Gapura START merah-putih** sebagai garis start/finish. Lewati gapura untuk mulai lap.
- **5 checkpoint** (tiang biru) wajib dilewati berurutan. Motong jalan = lap tidak dihitung.
- **Selisih per checkpoint** dibanding rekor: hijau `-0.420` = lebih cepat, merah `+0.310` = lebih lambat.
- **Ghost car**: mobil biru transparan yang memutar ulang lap terbaikmu. Kejar dia! (tombol G)
- **Semua lap terekam** sebagai JSON (posisi, kecepatan, gas, setir, rem tangan) di
  `C:\Users\<nama>\AppData\LocalLow\DefaultCompany\JalananNusantara\Rekaman\`
  - `terbaik_sirkuit_tahap1.json`: dipakai ghost
  - `riwayat\lap_*.json`: **dataset gaya menyetirmu**, nanti dipakai AI untuk belajar
    meniru kamu (imitation learning, Tahap 2) 🤖

**Catatan desain penting:** `VehicleController` sengaja **tidak** membaca keyboard.
Pemain dan AI nanti menyetir lewat pintu yang sama, `SetInput(gas, setir, remTangan)`.
Jadi di Tahap 2 kita cukup mengganti `PlayerVehicleInput` dengan agen ML-Agents,
tanpa mengubah fisika mobilnya.

---

## 📊 Telemetri ala F1 (Python, bisa dipakai tanpa Unity)

Alat di `tools/telemetri/` membaca rekaman lap, membandingkannya dengan rekor, lalu:
- membuat **dashboard grafik**: peta sirkuit berwarna (biru = lebih cepat, merah = waktu hilang),
  kecepatan, selisih waktu, dan input gas/rem
- **menemukan sendiri zona pengereman** (tikungan & polisi tidur), lalu memberi **saran
  otomatis** per zona: *"Zona 2: -0.20 s, ngerem 10 m terlalu awal; tahan gas sedikit lebih lama"*

```bash
cd tools/telemetri
pip install -r requirements.txt      # Anaconda sudah punya keduanya
python buat_data_contoh.py           # buat 3 lap simulasi (belum punya Unity? pakai ini)
python telemetri.py                  # lap terbaru vs rekor -> laporan/telemetri_*.png
python telemetri.py lapA.json lapB.json   # bandingkan dua lap mana saja
```

Setelah main game, `telemetri.py` otomatis membaca rekaman dari folder game
(`AppData/LocalLow/DefaultCompany/JalananNusantara/Rekaman`).

### 🌐 Dashboard interaktif
```bash
python dashboard.py --buka     # -> laporan/dashboard_*.html (satu file ~75 KB, tanpa internet)
```
Arahkan mouse ke grafik: ketiga grafik ikut bergerak, posisi mobilmu dan **ghost rekor pada
detik yang sama** muncul di peta ("Ghost rekor: 10 m di depan"). Klik baris zona untuk melompat.
Mode gelap/terang otomatis. File HTML-nya bisa langsung dikirim ke teman.

**Demo online** (https://michaelalinskie11.github.io/jalanan-nusantara/dashboard.html) disajikan GitHub Pages dari folder `docs/` (halaman depan: `docs/index.html`). Untuk memperbaruinya:
```bash
python dashboard.py contoh_data/Rekaman/riwayat/lap_sirkuit_tahap1_20261217_150400_37.355s.json \
    contoh_data/Rekaman/terbaik_sirkuit_tahap1.json --out ../../docs --nama dashboard.html --catatan "..."
```

### 🏁 Bang Pelatih: pelatih balap AI (model lokal, offline)
```bash
python pelatih.py                                   # evaluasi lap terbaru, lalu ngobrol
python pelatih.py --tanya "kenapa aku lambat di polisi tidur?"
python pelatih.py --model qwen3.5:9b                # model lebih besar = bahasa lebih rapi, lebih lambat
```
Butuh aplikasi **Ollama** + satu model (`ollama pull qwen3.5:4b`). Tanpa Ollama, pelatih
otomatis memakai mode cadangan (saran dari telemetri).

**Bang Pelatih bisa bicara** (offline): `python siapkan_suara.py` sekali (~82 MB: mesin suara
Piper + suara Bahasa Indonesia; download bisa dilanjutkan kalau putus), lalu
`python pelatih.py --suara`. Teks dibersihkan dulu sebelum dibacakan
("0.53 s" → "0 koma 53 detik", emoji & markdown dibuang).

Teknik **grounding**: model hanya diberi fakta dari telemetri (zona sudah diberi nama, urutan
prioritas sudah dihitung), lalu dilarang mengarang angka. Hasil uji:
- Saat versi awal, model 4B salah menyebut "Polisi tidur 1" sebagai "tikungan 1" dan menyarankan
  melaju *lebih kencang dari rekor* di polisi tidur. Setelah nama zona & urutan prioritas diberikan
  eksplisit, kedua kesalahan hilang.
- Ditanya "berapa suhu ban saya?", pelatih menjawab jujur bahwa datanya tidak ada. ✅

**Uji akurasi:** `buat_data_contoh.py` sengaja menanam 4 kesalahan di lap terakhir
(ngerem kepagian di Z2, terlalu pelan di polisi tidur Z3, kurang cepat menikung di Z6,
telat buka gas di Z7). Telemetri berhasil menemukan keempatnya beserta penyebabnya. ✅

---

## Tantang AI dan latih kopilot sendiri

Buka [Tantang AI](docs/balap.html) di browser dengan WebGL. Semua simulasi berjalan lokal.
Di mode **Kopilot**, tekan A atau D untuk mengambil alih setir sambil membiarkan AI mengatur
pedal. Lepas tombol agar AI kembali menyetir. Coba juga **Manual** atau **Tonton AI**.
Mobil biru dikendalikan jaringan saraf dan motor hijau memutar rekaman simulator.
Kendaraan tidak saling bertabrakan.

- WASD atau panah untuk menyetir dan mengatur pedal. Spasi untuk rem, P untuk jeda,
  R untuk mengulang, V untuk kamera. Tombol layar juga tersedia.
- Buka [Lab Evolusi 3D](docs/evolusi.html) dan putar sorotan dari 150 generasi berisi
  60 mobil per generasi. Di generasi 37, mobil memotong rumput di antara dua langkah
  simulasi. Lap bersih pertama muncul pada generasi 61.
- Pilih **Latih AI sendiri**, unduh JSON yang lolos uji, lalu muat di Tantang AI.
  Pelatihan browser memakai generator acak berbeda dari NumPy sehingga hasil bisa berbeda.

### Angkot, sedan, dan prediksi kontak

[![Kopilot menyusul angkot di sirkuit kota](docs/arus-preview.png)](docs/balap.html#lalu-lintas)

1. Buka [perbandingan lalu lintas](docs/balap.html#lalu-lintas) dan tekan **Mulai perbandingan**.
   Mobil jingga memakai jaringan adaptif tanpa informasi kendaraan. Di contoh yang dipilih
   dari set validasi, mobil menyenggol sedan pada detik 17,3.
2. Tekan **Uji dengan bantuan**. Dengan cuaca dan posisi awal yang sama, koreksi setir
   dan prediksi rem membantu mobil finis bersih dalam 40,3 s. Koreksi setir saja masih
   menghasilkan kontak pada detik 17,0.
3. Nyalakan **Sensor** lalu pilih **Prediksi kontak** pada ringkasan lap. Garis putus-putus
   menunjukkan perkiraan jalur dan tanda silang menunjukkan letak risiko. Bandingkan
   perintah pedal dengan tanda putih yang menunjukkan saran awal jaringan.
4. Pilih **Kopilot** atau **Manual** untuk menyetir. Intervensi pemain membatalkan rencana
   rem otomatis. Kontak mengakhiri lap. Rekor setiap susunan, bantuan, cuaca dan mode terpisah.

Angkot dan sedan mengikuti jalur dengan batas laju berdasarkan jarak ke kendaraan depan,
tikungan, grip dan polisi tidur. Mereka bisa mengerem untuk mobil jingga. Model perilaku ini
berbasis aturan. Deteksi kontak memeriksa dua persegi panjang yang mengikuti arah kendaraan
dan menyampel gerakan di antara langkah simulasi. Kendaraan umum menggantikan kedua rival.

Pengendali setir tambahan menggunakan jarak samping, laju mendekat, dan posisi kendaraan.
Algoritma genetika menyesuaikan lima parameter dari tiga latihan terpisah. Kandidat terpilih
lolos 73 dari 75 kasus validasi. Penjaga rem menggunakan salinan keadaan simulator setiap
0,5 s ketika ada kendaraan di sekitar. Ia menguji risiko kontak selama 2,5 s ke depan
dengan grip saat itu dan mencoba lima pola pengereman bila perlu. Posisi kendaraan
diketahui dari simulator. Belum ada sensor kamera atau pelatihan lalu lintas dengan RL.

```bash
node tools/turnamen/arus.cjs finalis_baru.json
node tools/turnamen/uji_arus.cjs audit_baru.json 100
```

Perintah pertama melatih ulang. Perintah kedua mengaudit finalis yang tersimpan di
`tools/turnamen/hasil/arus.json` dan melanjutkan dari blok terakhir bila berkas tujuan ada.

### Mulai di Windows

Klik dua kali **Mulai Jalanan Nusantara.cmd** di folder proyek. Peluncur membuka
[game lokal](http://localhost:8765/balap.html) dan memakai kembali server jika sudah aktif.
Jika jendela server baru muncul, biarkan terbuka selama bermain. Tekan Ctrl+C di sana
untuk menghentikannya. Setelah laptop dimulai ulang, klik peluncur lagi.
Python diperlukan untuk server. Game dan ringkasan lap bisa berjalan tanpa Ollama.

### Pelatih lap lokal

Setelah lap berakhir, lihat **Pelatih lap** di bawah lintasan. **Tinjau momen** membuka
rekaman sesaat sebelum peristiwa pilihan. Ringkasan ini dihitung langsung dari telemetri.

Untuk latihan pilihan AI, jalankan Ollama dengan model lokal yang didukung, misalnya
`qwen3.5:4b`. Jalankan `python tools/telemetri/pelatih_web.py`, lalu buka
[Tantang AI lokal](http://127.0.0.1:8765/balap.html). Setelah lap berakhir, tekan
**Pilih latihan dengan Ollama**. Hanya ringkasan lap yang dikirim ke model di komputer ini.
Di [latihan lampu merah](docs/balap.html#lampu), pelatih menandai langkah
pelanggaran atau waktu berhenti di garis. Jika rekaman juga memuat lampu hijau,
ringkasan menunjukkan selang waktu dari berhenti sampai hijau. Untuk dua
kejadian ini, Ollama memilih dari latihan khusus lampu lalu lintas.
Di [skenario Halte](docs/balap.html#halte), pelatih membedakan angkot yang
sedang mengerem dari angkot yang sudah berhenti. Tekan tombol tinjau
untuk melihat pendekatan dari 1,5 detik sebelum momen pilihan. Penanda
ini memakai posisi dan arah kupe, tanpa memeriksa penghalang pandangan.
Model memilih satu dari enam latihan tertulis. Tekan Ctrl+C di terminal untuk menutup server.

### Balapan malam

[![Kopilot melewati deretan toko saat hujan malam](docs/balap-preview.png)](docs/balap.html)

Tekan **N** atau klik **Malam** kapan saja, termasuk saat meninjau rekaman.
Sorot lampu depan mengikuti arah mobil jingga. Saat mengerem, cahaya merah di belakang
mobil menguat. Saat hujan, aspal memantulkan cahaya lampu jalan. Efek ini dihitung
di WebGL dan tidak mengubah sensor, grip, atau waktu lap.

### Uji pengereman rival kuning di Python

Di eksperimen terpisah dari balapan browser, saya menguji rival gas/rem adaptif tangguh
dalam 20.000 kondisi baru dengan seed 48501. Fisika mengikuti distribusi turnamen ketahanan
dan kedua versi memeriksa potongan rumput di antara langkah simulasi. Penjaga membatasi
pedal berdasarkan laju, jarak ke polisi tidur dan grip. Ia memperkirakan pengereman minimal
dan akselerasi maksimal dari rentang simulasi, tanpa membaca nilai acak rem yang sebenarnya.

| Rival kuning | Finis bersih | Benturan | Gugur |
|---|---:|---:|---:|
| Asli | 19.660 | 3 | 337 |
| Dengan penjaga | 19.663 | 0 | 337 |

Penjaga ikut campur pada enam lap. Tiga benturan dapat dihindari. Pada 19.660 pasangan
yang sama-sama bersih, kedua median 37,6 s dan tidak ada waktu yang memburuk.
Efeknya kecil dan tidak menyelesaikan 337 kegagalan lain. Rival di Unity belum memakai
pembatas ini. Hasil turnamen lama tetap tersimpan terpisah.

```bash
python tools/evolusi/penjaga.py --jumlah 20000 --out uji_rival_baru.json
```

### Audit lalu lintas

Untuk setiap profil cuaca, 10.000 susunan kendaraan di luar latihan dan validasi mendapat
empat percobaan dengan posisi awal serta batas laju yang sama. Angka menunjukkan jumlah lap bersih.

| Cuaca | Jaringan saja | Setir awal | Setir hasil latihan | Setir hasil latihan + prediksi kontak |
|---|---:|---:|---:|---:|
| Kering | 9.888 | 9.811 | 9.348 | 9.999 |
| Hujan | 1.497 | 5.391 | 8.565 | 10.000 |
| Hujan bertahap | 4.512 | 6.599 | 9.250 | 10.000 |

Koreksi setir hasil latihan membantu di lintasan basah, tetapi memperburuk hasil kering
bila dipakai sendirian. Dengan prediksi kontak, tidak terjadi senggolan pada 30.000 lap.
Ada satu kegagalan lain. Pilih **Kering**, **Tonton AI**, **Sudut rumput** dan
**Prediksi kontak saja**. Mobil memotong rumput pada detik 32,1. Dengan **Setir + prediksi rem**,
penjaga juga memeriksa batas jalan dan mobil finis pada detik 41,6. Contoh ini sudah
dipakai saat mengembangkan versi kedua sehingga perlu set uji baru.

**Uji kedua.** Setelah parameter dibekukan, 40.000 susunan baru dipilih tanpa mengulang
susunan latihan, validasi atau uji pertama. Di tiga profil cuaca, versi yang hanya
memprediksi kontak finis bersih pada 119.999 dari 120.000 lap. Versi yang juga memeriksa
risiko lintasan menyelesaikan semuanya. Selisihnya satu lap kering. Hasil ini terbatas pada
satu peta, pengendali bawaan dan perilaku lalu lintas yang disimulasikan. Model yang
diimpor atau input manual dapat mengubah hasilnya.

```bash
node tools/turnamen/uji_lintasan.cjs lintasan_baru.json 400
```

### Hujan dan jaringan saraf di Tantang AI

Pilih cuaca sebelum mulai. Mengganti cuaca mengulang lap. **Kering** menggunakan model
Lab Evolusi pilihanmu. **Hujan** dan **Hujan bertahap** memakai model adaptif tangguh
yang sama dengan rival hijau Unity. Dalam mode Manual, panel hanya memberi saran.
Mobil biru dan motor tetap menjadi pembanding di lintasan kering.

Dalam mode Hujan, grip dan kekuatan rem mobil jingga turun menjadi 70% sejak awal.
Dalam Hujan bertahap, keduanya turun secara linear dari detik ke-8 sampai ke-14.
Saat diuji tanpa intervensi, AI adaptif finis bersih dalam 40,2 s saat hujan penuh
dan 39,5 s saat hujan bertahap. Uji ini memakai satu sirkuit dan jadwal hujan tetap.

Panel **Otak AI** menampilkan sensor, delapan neuron tersembunyi dan dua saran kendali.
Warna garis mengikuti tanda masukan dikali bobotnya. Semakin besar nilai absolutnya,
semakin terang garisnya. Geser rekaman setelah finis untuk meninjau keputusan saat hujan.

**Apakah memeriksa lintasan di antara dua posisi membantu?** Saya melatih dua versi untuk
setiap seed 2–33 dan menguji ulang kedua finalis dengan aturan ketat di sirkuit yang sama.
Versi awal lolos 24/32 kali dan versi yang memeriksa setiap segmen saat latihan lolos 30/32.
Pada 22 pasangan yang sama-sama lolos, median waktunya 37,95 s dan 38,2 s.
Hasil ini menunjukkan lebih banyak lap bersih, tanpa bukti peningkatan kecepatan.

```bash
python tools/evolusi/lab.py
python tools/turnamen/arena.py
node tools/evolusi/latih_lab.cjs contoh.json
python tools/evolusi/cek_lab.py contoh.json
python tools/evolusi/uji_segmen.py --out uji_segmen_baru.json
```

Untuk mencoba hasil di Unity, verifikasi JSON dengan cek_lab.py, salin sebagai
`Assets/_JalananNusantara/AI/otak_lab.json`, lalu buat ulang scene Tahap 1.
Pilihan **Lab 3D** untuk rival hijau memakai model contoh bila berkas itu belum ada.
Integrasi ini masih perlu diuji di Unity.

## 🧬 Evolusi pembalap AI (Python, algoritma genetika)

`tools/evolusi/evolusi.py`: 60 mobil dengan otak jaringan saraf kecil (10-8-2) belajar
menyetir di sirkuit yang sama **tanpa diajari**, hanya lewat seleksi alam.

- **Sensor:** 7 sinar jarak ke tepi jalan, kecepatan, jarak ke polisi tidur
  (konsep yang sama dengan `RayPerceptionSensor` di Unity ML-Agents, Tahap 2)
- **Fisika:** batas grip ban (belok terlalu kencang = melebar), badan mobil 1,8 m (roda tidak
  boleh keluar aspal), polisi tidur > 40 km/j = "BRAK!"
- **Hasil (seed 1, 150 generasi, ~25 detik):** generasi 32 lap pertama selesai, generasi 150
  mencapai **38,2 s**, dekat dengan hasil optimizer 37,7 s (lihat garis balap optimal di bawah).
  Dengan 300 generasi, evolusi bahkan mencapai **36,6 s** dan *mengalahkan* optimizer (lihat Mode motor).
  AI **menemukan sendiri** garis balap *luar-dalam-luar* & mengerem sebelum polisi tidur.

```bash
cd tools/evolusi
python evolusi.py                 # -> hasil/grafik_evolusi.png, evolusi.gif, otak_terbaik.json
python evolusi.py --generasi 300 --populasi 100 --seed 7
```

**Cerita reward hacking:** saat penalti polisi tidur masih kecil (15), AI terbaik justru
*sengaja menabrak ketiga polisi tidur dengan kencang*, karena itu "lebih murah" daripada
mengerem. Setelah penalti dinaikkan (100 = suspensi rusak), AI belajar mengerem.
Coba ubah `BUMP_PENALTY` dan lihat sendiri! Ini pelajaran penting sebelum mendesain
reward ML-Agents di Tahap 2. Di grafik, lap "curang" ditandai lingkaran kosong.

---

## 🏎️ Garis balap optimal (Python, optimasi numerik)

`tools/garis_balap/garis_balap.py` menjawab: **jalur & kecepatan mana yang menghasilkan lap
tercepat yang secara fisika masih mungkin?**

1. **Tahap 1 – kelengkungan minimum:** cari jalur yang paling "lurus" (metode klasik insinyur balap)
2. **Tahap 2 – waktu lap minimum:** 96 titik kontrol digeser kiri/kanan oleh optimizer L-BFGS-B,
   dengan fisika yang sama dengan evolusi (grip, akselerasi, rem, polisi tidur, lebar mobil)

**Hasil:** garis tengah 37,43 s, garis optimal **35,10 s** (lap terbang, −2,33 s).
Optimizer menemukan pola *masuk dari luar → apex di dalam → keluar melebar* di setiap tikungan.

```bash
cd tools/garis_balap
python garis_balap.py     # ~35 detik -> hasil/garis_balap_optimal.png
                          #              hasil/ghost_sempurna_sirkuit_tahap1.json
```

`ghost_sempurna_sirkuit_tahap1.json` berformat sama dengan rekaman game, jadi bisa:
- dibandingkan dengan lapmu: `python ../telemetri/telemetri.py <lapmu.json> hasil/ghost_sempurna_sirkuit_tahap1.json`
- (nanti) di-copy ke folder Rekaman game sebagai `terbaik_sirkuit_tahap1.json`. Kejar ghost sempurna!

**Pelajaran dari proses pembuatannya:** percobaan pertama optimizer *terjebak di solusi lokal*
(garis meliuk-liuk, hanya −1,3 s). Solusinya: titik awal yang lebih baik (tahap 1) dan kontrol
lebih rapat. Selain itu, AI evolusi sempat "mengalahkan batas teoretis", karena di evolusi mobil
dianggap titik tanpa lebar. Setelah aturan kedua alat disamakan, hasilnya konsisten.

**Koreksi (temuan dari mode motor):** dengan 300 generasi, mobil evolusi mencapai 36,6 s, lebih cepat
dari "batas" 37,72 s. Kali ini **bukan** karena aturan berbeda: jalur mobil itu sudah dicek tidak
pernah keluar aspal, dan model fisika optimizer sendiri menilainya ~36,3 s. Ternyata optimizer
menggambarkan jalur sebagai *offset dari garis tengah* (maks ±9 m), dan bentuk itu tidak bisa meniru
cara mobil evolusi memakai sudut kotak tikungan. Jadi 35,10 / 37,72 s adalah **batas optimizer ini**,
bukan batas mutlak. Pelajaran: optimasi berbasis gradien hanya sebaik cara masalahnya dirumuskan.

### 🧬+📐 Garis hibrida: evolusi menemukan bentuk, gradien menyempurnakan
`hibrida.py` memakai jalur mobil evolusi (300 generasi) sebagai **jalur acuan**, lalu L-BFGS-B menggeser
120 titik kontrol ke kiri/kanan dari acuan itu (bukan dari garis tengah). Fisika sama persis.

```bash
python hibrida.py    # ~1,5 menit -> hasil/garis_hibrida.png, hasil/ghost_hibrida_*.json
```

![Garis balap hibrida](tools/garis_balap/hasil/garis_hibrida.png)

| Cara (dari start diam, fisika sama) | Waktu lap |
|---|---|
| Optimizer lama (offset dari garis tengah) | 37,72 s |
| Evolusi 300 generasi (disimulasikan) | 36,6 s |
| Jalur evolusi + gas/rem sempurna (loop tertutup) | 35,21 s |
| Hibrida, loop tertutup | 34,90 s |
| **Hibrida, jalur terbuka** | **33,78 s** |

**Loop tertutup vs jalur terbuka.** Versi pertama memaksa jalur berupa lingkaran, jadi di akhir lap
mobil harus kembali ke posisi menyamping saat start (anjlok ke ~18 km/j sebelum finish). Lap dari diam
cukup *melewati* garis finish di posisi mana pun, jadi jalurnya dibuat terbuka: −1,1 s. Sempat juga ada
bug: jalur terbuka berhenti 2 m *sebelum* garis finish (waktu palsu 33,68 s). Sekarang dijaga tes.

Temuan: **jalur hasil evolusi sudah hampir sempurna**. L-BFGS hanya menambah 0,3 s. Kekurangan
AI evolusi justru ada di **gas & rem** (lihat eksperimen berikut). Optimizer lama kalah karena jalurnya berkelok-kelok di
jalan lurus, tanda terjebak di optimum lokal. Pola "pencarian global (evolusi) + penyempurnaan lokal
(gradien)" ini dipakai juga di desain sayap pesawat & aerodinamika mobil F1.

### 🎯 Evolusi gas & rem saja
`tools/evolusi/gas_rem.py` memisahkan dua keterampilan: **setir** dipegang pure pursuit yang mengikuti
garis hibrida, sedangkan **gas & rem** dipelajari evolusi (jaringan & sensor sama, 150 generasi, ~40 detik).

![Gas & rem hasil evolusi](tools/evolusi/hasil/gas_rem.png)

| Pengemudi (setir sama) | Waktu lap |
|---|---|
| Batas garis hibrida | 33,78 s |
| **Gas & rem hasil evolusi** | **34,40 s** |
| Gas & rem buatan tangan (ahli DAgger, garis tertutup) | 42,00 s |

- Begitu setirnya beres, evolusi belajar gas & rem hampir sempurna: 0,6 s dari batas, padahal AI evolusi
  biasa (setir + gas sekaligus) 36,6 s. **Bagian tersulit adalah mengoordinasikan keduanya.**
- Versi pertama eksperimen ini "mengalahkan" batas (34,70 vs 34,90 s). Diselidiki: tidak menembus
  rumput, percepatan samping tepat 1,05 g. Ternyata batasnya yang salah (loop tertutup, lihat di atas).
- Pelajaran: setiap kali AI mengalahkan "batas teoretis", selidiki dulu. Di proyek ini sudah 3 kali,
  dengan 3 penyebab berbeda: aturan beda, optimizer terbatas, dan rumusan masalah yang keliru.

---

## 🧠 Otak evolusi menyetir di Unity

`evolusi.py` otomatis menyalin otak terbaik ke `Assets/_JalananNusantara/AI/otak_terbaik.json`.
Generator scene lalu membuat **mobil rival hijau** (`Rival_AI_Evolusi`) yang disetir oleh
`EvolvedDriver.cs`: jaringan saraf yang sama persis, dengan sensor sinar yang mengenai
dinding tepi jalan tak terlihat (`RoadEdge`, trigger, jadi tidak ditabrak mobil).

- Perhitungan jaringan saraf C# sudah diuji sama dengan Python (selisih ~1e-16 pada 1000 input acak).
**Rival kedua (kuning, `Rival_AI_GasRem`)**: `EvolvedDriver` dalam *mode garis balap*. Setir dipegang
pure pursuit yang mengikuti garis hibrida (`AI/garis_hibrida.json`), gas & rem dari `AI/otak_gas_rem.json`.
Di Python rival ini 34,4 s, jauh di depan rival hijau (38,2 s). Kedua file disalin otomatis oleh
`tools/evolusi/gas_rem.py`. Unity mengecilkan sudut setir di kecepatan tinggi, jadi C# membagi dengan
sudut yang benar-benar tersedia supaya sudut roda sama dengan di Python.

- Rumus pure pursuit C# diuji sama dengan Python pada 500 posisi acak (tes otomatis).
- Kompensasi setir Unity dipakai untuk **kedua** rival (dulu rival hijau akan understeer di kecepatan tinggi).
- Sebelum start, pilih otak tiap rival secara terpisah. **Adaptif tangguh** (bawaan) membaca
  sensor cuaca. **Tangguh** dan **Biasa** beralih ke otak segala cuaca saat hujan jika tersedia.
  Pilihan hanya muncul jika asetnya ada. Mobil kuning selalu mengikuti garis hibrida.
- **Belum diuji di Unity.** Fisika Unity (WheelCollider) berbeda dengan simulasi Python, jadi rival
  bisa saja kagok. Itu disebut *sim-to-real gap*, masalah nyata di robotika & mobil otonom,
  dan justru alasan kita pindah ke ML-Agents di Tahap 2 (melatih langsung di fisika Unity).

### 🛡️ Uji ketahanan: siap untuk fisika yang "meleset"?

Fisika Unity pasti berbeda dari Python. Seberapa rapuh otak kita? Ternyata **sangat**: menggeser
bobot otak 0,00001 saja membuat separuh percobaan gagal (sistem *chaos*). Karena itu otak sekarang
disimpan dengan presisi penuh, dan `tools/evolusi/ketahanan.py` menguji setiap pembalap di
**40 variasi fisika acak**: akselerasi & rem ±20%, grip ±10%, respons setir ±15%, derau sensor.

Obatnya **domain randomization** (teknik OpenAI untuk tangan robot): selama evolusi, setiap generasi
dinilai di 3 variasi fisika acak, jadi yang bertahan adalah otak yang tangguh, bukan yang kebetulan
cocok dengan satu versi fisika.

![Uji ketahanan](tools/evolusi/hasil/ketahanan.png)

| Pembalap | Lolos bersih | Median lap |
|---|---|---|
| Evolusi biasa (rival hijau lama) | 16/40 (40%) | 38,4 s |
| **Evolusi + domain randomization** | **40/40 (100%)** | 37,7 s |
| Pure pursuit + gas/rem (rival kuning lama) | 20/40 (50%) | 35,1 s |
| **Pure pursuit + gas/rem + domain randomization** | **39/40 (98%)** | 36,7 s |

**Jebakan yang ditemukan di tengah jalan:** percobaan pertama domain randomization gas/rem malah
*lebih rapuh* (9/40). Penyebabnya: `evolve()` menyimpan otak dengan **nilai tertinggi sepanjang
sejarah**, dan dengan fisika acak nilai tertinggi = otak yang *kebetulan* mendapat fisika mudah
(grip tinggi, rem kuat). Perbaikannya: juara tiap generasi diuji ulang di **set validasi tetap**
(12 variasi, terpisah dari 40 variasi uji), dan yang paling sering lolos yang dipilih → 9/40 jadi 39/40.
Ini pelajaran *machine learning* klasik: pilih model di data validasi, jangan di data latih yang berisik.

```bash
cd tools/evolusi
python ketahanan.py      # ~4-10 menit, otak tangguh otomatis disalin ke Unity
```

### 🌧️ Mode hujan

Bagaimana kalau hujan? Aspal basah ≈ 70% grip kering, dan rem ikut melemah. `tools/evolusi/hujan.py`
memasang otak yang sudah ada di jalan yang makin licin, **tanpa melatih ulang**:

![Mode hujan](tools/evolusi/hasil/hujan.png)

| Pembalap | Kering 100% | 90% | 80% | Basah 70% |
|---|---|---|---|---|
| Evolusi biasa | 38,2 s | ❌ | ❌ | ❌ |
| Evolusi tangguh (DR 90-110%) | 37,4 s | 37,9 s | 39,0 s | ❌ |
| Gas/rem biasa | 34,4 s | ❌ | ❌ | ❌ |
| Gas/rem tangguh (DR 90-110%) | 36,6 s | 36,3 s | ❌ | ❌ |
| **Evolusi segala cuaca** (DR grip 60-110%) | 42,2 s | 42,7 s | 43,7 s | **45,3 s** |
| **Gas/rem segala cuaca** (DR grip 60-110%) | 39,8 s | 39,7 s | 39,3 s | **39,8 s** |
| **Evolusi adaptif** (+ sensor cuaca, lihat bawah) | 37,5 s | 38,6 s | 39,4 s | 41,3 s |
| **Gas/rem adaptif** (+ sensor cuaca) | 35,7 s | 36,8 s | 38,5 s | 42,1 s |
| **Evolusi adaptif tangguh** (v2, lihat bawah) | 37,3 s | 39,0 s | 39,7 s | 40,2 s |
| **Gas/rem adaptif tangguh** (v2) 🏆 | 36,4 s | 37,2 s | 38,4 s | **39,6 s** |

- Di aspal basah, **tidak ada satu pun otak lama yang selamat**. Otak tangguh pun hanya tangguh di
  rentang yang pernah ia lihat saat latihan.
- Otak **segala cuaca** (`python hujan.py --latih`) selamat di 70%, tapi **5 detik lebih lambat di
  aspal kering**. Inilah *trade-off* ketahanan vs kecepatan: otak yang selalu siap hujan menyetir
  lebih hati-hati bahkan saat cerah. Di grip 60% (di ujung rentang latihan) semua masih gugur.
- **Di Unity:** tekan **C** untuk hujan (`Cuaca.cs`): grip semua ban × 0,7, kabut, langit gelap.
  Saat hujan, kedua rival **otomatis ganti otak** ke versi segala cuaca. Seperti pembalap F1
  yang ganti ban basah, tapi yang diganti otaknya.

### 🌦️ Otak adaptif: satu otak, merasakan cuaca

Bisakah **satu** otak cepat saat kering *dan* selamat saat basah? `tools/evolusi/adaptif.py` memberi
otak satu sensor lagi: **cuaca** (`(grip − 0,85) / 0,25`, seperti pembalap yang melihat jalan basah).
Jaringan lama tetap utuh, ditambah 8 gen: bobot dari sensor cuaca ke tiap neuron tersembunyi.
Di Unity sensornya `VehicleController.GripMultiplier` (rumus C# diuji sama dengan Python).

- **Gas/rem adaptif dari nol: berhasil.** 35,7 s di aspal kering dan selamat sampai grip **60%**,
  tempat semua otak lain gugur.
- **Otak penuh dari nol: gagal total** (0 lap selesai). Belajar menyetir di fisika yang terus berubah
  terlalu sulit. Solusinya ***fine-tuning***: evolusi dimulai dari otak segala cuaca (bobot cuaca = 0),
  lalu ia belajar memakai sensor barunya → 37,5 s di aspal kering (lebih cepat dari otak biasa!)
  dan selamat sampai grip 60%.

**Tapi tidak ada otak yang menang di semua kategori:**

| | Kering | Basah 70% | Uji ketahanan (40 variasi) |
|---|---|---|---|
| Gas/rem tangguh | 36,6 s | ❌ | **39/40** |
| Gas/rem segala cuaca | 39,8 s | **39,8 s** | - |
| Gas/rem adaptif | **35,7 s** | 42,1 s | 30/40 |

Kenapa otak adaptif v1 rapuh? Saat latihan, kekuatan rem **selalu ikut grip** (selisih ±10%), sedangkan
di uji ketahanan rem diacak **terpisah** dari grip (±20%). Otak belajar percaya "sensor bilang grip
tinggi = rem pasti kuat", lalu mengerem terlambat saat remnya ternyata lemah. Itu *spurious correlation*:
pola yang benar di data latihan tapi tidak di dunia nyata.

**Perbaikan (v2, `python adaptif.py --tangguh`):** rem diacak bebas terhadap grip (×0,7–1,3), dan otak
v1 di-*fine-tune*:

| Gas/rem | Kering | Basah 70% | Uji ketahanan |
|---|---|---|---|
| Tangguh | 36,6 s | ❌ | 39/40 |
| Segala cuaca | 39,8 s | 39,8 s | - |
| Adaptif v1 | **35,7 s** | 42,1 s | 30/40 |
| **Adaptif tangguh v2** 🏆 | 36,4 s | **39,6 s** | **40/40** |

Adaptif tangguh hampir secepat otak tangguh saat kering, lebih cepat dari spesialis hujan saat basah,
dan lolos semua uji ketahanan. Versi otak penuhnya: 37,3 s kering, 40,2 s basah, 37/40. Harganya:
grip 60% (ujung rentang latihan) kembali gugur.

**Di Unity, kedua rival sekarang memakai otak adaptif tangguh** (`AI/otak_adaptif_tangguh.json`,
`AI/otak_gas_rem_adaptif_tangguh.json`). Mereka merasakan hujan sendiri lewat sensor cuaca, jadi
tidak perlu ganti otak. Kalau file itu tidak ada, scene builder kembali ke otak tangguh + otak
segala cuaca saat hujan.

### 🏁 Turnamen ketahanan: juara segala medan

`tools/evolusi/turnamen_ketahanan.py`: kesepuluh otak mobil balapan di **100 kondisi acak yang sama**
(grip 65–110%, rem, akselerasi & setir meleset secara independen, derau sensor). Kondisinya memakai
seed terpisah, jadi belum pernah dilihat saat latihan maupun validasi.

![Turnamen ketahanan](tools/evolusi/hasil/turnamen_ketahanan.png)

| # | Otak | Lap bersih | Basah (grip < 80%) | Median |
|---|---|---|---|---|
| 🥇 | **Gas/rem adaptif tangguh** (rival kuning Unity) | **99/100** | 35/36 | 37,5 s |
| 🥈 | Evolusi adaptif tangguh (rival hijau Unity) | 98/100 | 35/36 | 39,3 s |
| 🥉 | Evolusi segala cuaca | 95/100 | 31/36 | 43,3 s |
| 7 | Evolusi tangguh | 71/100 | 11/36 | 38,3 s |
| 8 | Gas/rem tangguh | 43/100 | 0/36 | 36,6 s |
| 10 | Evolusi biasa | 18/100 | 0/36 | 38,3 s |

Kedua otak yang dipakai rival di Unity menempati **juara 1 dan 2**. Pelajaran lain: otak "tangguh"
yang lolos 39/40 di uji ketahanan pertama hanya 43/100 di sini, karena uji itu tidak memasukkan hujan.
**Sebuah otak hanya tangguh terhadap gangguan yang pernah diujikan kepadanya.**

---

## 🛵 Mode motor: otak sama, badan beda

![Mobil vs motor](tools/motor/hasil/mobil_vs_motor.gif)

`tools/motor/motor.py` memakai **jaringan saraf & algoritma genetika yang sama**, tapi fisikanya fisika motor:
- setir = sudut **miring** (maks 46°, grip setara mobil), dan memiringkan badan butuh waktu (maks 55°/detik)
- jari-jari belok = g·tan(miring) / v²
- akselerasi lebih galak (7 vs 5 m/s²), tapi rem & gas melemah saat miring (grip ban terbatas)
- badan ramping (0,8 m vs 1,8 m)

```bash
cd tools/motor
python motor.py      # 300 generasi motor + 300 generasi mobil pembanding (~3 menit)
```

| Kendaraan (300 generasi, seed sama) | Lap | Kecepatan puncak |
|---|---|---|
| 🚗 Mobil | **36,6 s** | 94 km/j |
| 🛵 Motor | 37,2 s | 83 km/j |

![Perbandingan mobil vs motor](tools/motor/hasil/mobil_vs_motor.png)

**Strategi yang ditemukan sendiri oleh AI motor:** ia *sengaja tidak ngebut* di jalan lurus (ditahan
~81 km/j), karena rem motor lemah saat miring, jadi kecepatan masuk tikungan harus dijaga dari awal.

**Dua celah simulasi yang ditemukan (dan ditambal):**
1. **Tunneling**: keluar jalan hanya dicek tiap 0,1 detik, jadi motor belajar *melompati* ujung rumput di
   sudut dalam tikungan di antara dua langkah. Perbaikan: cek 4 titik sepanjang tiap langkah.
2. **Reward hacking jilid 2**: setelah tidak bisa menembus rumput, motor menghantam ketiga polisi tidur
   kencang-kencang. Benturan memotong kecepatan ke 15 km/j, jadi polisi tidur dipakai sebagai *rem gratis*.
   Perbaikan yang realistis: motor yang menghantam polisi tidur > 40 km/j **jatuh**.

Kedua celah dijaga oleh tes otomatis. Mobil resmi juga dicek tidak pernah menembus rumput.
Satu fakta lagi: ahli *pure pursuit* dari DAgger yang lancar menyetir mobil **langsung keluar jalan
setelah 20 m** saat dipakai untuk motor, karena setir lewat kemiringan butuh "perencanaan".

### 🤖 DAgger untuk motor

`tools/motor/dagger_motor.py` membuat **ahli khusus motor**: pure pursuit menghitung kelengkungan
yang dibutuhkan *k*, lalu diterjemahkan ke sudut miring `atan(k·v²/g)`, ditambah koreksi jarak dari
garis (ala *Stanley controller*). Ahli ini finish **44,5 s** tanpa BRAK. Tiga masalah yang ditemukan:

1. **Mentok di 77% lap** apa pun setelan gas/remnya → ahli memotong sudut dalam tikungan 3.
   Koreksi jarak dari garis memperbaikinya.
2. **Gugur 1 m sebelum finish**: jalur acuan berakhir di garis finish, jadi titik yang dikejar
   "melompat" balik ke awal jalur. Jalur diperpanjang lurus 30 m.
3. **Tunneling lagi!** Tes dengan 19 titik cek per langkah menemukan ahli menyerempet titik sudut
   dalam tikungan siku. Jalur acuan didorong minimal 1,2 m dari keempat titik sudut dalam.

Lalu klon (hanya sensor: 7 sinar, kecepatan, jarak polisi tidur) belajar dari ahli dengan DAgger.
Dugaan awal: klon goyah karena **tidak bisa merasakan sudut miring motor saat ini**. Jadi dicoba dua versi:

![DAgger motor](tools/motor/hasil/dagger_motor.png)

| | Finish bersih | Terbaik |
|---|---|---|
| Ahli motor (punya peta jalur) | - | 44,5 s |
| Klon tanpa sensor miring (9 masukan) | 2 dari 16 iterasi | 45,3 s |
| **Klon + sensor miring (10 masukan)** | 2 dari 16 iterasi | **42,7 s** (lebih cepat dari ahlinya!) |

**Dugaan itu salah (setengahnya).** Sensor miring membuat klon lebih cepat, tapi tidak lebih stabil.
Hampir semua kegagalan terjadi dengan "1x potong rumput" di tikungan: ahli menyetir mepet sudut dalam
(hanya 1,2 m dari titik sudut), jadi klon yang meleset sedikit langsung keluar. Memberi ahli margin
lebih lebar (2,5 m / 4 m) malah membuat ahlinya sendiri gagal, karena jalurnya jadi bengkok.

### 🏍️ Replay motor AI 3D dan jalur aman

**Coba langsung di laptop.** Buka [docs/motor.html](docs/motor.html) di browser dengan WebGL.
Semua berkas ada di folder `docs`. Replay bisa berjalan tanpa internet, server, atau instalasi Unity.

[![Klon motor miring di tikungan pertama dengan tujuh sinar sensor](docs/motor-preview.png)](docs/motor.html)

1. Tekan **▶**, coba kamera Kejar, Drone, Samping dan Detail. Tujuh sinar memperlihatkan jarak yang dibaca AI.
   Kamera Detail naik saat motor miring menjauh. Lihat cakram berputar di dalam kaliper
   dan lampu belakang menyala saat pedal aktual mengerem. Matikan sinar untuk melihat roda.
   Untuk menyimpan satu keputusan, pilih **Mode foto**. Seret gambar atau atur sudut,
   tinggi dan jarak. **Simpan PNG** merender ulang dengan sisi terpanjang 1.600 piksel.
   Telemetri opsional menampilkan usulan AI dan pedal aktual jika penjaga mengoreksi.
   Tekan **Kembali** atau Esc untuk kembali ke kamera replay.
2. Pilih **Klon awal**, aktifkan **Derau**, lalu klik **Akhir rekaman**. Ulangi dengan **Klon jalur aman**.
   Keduanya menerima urutan gangguan yang sama. Mengganti klon atau derau memulai rekaman dari awal.
3. Lompat ke tikungan pertama. Tekan **Uji semua sinar ±1 m** untuk menemukan bacaan yang paling
   mengubah target kemiringan saat itu. Pilih arah sensor dan geser jarak untuk menghitung ulang
   perintah dari bobot asli jaringan. Eksperimen ini hanya mengubah satu keputusan. Lintasan
   yang diputar tetap rekaman Python.
4. Tekan **Bedah kegagalan**. Pada uji ke-50, klon mengerem tetapi melewati polisi tidur pada
   40,1 km/j, sedikit di atas batas 40 km/j. Kecepatan saat benturan dicatat sebelum penalti.

5. Tekan **Coba penjaga rem** untuk mengulang uji ke-50 dengan urutan derau yang sama.
   Tombol **Saat rem dikoreksi** membawa replay ke detik 29,9. Di situ perintah rem naik dari
   10% menjadi 15% selama satu langkah. Laju saat melewati polisi tidur turun menjadi
   39,94 km/j. Motor finis dalam 49,5 s. Panel jaringan tetap menunjukkan perintah asli.

**Apakah penjaga rem membantu di luar uji ke-50?** Saya memakai 100 batch baru berisi
100 urutan derau per batch (seed 61200–61299). Dalam 10.000 pasangan percobaan,
klon asli finis bersih 9.972 kali. Dengan pembatas pedal, klon yang sama finis bersih
10.000 kali. Penjaga mengubah perintah pada 75 lap. Dari 9.972 pasangan yang keduanya
finis, lima lap menjadi lebih lambat. Selisih total waktu pasangan itu hanya +0,4 s.

Penjaga membatasi pedal saat satu langkah berikutnya berisiko melewati polisi tidur
terlalu cepat. Ia memakai laju dan jarak ke polisi tidur, dengan perkiraan kemampuan
rem 95% pada jalan lurus. Derau hanya diterapkan ke tujuh sinar. Hasil di sirkuit ini
belum menguji kesalahan sensor laju atau jarak, permukaan licin, atau pengereman saat miring.

```bash
python tools/motor/penjaga_motor.py --out uji_motor_baru.json
python tools/motor/replay.py
python tools/motor/uji_instrumen.py --out instrumen_baru.json
```

**Ketika pengukur kecepatan dan jarak juga meleset.** Untuk tiap profil, saya mengulang
10.000 skenario baru (seed 71000–71099) dengan tiga pengendali. Ketiganya membaca sensor
yang sama. Versi dengan cadangan memperkirakan laju lebih tinggi dan jarak lebih pendek
sebesar dua simpangan baku. Nilai derau sintetis ini dipilih untuk menguji simulator.

| Derau laju dan jarak | Jatuh tanpa bantuan | Dengan penjaga | Dengan cadangan | Tambahan rata-rata waktu dengan cadangan |
|---|---:|---:|---:|---:|
| 0,1 km/j dan 0,05 m | 31 | 14 | 0 | 0,001 s |
| 0,5 km/j dan 0,25 m | 104 | 73 | 4 | 0,041 s |
| 1 km/j dan 0,5 m | 333 | 264 | 8 | 0,166 s |

Selisih waktu dihitung terhadap klon asli, hanya pada skenario yang dituntaskan ketiganya.
Cadangan lebih aman dalam uji ini, dengan konsekuensi waktu lap. Replay di browser masih
memakai penjaga tanpa cadangan agar perbandingan uji ke-50 tetap sama.

**Apakah riwayat sensor membantu?** Klon tetap memakai bacaan mentah. Penjaga baru
memadukan 35% bacaan terbaru dengan 65% prediksi dari langkah sebelumnya dan pedal
yang benar-benar dipakai. Jarak diatur ulang saat sensor jenuh atau berganti polisi
tidur. Prediksi mengasumsikan jalan lurus. Cadangannya 1,5 kali simpangan baku.
Pilihan ini menang dari empat kombinasi pada seed 882000–882019, berdasarkan jumlah
lap bersih lalu waktu berpasangan. Pembanding memakai cadangan dua simpangan baku.

| Derau laju dan jarak | Jatuh pembanding | Jatuh filter | Pulih | Regresi | Sama-sama bersih | Selisih waktu rata-rata filter |
|---|---:|---:|---:|---:|---:|---:|
| 0,1 km/j dan 0,05 m | 0 | 0 | 0 | 0 | 10.000 | −0,00029 s |
| 0,5 km/j dan 0,25 m | 2 | 0 | 2 | 0 | 9.998 | −0,024 s |
| 1 km/j dan 0,5 m | 6 | 1 | 6 | 1 | 9.993 | −0,083 s |

Setiap baris memakai 10.000 pasangan lap dengan seed uji 892000–892099.
Ketiga tingkat derau memakai urutan acak yang sama dengan skala berbeda.
Waktu hanya dibandingkan pada lap yang sama-sama bersih. Filter membantu delapan
kali, tetapi motor ke-10 pada seed 892003 justru jatuh dengan filter. Hasil ini
terbatas pada satu sirkuit dengan derau sintetis dan sedikit kejadian jatuh.

Bandingkan [saat filter membantu](docs/motor.html#filter) dan
[saat filter gagal](docs/motor.html#regresi). Tombol **Selisih pertama** dan
**Sebelum jatuh** menghentikan replay tepat di keputusan terkait. Ganti penjaga
untuk melihat waktu yang sama, selama kedua rekaman masih tersedia.

```bash
python tools/motor/filter_penjaga.py --out validasi_baru.json --pekerja 4
python tools/motor/filter_penjaga.py --validasi validasi_baru.json --out uji_baru.json --pekerja 4
```

**Apa yang berubah di latihan?** Di `jalur_aman.py`, empat busur lingkaran tersambung mulus ke bagian
lurus. Ahli melihat lebih jauh dan mengoreksi penyimpangan dengan lebih pelan agar motor sempat miring.
Hanya ahli yang memakai peta. Klon belajar dari sensor dan contoh koreksi ahli lewat DAgger.
Untuk memeriksa margin minimum, program mengecek juga titik di antara dua frame tempat tepi jalan
terdekat berganti. Ini menangkap potongan rumput yang sangat pendek di sudut dalam.

**Hasil simulasi di sirkuit yang sama**

| Model | Iterasi latihan bersih | Lap normal | Margin minimum | Lolos uji derau |
|---|---:|---:|---:|---:|
| Klon awal, dengan sensor miring | 2/16 | 42,7 s | 0,32 m | 19/100 |
| Klon jalur aman, tanpa sensor miring | 15/16 | 49,6 s | 2,81 m | 99/100 |

Dari 18 konfigurasi, tiap konfigurasi mengirim klon tercepat yang finis bersih. Urutan seleksi
adalah jumlah finis bersih di 32 uji validasi, jumlah iterasi latihan bersih, lalu waktu lap.
Pemenang memakai radius 13 m, target tikungan 9 m/s dan target lurus 17 m/s. Setelah pemilihan,
kedua klon menerima 100 urutan gangguan baru yang sama. Tiap langkah menambahkan derau normal
independen pada tujuh jarak sensor (simpangan baku 20 cm, hasil dibatasi 0–40 m).

**Jujur soal hasilnya.** Klon baru jauh lebih konsisten tetapi lebih lambat. Semua uji memakai
peta dan fisika motor yang sama. Belum ada bukti hasilnya berlaku di trek lain atau di Unity.
Model, kecepatan, dan contoh latihan ikut berubah, jadi hasil ini belum bisa menjelaskan pengaruh
satu faktor saja. Iterasi DAgger berbagi data dan tidak independen.

**Seberapa banyak yang berubah karena cara ahli menyetir?** Aku melatih ulang setiap metode dengan
seed 1, 2, dan 3, masing-masing 16 iterasi. Semua klon di percobaan tambahan ini tanpa sensor miring
dan memakai presisi penuh. Jumlah iterasi dengan finis bersih meningkat di setiap seed.

| Contoh dari ahli | Total iterasi bersih |
|---|---:|
| Jalur evolusi dan pengendali lama | 1/48 |
| Jalur melengkung dan profil kecepatan baru, pengendali lama | 29/48 |
| Jalur dan profil baru, pandangan lebih jauh dan koreksi lebih halus | 44/48 |

Riwayat ada di [ulang_latihan.json](tools/motor/hasil/ulang_latihan.json).
CI mengecek konsistensi arsip dan menyimulasikan ulang model terpilih. Pelatihan penuh dijalankan terpisah.

**Cara mengulang dari root repo** dengan dependensi Python proyek. Gunakan folder cache baru jika
mengubah algoritma. Pelatihan penuh bisa lama. Setiap konfigurasi disimpan agar bisa dilanjutkan.
Eksperimen ini memakai Python 3.14.6, NumPy 2.5.4 dan scikit-learn 1.9.1 di Anaconda Windows.
Saat melatih, `OPENBLAS_NUM_THREADS` dan `MKL_NUM_THREADS` disetel ke `1` di proses latihan.
Versi pustaka dan operasi numerik bisa memengaruhi hasil. Untuk memutar replay cukup buka HTML.

```bash
python tools/motor/uji_sensor.py --grid Temp/latihan_motor --out tools/motor/hasil/klon_aman.json
python tools/motor/replay.py
python tools/motor/ulang_latihan.py tools/motor/hasil/klon_aman.json --out tools/motor/hasil/ulang_latihan.json
```

Untuk mencoba hanya konfigurasi pemenang tanpa menimpa model yang dipakai replay, jalankan
`python tools/motor/jalur_aman.py --radius 13 --tikungan 9 --lurus 17 --out cek_motor.json`.

**Catatan reproduksi.** Eksperimen awal memakai ekspor lama yang membulatkan bobot DAgger dan selalu
menulis sembilan masukan di metadata. Bobot klon bersensor miring sebenarnya menerima sepuluh masukan.
Arsip lama tetap utuh. Ekspor baru mengikuti bentuk jaringan dan menyimpan presisi penuh untuk mobil
dan motor. Melatih ulang dengan ekspor baru bisa menghasilkan keputusan berbeda dari arsip.

**Bagaimana dengan mobil?** Saat DAgger dilatih ulang dengan ekspor presisi penuh dan rekaman
contoh yang sama, klon mobil finis bersih dalam **40,2 s**. Ini satu hasil latihan ulang.
Peringkat turnamen lama di bawah tetap memakai klon arsip 42,3 s. Bobot, grafik, dan riwayat
latihan baru disimpan terpisah di [hasil/presisi](tools/turnamen/hasil/presisi).

```bash
python tools/turnamen/dagger.py --out tools/turnamen/hasil/presisi --rekaman tools/telemetri/contoh_data/Rekaman
```

---

## 🏆 Turnamen AI

`tools/turnamen/turnamen.py` mengadu lima pembalap AI di sirkuit & fisika yang sama (start diam):

![Turnamen AI: lima pembalap di sirkuit yang sama](tools/turnamen/hasil/turnamen.gif)

| Peringkat | Pembalap | Hasil |
|---|---|---|
| 🥇 | **Optimal** (garis hibrida jalur terbuka: evolusi + L-BFGS) | 33,78 s |
| 🥈 | **Motor** (evolusi 300 generasi, fisika miring) | 37,20 s |
| 🥉 | **Evolusi** (mobil, seleksi alam 150 generasi) | 38,20 s |
| 4 | **Klon + DAgger** (meniru, lalu belajar dari kesalahannya) | 42,30 s, bersih tanpa BRAK |
| 5 | **Klon (meniru saja)**, behavior cloning dari rekaman lap | gugur di 27% lap |

```bash
cd tools/turnamen
python dagger.py          # latih klon + DAgger (~4 menit) -> hasil/dagger.png, hasil/klon_dagger.json
python turnamen.py        # -> hasil/turnamen.gif (animasi + papan peringkat)
```

### Kenapa klon "meniru saja" gugur?
Klon hanya belajar dari rekaman saat mobil *berada di jalur yang benar*.
Begitu sedikit melenceng, ia masuk ke situasi yang tidak pernah ada di data, tidak tahu cara kembali,
dan kesalahannya menumpuk (*compounding error / distribution shift*). Inilah alasan
mobil otonom tidak cukup hanya meniru manusia.

### Penyelamatnya: DAgger
**DAgger** (*Dataset Aggregation*, Ross dkk. 2011), diulang 20 kali:
1. Klon menyetir sendiri (awalnya dibantu ahli, bantuannya berkurang setengah tiap iterasi),
   lalu **semua situasi yang ia alami direkam, termasuk saat melenceng**
2. Seorang **ahli** memberi label "di sini harusnya setir & gas sekian". Ahlinya adalah pengemudi
   *pure pursuit* (algoritma klasik mobil otonom) yang mengikuti garis balap optimal.
3. Data digabung, klon dilatih ulang

![Perkembangan klon per iterasi DAgger](tools/turnamen/hasil/dagger.png)

Yang menarik dari hasilnya:
- **Klon akhirnya bisa finish bersih**, dari sebelumnya gugur di tikungan pertama.
- **Muridnya lebih cepat dari gurunya**: klon 42,3 s, ahli pure pursuit 44,5 s. Ahli dibuat
  berhati-hati (mengerem dengan margin), sedangkan klon juga belajar dari rekaman lap manusia yang lebih berani.
- **Kemajuannya tidak mulus**: iterasi yang finish dan yang gugur bergantian. Karena itu klon yang
  dipakai adalah yang **terbaik saat diuji** (iterasi 17), bukan yang terakhir. Cara ini juga dipakai di makalah DAgger aslinya.
- Klon tetap **hanya memakai sensor** (7 sinar, kecepatan, jarak polisi tidur). Hanya ahli yang
  boleh "curang" melihat posisi persis mobil.

---

## 🚀 Langkah instalasi (sekali saja)

### 1. Install Unity
1. Download **Unity Hub** dari https://unity.com/download lalu install.
2. Buka Unity Hub, login (akun Unity gratis), pilih lisensi **Personal** (gratis).
3. Tab **Installs**, klik **Install Editor**, pilih versi **Unity 6 LTS** (6000.x).
   - Centang modul **Microsoft Visual Studio Community** (editor kode C#) kalau belum punya.
   - Sekitar 5–10 GB, jadi pastikan internet & ruang disk cukup.

### 2. Buat project Unity
1. Unity Hub, **New project**, template **Universal 3D** (URP).
2. Nama project: `JalananNusantara`
3. Lokasi: **`C:\UnityProjects`** ⚠️ **Jangan di dalam OneDrive!**
   Folder `Library` Unity berisi ribuan file yang terus berubah. OneDrive akan
   sibuk sync dan bisa membuat Unity error atau file terkunci.
4. Klik **Create project** dan tunggu sampai editor terbuka.

### 3. Masukkan starter kit
Copy folder `Assets\_JalananNusantara` dari sini ke project Unity:

```
DARI : ...\OneDrive\Documents\ngulik\JalananNusantara\Assets\_JalananNusantara
KE   : C:\UnityProjects\JalananNusantara\Assets\_JalananNusantara
```

Copy juga file `.gitignore` ke `C:\UnityProjects\JalananNusantara\`.

Kembali ke Unity. Ia akan meng-compile script otomatis (lihat spinner di kanan bawah).
Pastikan **tab Console** tidak ada error merah.

### 4. Bangun scene, lalu main!
1. Menu atas: **Jalanan Nusantara → Buat Scene Tahap 1**
2. Tunggu sebentar. Sirkuit, gedung, dan mobil merah akan muncul.
3. Tekan tombol **▶ Play** di atas.
4. Pilih otak hijau dan kuning di jendela Game, lalu klik **Mulai balapan**.
   Simulasi berhenti sementara sampai kamu menekan tombol itu. Jika memakai scene lama,
   buat ulang scene lewat menu di langkah pertama agar panel muncul.

| Tombol | Fungsi |
|---|---|
| W / ↑ | Gas |
| S / ↓ | Rem, lalu mundur kalau sudah berhenti |
| A D / ← → | Belok |
| Spasi | Rem tangan (bisa untuk drift 😎) |
| R | Kembali ke garis start (lap di-reset) |
| F | Tegakkan mobil kalau terguling |
| G | Tampilkan/sembunyikan ghost car |
| H | Sembunyikan/tampilkan bantuan |
| C | Cuaca: cerah ↔ hujan (grip × 0,7, rival ganti otak segala cuaca) |

Gamepad (Xbox/PS) juga didukung: RT gas, LT rem, stik kiri setir.

---

## 🔧 Tugas "ngulik" Tahap 1

Tahap 1 belum selesai hanya karena mobilnya bisa jalan. Supaya benar-benar paham,
kerjakan tugas berikut (sambil belajar C# & Unity):

- [ ] **Tuning handling.** Pilih `Mobil_Pemain` di Hierarchy, lalu ubah nilai di Inspector
      (`maxMotorTorque`, `maxSteerAngle`, `centerOfMassOffset`, `downforce`).
      Catat efeknya. Bisa bikin mobil terguling? Kenapa?
- [ ] **Penggerak roda depan / 4WD.** Ubah centang `drive` di daftar `wheels`.
      Rasakan bedanya (understeer vs oversteer).
- [x] **Lap timer + checkpoint + ghost car** ✅ (sudah dibuat, lihat folder `Scripts/Race`)
- [ ] **Pecahkan rekor.** Coba tembus di bawah 1 menit, lalu kalahkan ghost-mu sendiri!
- [ ] **Ganti model mobil.** Download model mobil gratis (Unity Asset Store / Kenney.nl /
      Sketchfab), lalu ganti kotak merahnya.
- [ ] **Suara mesin.** `AudioSource` dengan pitch yang naik sesuai kecepatan.
- [ ] **Git.** `git init`, commit pertama, lalu push ke GitHub. Mulai bangun portofolio dari hari ini!

Sistem lap + checkpoint sudah siap, jadi pondasi untuk **Tahap 2: AI belajar menyetir** sudah ada. 🤖

---

## ❓ Masalah umum

| Masalah | Solusi |
|---|---|
| Menu "Jalanan Nusantara" tidak muncul | Ada error compile. Cek tab Console dan pastikan folder `Editor` ikut ter-copy |
| Mobil tidak bergerak saat ditekan W | Klik dulu jendela **Game** supaya fokus keyboard pindah ke game |
| Objek berwarna pink/magenta | Shader tidak cocok. Pastikan template project **Universal 3D (URP)**, lalu jalankan ulang menu Buat Scene |
| Error `InvalidOperationException ... Input System` | Edit → Project Settings → Player → *Active Input Handling* → pilih **Both** |
| Mobil bergetar / memantul | Turunkan `spring` di WheelCollider, atau naikkan `damper` |
