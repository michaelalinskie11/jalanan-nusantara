"""Telemetri harus menemukan kesalahan yang sengaja ditanam di data contoh."""
import pytest

import suara
import telemetri as T
from conftest import TOOLS

REKAMAN = TOOLS / "telemetri" / "contoh_data" / "Rekaman"


def analisis(nama_lap):
    cur_lap = T.load_lap(REKAMAN / "riwayat" / nama_lap)
    ref_lap = T.load_lap(REKAMAN / "terbaik_sirkuit_tahap1.json")
    cur, d = T.on_grid(cur_lap, ref_lap["s"][-1])
    ref, _ = T.on_grid(ref_lap, ref_lap["s"][-1])
    return T.analyse(cur, ref, d, T.find_zones(ref, d))


def test_menemukan_tepat_4_kesalahan_tersembunyi():
    hasil = analisis("lap_sirkuit_tahap1_20261217_150400_37.355s.json")
    assert len(hasil) == 7
    bermasalah = {r["zona"] for r in hasil if r["tips"]}
    assert bermasalah == {2, 3, 6, 7}                # Z2, Z3, Z6, Z7 ditanam di buat_data_contoh.py


def test_lap_kagok_bermasalah_di_semua_zona():
    hasil = analisis("lap_sirkuit_tahap1_20261217_150000_44.887s.json")
    assert all(r["tips"] for r in hasil)
    assert sum(r["lost"] for r in hasil) == pytest.approx(44.887 - 35.429, abs=1.0)


def test_teks_suara_dibersihkan():
    s = suara.bersihkan("**Rem** 0.53 s lebih awal, 45 km/j 🏎️")
    assert s == "Rem 0 koma 53 detik lebih awal, 45 kilometer per jam"
