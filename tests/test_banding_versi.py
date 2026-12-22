import json
import pytest

from banding_versi import banding
from uji_laporan_lap import simpan


@pytest.fixture
def seri(tmp_path):
    awal, akhir = tmp_path/"awal", tmp_path/"akhir"
    for folder in (awal, akhir):
        folder.mkdir()
        simpan(folder, "cakrawala")
        simpan(folder, "tiga-gaya", lambat=int(folder == awal))
    return awal, akhir


def test_selisih_per_skenario(seri):
    hasil = banding(*seri, "malam")
    assert {r["skenario"]: r["jeda_50ms_delta"] for r in hasil} == {"cakrawala": 0, "tiga-gaya": -1}
    assert all(r["fps_delta"] == 0 and r["spion"] for r in hasil)


def test_lap_tambahan_ditolak(seri):
    for nama in ("cakrawala", "tiga-gaya"):
        simpan(seri[1], nama, kamera="Kejar")
    with pytest.raises(ValueError, match="Daftar lap"):
        banding(*seri, "malam")


def test_lap_tanpa_pasangan_ditolak(seri):
    simpan(seri[1], "cakrawala", kamera="Kejar")
    with pytest.raises(ValueError, match="Pasangan belum lengkap"):
        banding(*seri, "malam")


def test_kondisi_lap_harus_sebanding(seri):
    for kolom, nilai in (("spion", False), ("ukuran", [390, 460]), ("waktu", "42,1 s")):
        for skenario in ("cakrawala", "tiga-gaya"):
            berkas = simpan(seri[1], skenario)
            lap = json.loads(berkas.read_text(encoding="utf8"))
            lap[kolom] = nilai
            berkas.write_text(json.dumps(lap), encoding="utf8")
        with pytest.raises(ValueError, match=kolom):
            banding(*seri, "malam")
