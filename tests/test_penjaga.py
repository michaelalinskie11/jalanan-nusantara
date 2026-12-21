"""Pastikan penjaga rem tetap adil terhadap kebijakan asli."""
import sys

import numpy as np
import pytest

from conftest import TOOLS, baca_json

sys.path.insert(0, str(TOOLS / "motor"))
import penjaga as P  # noqa: E402
import penjaga_motor as M  # noqa: E402


def test_pembatas_motor_tidak_menambah_gas():
    gas = np.linspace(-1, 1, 51)
    assert np.array_equal(M.batasi(11.3, 60, gas), gas)
    assert np.array_equal(M.batasi(4., .1, gas), gas)
    baru = M.batasi(11.3, 1, gas)
    assert np.all(baru <= gas) and np.all(baru >= -1)
    assert np.max(11.3 + baru*M.E.DT*M.M.BRAKE*.95) <= M.TARGET+1e-10


def test_penjaga_motor_pada_kasus_lama_dan_tanpa_derau():
    klon = baca_json(M.HASIL / "klon_aman.json")["klon"]
    hasil, hits, intervensi = M.uji(klon, 1802, True)
    assert np.all(hasil > 0) and not hits.any()
    assert np.flatnonzero(intervensi).tolist() == [49]
    assert hasil[49] == 495
    lap, _, koreksi = M.uji(klon, 1, True, sigma=0, n=1)
    assert lap[0] == 496 and not koreksi.any()


def test_audit_motor_dengan_derau_baru():
    data = baca_json(M.HASIL / "penjaga_motor.json")
    rows = data["batch"]
    assert [r["seed"] for r in rows] == list(range(M.SEED, M.SEED+100))
    assert all(r["sigma"] == .2 and r["n"] == M.BATCH for r in rows)
    assert M.ringkas(rows) == data["ringkasan"] == {
        "n": 10000, "asli": 9972, "penjaga": 10000, "jatuh_asli": 28,
        "jatuh_penjaga": 0, "dibantu": 75, "regresi": 0,
        "pasangan": 9972, "lambat": 5, "delta_tick": 4}
    klon = baca_json(M.HASIL / "klon_aman.json")["klon"]
    for r in [next(r for r in rows if r["jatuh_asli"]), rows[-1]]:
        assert M.banding(klon, r["seed"]) == r


def test_penjaga_mobil_mengikuti_sensor_dan_grip():
    assert P.batas_pedal(20, 60, 1) == 1
    assert P.batas_pedal(20, 1, .7) == -1
    assert P.batas_pedal(12, 2, .7) < P.batas_pedal(12, 2, 1)
    for g in [.65, .7, 1., 1.1]:
        v = 11.5
        aksi = P.batas_pedal(v, .5, g)
        assert v + aksi*8*g*P.E.DT == pytest.approx(P.E.BUMP_LIMIT-.01)


def test_penjaga_mobil_tidak_memperlambat_dua_lap_acuan():
    model = P.mobil()
    for grip, waktu in [(1., 364), (.7, 396)]:
        fz = dict(grip=P.E.GRIP*grip, rem=10*grip)
        assert P.lap(model, fz, True) == P.lap(model, fz, False) == [waktu, 0, 0]


def test_instrumen_dengan_derau_tambahan():
    import uji_instrumen as I

    klon = baca_json(M.HASIL / "klon_aman.json")["klon"]
    assert I.uji(klon, 1802, (0, 0))["lolos"] == [99, 100, 100]
    hasil = baca_json(M.HASIL / "instrumen.json")
    assert [tuple(d["profil"]) for d in hasil] == I.PROFIL
    for data, lolos, jatuh, delta in zip(
            hasil, [[9969, 9986, 10000], [9896, 9927, 9996], [9667, 9736, 9992]],
            [[31, 14, 0], [104, 73, 4], [333, 264, 8]], [.001, .041, .166]):
        rows = data["batch"]
        assert [r["seed"] for r in rows] == list(range(I.SEED, I.SEED+100))
        r = I.ringkas(rows)
        assert r == data["ringkasan"] and r["lolos"] == lolos and r["jatuh"] == jatuh
        assert round((r["tick"][2]-r["tick"][0])*I.E.DT/r["bersama"], 3) == delta
        assert I.uji(klon, I.SEED, data["profil"]) == rows[0]


def test_arsip_rival_kuning_dan_simulasi_ulang_semua_intervensi():
    data = baca_json(TOOLS / "evolusi/hasil/penjaga.json")
    rows = data["lap"]
    assert data["seed"] == P.SEED_UJI and data["seed"] != P.T.SEED
    assert data["ringkasan"] == P.ringkas(rows) == {
        "jumlah": 20000,
        "asli": {"lolos": 19660, "benturan": 3, "gugur": 337},
        "penjaga": {"lolos": 19663, "benturan": 0, "gugur": 337},
        "keduanya": 19660, "median_detik": [37.6, 37.6], "lebih_lambat": 0,
        "diselamatkan": 3, "regresi": 0}
    assert sum(b[2] > 0 for a, b in rows) == 6
    rng = np.random.default_rng(P.SEED_UJI)
    model = P.mobil()
    for a, b in rows:
        fz = P.T.kondisi_acak(rng)
        if b[2]:
            assert a == P.lap(model, fz, False)
            assert b == P.lap(model, fz, True)
        else:
            assert a == b
