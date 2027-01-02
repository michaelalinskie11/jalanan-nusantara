# Kupe Cakrawala di Blender

## Model terindeks untuk Jelajah

Gunakan M4-520.blend dari sesi studio. Angka nol melewati render Cycles.
Pilih nama keluaran yang belum dipakai. Simpan berkas JavaScript di
docs/kupe-jelajah.js setelah ekspor berhasil.

```powershell
blender -b Builds/MCP520/M4-520.blend --python-exit-code 1 -P tools/blender/panel_g82.py -- Builds/G525 960 0
blender -b Builds/G525/G82.blend --python-exit-code 1 -P tools/blender/optik_g82.py -- Builds/G542 960 0
blender -b Builds/G542/G82.blend --python-exit-code 1 -P tools/blender/jelajah_web.py -- Builds/kupe542.js
Copy-Item -LiteralPath Builds/kupe542.js -Destination docs/kupe-jelajah.js
python tools/rilis_web.py --out Builds/Web542.zip
python tests/ukur_jelajah.py Builds/Web542.zip Builds/Web542J
python tests/ukur_jelajah.py Builds/Web542.zip Builds/Web542K --kuning
python tests/ukur_fps_jelajah.py Builds/Web542.zip --detik 20
```

Chrome lokal dan websocket-client diperlukan untuk memeriksa paket.
Enam kelompok geometri memakai indeks 16 bit masing-masing. Satu roda
dan satu kaliper digunakan di empat posisi. Koordinat roda di sini hanya
untuk tampilan. Lampu belakang memiliki buffer tambahan untuk pengereman.
Periksa keterbacaan pelat dari luar di kedua ujung mobil.

Jalankan optik_g82.py hanya pada salinan hasil panel_g82.py. Perubahan
panel dan posisi lampu bersifat kumulatif. Opsi terakhir mengatur sampel
Cycles. Ekspor web memakai versi ringan untuk pantulan dan kamera jauh.
Lensa bening digambar setelah karoseri dalam tampilan orbit depan.
Pengukuran FPS memakai waktu browser sebenarnya dengan akselerasi yang
tersedia di Chrome lokal. Hindari menjalankan render lain bersamaan.

## Profil prosedural untuk arena dan cadangan Jelajah

Jalankan dari akar repo dengan Blender 4.5 LTS dan Chrome. Gunakan
nama keluaran baru setiap kali. Skrip pertama menulis titik kontrol
dari Blender ke blok BEGIN BLENDER G82 dalam docs/sirkuit.js.

```powershell
blender -b --factory-startup --python-exit-code 1 -P tools/blender/g82.py -- Builds/Profil.blend
python tools/blender/ambil_kupe.py --jelajah Builds/Mesh.json
blender -b Builds/Profil.blend --python-exit-code 1 -P tools/blender/g82.py -- Builds/Jelajah.blend Builds/Mesh.json
```

Untuk menyunting profil, buka Profil.blend, tampilkan koleksi
**Profil sebelum panelM4**, geser titik dalam Edit Mode, lalu simpan.
Ganti perintah pertama dengan perintah berikut sebelum mengambil ulang mesh.

```powershell
blender -b Builds/Profil.blend --python-exit-code 1 -P tools/blender/g82.py -- Builds/ProfilBaru.blend
```

Gunakan ProfilBaru.blend di perintah terakhir. Pertahankan urutan X
menaik untuk bahu dan atap. Renderer mencerminkan jalur lampu ke sisi lain
dan menerapkan transformasi panelM4. Jelajah.blend berisi salinan mesh
eksterior akhir. Perubahan langsung pada segitiga salinan tidak dikirim
kembali ke web. Material Blender untuk pratinjau. Uji lampu rem dan
pantulan asli di kota.html#m4.

## Foto M4 dengan Cycles

Gunakan eksterior Jelajah hasil langkah sebelumnya sebagai masukan.
Pilih folder keluaran yang belum ada. Dua angka terakhir menentukan
lebar gambar dan jumlah sampel.

```powershell
blender -b Builds/Jelajah.blend --python-exit-code 1 -P tools/blender/foto_g82.py -- Builds/FotoBaru 1440 32
```

Buka Studio.blend untuk menyunting adegan depan. Gunakan Depan.png,
Belakang.png dan Samping.png untuk memeriksa proporsi serta jarak
roda ke sepatbor. Skrip menyesuaikan kamera dan pantulan
lampu setelah menyimpan adegan depan. Revisi panel dan lampu pada
salinan ini terpisah dari sumber WebGL. Jangan gunakan Studio.blend
sebagai masukan ulang karena koreksi geometri akan diterapkan dua kali.

## Adegan hasil sesi MCP

Gunakan Studio.blend dari langkah foto sebagai masukan sekali saja.
Contoh berikut membangun ulang salinan lokal tanpa membutuhkan MCP aktif.

```powershell
blender -b Builds/FotoBaru/Studio.blend --python-exit-code 1 -P tools/blender/studio_mcp.py -- Builds/McpBaru
```

Di G82-MCP.blend gunakan frame 1 untuk depan, 2 untuk belakang,
3 untuk samping. Tentukan nama keluaran yang berbeda untuk tiap sudut.
Untuk sesi interaktif, jalankan Blender dengan argumen tambahan
`--addons blender_mcp` setelah memasang add-on MCP for Blender.
Add-on mengizinkan eksekusi Python lewat koneksi lokal. Gunakan hanya
dalam sesi tepercaya dan hentikan server di panel MCP setelah bekerja.

### Revisi studio 520

Gunakan keluaran studio_mcp.py sebagai masukan. Pilih folder baru.

```powershell
blender -b Builds/McpBaru/G82-MCP.blend --python-exit-code 1 -P tools/blender/profil_520.py -- Builds/Revisi520
```

Buka M4-520.blend. Frame 1, 2 dan 3 menampilkan Depan, Belakang dan
Samping. Untuk menyimpan ketiga gambar dengan nama berbeda, gunakan
`blender -b Builds/Revisi520/M4-520.blend -o //Sudut-### -a`.
Jarak roda dan arah setir hanya berlaku dalam adegan foto.

### Kulit bodi dengan Subdivision Surface

Gunakan M4-520.blend sebagai masukan. Keluaran baru berisi G82.blend
dan tiga render internal. Lebar bodi, jarak sumbu dan jarak antar pusat
roda kiri dan kanan diperiksa terhadap [sketsa dimensi BMW](https://www.bmw-me.com/content/dam/bmw/marketMIDEAST/common/technicaldata/BMW_4_Series_Coupe_M_NEDCold_G82/images/bmw_m4_competition_coup%C3%A9/bmw-4-series-coupe-m-automobiles-technical-data-sketch.jpg).

```powershell
blender -b Builds/Revisi520/M4-520.blend --python-exit-code 1 -P tools/blender/panel_g82.py -- Builds/UjiPanel 640 3
```

## Studio

Unduh [kupe.glb](../../docs/kupe.glb) atau buka salinan di folder docs.
Di Blender pilih **File → Import → glTF 2.0**. Sumbu roda depan dan belakang
terpisah. Putar objek Roda agar tapak ikut berputar tanpa memutar kaliper.
Gunakan objek Poros untuk mengarahkan roda beserta kalipernya.

Di [Studio](../../docs/studio.html#kabin), pilih Kabin, Dasbor, atau Jok.
Setir dan dasbor memakai geometri game dengan penyesuaian untuk bodi Studio.
Jarum instrumen diam dan layar tengah mati. Kedua jok memakai satu mesh.
Di koordinat GLB, hidung mobil menghadap +X dan kursi pengemudi berada di +Z.
Saat memeriksa ekspor, lihat dari kursi pengemudi dan pastikan layar tengah
berada di kiri setir serta tulisan Nusantara terbaca.

## Cahaya senja

Buka `studio.html?cahaya=senja` atau pilih Senja di menu Cahaya. Peta HDR
menyinari pratinjau Studio saja. GLB menyimpan tiga lapisan pernis sesuai
varian cat. Untuk membandingkan di Blender, pilih senja.hdr sebagai
Environment Texture pada World dengan proyeksi Equirectangular.
Jalankan `python tools/blender/senja.py Temp/senja.hdr` untuk membuat ulang
peta dari rumus langit, matahari, dan siluet atap tanpa unduhan tambahan.

## Membuat ulang aset

Jalankan dari akar proyek. Gunakan nama keluaran baru. Chrome atau Edge
dengan WebGL diperlukan saat mengambil geometri.

```powershell
python tools/blender/ambil_kupe.py Temp/mesh-kupe.json
python tools/blender/ekspor_glb.py Temp/mesh-kupe.json Builds/Kupe.glb
python tools/blender/periksa.py Builds/Kupe.glb
```

Skrip pertama menyisipkan pengambilan data ke salinan sementara sirkuit.js.
Skrip kedua membentuk normal permukaan, memisahkan material, dan menggunakan
geometri roda bersama. Warna dipetakan ke material PBR. Kode jingga, lasem
dan giok disimpan dalam KHR_materials_variants. Aplikasi yang mengabaikan
ekstensi ini menampilkan jingga sebagai warna dasar. Emblem dan teks pelat
diambil dari dua baris atlas WebGL dan disimpan sebagai PNG di dalam GLB.
Studio di docs/studio.html memerlukan
koneksi internet untuk memuat model-viewer dari jsDelivr. Game offline
tetap memakai renderer sebelumnya.

## Studio Blender opsional

Jika Blender 4.5 tersedia di PATH, perintah berikut membuat adegan terpisah
dengan kamera dan empat lampu. Folder keluaran harus belum ada.

```powershell
blender --background --factory-startup -t 3 --python-exit-code 1 --python tools/blender/studio.py -- docs/kupe.glb Builds/StudioKupe
```

Belum teruji di Blender lokal. Windows Code Integrity memblokir pemuatan
cycles_kernel_oneapi_aot.dll sebelum Blender dapat memulai skrip.
Pertahankan perlindungan Windows. Ekspor GLB dan penampil web bisa digunakan
tanpa menjalankan Blender.
