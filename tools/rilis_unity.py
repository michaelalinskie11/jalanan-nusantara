"""Ekspor sumber Tahap 1 untuk proyek Universal 3D baru, tanpa Library atau rekaman."""
import json
import re

from rilis_web import ROOT, simpan

SUMBER = ROOT / "Assets" / "_JalananNusantara"
OUTPUT = ROOT / "Builds" / "Jalanan-Nusantara-Unity-Sumber.zip"
OUTPUT_UJI = OUTPUT.with_name("Jalanan-Nusantara-Unity-Uji.zip")
PANDUAN = """JALANAN NUSANTARA / SUMBER UNITY TAHAP 1

Paket ini berisi kode C#, model AI dan tekstur aspal. Ini bukan game siap jalan.
Asphalt 01 dari Poly Haven (CC0) https://polyhaven.com/a/asphalt_01
Concrete Wall 001 dari Poly Haven (CC0) https://polyhaven.com/a/concrete_wall_001
Belum diuji di editor Unity. Fitur WebGL memiliki implementasi terpisah.

1. Gunakan Unity Hub dan Unity 6 LTS. Buat proyek baru Universal 3D di luar OneDrive.
2. Ekstrak paket ke folder sementara. Salin folder _JalananNusantara di dalam Assets
   ke dalam Assets proyek baru. Jangan mengganti folder Assets atau proyek yang sudah ada.
3. Tunggu hingga proses kompilasi selesai dan periksa Console.
4. Pilih Jalanan Nusantara > Buat Scene Tahap 1 atau Buat Scene Kota untuk versi dekoratif.
5. Tekan Play. Uji panel rival, pastikan kendaraan diam sebelum start, lalu uji
   W A S D, Spasi, R, dan cuaca dengan C sebelum dan setelah start.
6. Di Kota, tekan V untuk beralih antara kamera kejar dan kabin setir kanan.
   Periksa angka laju di balik setir, pantulan kaca dan perubahan bayangan saat menekan C.
7. Jika muncul galat, simpan pesan Console beserta versi editor.
"""


def kumpulkan_unity(sumber=SUMBER):
    berkas = {"MULAI.txt": PANDUAN.encode()}
    builder = (sumber/"Editor/Tahap1SceneBuilder.cs").read_text(encoding="utf8")
    otak = set(re.findall(r'Root [+] "/AI/([a-z_0-9]+[.]json)"', builder))
    otak.discard("otak_lab.json")  # Bobot impor pemain tidak ikut terdistribusi.
    if not {"garis_hibrida.json", "otak_lab_contoh.json"} <= otak:
        raise ValueError("Referensi AI tidak lengkap")
    paths = [sumber/"AI"/nama for nama in otak]
    for nama in ("asphalt_01.jpg", "concrete_wall_001.jpg"):
        foto = sumber / "Textures" / nama
        if not foto.resolve().is_relative_to(sumber.resolve()):
            raise ValueError("Tekstur di luar folder sumber")
        berkas["Assets/_JalananNusantara/Textures/" + nama] = foto.read_bytes()
    for folder in ("Scripts", "Editor"):
        paths.extend((sumber/folder).rglob("*.cs"))
    for path in paths:
        if not path.resolve().is_relative_to(sumber.resolve()):
            raise ValueError("Aset di luar folder sumber")
        teks = path.read_text(encoding="utf8")
        if path.suffix == ".json":
            json.loads(teks)
        berkas["Assets/_JalananNusantara/"+path.relative_to(sumber).as_posix()] = teks.encode()
    return berkas


def paket_uji(berkas):
    alat = ROOT / "tools" / "unity"
    return {
        **berkas,
        "Assets/Editor/UjiTahap1.cs": (alat / "UjiTahap1.cs").read_bytes(),
        "Assets/Editor/PilihanScene.cs": (alat / "PilihanScene.cs").read_bytes(),
        "UJI.md": (alat / "README.md").read_bytes(),
        "MULAI.txt": ("PAKET UJI LOKAL\nSalin kedua folder di dalam Assets ke proyek Universal 3D kosong. "
                      "Baca UJI.md untuk menjalankan Play Mode.\n\n" + PANDUAN).encode(),
    }


if __name__ == "__main__":
    sumber = kumpulkan_unity()
    print(simpan(OUTPUT, sumber), OUTPUT)
    print(simpan(OUTPUT_UJI, paket_uji(sumber)), OUTPUT_UJI)
