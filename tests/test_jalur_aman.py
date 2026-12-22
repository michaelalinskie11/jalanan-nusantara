"""Jalur motor dan pengujian klon di luar data seleksi."""
import sys

import numpy as np
import pytest

from conftest import ROOT, TOOLS, baca_json

sys.path.insert(0, str(TOOLS / "motor"))
import jalur_aman as J  # noqa: E402
import replay as R  # noqa: E402
import uji_sensor as U  # noqa: E402


def test_ekspor_dagger_tanpa_pembulatan():
    from types import SimpleNamespace
    import dagger
    rng = np.random.default_rng(17)
    for n in (9, 10):
        shape = [n, *dagger.HIDDEN, 2]
        net = SimpleNamespace(n_features_in_=n,
                              coefs_=[rng.normal(size=(i, j)) for i, j in zip(shape, shape[1:])],
                              intercepts_=[rng.normal(size=j) for j in shape[1:]])
        data = dagger.to_json(net)
        assert data["arsitektur"] == shape
        for a, b in zip(net.coefs_ + net.intercepts_, data["bobot"] + data["bias"]):
            assert np.array_equal(a, b)


def test_margin_analitik_tepat_di_sudut():
    # Kedua ujung legal. Segmen diagonal sempat memotong persegi dalam 0,1 m.
    x, z = np.array([93.3, 95.3]), np.array([55.3, 53.3])
    assert J.E.on_road(x, z, J.M.MOTOR_HALF_WIDTH).all()
    assert J.ruang(x, z) == pytest.approx(-0.1)
    assert J.ruang(-x, -z) == pytest.approx(-0.1)
    # Uji batch dan batas luar di sisi jalan yang lurus.
    posisi = np.column_stack([x, [0., 1.]])
    tinggi = np.column_stack([z, [60., 65.7]])
    assert np.allclose(J.ruang(posisi, tinggi), [-0.1, -0.1])


def test_klon_mobil_presisi_penuh_tanpa_tunneling():
    import dagger
    folder = TOOLS / "turnamen" / "hasil" / "presisi"
    model = baca_json(folder / "klon_dagger.json")
    hist = baca_json(folder / "dagger_riwayat.json")
    x, z, _, _, hasil = dagger.rollout(dagger.policy_from_json(model))
    margin = J.ruang(np.r_[J.E.START_X - 0.5, x], np.r_[-J.E.HALF_Z, z], J.E.CAR_HALF_WIDTH)
    assert hasil["hits"] == 0 and round(hasil["lap"], 1) == 40.2
    assert hist[model["iterasi"]]["lap"] == pytest.approx(hasil["lap"])
    assert margin > 0


def test_jalur_aman_dan_ahli():
    data = baca_json(R.MODEL)
    x, z, _ = J.jalur(*data["jalur"])
    assert J.ruang(x, z) >= 1
    assert np.all(np.hypot(np.diff(x), np.diff(z)) > 0)
    ahli = J.ahli(*data["jalur"])
    hasil = J.ukur(lambda inp, idx, s: ahli.act(*s))
    assert hasil["lap"] and not hasil["hits"] and hasil["margin"] >= 1
    assert hasil == pytest.approx(data["ahli"], abs=1e-6)


def test_klon_aman_dan_seleksi():
    data = baca_json(R.MODEL)
    assert data["presisi"] == "float64"
    assert data["klon"]["arsitektur"][0] == len(data["klon"]["bobot"][0]) == 9 + data["klon"]["sensor_miring"]
    hasil = J.ukur(J.D.clone_policy(data["klon"]))
    assert hasil == pytest.approx(data["uji"], abs=1e-6)
    assert hasil["lap"] and hasil["margin"] > 0 and not hasil["hits"]
    assert data["jalur"] == [13, 9, 17] and not data["klon"]["sensor_miring"]
    assert len(U.GRID) == 18 and data["bersih"] == 15
    assert round(hasil["lap"], 1) == 49.6 and round(hasil["margin"], 2) == 2.81
    assert len(data["riwayat"]) == J.D.ITERASI + 1
    assert data["bersih"] == sum(h["bersih"] for h in data["riwayat"])
    assert hasil["lap"] == min(h["lap"] for h in data["riwayat"] if h["bersih"])
    assert [(*c["jalur"], c["miring"]) for c in data["kandidat"]] == U.GRID
    valid = [c for c in data["kandidat"] if c["lap"]]
    best = max(valid, key=lambda c: (c["lolos"], c["bersih"], -c["lap"]))
    assert best["jalur"] == data["jalur"] and best["miring"] == data["klon"]["sensor_miring"]
    assert best["lolos"] == data["validasi"]["lolos"]


def test_pengulangan_dagger_dengan_sensor_yang_sama():
    """Audit riwayat yang diarsipkan. Melatih ulang seluruh model terlalu lama untuk CI."""
    data = baca_json(J.HASIL / "ulang_latihan.json")
    model = baca_json(R.MODEL)
    assert data["jalur"] == model["jalur"] and data["miring"] == model["klon"]["sensor_miring"]
    assert len(data["percobaan"]) == 9
    for ahli, total in (("awal", 1), ("jalur", 29), ("aman", 44)):
        hist = [h for h in data["percobaan"] if h["ahli"] == ahli]
        assert [h["seed"] for h in hist] == [1, 2, 3]
        for h in hist:
            assert len(h["lap"]) == 16
            assert sum(t is not None for t in h["lap"]) == h["bersih"]
            assert all(0 < t <= J.E.T_MAX for t in h["lap"] if t is not None)
        assert sum(h["bersih"] for h in hist) == total


def test_derau_tetap_saat_peserta_lain_gugur():
    def policy(inp, idx, state):
        return inp
    policy.sensor_miring = False
    satu = U.ganggu(policy, 13, 3)
    dua = U.ganggu(policy, 13, 3)
    awal = np.full((3, 10), .5)
    idx = np.arange(3)
    for _ in range(3):
        penuh = satu(awal, idx, None)
        sisa = dua(awal[1:], idx[1:], None)
        assert np.array_equal(penuh[1:], sisa)
        assert np.array_equal(penuh[:, 7:], awal[:, 7:])
        assert not np.array_equal(penuh[:, :7], awal[:, :7])
        assert (awal == .5).all()


def test_uji_sensor_terpisah_dan_bisa_diulang():
    data = baca_json(R.MODEL)
    lama = baca_json(J.HASIL / "klon_motor.json")
    lama_normal = J.ukur(J.D.clone_policy(lama))
    assert round(lama_normal["lap"], 1) == 42.7 and round(lama_normal["margin"], 2) == 0.32
    assert U.VALIDASI[1] == 32 and U.UJI[1] == 100 and U.SIGMA == 0.2
    assert data["uji_sensor"]["lolos"] == 99 and data["uji_lama"]["lolos"] == 19
    assert data["uji_sensor"]["jatuh_pertama"] == 49
    assert U.VALIDASI[0] != U.UJI[0] != R.SEED_DEMO
    for model, key, config in [(data["klon"], "validasi", U.VALIDASI),
                               (data["klon"], "uji_sensor", U.UJI), (lama, "uji_lama", U.UJI)]:
        assert U.tantangan(model, *config) == pytest.approx(data[key])


def test_replay_dibuat_dari_simulasi(tmp_path):
    import json
    out = tmp_path / "replay.js"
    R.ekspor(out=out)

    def data(file):
        return json.loads(file.read_text(encoding="utf-8").split("window.REPLAY = ")[1].rstrip(";\n"))

    rekaman = data(ROOT / "docs" / "motor-data.js")
    ulang = data(out)
    kasus = rekaman.pop("kasus")
    cek = ulang.pop("kasus")
    assert kasus["status"] == cek["status"] == "Jatuh"
    assert kasus["benturan"] == pytest.approx(cek["benturan"])
    assert round(kasus["benturan"], 1) == 40.1
    assert np.allclose(kasus["frame"], cek["frame"], atol=2e-6, rtol=0)
    aman, cek_aman = rekaman.pop("dibantu"), ulang.pop("dibantu")
    assert aman["status"] == cek_aman["status"] == "Finis"
    assert aman["benturan"] == cek_aman["benturan"] == 0
    assert np.allclose(aman["frame"], cek_aman["frame"], atol=2e-6, rtol=0)
    assert np.allclose(aman["koreksi"], cek_aman["koreksi"], atol=2e-6, rtol=0)
    assert len(aman["koreksi"]) == 1
    tick, awal, baru = aman["koreksi"][0]
    assert tick == 299 and round(awal*100) == -10 and round(baru*100) == -15
    assert np.allclose(aman["frame"][:tick], kasus["frame"][:tick])
    assert round(aman["frame"][tick+1][3]*3.6, 2) == 39.94
    for nama in ("mentah", "tersaring", "pembanding", "gagal"):
        a, b = rekaman.pop(nama), ulang.pop(nama)
        assert a["status"] == b["status"]
        for key in ("margin", "benturan", "frame", "ukur", "koreksi"):
            assert np.allclose(a[key], b[key], atol=2e-6, rtol=0)
    for nama in ("aman", "lama"):
        for mode in ("normal", "derau"):
            a, b = rekaman[nama][mode], ulang[nama][mode]
            assert a["status"] == b["status"]
            assert a["margin"] == pytest.approx(b["margin"], abs=1e-6)
            assert np.allclose(a["frame"], b["frame"], atol=2e-6, rtol=0)
            assert all(len(f) == 15 for f in a["frame"])
            del rekaman[nama][mode], ulang[nama][mode]
    assert rekaman == ulang
