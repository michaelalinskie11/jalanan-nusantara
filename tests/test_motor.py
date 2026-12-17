"""Mode motor + penjaga dari 'curang' lewat celah simulasi (tunneling)."""
import sys

import numpy as np

import evolusi as E
from conftest import TOOLS, baca_json

sys.path.insert(0, str(TOOLS / "motor"))
import motor as M  # noqa: E402


def menembus_rumput(r, half):
    """Hitung langkah yang melintasi rumput DI ANTARA dua titik simulasi."""
    f = np.linspace(0, 1, 21)[1:-1]
    px = r["x"][:-1, None] + np.diff(r["x"])[:, None] * f
    pz = r["z"][:-1, None] + np.diff(r["z"])[:, None] * f
    return int((~E.on_road(px, pz, half)).any(axis=1).sum())


def test_motor_finish_bersih_tanpa_tunneling():
    w = np.array(baca_json(TOOLS / "motor" / "hasil" / "otak_motor.json")["bobot"])
    r = M.ride(M.simulate, w)
    assert r["finished"] and r["hits"] == 0
    assert r["lap"] < 40
    assert menembus_rumput(r, M.MOTOR_HALF_WIDTH) == 0
    assert np.abs(r["lean"]).max() <= np.degrees(M.LEAN_MAX) + 1e-6


def test_mobil_resmi_tidak_menembus_rumput():
    w = np.array(baca_json(TOOLS / "evolusi" / "hasil" / "otak_terbaik.json")["bobot"])
    assert menembus_rumput(M.ride(E.simulate, w), E.CAR_HALF_WIDTH) == 0


def test_motor_yang_menghantam_polisi_tidur_jatuh(monkeypatch):
    # Otak motor biasanya melintas polisi tidur sedikit di bawah 40 km/j. Turunkan batasnya ke
    # 20 km/j: motor pasti melanggar, dan harus JATUH tepat di polisi tidur pertama
    # (bukan sekadar melambat seperti mobil, celah yang dulu dipakai AI sebagai "rem gratis").
    monkeypatch.setattr(E, "BUMP_LIMIT", 20 / 3.6)
    w = np.array(baca_json(TOOLS / "motor" / "hasil" / "otak_motor.json")["bobot"])
    _, st, _ = M.simulate(w[None, :])
    assert st["hits"][0] == 1 and not st["finished"][0]
    assert abs(st["progress"][0] - E.BUMP_S[0]) < 5
