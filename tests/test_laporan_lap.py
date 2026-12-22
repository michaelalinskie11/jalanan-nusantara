"""Pemeriksaan laporan kinerja dengan contoh sintetis kecil."""
import pytest

from laporan_lap import kumpulkan, laporan
from uji_laporan_lap import simpan


def test_laporan_menghitung_pasangan_lengkap_saja(tmp_path):
    simpan(tmp_path, "cakrawala")
    with pytest.raises(ValueError, match="Belum ada pasangan"):
        kumpulkan(tmp_path)
    simpan(tmp_path, "tiga-gaya", lambat=0)
    simpan(tmp_path, "tiga-gaya", kamera="Drone")
    data = kumpulkan(tmp_path)
    assert data["tunggu"] == ["Drone · malam · penuh"]
    assert len(data["pasangan"]) == 1
    a, b = data["pasangan"][0]["lap"]
    assert (a["fps"], a["lambat"], b["lambat"], a["puncak"][0]) == (59.8, 1, 0, 55)
    html = laporan(tmp_path)
    assert "/*DATA_JN*/" not in html and "http://" not in html and "https://" not in html


def test_laporan_menolak_resolusi_dan_hitungan_tidak_sebanding(tmp_path):
    simpan(tmp_path, "cakrawala")
    simpan(tmp_path, "tiga-gaya", ukuran=(525, 345))
    with pytest.raises(ValueError, match="Resolusi berbeda"):
        kumpulkan(tmp_path)
    simpan(tmp_path, "tiga-gaya", lambat=101)
    with pytest.raises(ValueError, match="Hitungan interval"):
        kumpulkan(tmp_path)
    simpan(tmp_path, "tiga-gaya")
    (tmp_path/"seri.json").write_text('{"profil":false}', encoding="utf8")
    with pytest.raises(ValueError, match="profil"):
        kumpulkan(tmp_path)
