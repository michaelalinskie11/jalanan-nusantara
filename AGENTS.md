# AGENTS.md: panduan untuk agen AI (Codex, dll.)

File ini dibaca otomatis oleh agen coding. Isinya konteks proyek, aturan kerja, dan posisi terakhir.
(Ditulis saat serah-terima dari Claude Code, 17-18 Des 2026.)

## Pemilik & cara kerja

- Pemilik: mahasiswa semester 3, suka AI + mobil/motor, **pemula Unity**. Komunikasi dalam **Bahasa Indonesia**.
- Gaya "vibe coding": agen menulis kodenya. **Setiap selesai satu perubahan, tawarkan 2-4 ide lanjutan
  yang seru**, lalu kerjakan satu per satu kalau pemilik bilang "lanjut".
- Jujur soal hasil: kalau eksperimen gagal atau hipotesis salah, tulis apa adanya (README sudah
  punya banyak bagian "jujur soal hasilnya"; pertahankan gaya itu).
- **Push ke GitHub: tanya dulu setiap kali**, kecuali pemilik bilang boleh langsung untuk sesi itu.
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

**Unity BELUM terpasang** di laptop pemilik (akan diinstal di rumah, Unity 6 LTS). Semua C# belum
pernah dijalankan; yang dijaga hanya lewat tes Python (paritas rumus C# == Python).

## Struktur

- `Assets/_JalananNusantara/Scripts/`: C# Unity (VehicleController, EvolvedDriver = rival AI, Cuaca = mode hujan, Race/*)
- `Assets/_JalananNusantara/Editor/Tahap1SceneBuilder.cs`: membuat scene lengkap dari menu
- `Assets/_JalananNusantara/AI/`: otak JSON yang disalin otomatis oleh skrip Python
- `tools/evolusi/`: simulator + algoritma genetika (`evolusi.py`), `gas_rem.py`, `ketahanan.py`
  (domain randomization), `hujan.py` (mode hujan), `adaptif.py` (sensor cuaca)
- `tools/garis_balap/`: optimizer garis balap + `hibrida.py` (batas teoretis 33,78 s dari diam)
- `tools/turnamen/`: turnamen AI, `dagger.py` (behavior cloning + DAgger)
- `tools/motor/`: fisika motor, `dagger_motor.py`
- `tools/telemetri/`: dashboard telemetri, pelatih AI lokal
- `tests/`: pytest (55 tes, marker `lambat`), CI di `.github/workflows/tes.yml`

## Perintah

```bash
# Python: Anaconda di %USERPROFILE%\anaconda3\python.exe (numpy, scipy, sklearn, matplotlib)
python -m pytest -q                 # semua tes (~30-100 s)
python -m pytest -q -m "not lambat" # tes cepat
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

Masalah terbuka: klon motor DAgger tidak stabil (finish bersih hanya 2/16 iterasi), karena ahli
motor menyetir terlalu mepet sudut dalam; margin lebih lebar membuat ahlinya gagal.

Ide yang belum dikerjakan:
1. Panel pilihan rival di Unity (pilih otak lawan sebelum balapan)
2. Jalur motor yang mulus dan aman (optimasi jalur khusus motor dengan jarak dari sudut)
3. Setelah Unity terpasang: uji scene Tahap 1 sungguhan, ukur sim-to-real gap, lalu Tahap 2 ML-Agents
