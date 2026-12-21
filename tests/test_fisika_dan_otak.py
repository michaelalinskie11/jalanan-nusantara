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


def forward_ala_csharp(w, inp, wc=None, grip_multiplier=1.0):
    """Salinan langsung rumus di EvolvedDriver.cs (indeks bobot satu per satu)."""
    n_in, n_hid, n_out = E.N_IN, E.N_HID, E.N_OUT
    cuaca = (grip_multiplier - 0.85) / 0.25
    hidden = [np.tanh((wc[h] * cuaca if wc is not None else 0.0)
                      + sum(inp[i] * w[i * n_hid + h] for i in range(n_in))) for h in range(n_hid)]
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


def test_otak_adaptif_python_sama_dengan_csharp():
    import adaptif as A
    rng = np.random.default_rng(1)
    w = rng.normal(0, 1, A.N_W_ADAPTIF)
    inp = rng.uniform(-1, 1, (100, E.N_IN))
    inp[:, -1] = 1.0
    for g in (1.0, 0.7):
        py = A.forward(w[None, :].repeat(len(inp), 0), inp, A.sensor_cuaca(g))
        cs = np.array([forward_ala_csharp(w[:E.N_W], x, w[E.N_W:], g) for x in inp])
        assert np.abs(py - cs).max() < 1e-9
    src = CS_DRIVER.read_text(encoding="utf-8")
    assert "float cuaca = (vehicle.GripMultiplier - 0.85f) / 0.25f;" in src
    assert "float sum = wc != null ? wc[h] * cuaca : 0f;" in src


def test_otak_di_unity_sama_dengan_hasil_evolusi():
    a = baca_json(TOOLS / "evolusi" / "hasil" / "otak_terbaik.json")
    b = baca_json(ROOT / "Assets" / "_JalananNusantara" / "AI" / "otak_terbaik.json")
    assert a["bobot"] == b["bobot"]
    assert len(a["bobot"]) == E.N_W


# ------------------------------------------------------------------ Rival "gas & rem" di Unity

def pure_pursuit_ala_csharp(line, line_s, length, x, z, fx, fz, speed_kmh,
                            max_steer=30.0, high_speed_factor=1.0, max_speed_kmh=120.0):
    """Salinan baris-per-baris PurePursuitSteer() di EvolvedDriver.cs."""
    th = np.arctan2(fz, fx)
    v = speed_kmh / 3.6
    nearest = int(np.argmin(((line - [x, z]) ** 2).sum(axis=1)))
    look = max(6.0, 0.55 * v)
    target = (line_s[nearest] + look) % length
    j = int(np.searchsorted(line_s, target))           # Array.BinarySearch -> indeks pertama s >= target
    if j >= len(line):
        j = 0
    to = line[j] - [x, z]
    alpha = np.arctan2(to[1], to[0]) - th
    alpha = (alpha + np.pi) % (2 * np.pi) - np.pi
    k = 2 * np.sin(alpha) / max(np.hypot(*to), 1e-3)
    wheel_deg = np.degrees(np.arctan(k * 2.7))
    python_steer = np.clip(wheel_deg / 30.0, -1, 1)                      # PurePursuitSteer()
    sf = np.clip(speed_kmh / max_speed_kmh, 0, 1)                         # ToUnitySteer()
    max_deg = max_steer * (1 + (high_speed_factor - 1) * sf)
    return float(np.clip(python_steer * 30.0 / max(max_deg, 1.0), -1, 1))


def test_pure_pursuit_csharp_sama_dengan_python():
    from dagger import Expert
    ex = Expert(ROOT / "Assets" / "_JalananNusantara" / "AI" / "garis_hibrida.json")
    line = np.column_stack([ex.px, ex.pz])
    rng = np.random.default_rng(1)
    for _ in range(500):
        i = rng.integers(len(line))
        x, z = line[i] + rng.normal(0, 2, 2)
        th = rng.uniform(-np.pi, np.pi)
        v = rng.uniform(0, 33)
        py, _ = ex.steer(np.array([x]), np.array([z]), np.array([th]), np.array([v]))
        cs = pure_pursuit_ala_csharp(line, ex.s, ex.L, x, z, np.cos(th), np.sin(th), v * 3.6)
        assert cs == pytest.approx(float(py[0]), abs=1e-9)


def test_kompensasi_setir_kecepatan_tinggi_unity():
    # Unity mengecilkan sudut setir di kecepatan tinggi; C# membagi dengan sudut yang tersedia,
    # jadi SUDUT RODA akhirnya sama dengan Python (selama tidak mentok).
    from dagger import Expert
    ex = Expert(ROOT / "Assets" / "_JalananNusantara" / "AI" / "garis_hibrida.json")
    line = np.column_stack([ex.px, ex.pz])
    x, z = line[50] + [0.0, 1.0]
    dicek = 0
    for kmh in (20.0, 60.0, 100.0):
        s_py = pure_pursuit_ala_csharp(line, ex.s, ex.L, x, z, 1.0, 0.0, kmh)
        s_unity = pure_pursuit_ala_csharp(line, ex.s, ex.L, x, z, 1.0, 0.0, kmh, high_speed_factor=0.4)
        roda_unity = s_unity * 30 * (1 + (0.4 - 1) * kmh / 120)
        if abs(s_unity) < 1:
            assert roda_unity == pytest.approx(s_py * 30, abs=1e-9)
            assert abs(s_unity) > abs(s_py) or kmh == 0      # Unity butuh input setir lebih besar
            dicek += 1
    assert dicek >= 2


def test_rumus_pure_pursuit_csharp_masih_sama():
    src = CS_DRIVER.read_text(encoding="utf-8")
    for potongan in ["Mathf.Max(minLookAhead, lookAheadSeconds * v)", "Mathf.Atan2(f.z, f.x)",
                     "2f * Mathf.Sin(alpha) / Mathf.Max(to.magnitude, 1e-3f)", "Mathf.Atan(k * WheelBase)",
                     "System.Array.BinarySearch(lineS, target)", "const float WheelBase = 2.7f",
                     # kompensasi setir Unity dipakai di KEDUA mode (otak & garis balap)
                     "float permintaan = UsesRacingLine ? PurePursuitSteer() : o[0];",
                     "steer = ToUnitySteer(permintaan);",
                     "Keputusan?.Invoke(vehicle, permintaan, throttle);",
                     "Mathf.Lerp(1f, vehicle.highSpeedSteerFactor, speedFactor)"]:
        assert potongan in src, potongan


def test_file_rival_gas_rem_di_unity_terbaru():
    ai = ROOT / "Assets" / "_JalananNusantara" / "AI"
    assert baca_json(ai / "otak_gas_rem.json")["bobot"] == baca_json(TOOLS / "evolusi" / "hasil" / "otak_gas_rem.json")["bobot"]
    assert (ai / "garis_hibrida.json").read_bytes() == \
        (TOOLS / "garis_balap" / "hasil" / "ghost_hibrida_sirkuit_tahap1.json").read_bytes()
