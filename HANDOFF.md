# Melanjutkan Jalanan Nusantara

Pembaruan 22 Desember 2026. Baca AGENTS.md untuk aturan kerja, PROGRESS.md
untuk hasil eksperimen dan ROADMAP.md untuk arah produk. Periksa `git status -sb`
dan `git log -8 --oneline` sebelum mengubah kode. Pertahankan perubahan lokal.
Gunakan instruksi pemilik yang berlaku di sesi aktif untuk izin akses dan publikasi.

## Posisi proyek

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
  Garasi hanya untuk pratinjau. Pertahankan pemisahan grip visual dari
  fisika balap dan uji tombol Esc, PNG serta pengaturan ulang grafis.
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

## Pemeriksaan

Gunakan Python dengan dependensi dari requirements.txt dan pytest. Jalankan
perintah di AGENTS.md, termasuk uji Chrome dari sumber dan ZIP terbaru.
Paket lokal di Builds/ tidak masuk Git. Buat ulang melalui tools/rilis_web.py
dan tools/rilis_unity.py. Akses GitHub, kredensial, izin perangkat dan riwayat
percakapan tidak disimpan di berkas ini.
