# Impor proyek URP berhenti sebelum scene dibuat

Draf lokal untuk investigasi. Belum dikirim kepada pihak mana pun.

## Lingkungan

- Windows 11 Home Single Language x64, build 26300, Smart App Control aktif.
- Unity Editor 6000.7.1f1, template Universal 3D bawaan.
- Dua instalasi Editor ditemukan. Hash SHA-256 NiceIO.dll sama pada kedua lokasi.
  Pengujian memakai Editor di luar direktori Hub.
- Skrip permainan dan Editor berhasil dikompilasi secara statis dengan Roslyn
  menggunakan jalur input lama maupun Input System. Play Mode belum tercapai.

## Reproduksi

1. Gunakan proyek uji terpisah dari template URP bawaan dan salin Assets/_JalananNusantara.
2. Jalankan Unity dalam batch mode dengan -nographics -quit dan -projectPath menuju salinan itu.
3. Pilih -executeMethod JalananNusantara.EditorTools.Tahap1SceneBuilder.Build dan gunakan
   -logFile terpisah. Harapannya Editor membuat scene Sirkuit lalu keluar dengan kode 0.
4. Pada pengujian 20 Desember Editor keluar dengan kode 1. Log mencatat dua pustaka
   Burst JIT ditolak kebijakan integritas Windows dan IL Post Processor gagal mulai.
   Tidak ditemukan diagnostik error CS pada log tersebut. Ini belum membuktikan bahwa
   seluruh dependensi proyek sudah terimpor dengan benar.

Pada 19 Desember ada kegagalan tambahan saat memuat NiceIO.dll dengan kode
0x800711C7. Pesan tersebut tidak muncul lagi pada percobaan tanggal 20. Belum
diketahui saat itu komponen mana yang menghambat IL Post Processor. Bukti tambahan
tercatat pada 21 Desember di bawah.

## Kontrol tanpa proyek Jalanan Nusantara

Pada 20 Desember, salin hanya Assets, Packages dan ProjectSettings dari
ProjectData~ milik com.unity.template.urp-blank-17.3.2.tgz ke direktori baru.
Buka dengan Editor yang sama memakai -batchmode -nographics -quit -projectPath
dan log terpisah. Tidak ada skrip tambahan atau -executeMethod.

Hasil uji kontrol juga keluar dengan kode 1. Terdapat pemblokiran CommandLine.dll
pada ApiUpdater, tiga pesan kegagalan memuat pustaka Burst dan kegagalan memulai
IL Post Processor. Tidak ada diagnostik error CS. Ini membuktikan bahwa gejala
tersebut dapat direproduksi tanpa kode game. Pengujian ini tidak membuktikan
bahwa semua skrip permainan pasti berfungsi setelah masalah Windows selesai.

## Konfirmasi Windows 21 Desember

Pada proyek URP kosong, Editor keluar dengan kode 1. Event 3077 di
Microsoft-Windows-CodeIntegrity/Operational mencatat penolakan pemuatan
`Google.Protobuf.dll` oleh `Unity.ILPP.Runner.exe`. Ada penolakan terpisah
untuk DLL hasil kompilasi Burst di Library/BurstCache/JIT.

Salinan Google.Protobuf.dll di direktori Unity.ILPP.Runner pada instalasi Hub
dan mandiri 6000.7.1f1 memiliki status Authenticode NotSigned dan SHA-256 sama
(`E001F890F9F27E34D8F2DB1E356A86A15E6AEE0BA84DAEF4AD736366ACA486E9`).
Hasil ini berlaku untuk kedua instalasi lokal tersebut.

Pengulangan langsung melalui Editor Hub pada 21 Desember juga keluar dengan
kode 1 di proyek URP kosong. Event 3077 menyebut Google.Protobuf.dll dari
folder Hub. Log mencatat dua penolakan Burst dan IL Post Processor gagal mulai.
Tidak ada diagnostik error CS yang spesifik. Gunakan Editor Hub untuk uji
berikutnya karena instalasi mandiri telah dihapus.

## Langkah berikutnya

Pada 21 Desember, catatan [6000.7.1f1](https://unity.com/releases/editor/whats-new/6000.7.1f1)
dan [6000.3.31f1](https://unity.com/releases/editor/whats-new/6000.3.31f1) belum
memberi konfirmasi perbaikan untuk Google.Protobuf.dll pada ILPP. UUM-163628
menyangkut generator kode. Uji impor kosong tetap diperlukan pada kandidat baru.

- Gunakan hasil uji template kosong untuk menyiapkan reproduksi minimal ke [Unity QA](https://unity.com/releases/editor/qa).
- Periksa rilis resmi yang mendokumentasikan perbaikan sebelum mengunduh Editor lain.
  [FAQ Microsoft](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions)
  menjelaskan pemeriksaan reputasi dan tanda tangan aplikasi.
- Pertahankan kebijakan keamanan. Gunakan lingkungan lain yang disetujui pemilik
  jika komponen resmi belum didukung. Periksa ulang isi log sebelum membagikannya.

### 22 Desember 2026

Proyek uji KotaURP19 sudah cocok dengan 36 berkas paket uji. Eksekusi
`Tahap1SceneBuilder.BuatKota` berhenti saat kompilasi skrip dengan kode keluar 1.
Log lokal `kota22-1797897136.log` mencatat pemblokiran BuildPipeline/NiceIO.dll
oleh kebijakan Windows (0x800711C7). Scene Kota belum terbentuk.
