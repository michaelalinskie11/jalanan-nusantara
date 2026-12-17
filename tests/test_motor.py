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


def test_ahli_motor_finish_bersih():
    """Ahli motor (pure pursuit -> sudut miring) harus bisa menyelesaikan lap tanpa BRAK & tanpa tunneling."""
    import dagger_motor as D
    ex, _ = D.load_expert()
    xs, zs, _, _, res = D.rollout(lambda inp, idx, s: ex.act(*s))
    assert res["lap"] is not None and res["hits"] == 0
    assert menembus_rumput({"x": xs, "z": zs}, M.MOTOR_HALF_WIDTH) == 0


def test_klon_motor_dagger_finish_bersih():
    """Klon motor hasil DAgger (hanya sensor, tanpa peta) menyelesaikan lap: 0 BRAK, 0 potong rumput."""
    import dagger_motor as D
    js = baca_json(TOOLS / "motor" / "hasil" / "klon_motor.json")
    *_, res = D.rollout(D.clone_policy(js))
    assert res["lap"] is not None and res["hits"] == 0 and res["rumput"] == 0


def test_sensor_miring_hanya_untuk_policy_yang_meminta():
    """Kolom sudut miring hanya disisipkan bila policy.sensor_miring = True (policy lama tidak berubah)."""
    lebar = []

    def biasa(inp, idx, s):
        lebar.append(inp.shape[1])
        return np.zeros((len(idx), 2))

    def miring(inp, idx, s):
        lebar.append(inp.shape[1])
        return np.zeros((len(idx), 2))
    miring.sensor_miring = True
    M.simulate(np.zeros((1, E.N_W)), policy=biasa)
    n_biasa = set(lebar); lebar.clear()
    M.simulate(np.zeros((1, E.N_W)), policy=miring)
    assert n_biasa == {E.N_IN} and set(lebar) == {E.N_IN + 1}
