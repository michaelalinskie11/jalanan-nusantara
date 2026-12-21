"""Audit populasi di browser dengan simulator Python, termasuk celah antarlangkah."""
import base64
import json
import struct

import numpy as np
import pytest

import cek_lab
import evolusi as E
import lab
import uji_segmen
import arena
from conftest import ROOT, TOOLS, baca_json

CONTOH = ROOT / "Assets/_JalananNusantara/AI/otak_lab_contoh.json"


def test_finalis_uji_berpasangan():
    data = baca_json(TOOLS / "evolusi/hasil/uji_segmen.json")
    hasil = data["hasil"]
    assert [(h["seed"], h["cek_segmen"]) for h in hasil] == [
        (seed, ketat) for seed in range(2, 34) for ketat in (False, True)]
    ulang = uji_segmen.periksa([h["bobot"] for h in hasil])
    assert ulang == [h["uji"] for h in hasil]
    ringkas = uji_segmen.rangkum(hasil)
    assert data["ringkasan"] == ringkas
    assert ringkas["lolos"] == [24, 30] and ringkas["berpasangan"] == 22
    assert ringkas["median"] == pytest.approx([37.95, 38.2])


def test_data_pertandingan_dari_model_asli(tmp_path):
    tujuan = tmp_path / "balap.js"
    arena.ekspor(tujuan)
    def parse(p):
        return json.loads(p.read_text(encoding="utf-8").split("window.ARENA = ")[1].rstrip(";\n"))
    a, b = parse(tujuan), parse(arena.OUTPUT)
    assert np.allclose(a.pop("motor"), b.pop("motor"), atol=1e-7, rtol=0)
    assert a == b


def buka(teks, lama, n):
    data = base64.b64decode(teks, validate=True)
    w = np.empty((n, E.N_W))
    i = 0
    for j in range(E.N_W):
        for row in w:
            kode = data[i]
            i += 1
            if kode == 255:
                row[j], = struct.unpack_from("<d", data, i)
                i += 8
            else:
                row[j] = lama[kode, j]
    assert i == len(data)
    return w


def test_kemas_presisi_penuh():
    rng = np.random.default_rng(15)
    w = rng.normal(size=(60, E.N_W))
    a = buka(lab.kemas(w, None), None, len(w))
    b = E.next_generation(w, np.arange(len(w)), rng)
    assert np.array_equal(a, w)
    assert np.array_equal(buka(lab.kemas(b, a), a, len(b)), b)


def test_cek_segmen_mengizinkan_batas_dan_menolak_potongan():
    x = E.HALF_X - E.ROAD_HALF + E.CAR_HALF_WIDTH
    z = E.HALF_Z - E.ROAD_HALF + E.CAR_HALF_WIDTH
    for sx in (-1, 1):
        for sz in (-1, 1):
            assert E.potong_dalam(sx*(x+0.1), sz*(z-0.2), sx*(x-0.2), sz*(z+0.1))
            assert not E.potong_dalam(sx*x, sz*(z-0.2), sx*x, sz*(z+0.2))
            assert not E.potong_dalam(sx*(x+0.3), sz*(z-0.1), sx*(x-0.1), sz*(z+0.3))


@pytest.mark.lambat
def test_lab_seluruh_populasi_dan_status():
    src = lab.OUTPUT.read_text(encoding="utf-8")
    data = json.loads(src.split("window.EVOLUSI = ")[1].rstrip(";\n"))
    assert len(data["genom"]) == len(data["acuan"]) == lab.GEN == 150
    assert data["riwayat"] == baca_json(TOOLS / "evolusi/hasil/riwayat.json")
    assert data["n"] == E.N_W and data["populasi"] == lab.POP == 60
    w = None
    for gen, (teks, ref) in enumerate(zip(data["genom"], data["acuan"]), 1):
        w = buka(teks, w, data["populasi"])
        fit, st, fr = E.simulate(w, record=True)
        assert int(np.argmax(fit)) == ref["id"]
        akhir = np.sum([f[2] for f in fr], axis=0) + (~fr[-1][2])
        assert (akhir + 1024*st["finished"] + 2048*st["hits"]).tolist() == ref["hasil"]
        if gen == 37:
            i = ref["id"]
            assert i in ref["potong"] and st["finished"][i] and st["hits"][i] == 0
            _, ketat, fr2 = E.simulate(w[[i]], record=True, fisika={"cek_segmen": True})
            assert not ketat["finished"][0] and len(fr2) == 540


def test_ekspor_lab_ke_rival_hijau():
    data = baca_json(CONTOH)
    assert data["lab"]["cek_segmen"] and data["lab"]["mode"] == "lokal"
    assert round(cek_lab.verifikasi(data), 1) == 40.8
    for rusak in ([], dict(data, waktu_lap=0), dict(data, bobot=[float("nan")]*98),
                  dict(data, bobot=[0]*98), dict(data, bobot=[1]*97)):
        with pytest.raises(ValueError):
            cek_lab.verifikasi(rusak)
