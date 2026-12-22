# Pemeriksaan Unity 6000.7

Jika memakai ZIP Uji, ekstrak ke folder sementara lalu salin folder
`Assets/Editor` dan `Assets/_JalananNusantara` ke dalam Assets proyek kosong.
Alat uji sudah ada di Editor. Bagian kompilasi statis dan jadwal keputusan
memerlukan repositori lengkap dan boleh dilewati untuk uji Play Mode.

Jika memakai repositori, gunakan proyek Universal 3D baru di luar OneDrive. Salin folder `Assets/_JalananNusantara`
dan letakkan `UjiTahap1.cs` bersama `PilihanScene.cs` di `Assets/Editor` pada proyek uji saja.
Tutup proyek uji sebelum menjalankan batch dan gunakan satu proses per proyek.

## Kompilasi statis

Dari akar repositori jalankan kedua perintah ini. Untuk instalasi di luar lokasi
bawaan Unity Hub, tambahkan jalur lengkap folder Editor/Data di dalam tanda kutip.

```powershell
python tools/cek_csharp.py
python tools/cek_csharp.py --input-baru
```

Pemeriksaan memakai pustaka bawaan Editor dan template URP. Roslyn tidak menjalankan
importer, fisika, GUI, maupun render. Tiga peringatan CS0649 berkaitan dengan
kolom JSON yang diisi oleh JsonUtility saat runtime.

## Uji Play Mode

Pada proyek kosong, buat kedua scene lewat menu Jalanan Nusantara. Periksa Console
dan pastikan nama berkas berakhir dengan Tahap1_Sirkuit.unity serta Tahap1_Kota.unity.
Jika scene sudah ada, builder memilih nama baru. Jika hanya ada satu berkas untuk
jenis yang dipilih, pengujian membukanya otomatis. Jika ada beberapa, tambahkan
misalnya `-jnSceneFile "Tahap1_Kota 2.unity"` setelah `-jnScene Kota`, sesuai nama
berkas yang dibuat. Salin persis nama di folder Scenes tanpa direktori.
Periksa baris `[JN] Scene uji` pada log. Alat memeriksa kembali scene aktif
saat Play Mode dimulai, sebelum menulis jejak.

```powershell
$editor = "$env:ProgramFiles/Unity/Hub/Editor/6000.7.1f1/Editor/Unity.exe"
$proyek = Read-Host "Lokasi lengkap proyek uji yang sudah ditutup"
& $editor -batchmode -nographics -projectPath $proyek -executeMethod UjiTahap1.Mulai -jnScene Kota -jnWeather storm -jnBrain 3 -logFile "$proyek/latihan.log" | Out-Null
```

Gunakan Sirkuit atau Kota, cuaca dry, wet atau storm, dan indeks rival hijau 0 sampai 3.

Di Kota, tekan V untuk melihat speedometer di belakang setir kanan. Periksa
keterbacaan angka saat setir lurus, berbelok dan hujan. Angka mengikuti besar
kecepatan kendaraan dalam km/j, termasuk saat mundur. Uji otomatis saat jeda
memeriksa perubahan dari satu hingga tiga digit dan kembali ke nol. Pemeriksaan
ini belum menilai apakah palang setir menutupi angka dari sudut kamera tertentu.

Di Kota, buat ulang scene agar keempat roda pemain memakai mesh pelek bersama.
Uji otomatis memeriksa arah, bahan, batas ukuran dan ketiadaan collider pelek.
Di Play Mode, lihat dari samping saat berbelok dan mengerem. Pastikan delapan
palang ikut bergerak, sisi luar tampak di kiri dan kanan, dan ban tetap menyentuh aspal.
Periksa juga ketiga lampu rem melalui kamera kejar. Saat maju, rem sampai
berhenti dan lanjutkan mundur. Lensa terang hanya selama ada torsi rem.
Uji rem tangan saat diam. Uji otomatis memberi torsi pada satu roda belakang
saat waktu masih dijeda dan mengembalikan nilainya sebelum start.
Gunakan `-jnSeconds` minimal 3 detik untuk dry dan wet, atau 6 detik untuk storm.
Uji memeriksa empat pilihan hijau dan tiga kuning sebelum start.
Angka setelah `[JN]` adalah detik target. Kolom `fisika` mencatat detik simulasi
sejak start pada langkah fisika terakhir. Gunakan kolom ini saat menyandingkan
rekaman dengan simulator Python karena pembaruan Editor bisa terlambat.
Mode storm mengaktifkan hujan setelah lima detik simulasi. Periksa log [JN] untuk posisi,
kecepatan, checkpoint dan waktu lap. Kode keluar nol hanya memeriksa start dan gerakan
awal. Periksa hasil lap secara terpisah. Uji manual tombol C, panel, HUD dan grafis
tetap diperlukan.

## Perbandingan satu langkah dengan Python

Tambahkan `-jnTrace "$proyek/keputusan-kota.csv"` ke perintah Editor di atas.
Gunakan nama berkas baru setiap kali. Hanya bandingkan jejak dari pengujian
yang sudah selesai dengan kode keluar nol. Jalankan dari akar repositori
Jalanan Nusantara dengan NumPy terpasang.

```powershell
python tools/unity/banding_fisika.py "$proyek/keputusan-kota.csv" --simpan "$proyek/selisih-kota.json"
```

Kolom CSV memuat nama rival, detik fisika, koordinat X/Z dalam meter, arah
dalam radian dari +X menuju +Z, besar laju horizontal dalam m/s, permintaan
setir sebelum kompensasi kecepatan (+ kiri), pedal dan grip. Sampel diambil
sebelum simulasi fisika untuk keputusan baru.

Untuk setiap rival, Python memulai lagi dari keadaan Unity pada setiap sampel
dan memprediksi keadaan berikutnya dari perintah saat itu. Ringkasan
menampilkan median, persentil 95, maksimum selisih absolut dan waktu awal
pasangan dengan selisih terbesar. Perubahan grip dan durasi di luar 0,1 detik
dilewati dan dihitung terpisah. Jumlah benturan hanya dari prediksi Python.

Selisih juga dapat berasal dari suspensi, batas setir, urutan FixedUpdate,
selip lateral atau tabrakan. Analisis ini tidak membandingkan sensor, tidak
memutar ulang satu lap penuh, dan belum membuktikan kesetaraan fisika.

Untuk membuka peta per langkah di browser, buat laporan HTML lokal.

```powershell
python tools/unity/laporan_fisika.py "$proyek/keputusan-kota.csv" "$proyek/peta-kota.html"
```

Pilih rival dan besaran yang dibandingkan. Klik titik di peta atau geser
waktu untuk meninjau langkah tertentu. Jika beberapa lap melewati titik
yang persis sama, klik memilih kemunculan pertama. Gunakan penggeser untuk
langkah berikutnya. Laporan menyertakan data numerik lintasan dan bisa
dibuka tanpa jaringan. Gunakan nama keluaran baru.

Untuk menguji kontrol dengan data buatan dan Chrome lokal, gunakan
`python tests/uji_laporan_fisika.py --contoh Builds/contoh-baru.html`.
Untuk CSV simulasi lain, tambahkan `--sintetis` pada perintah pembuatan laporan.

Pada mesin pengembangan, aktivasi lisensi berhasil tetapi impor terhenti karena
Windows memblokir NiceIO.dll (0x800711C7). Gunakan instalasi resmi yang kompatibel
dengan kebijakan perangkat. Tes Play Mode ini belum tervalidasi.

## Jadwal keputusan

Untuk menguji jadwal tanpa mesin fisika, jalankan
`dotnet run --project tools/unity/CekJadwal.csproj` pada lingkungan .NET 8 yang
mengizinkan program hasil kompilasi. Jangan salin CekJadwal.cs ke Assets.
Tes memakai JadwalKeputusan.cs dari game. Pada langkah fisika 0,02 detik,
keputusan pertama langsung diambil lalu diulang setiap lima langkah.
Tes ini tidak mengukur waktu lap atau kemampuan mengemudi di Unity.

## Status 20 Desember

Lihat [catatan impor URP](LAPORAN_IMPOR.md) untuk membedakan pesan NiceIO.dll pada
hari sebelumnya dari pemblokiran Burst dan kegagalan IL Post Processor terbaru.
