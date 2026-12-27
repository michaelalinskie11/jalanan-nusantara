# AGENTS.md: panduan untuk agen AI (Codex, dll.)

**Serah terima 27 Desember 2026** — baca bagian “Mulai di sini” di
[HANDOFF.md](HANDOFF.md) sebelum melanjutkan. Aksesori kamera Kejar sudah
terbit di `08937bf`. Periksa latihan terbaru di `balap.html#jarak` serta
grafik jarak setelah lap. Profil kap dan sepatbor dipakai bersama di
gameplay dan ekspor Studio.
Perhatikan substitusi string
di `tools/blender/ambil_kupe.py` saat mengubah `docs/sirkuit.js`.

File ini dibaca otomatis oleh agen coding. Isinya konteks proyek, aturan kerja, dan posisi terakhir.
(Ditulis saat serah-terima dari Claude Code, 17-18 Des 2026.)

## Pemilik & cara kerja

- Pemilik: mahasiswa semester 3, suka AI + mobil/motor, **pemula Unity**. Komunikasi dalam **Bahasa Indonesia**.
- Gaya "vibe coding": agen menulis kodenya. **Setiap selesai satu perubahan, tawarkan 2-4 ide lanjutan
  yang seru**, lalu kerjakan satu per satu kalau pemilik bilang "lanjut".
- Jujur soal hasil: kalau eksperimen gagal atau hipotesis salah, tulis apa adanya (README sudah
  punya banyak bagian "jujur soal hasilnya"; pertahankan gaya itu).
- Pemilik menyetujui commit per fitur besar yang selesai dan push setiap 2–3 fitur besar
  setelah pengujian lulus. Periksa isi commit, rahasia, data pribadi dan status remote
  sebelum push. Untuk tindakan di luar pola ini, minta izin terlebih dahulu.
  Jangan ubah pengaturan GitHub tanpa izin.
- SSD laptop hampir penuh: jangan unduh/instal hal besar tanpa tanya. Jangan hapus VM Ubuntu, folder
  Videos, FC 26, atau anaconda.
- Jangan hentikan proses yang tidak kamu mulai (mis. server Ollama milik pemilik).
- LLM untuk fitur game: model **lokal (Ollama)**, bukan API berbayar.

## Proyek: Jalanan Nusantara

Game balap Unity di jalanan Indonesia dengan AI di dalamnya. Repo publik:
https://github.com/michaelalinskie11/jalanan-nusantara, halaman portofolio: GitHub Pages dari `main:/docs`.

Roadmap: 1 mobil bisa dikendarai → 2 ML-Agents → 3 lalu lintas RL → 4 penumpang ojol LLM →
5 kota prosedural → 6 rilis itch.io. **Sekarang: Tahap 1.**

**Unity Hub 4.0.3 tersedia**. Gunakan C:/Program Files/Unity/Hub/Editor/6000.7.1f1/Editor. Kompilasi statis Roslyn lulus untuk kedua jalur input. Play Mode belum diuji.

## Struktur

- `Assets/_JalananNusantara/Scripts/`: C# Unity (VehicleController, EvolvedDriver = rival AI, Cuaca = mode hujan, Race/*)
- `Assets/_JalananNusantara/Editor/Tahap1SceneBuilder.cs`: membuat scene lengkap dari menu
- `Assets/_JalananNusantara/AI/`: otak JSON yang disalin otomatis oleh skrip Python
- `tools/evolusi/`: simulator + algoritma genetika (`evolusi.py`), `gas_rem.py`, `ketahanan.py`
  (domain randomization), `hujan.py` (mode hujan), `adaptif.py` (sensor cuaca)
- `tools/garis_balap/`: optimizer garis balap + `hibrida.py` (batas teoretis 33,78 s dari diam)
- `tools/turnamen/`: turnamen AI, `dagger.py` (behavior cloning + DAgger)
- `tools/motor/`: fisika motor, DAgger, `jalur_aman.py` (jalur dan ahli), `uji_sensor.py`
  (seleksi dan uji terpisah), `ulang_latihan.py` (bandingkan ahli), `replay.py` (ekspor WebGL)
- `docs/motor.html`: replay 3D offline, kamera, visualisasi sensor dan eksperimen jaringan saraf.
  `motor-data.js` dihasilkan Python, jangan mengubah angkanya secara manual.
- `tools/telemetri/`: dashboard telemetri, pelatih AI lokal
- `docs/balap.html` dan `docs/evolusi.html` berbagi renderer `sirkuit.js` dan simulator
  `lab-ai.js`. Buat ulang data lewat `python tools/turnamen/arena.py` dan
  `python tools/evolusi/lab.py`. Jangan edit data JS secara manual.
- Di Tantang AI, mode hujan memakai otak_adaptif_tangguh.json (98 bobot + 8 bobot cuaca).
  Grip dan rem berubah sesuai waktu simulasi. Lawan tetap pembanding kering.
  Periksa paritas model dan tinjauan lap jika mengubah jadwal hujan.
  Tombol N di Tantang AI mengubah pencahayaan WebGL saja. Setelah mengubah sirkuit.js,
  periksa kelima kamera, Lab Evolusi, dan replay motor di browser dengan WebGL.
- `docs/lalu-lintas.js` mengatur angkot, sedan, koreksi setir dan prediksi rem.
  `tools/turnamen/arus.cjs` melatih lima parameter setir. Seed validasi 77109 dan seed
  uji 952011 harus terpisah. Jalankan `uji_arus.cjs` dengan nama berkas baru bila logika
  berubah. Halaman balap.html#lalu-lintas membuka perbandingan di skenario validasi.
  Audit kedua di `uji_lintasan.cjs` memakai seed 972771. Parameter terakhir mengaktifkan
  pemeriksaan batas jalan saat memprediksi pengereman. Untuk eksperimen baru gunakan
  set uji terpisah dari kedua audit. Sudut rumput (429600531) sudah dipakai untuk pengembangan.
- `tools/evolusi/cek_lab.py` memverifikasi JSON sebelum dipakai sebagai `AI/otak_lab.json`
  untuk rival hijau. Pertahankan model contoh dan arsip. Mode cek_segmen di Python
  bersifat opsional agar hasil lama dapat direproduksi. Lihat uji_segmen.py untuk 32 pasang latihan.
- `tests/`: 101 tes pytest (marker `lambat`) dan 57 tes Node, CI di `.github/workflows/tes.yml`

## Perintah

```bash
# Python: Anaconda di %USERPROFILE%\anaconda3\python.exe (numpy, scipy, sklearn, matplotlib)
python -m pytest -q                 # semua tes (sekitar 3 menit)
python -m pytest -q -m "not lambat" # tes cepat
node --test tests/replay.test.cjs tests/lab-ai.test.cjs tests/balap.test.cjs   # paritas keputusan di browser
python tools/motor/replay.py        # setelah memperbarui model atau simulator
python tests/uji_browser.py         # Chrome/Edge lokal, profil sementara, di luar hitungan pytest
python tools/telemetri/pelatih_web.py --buka  # sama dengan Mulai Jalanan Nusantara.cmd
```

## Aturan teknis penting

- **Fisika bersama harus identik** di semua alat: sirkuit persegi HALF_X=100, HALF_Z=60, lebar jalan
  setengah 6; polisi tidur x=40,0,-40 di sisi utara, batas 40 km/j; GRIP 1,05 g; akselerasi 5, rem 10;
  VMAX 120 km/j; DT 0,1; wheelbase 2,7; setir maks 30°. Python: setir + = kiri. Unity: setir + = kanan.
- Jaringan saraf 10-8-2 tanh (98 bobot). Rumus C# di `EvolvedDriver.cs` diuji sama dengan Python;
  kalau mengubah salah satu, ubah keduanya dan tesnya.
- Bobot otak disimpan **presisi penuh** (pembulatan mengubah hasil; sistemnya chaos).
- Waspadai **reward hacking / celah simulasi** (sudah 5x ditemukan: penalti polisi tidur murah,
  tunneling lewat rumput, polisi tidur jadi rem gratis, dll.). Cek klaim dengan simulasi ulang.
- Dengan domain randomization, pilih otak di **set validasi tetap**, bukan "nilai tertinggi sepanjang sejarah".
- Acak parameter fisika secara **independen** saat latihan; korelasi buatan (mis. rem selalu ikut grip)
  membuat otak bersensor rapuh (*spurious correlation*).
- Unity: jangan pakai `??` pada objek Unity (fake null). Dukung Input System baru & lama (`#if ENABLE_INPUT_SYSTEM`).
  Tombol yang sudah dipakai: W A S D, panah, Spasi, R, F, G, H (bantuan), C (cuaca).
- Edit file UTF-8 dengan Python/editor, **bukan** PowerShell `Set-Content` (pernah merusak huruf).
- Grafik: palet #257de0, #f47230, #00b894, #f2a600, #ee7fac (urutan tetap), tinta #191919 / #666666.
- Setiap klaim angka di README dijaga tes; kalau angka berubah, perbarui README, `docs/index.html`
  (termasuk jumlah tes), dan tesnya.

## Posisi terakhir & ide berikutnya

Selesai: mobil + ghost + telemetri, evolusi, garis hibrida, gas/rem, motor, turnamen, DAgger,
rival Unity (hijau & kuning), uji ketahanan + domain randomization, mode hujan (Python + Unity tombol C),
otak adaptif (sensor cuaca), otak adaptif tangguh (`adaptif.py --tangguh`;
rival Unity memakainya: gas/rem 36,4 s kering, 39,6 s basah, 40/40 uji ketahanan),
turnamen ketahanan `turnamen_ketahanan.py` (100 kondisi; juara: gas/rem adaptif tangguh 99/100).

Motor DAgger: klon lama tetap di `klon_motor.json` (42,7 s, 2/16 iterasi bersih). Klon baru di
`klon_aman.json` (49,6 s, 15/16, 99/100 uji derau sensor, tanpa sensor miring). Model baru lebih
lambat. Peta dan fisika sama selama uji. Ekspor DAgger lama membulatkan bobot dan menulis 9
masukan meski sensor miring aktif. Ekspor baru mengikuti ukuran jaringan dan menyimpan presisi penuh.
Klon mobil presisi penuh ada di `tools/turnamen/hasil/presisi/` (40,2 s). Turnamen lama tetap memakai
klon arsip 42,3 s. Gunakan `dagger.py --out` untuk memisahkan hasil baru.
Pelatihan ulang 3 seed dengan sensor sama memberi 1/48, 29/48, 44/48 iterasi bersih untuk ahli
lama, jalur dan profil baru saja, lalu ditambah koreksi lebih halus. Perintah lengkap di README.

Serah-terima Codex dari commit `8db8cb1`. Panel pilihan rival sudah ditulis di
`Scripts/AI/PanelRival.cs`. Scene builder memasangkan otak sesuai mode setir masing-masing.
Tes Python memeriksa daftar aset dan bobot. Panel dan fisika belum diuji di Unity.

Eksperimen tambahan ada di `tools/evolusi/penjaga.py` (seed 48501, rival kuning di Python)
dan `tools/motor/uji_instrumen.py` (seed 71000–71099, sensor laju dan jarak). Pertahankan
lap asli, bobot dan hasil arsip. Uji motor dan mobil memakai aturan jatuh yang berbeda.

Prioritas berikutnya:
1. Saat Unity tersedia, buat ulang scene dan cek panel. Pastikan mobil diam sebelum start,
   pilih otak berbeda, tekan C sebelum dan sesudah start, lalu cek model Lab 3D, gerakan kedua rival dan Console.
2. Uji ke-50 pada 40,1 km/j berasal dari klon motor. Penjaga pedal di
   `tools/motor/penjaga_motor.py` memperbaikinya tanpa mengubah klon. Rekaman asli dan rekaman
   dengan bantuan ada di motor.html#kegagalan dan #penjaga. Seed 61200–61299 sudah dievaluasi.
   Bila mengoptimalkan lagi, gunakan set baru dan uji derau pada sensor jarak maupun laju.
3. Uji scene Tahap 1 dan ukur selisih simulator dengan Unity sebelum Tahap 2 ML-Agents.

## Handoff 18 Desember 2026

- Di browser, buka `docs/balap.html#lalu-lintas`. Bandingkan jaringan tanpa bantuan dan
  prediksi rem pada skenario Arus rapat. Pilihan Sudut rumput mereproduksi kegagalan
  dari audit pertama pada kondisi kering. Tekan N untuk malam. Kamera dan sensor bisa
  diganti saat lap maupun saat meninjau ulang. Angkot dan sedan berbasis aturan.
- Tes browser lokal menyalin HTML dan aset ke direktori sementara. Jalankan dengan
  `python tests/uji_browser.py --browser "lokasi/chrome.exe"` jika deteksi otomatis gagal.
  Di Lab Evolusi, tes browser memeriksa audit generasi 37 dan perpindahan mode latihan.
- Audit besar disimpan per blok. Tes rutin mengecek agregat dan mengulang kasus terpilih.
  Untuk audit penuh ikuti perintah di README memakai nama keluaran baru.
- Hasil baru masih lokal. Jangan commit atau push tanpa izin. Unity masih perlu diuji.

## Handoff 19 Desember 2026

- Installer Hub dan Editor ada di Downloads. Kompilasi, panel dan scene Kota masih perlu diuji.
- Uji balap.html#hujan-reda, kamera Kabin, malam, mode ringan dan pemulihan WebGL.
  Skenario 118321552 dipakai untuk pengembangan. Jangan melatih ulang pada set uji
  uji_tren.cjs. Susunan ke-40001 hingga 58000 juga sudah diuji terpisah.
  Simpan audit baru di berkas lain dan jaga prediksi lama tetap tersedia.
- Bangun ulang paket dengan tools/rilis_web.py dan tools/rilis_unity.py. Uji juga
  tests/uji_browser.py --paket Builds/Jalanan-Nusantara-Web.zip sebelum membagikan.

### Verifikasi lokal sebelum pukul 11 WIB

- 87 tes Python dan 38 tes Node lulus. Chrome menguji docs dan ZIP offline.
  cek_cuaca.cjs mengulang 201 blok cuaca dan 104 blok pembanding dengan hasil cocok.
- Uji tambahan memakai percobaan(58000).slice(40000), banding per 100 baris dan total.
  Kegagalan 19 menjadi 2 dari 54.000 lap. Hasil tambahan ada di tools/turnamen/hasil/tren_tambahan.json.
  Kasus 541186935, mulai 15 s, durasi 8,4 s, potong rumput pada langkah 160.
- Pelatih lokal qwen3.5:4b merespons setelah pemuatan awal yang lama. Klien uji pertama
  berhenti menunggu setelah 80 detik, server tetap sibuk (429). Setelah siap, uji
  polisi tidur mendapat saran yang sesuai dalam sekitar 4,5 detik. Periksa pengalaman
  saat menunggu model di browser sebelum rilis. Balapan tetap bisa diakses.
- Belum ada publikasi. Prioritas Unity tetap kompilasi, pemeriksaan Console dan
  pengukuran selisih fisika. Jangan menyimpulkan paritas dari tes Python saja.

### Lanjutan sesi siang

- Kabin memakai spion dari kamera kedua untuk area 3D minimal 560 px, kecuali grafis
  ringan. Pertahankan pemulihan viewport dan SCISSOR_TEST. Posisi spion juga dipakai
  untuk mengecualikan kaca spion dari efek hujan pada canvas 2D.
- Grafik laju, grip dan rem di ringkasan lap memakai data replay. Cek navigasi grafik,
  pengatur waktu, pembatalan tunggu pelatih dan respons 429 saat model sibuk.
- tests/uji_browser.py juga menguji ketiga halaman dengan WebGL dimatikan. Peta
  membesar otomatis saat grafis 3D tidak tersedia. Ulangi pada docs dan ZIP terbaru.
- Seluruh 800 blok uji_cuaca.cjs sudah direproduksi. Seluruh 580 blok tren telah diulang, termasuk 180 blok tambahan. File kerja audit di Temp/.

- Setelah arsip tambahan disimpan, cek_cuaca.cjs dijalankan ulang dan 201 + 104 + 45
  blok cocok. Untuk eksperimen berikutnya gunakan susunan baru di luar 58.000 ini.

- Installer Editor resmi dibuka dengan izin pemilik. Persetujuan lisensi dan login
  dilakukan pemilik. Cek instalasi Editor sebelum kompilasi. Unity Hub MSIX sudah OK.
- Uji browser memakai iframe selebar 390 piksel untuk #hujan-reda karena Chrome
  desktop dapat memaksa lebar minimum 504 piksel. Delapan skenario lulus pada docs dan ZIP.

### Unity terpasang, aktivasi masih perlu dicek

- Hub MSIX 4.0.3, Unity.exe 6000.7.1f1_d6f3d73be958. Percobaan membuat proyek
  uji gagal dengan kode 198 (belum ada lisensi aktif). Log di
  %LOCALAPPDATA%/JalananNusantara/kompilasi.log. UjiTahap1 hanya berisi Logs dan Temp.
  Jangan menimpa proyek pengguna. Login dan aktivasi oleh pengguna.
- python tools/cek_csharp.py "C:/Program Files/Unity 6000.7.1f1/Editor/Data"
  memakai Roslyn dan pustaka Unity terpasang, hanya jalur input lama.
  Kompilasi 16 skrip + 2 editor lulus. Tiga CS0649 dari BrainFile yang diisi JsonUtility.
  Cek Play Mode, Input System dan kedua scene dari proyek Universal 3D saat aktif.

### Aktivasi dan impor URP 19 Desember sore

- Aktivasi terkonfirmasi lewat log Licensing. Proyek terpisah memakai template URP
  di %LOCALAPPDATA%/JalananNusantara/KotaURP19. Kode 198 sudah selesai.
- Dua percobaan impor gagal saat Windows Smart App Control memblokir NiceIO.dll
  dan komponen build Unity (0x800711C7). Lihat cek19.log dan impor-pertama.log satu
  tingkat di atas proyek. Jangan mengubah perlindungan Windows. Belum ada hasil Play Mode.
- tools/cek_csharp.py juga menerima --input-baru. Uji kedua jalur setelah mengubah C#.
  tools/unity/UjiTahap1.cs khusus Editor untuk proyek uji. Detail aspal hanya di Kota.
  Jika mengulang, sinkronkan salinan skrip terbaru dan buat ulang scene di proyek baru.

### Sensor grip 19 Desember

- docs/balap.html#sensor-grip dan #batas-filter memulai dua perbandingan. Gunakan
  tombol pada panel akhir untuk mengulang dengan pengukuran berbeda, lalu tinjau
  selisih kendali. Mengubah konfigurasi manual mengosongkan perbandingan.
- Gangguan sintetis ±0,01 dan latensi satu langkah hanya diterapkan pada pengamatan
  AI. Simulasi dan lalu lintas tetap memakai grip asli. Filter tidak aktif secara bawaan.
- Susunan percobaan() sampai indeks 122999 sudah dipakai (58000 tren, 25000
  sensor, 40000 filter). Gunakan set terpisah untuk eksperimen baru.
- cek_sensor_grip.cjs mereproduksi 93 blok sensor dan 143 blok filter.
  Setiap blok dengan kegagalan diperiksa. Hasil hanya untuk simulasi WebGL.

### Pemeriksaan sore terakhir

- Semua 87 tes Python dan 42 tes Node lulus. Chrome memeriksa 10 skenario untuk
  sumber dan 10 untuk ZIP, termasuk 390 px dan fallback tanpa WebGL.
- Uji ulang 20.000 urutan derau pada tiap contoh di tools/turnamen/ulang_sensor.cjs.
  Jangan ubah docs/sensor-data.js manual. Regenerasi dengan argumen --web dari arsip.
  Klik tombol panel akhir di demo untuk mengulang dengan sensor berbeda. Hasil muncul
  berdampingan, termasuk waktu perbedaan kendali dan statistik derau.
- Editor terpasang dan lisensi terkonfirmasi. Impor tetap terkendala Smart App Control
  Windows. Jangan mengubah keamanan sistem. Konfirmasi Play Mode di lingkungan yang
  mengizinkan toolchain resmi Unity sebelum mengklaim game Windows siap dirilis.

- Pengulangan independen ulang_sensor.json cocok pada 44 blok (setiap blok kelima
  dan seluruh blok yang memuat kegagalan bersama saat hujan reda). Versi offline
  berisi perbandingan satu tombol dan statistik untuk kedua susunan tetap.

## Handoff 20 Desember 2026

- Impor ulang proyek KotaURP19 gagal sebelum pembuatan scene. Log cek20-18176.log
  mencatat pemblokiran Burst oleh kebijakan Windows dan IL Post Processor gagal mulai.
  Jangan mengubah keamanan Windows. Salinan proyek uji sudah menerima skrip jadwal baru.
- EvolvedDriver memakai JadwalKeputusan dengan sisa waktu langkah fisika untuk
  menghindari pergeseran akibat penjumlahan float Time.time. Buffer keluaran dipakai ulang.
- Kompilasi statis dua jalur input berhasil. Eksekusi program uji lokal diblokir Windows.
  Tes mandiri tools/unity/CekJadwal.csproj ditambahkan ke konfigurasi CI, belum dijalankan.
  Simulasi Python atas jadwal sudah diperiksa. Play Mode tetap prioritas berikutnya.

### 20 Desember malam · Cakrawala

- Buka balap.html#cakrawala, tekan Mulai balap, cek Kelancaran di ringkasan
  dan Momen pelatih di Mode foto. Perbandingan gambar ada di index.html#cakrawala.
  Lihat ROADMAP.md, PROGRESS.md dan ASET.md untuk arah dan batas pengujian.
- Pertahankan tekstur offline bahan-kota.js dan pemeriksaan hash di test_rilis_web.py.
  Di sirkuit.js material 12 dan 13 untuk dinding dan paving, 14–17 untuk
  pantulan dan pijar lampu kendaraan. Mode ringan melewati efek lampu tambahan.
- Setelah mengubah renderer ulangi tests/ukur_kota.py untuk kering, senja, basah
  dan malam, masing-masing dengan dan tanpa --ringan. Hasil 240 pasang gambar
  cocok pada audit ini. Gunakan tests/ukur_lap.py untuk waktu browser sungguhan.
  Jangan memakai keluaran waktu sintetis tests/uji_browser.py sebagai FPS.
- Chrome lulus pada sumber dan ZIP, termasuk jeda, reset, foto, 390 px dan peta
  tanpa WebGL. Uji layar laptop dan ponsel fisik masih diperlukan.
- Impor proyek URP kosong ikut gagal. Lihat tools/unity/LAPORAN_IMPOR.md.
  Tetap pertahankan perlindungan Windows. Paket sumber Unity belum diuji di Play Mode.

### 21 Desember · Persiapan pengukuran Unity

- Salin ulang tools/unity/UjiTahap1.cs ke Assets/Editor proyek uji sebelum menjalankan
  Play Mode. Log memakai kolom fisika untuk waktu langkah aktual relatif terhadap start.
  Lihat tools/unity/README.md untuk batas durasi dan pilihan cuaca.
- Kota memakai V untuk kamera kabin dan kejar, C untuk cuaca. UjiTahap1 memeriksa
  pemulihan cahaya Kota setelah hujan. Buat ulang scene dan cek tampilan manual.
  Impor URPKosong20 gagal lagi pada 21 Desember, log kosong21-9776.log.
- Setelah penghapusan Editor mandiri, gunakan `python tools/cek_csharp.py` dan
  `python tools/cek_csharp.py --input-baru`. Keduanya lulus melalui Editor Hub.
  Impor URP kosong lewat Hub tetap gagal (hub21-28052.log, event 3077).

### 21 Desember · Roda dan lampu Kota

- Setelah sinkronisasi, bangun ulang Kota. Tahap1Pelek.cs membuat satu mesh
  bersama untuk roda pemain. LampuRem.cs mengikuti brakeTorque tanpa mengubah
  fisika. Salin juga UjiTahap1.cs terbaru untuk cek pelek dan lensa saat jeda.
- Kompilasi statis dua jalur lulus. Pemeriksaan di Play Mode masih tertunda.

### 21 Desember · Bedah keputusan dan pengukuran

- Buka balap.html#lalu-lintas lalu jalankan dua lap. Pilih Bedah keputusan AI
  di bawah grafik. Cocokkan usulan jaringan memakai grip yang diamati AI,
  pedal aktual dari frames[tick][5], serta waktu prediksi dari saran[tick].bahaya.
  Uji otomatis pada 1100 px dan 390 px memeriksa ketiga tombol rekaman.
- Gunakan tests/banding_lap.py dengan folder baru dan --profil --seed 211226
  untuk mengulang seri acak. tests/profil_lap.js hanya disisipkan saat pengujian.
  Waktu webgl mengukur panggilan JavaScript dan belum mencakup seluruh kerja GPU.

### 21 Desember · Jejak keputusan Unity

- Gunakan opsi -jnTrace dengan nama CSV baru pada UjiTahap1. Ikuti
  tools/unity/README.md untuk membandingkan satu langkah per keputusan.
  Jangan gunakan jejak uji yang gagal atau terputus sebagai hasil akhir.
- tools/evolusi/evolusi.py dan tools/unity/banding_fisika.py berbagi
  langkah_mobil. Tes jejak saat ini menggunakan data sintetis. Belum ada CSV
  Play Mode dari mesin ini. Gunakan versi terbaru EvolvedDriver dan UjiTahap1 bersamaan.

### 21 Desember · Tiga Gaya

- balap.html#tiga-gaya memakai susunan awal Cakrawala dengan profil berbasis aturan.
  Pertahankan profil saat menyalin arus untuk prediksi. Susunan lama tetap bawaan.
  tools/turnamen/uji_gaya.cjs memakai seed 3100520001–3100520100 yang sudah diuji.
  Gunakan nama keluaran baru dan seed terpisah untuk eksperimen lanjutan.

### 22 Desember · Sensor motor

- Filter penjaga memakai riwayat bacaan dan pedal. Klon tetap membaca instrumen
  mentah. Validasi 882000–882019 dan uji 892000–892099 sudah digunakan. Jangan
  menyetel ulang dengan kasus regresi 892003 lalu melaporkan ulang set uji lama.
- Regenerasi replay melalui tools/motor/replay.py. Periksa motor.html#filter
  dan #regresi, termasuk grafik, perpindahan waktu dan keputusan AI pada 390 px.
- Uji KotaURP19 terhenti saat memuat NiceIO.dll. Lihat tools/unity/LAPORAN_IMPOR.md
  sebelum mengulang. Pertahankan perlindungan Windows.

### 22 Desember · Model dan foto motor

- Lab Motor memakai empat kamera. Garasi mobil dan motor di arena balap tetap
  memakai model masing-masing. Di sirkuit.js, data.motor menandai arena mobil.
- Kamera foto menerima objek sudut, tinggi dan jarak. Ekspor memakai sisi terpanjang
  1.600 px lalu memulihkan ukuran pemutar. Ulangi tests/ukur_motor.py untuk
  lampu dan roda, tests/uji_sentuh.py untuk gestur, serta audit kota dan browser.

### 22 Desember · Instrumen dan pemilihan scene Unity

- Untuk proyek uji, salin UjiTahap1.cs dan PilihanScene.cs ke Assets/Editor.
  Bila ada beberapa scene dengan jenis sama, gunakan -jnSceneFile dengan nama
  berkas lengkap sesuai tools/unity/README.md. Jangan menghapus scene lama.
- AngkaLaju.cs memetakan SpeedKmh ke 21 ruas pada kamera Kota. CekJadwal.csproj
  menguji angka, jadwal keputusan dan pemilihan scene tanpa menjalankan Unity.
  Periksa keterbacaan angka saat berbelok di Play Mode setelah impor berhasil.

### 22 Desember · Laporan kelancaran

- Gunakan tests/laporan_lap.py pada satu folder hasil tests/banding_lap.py --profil.
  tests/uji_laporan_lap.py memeriksa filter dan tampilan menggunakan data sintetis.
  Simpan HTML di Builds dengan nama baru. Jangan mencampur versi sumber dalam satu seri.
- Seri d4d674b diselesaikan dalam dua sesi. Jeda Kabin malam juga muncul pada
  grafis ringan. Jangan menyimpulkan penyebab dari FPS rata-rata saja.

### 23 Desember · Jelajah Cakrawala

- Buka balap.html#jelajah. Tiga putaran memakai satu sesi dan satu arus lalu lintas.
  Keliling fisik tetap sama. Pengawas dan mobil harus memakai mesin dengan target
  yang sama agar prediksi tidak berhenti setelah garis finis pertama.
- Cahaya per putaran mengikuti progres pada rekaman. Pilihan manual mematikannya.
  Uji tautan koreksi setir terlama, sembilan polisi tidur dan kembali ke satu lap.
  Koreksi dihitung per putaran dan tidak digabung melintasi garis start.

### 23 Desember · Pantulan dan lampu kupe

- Kamera Kejar dan foto eksterior memakai langit dan peta cahaya jalan.
  Tekstur kubus tetap khusus Garasi. Jangan membaca tekstur kubus saat
  pantulanKota mati karena isinya bisa berasal dari pratinjau sebelumnya.
- Gunakan tests/ukur_kupe.py untuk respons lampu kiri, kanan dan spoiler.
  Gunakan remKupe juga saat menggambar pantulan jalan basah. Mesh rem lama
  dipakai angkot dan sedan.

### Halte Cakrawala

- balap.html#halte memakai offset 30 m dan parameter halte pada laluLintas.
  Pertahankan tujuan dan tunggu pada salin(). Uji pemberhentian tiga detik,
  pemutaran ulang momen halte dan perpindahan ke skenario biasa.
  Uji ulang satu blok uji_arus.cjs memeriksa arus lama, bukan validasi
  independen perilaku halte.

### Latihan lampu merah

- balap.html#lampu memakai penyeberangan(c,t) dan jam simulasi yang ikut
  disalin oleh pengawas. Pengecualian berhenti hanya berlaku menjelang garis
  selama merah. Uji lima cuaca, jeda, rekaman dan pelanggaran Manual.
  Salinan simulasi pendek tidak boleh mengulang jam lampu dari nol.

### 26 Desember · Studio kupe

- docs/studio.html memuat docs/kupe.glb lewat model-viewer 4.0.0 dari CDN.
  Halaman ini terpisah dari game offline. Periksa tiga sudut dan putar otomatis.
  Ikuti tools/blender/README.md untuk regenerasi GLB setelah perubahan Garasi.
- Blender portabel 4.5.18 ada di %LOCALAPPDATA%/JalananNusantara/Blender.
  SHA-256 arsip cocok. Code Integrity event 3077 memblokir
  cycles_kernel_oneapi_aot.dll. Jangan ubah pengaturan keamanan.
  Skrip studio.py belum dijalankan di Blender. GLB dibuat langsung oleh Python.

- Varian GLB jingga, lasem dan giok mengikuti kode cat di studio.html.
  Uji pilihan cat di Studio, lanjut ke Jelajah dan Garasi. Game memakai
  ?cat=giok atau ?cat=lasem sebelum fragmen URL. Jalankan periksa.py setelah
  ekspor. Gunakan warna dasar jingga untuk mengambil geometri dari renderer.
- Studio mendukung #emblem, #pelat dan #pelek. Ambil ulang data Garasi
  beserta atlas PNG saat memperbarui GLB. periksa.py menguji orientasi UV
  pada kedua pelat dan emblem. Cek juga pembacaan tulisan dari luar mobil.
