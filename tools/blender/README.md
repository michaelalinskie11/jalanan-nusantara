# Kupe Cakrawala di Blender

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
