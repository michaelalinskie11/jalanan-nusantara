# Inventaris visual Cakrawala

## Kampung Pisang di jelajah WebGL

["Asia 3D Assets" by PandhuWibowo](https://github.com/PandhuWibowo/asia-3d-assets),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Sumber memakai [revisi 30a47588](https://github.com/PandhuWibowo/asia-3d-assets/tree/30a47588d8434daa98118cc734a7a781822208d5).

Salin tiga berkas dari revisi tersebut ke satu direktori tanpa mengubah nama.

- `assets/buildings/kampung_house/kampung_house_lod2.glb`
- `assets/nature/banana_plant/banana_plant_lod2.glb`
- `assets/vehicles/becak/becak_lod2.glb`

Jalankan `python tools/impor_kampung.py DIREKTORI` untuk membuat ulang
`docs/aset-kampung.js`. Konverter memeriksa SHA-256, menggabungkan translasi
roda, memadatkan posisi, normal dan UV serta menyimpan tekstur warna asli.
Renderer mengubah skala, warna cat dan pencahayaan. Peta normal dan kekasaran
GLB tidak diimpor. Perangkat dengan delapan unit tekstur memakai warna dasar.
Untuk becak keliling di Gang Pisang, renderer memisahkan kelompok ban,
pelek dan jeruji dari bodi setelah dekode. Poros mengikuti koordinat model
LOD2. Pengayuh, animasi kaki, gardu, balkon dan hiasan teras dibuat dari
geometri lokal. Bila model diganti, periksa urutan bagian dan pusat roda.

## Dipakai di WebGL dan Unity

Scene Kota Unity memakai salinan JPEG Asphalt 01 di
`Assets/_JalananNusantara/Textures/asphalt_01.jpg`. Jika tekstur tidak tersedia,
pembuat scene kembali memakai aspal prosedural. Gedung dan trotoar Kota memakai
`Textures/concrete_wall_001.jpg` dengan pengulangan setiap 4 m dan 2,5 m.
Tanpa foto beton, warna asli tetap dipakai. Scene Sirkuit tidak memakai kedua tekstur.

Dua JPEG warna dasar berukuran 1K disimpan sebagai data URL dalam
`docs/bahan-kota.js` agar WebGL dapat membacanya dari ZIP tanpa server.
Keduanya tersedia dengan [lisensi CC0 Poly Haven](https://polyhaven.com/license).
WebGL membuat normal dan kekasaran mikro dari kode di sirkuit.js.
Dua JPEG tadi hanya menyumbang warna dasar. Kendaraan dan bangunan dibuat dari kode.

| Aset | Berkas asli | Ukuran |
| --- | --- | ---: |
| [Asphalt 01](https://polyhaven.com/a/asphalt_01) | [JPEG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_01/asphalt_01_diff_1k.jpg) | 739.513 byte |
| [Concrete Wall 001](https://polyhaven.com/a/concrete_wall_001) | [JPEG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_001/concrete_wall_001_diff_1k.jpg) | 79.320 byte |

## Sampul Pasar malam dan Garasi

Sampul utama `docs/jalan-pasar.webp` dirender oleh WebGL Cakrawala
tanpa antarmuka. Kamera Kejar mengikuti kupe giok di ruas timur.
Kendaraan ditempatkan untuk pengambilan gambar pada (100, −18) dengan laju
23 m/s dan angkot pada (97, −2) dengan laju 17 m/s, keduanya menghadap
utara. Waktu animasi 12 detik, malam dan hujan penuh. Simpan kanvas
1018 × 549 piksel CSS dengan rasio 1,15 sebagai WebP berkualitas 0,92.
Gambar ini tidak mewakili jarak antar kendaraan di setiap lap.
Semua geometri, papan dan pencahayaan berasal dari proyek ini.

Keempat foto sampul diperbarui 29 Desember 2026 dengan kupe giok.
Foto garis start berasal dari balap.html#fajar.
Foto kedai kopi di `docs/etalase-malam.webp` berasal dari
`balap.html#etalase` pada sudut −60° dan zoom 80%. Gunakan
`python tests/uji_sentuh.py --sampul Temp/sampul-baru` untuk
mengekspor empat foto dari tiga lokasi dan satu pembanding etalase
tanpa pantulan planar. Kedua gambar etalase memakai sesi yang sama.

Foto sampul `docs/pendopo-senja.webp` dan `docs/pendopo-malam.webp`
berasal dari Garasi 3D proyek ini. Sudut kamera 104° dan zoom 80%.
Versi malam memakai pratinjau hujan. Untuk membuat ulang keduanya,
jalankan `python tests/uji_sentuh.py --pendopo Temp/foto-pendopo`
dengan nama folder baru. Pengujian memakai Chrome dengan layar
1100 × 810, skala 1 dan pengurangan gerakan. Kanvas ekspor dikodekan
langsung ke WebP pada kualitas 0,95. Tombol unduhan pemain tetap PNG.

## Perbandingan kupe

Enam gambar `docs/kupe-*.png` adalah ekspor langsung Garasi pada siang,
senja dan malam tanpa hujan. Desain awal berasal dari commit `836767e`.
Gunakan lebar jendela 1050 × 780 piksel, skala perangkat 1, sudut −158° dan
zoom 150%. Hasil PNG pada Chrome saat pengambilan berukuran 971 × 522 piksel.

## Perbandingan malam hujan

`docs/hujan-awal.png` dan `docs/hujan-kini.png` berasal dari ekspor PNG
Garasi Cakrawala pada sudut eksterior −125° dan zoom 100%. Gambar awal
memakai versi sebelum penambahan pantulan kota pada cat dan kaca. Gambar
baru juga memuat pantulan aspal, lampu kios dan aksesori kupe. Keduanya
diambil dengan pengurangan gerakan melalui `tests/uji_sentuh.py --foto`.
Gunakan `eksterior-malam-hujan.png` dari hasil ekspor untuk memperbarui
gambar baru. Simpan gambar awal agar perbandingan tetap dapat direproduksi.

## Kandidat yang belum diimpor

| Kandidat | Keputusan |
| --- | --- |
| [Mud Road Pure Sky](https://polyhaven.com/a/mud_road_puresky) | Langit mendung untuk URP. HDR 1K sekitar 1,1 MB. CC0. |
| [Island Tree 01](https://polyhaven.com/a/island_tree_01) | Pohon pesisir CC0. Buffer glTF sekitar 61 MB, ukuran lengkap belum terverifikasi. Tunda sampai ada versi ringan. |
| [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) | Tekstur batang CC0. JPEG 1K sekitar 2 MB. Prioritaskan bentuk daun terlebih dahulu. |
| [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | Referensi cat dan kaca. GLB sekitar 11,8 MB. Model Eric Chadwick berlisensi CC BY 4.0, logo punya ketentuan terpisah. Belum dipilih untuk distribusi. |
| [Free Low Poly Vehicles Pack](https://sketchfab.com/3d-models/free-low-poly-vehicles-pack-cb7640039e7a40679a53be705ebff50e) | Halaman menunjukkan perbedaan antara deskripsi dan kolom lisensi. Tunda impor. |

Ukuran kandidat berdasarkan metadata berkas pada 20 Desember. Periksa kembali sebelum mengunduh.
