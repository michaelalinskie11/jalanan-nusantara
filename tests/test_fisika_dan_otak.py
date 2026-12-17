"""Aturan dasar: semua alat memakai dunia yang sama, dan otak Python == otak C# di Unity."""
import re

import numpy as np
import pytest

import evolusi as E
import garis_balap as G
from conftest import ROOT, TOOLS, baca_json

CS_DRIVER = ROOT / "Assets" / "_JalananNusantara" / "Scripts" / "AI" / "EvolvedDriver.cs"


@pytest.mark.parametrize("nama", ["HALF_X", "HALF_Z", "START_X", "CAR_HALF_WIDTH", "GRIP", "V_MAX"])
def test_konstanta_sama_di_evolusi_dan_garis_balap(nama):
    # Kalau ini gagal, perbandingan "evolusi vs batas teoretis" tidak adil lagi.
    assert getattr(E, nama) == pytest.approx(getattr(G, nama))


def test_polisi_tidur_sama():
    assert sorted(E.BUMPS_X) == sorted(G.BUMPS_X)
    assert E.BUMP_LIMIT == pytest.approx(G.BUMP_V)


def forward_ala_csharp(w, inp):
    """Salinan langsung rumus di EvolvedDriver.cs (indeks bobot satu per satu)."""
    n_in, n_hid, n_out = E.N_IN, E.N_HID, E.N_OUT
    hidden = [np.tanh(sum(inp[i] * w[i * n_hid + h] for i in range(n_in))) for h in range(n_hid)]
    off = n_in * n_hid
    return [np.tanh(w[off + n_hid * n_out + k] + sum(hidden[h] * w[off + h * n_out + k] for h in range(n_hid)))
            for k in range(n_out)]


def test_rumus_csharp_masih_sama_dengan_yang_dites():
    src = CS_DRIVER.read_text(encoding="utf-8")
    assert re.search(r"const int NIn = 10, NHid = 8, NOut = 2;", src)
    assert "w[i * NHid + h]" in src
    assert "w[off + NHid * NOut + k]" in src
    assert "w[off + h * NOut + k]" in src


def test_otak_python_sama_dengan_csharp():
    rng = np.random.default_rng(0)
    w = rng.normal(0, 1, E.N_W)
    inp = rng.uniform(-1, 1, (200, E.N_IN))
    inp[:, -1] = 1.0
    py = E.brains_forward(w[None, :].repeat(len(inp), 0), inp)
    cs = np.array([forward_ala_csharp(w, x) for x in inp])
    assert np.abs(py - cs).max() < 1e-9


def test_otak_di_unity_sama_dengan_hasil_evolusi():
    a = baca_json(TOOLS / "evolusi" / "hasil" / "otak_terbaik.json")
    b = baca_json(ROOT / "Assets" / "_JalananNusantara" / "AI" / "otak_terbaik.json")
    assert a["bobot"] == b["bobot"]
    assert len(a["bobot"]) == E.N_W
