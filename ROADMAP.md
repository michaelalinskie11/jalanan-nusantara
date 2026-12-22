# Jalanan Nusantara · arah pengembangan

Target demo pertama adalah satu putaran di Distrik Cakrawala yang bisa dimainkan
dan dipahami. Pemain dapat mengemudi sendiri, mengambil alih sebagian kendali dari AI,
lalu melihat mengapa hasil dua percobaan berbeda.

## 20 Desember · Cakrawala di browser

- [x] Ruko, angkringan, gerobak, halte dan kabel jalan.
- [x] Aspal dan beton berbasis foto yang bisa dibuka offline.
- [x] Senja, bayangan memanjang dan pantulan pada mobil.
- [x] Perbandingan visual pada [halaman proyek](docs/index.html#cakrawala).
- [x] Mode foto replay dengan waktu, sudut, jarak dan ekspor PNG lokal.
- [x] Alat periksa jumlah segitiga dan kesetaraan piksel lima kamera.
- [x] Periksa marka, kendaraan dan tepi jalan saat hujan malam dari Kejar dan Kabin.
- [x] Tambahkan ringkasan kelancaran lap dan pengukuran otomatis berbasis jam browser.
- [ ] Ulangi pengukuran sambil bermain di layar laptop dan di ponsel fisik.
- [ ] Uji jarak pandang di tikungan dan saat menyalip dengan pemain lain.

## Prioritas berikutnya · Garasi Web 3D

Fokus pertama pada mobil dan kabin setir kanan di menu Garasi. Gunakan
kupe Cakrawala dan renderer WebGL yang ada untuk perbandingan awal.

- [x] Kamera Eksterior dan Kabin dengan sudut serta zoom terpisah.
- [x] Pencahayaan siang, senja dan malam dengan pratinjau hujan dan penyeka kaca.
- [x] Uji Esc, ekspor PNG dan Balap dari Garasi.
- [x] Bandingkan foto eksterior pada sudut tetap sebelum dan sesudah pantulan kota.
- [x] Pantulan geometris pada jalan basah, cahaya kios dan detail kupe.
- [x] Proyeksikan penyeka ke kaca depan saat menoleh dan mengubah zoom.
- [x] Buka Garasi malam dari portofolio dan bandingkan dua gambar pada sudut tetap.
- [ ] Periksa tekstur dasbor, keterbacaan instrumen dan silau lampu saat malam basah.
- [ ] Ukur waktu frame di laptop dan periksa
   kontrol di ponsel fisik. Pertahankan mode ringan dan peta cadangan.

## Unity · setelah impor dapat berjalan

1. Konfirmasikan jalur build yang kompatibel dengan perlindungan Windows. Simpan
   pesan kegagalan dari Editor dan cek versi toolchain, ikuti [panduan](tools/unity/README.md).
2. Setelah impor berhasil, buat ulang scene Sirkuit dan Kota di proyek khusus.
   Pastikan panel rival, empat pilihan otak hijau, tiga pilihan kuning dan cuaca berfungsi.
3. Uji mobil diam sebelum start, respons pedal dan setir, checkpoint, ghost dan reset.
   Catat laju serta posisi kedua rival pada interval yang sama dengan simulator Python.
4. Ambil gambar dari kamera dan kondisi yang sama untuk membandingkan pencahayaan.
   Build Windows baru dianggap siap diuji jika dapat dibuka pada profil bersih dan
   menyelesaikan satu lap tanpa galat Console.

## Arah visual

- Pertahankan mobil jingga, angka kecepatan yang jelas dan rambu Indonesia.
  Gunakan ruko bertingkat rendah di depan gedung tinggi agar kedalaman jalan terbaca.
- Siang menonjolkan warna asli. Senja menghangatkan permukaan yang terkena cahaya.
  Malam mengandalkan lampu jalan, lampu kendaraan dan papan toko.
- Untuk Unity, dahulukan satu mobil berukuran realistis dengan interior setir kanan,
  empat roda terpisah, titik suspensi dan kaca. Periksa hak distribusi setiap aset.
- Gunakan profil ringan untuk perangkat terbatas. Uji visibilitas, waktu frame
  dan penggunaan memori setiap kali menambahkan aset.

## Sesudah demo pertama

- Uji ML-Agents setelah perbedaan fisika Unity dan simulator terukur.
- Lalu lintas adaptif, penumpang ojol dengan Ollama lokal, lalu perluasan kota.
- Sebelum publikasi, verifikasi lisensi, kontrol, paket bersih dan performa.
  Ikuti pola commit dan push di AGENTS.md. Rilis ke itch.io menunggu izin pemilik.
