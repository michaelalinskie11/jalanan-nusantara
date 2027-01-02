"""Verifikasi isi distribusi yang dibuka lewat file://."""
import base64
import hashlib
import json
import sys
from zipfile import ZipFile

import pytest

from conftest import TOOLS

sys.path.insert(0, str(TOOLS))
import rilis_web as R  # noqa: E402


def test_arsip_web_identik_dan_tidak_mengandung_data_pribadi(tmp_path):
    a, b = tmp_path / "a.zip", tmp_path / "b.zip"
    assert R.kemas(a) == R.kemas(b)
    with ZipFile(a) as z:
        assert set(z.namelist()) == (set(R.ASET)-{"kota.html"}) | {"index.html", "MULAI.txt"}
        assert b'id="world"' in z.read("index.html")
        assert b'kota.js' in z.read("index.html")
        assert b'src="aset-kampung.js"' in z.read("index.html")
        assert b'src="kupe-jelajah.js"' in z.read("index.html")
        kupe = json.loads(z.read("kupe-jelajah.js").decode().split("globalThis.KUPE_JELAJAH=")[1].strip().removesuffix(";"))
        assert 0 < len(kupe["warna"]) <= 256
        assert len(kupe["jauh"][1]) < len(kupe["bodi"][1]) / 2
        for bagian in ("bodi", "roda", "kaliper", "lampu", "jauh", "lensa"):
            titik, indeks = [base64.b64decode(s, validate=True) for s in kupe[bagian]]
            assert titik and len(titik) % 10 == 0
            assert max(titik[9::10]) < len(kupe["warna"])
            assert indeks and len(indeks) % 6 == 0
            assert max(memoryview(indeks).cast("H")) < len(titik) // 10
        assert b"PandhuWibowo/asia-3d-assets" in z.read("MULAI.txt")
        assert b"creativecommons.org/licenses/by/4.0/" in z.read("MULAI.txt")
        sumber_kampung = z.read("aset-kampung.js").decode().split("globalThis.ASET_KAMPUNG=")[1]
        kampung = json.loads(sumber_kampung.strip().removesuffix(";"))
        assert set(kampung["model"]) == {"becak", "banana_plant", "kampung_house"}
        assert 0 < len(kampung["tekstur"]) <= 8
        for model in kampung["model"].values():
            for _, _, slot, posisi, indeks in model:
                assert -1 <= slot < len(kampung["tekstur"])
                titik = base64.b64decode(posisi, validate=True)
                segitiga = base64.b64decode(indeks, validate=True)
                assert titik and len(titik) % 14 == 0
                assert segitiga and len(segitiga) % 6 == 0
                assert max(memoryview(segitiga).cast("H")) < len(titik) // 14
        assert b'id="askCoach" hidden' in z.read("balap.html")
        assert b'id="askPass" hidden' in z.read("balap.html")
        sumber = z.read("bahan-kota.js").decode().split("globalThis.BAHAN_KOTA=")[1]
        bahan = json.loads(sumber.strip().removesuffix(";"))
        for k, sha in {
            "asphalt_01": "99b6f6bdfbd09279f3f550ac9593336df541aa2319537566eeb3e737d8512010",
            "concrete_wall_001": "c3c936da86d57997d9fc4022371c3798c8d438aeecb8f41546104da6d3947c02",
        }.items():
            gambar = base64.b64decode(bahan[k].removeprefix("data:image/jpeg;base64,"), validate=True)
            assert hashlib.sha256(gambar).hexdigest() == sha
        for nama in z.namelist():
            assert b"Users\\MICHAEL" not in z.read(nama)
            assert b"Users/MICHAEL" not in z.read(nama)


def test_tautan_rusak_ditolak():
    for nama in ["../dokumen", "hilang.js", "https://example.com"]:
        with pytest.raises(ValueError):
            R.Tautan("index.html", {"index.html": f'<script src="{nama}"></script>'.encode()})


def test_rilis_gagal_mempertahankan_arsip_lama(tmp_path):
    out = tmp_path / "demo.zip"
    out.write_bytes(b"semula")
    with pytest.raises(ValueError):
        R.kemas(out, tmp_path)
    assert out.read_bytes() == b"semula"


def test_paket_unity_berisi_sumber_dan_model_bawaan_saja(tmp_path):
    import rilis_unity as U

    data = U.kumpulkan_unity()
    uji = U.paket_uji(data)
    assert set(uji) - set(data) == {"Assets/Editor/UjiTahap1.cs", "Assets/Editor/PilihanScene.cs", "UJI.md"}
    assert b"public static void Mulai()" in uji["Assets/Editor/UjiTahap1.cs"]
    assert all(uji[k] == v for k, v in data.items() if k != "MULAI.txt")
    out = tmp_path / "sumber.zip"
    R.simpan(out, data)
    with ZipFile(out) as z:
        assert z.testzip() is None
        assert "Assets/_JalananNusantara/Editor/Tahap1DetailKota.cs" in z.namelist()
        assert "Assets/_JalananNusantara/Editor/Tahap1Kabin.cs" in z.namelist()
        assert "Assets/_JalananNusantara/Editor/Tahap1Pelek.cs" in z.namelist()
        assert "Assets/_JalananNusantara/Scripts/LampuRem.cs" in z.namelist()
        assert "Assets/_JalananNusantara/Scripts/AngkaLaju.cs" in z.namelist()
        assert "Assets/_JalananNusantara/AI/otak_lab.json" not in z.namelist()
        assert "Assets/_JalananNusantara/AI/otak_lab_contoh.json" in z.namelist()
        foto = "Assets/_JalananNusantara/Textures/asphalt_01.jpg"
        assert hashlib.sha256(z.read(foto)).hexdigest() == "99b6f6bdfbd09279f3f550ac9593336df541aa2319537566eeb3e737d8512010"
        beton = "Assets/_JalananNusantara/Textures/concrete_wall_001.jpg"
        assert hashlib.sha256(z.read(beton)).hexdigest() == "c3c936da86d57997d9fc4022371c3798c8d438aeecb8f41546104da6d3947c02"
        assert all(n in ("MULAI.txt", foto, beton) or n.endswith((".cs", ".json")) for n in z.namelist())


def test_scene_kota_tidak_menimpa_scene_lama_atau_menambah_collider():
    import rilis_unity as U

    editor = U.SUMBER / "Editor"
    builder = (editor / "Tahap1SceneBuilder.cs").read_text(encoding="utf8")
    kota = (editor / "Tahap1DetailKota.cs").read_text(encoding="utf8")
    assert "AssetDatabase.GenerateUniqueAssetPath(nama)" in builder
    assert "SaveScene(scene, tujuan)" in builder
    assert "if (kota) DetailKota(env, car.transform);" in builder
    assert "Object.DestroyImmediate(go.GetComponent<Collider>())" in kota
    # Izinkan hanya komponen visual yang diketahui, tanpa collider baru.
    assert kota.count("AddComponent") == kota.count("AddComponent<LampuRem>()") == 1
    pelek = (editor / "Tahap1Pelek.cs").read_text(encoding="utf8")
    assert "PelekKota(mobil.GetComponent<VehicleController>());" in kota
    assert pelek.count("AddComponent") == 2
    assert "AddComponent<MeshFilter>()" in pelek
    assert "AddComponent<MeshRenderer>()" in pelek
    assert "CreatePrimitive" not in pelek
    rem = (U.SUMBER / "Scripts/LampuRem.cs").read_text(encoding="utf8")
    assert "AddComponent" not in rem and "CreatePrimitive" not in rem
    assert "roda.collider.brakeTorque > 0f" in rem
    kabin = (editor / "Tahap1Kabin.cs").read_text(encoding="utf8")
    assert "KabinKota(mobil);" in kota
    assert "AddComponent" not in kabin and "DestroyImmediate" not in kabin
    assert "kamera.setir = setir;" in kabin
    assert "PasangSpeedometer(mobil, kamera, arang);" in kabin
    assert "kamera.segmenLaju = new Renderer[21];" in kabin
    kamera = (U.SUMBER / "Scripts/CameraFollow.cs").read_text(encoding="utf8")
    assert "TampilkanLaju(kendaraan.SpeedKmh);" in kamera
    assert "?? Shader.Find" not in builder
