"""
OTAK ADAPTIF - Jalanan Nusantara 🌦️

Mode hujan menunjukkan trade-off: otak kering cepat tapi gugur saat basah, otak segala cuaca
selamat saat basah tapi lambat saat kering. Bisakah SATU otak punya keduanya?

Caranya: beri otak satu sensor lagi, yaitu CUACA (seperti pembalap yang melihat jalan basah).
  sensor_cuaca = (grip - 0,85) / 0,25      -> +1 di aspal kering (grip 110%), -1 di grip 60%
Otak lama 10-8-2 tetap utuh; ditambah 8 gen: bobot dari sensor cuaca ke tiap neuron tersembunyi.
Evolusi dengan domain randomization grip 60-110% (sama dengan otak segala cuaca), lalu
dipilih di set validasi. Di Unity: sensor = VehicleController.GripMultiplier (diatur Cuaca.cs).

Pakai:   python adaptif.py      (~5 menit)
Hasil:   hasil/otak_adaptif.json, hasil/otak_gas_rem_adaptif.json (juga disalin ke Unity)
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "turnamen"))
import evolusi as E           # noqa: E402
import gas_rem as R           # noqa: E402
import hujan as H             # noqa: E402
from dagger import Expert     # noqa: E402

N_W_ADAPTIF = E.N_W + E.N_HID


def sensor_cuaca(grip_factor):
    return (grip_factor - 0.85) / 0.25


def forward(W, inp, cuaca):
    """Seperti E.brains_forward, plus sensor cuaca (skalar) -> neuron tersembunyi lewat W[:, N_W:]."""
    P = W.shape[0]
    w1 = W[:, :E.N_IN * E.N_HID].reshape(P, E.N_IN, E.N_HID)
    w2 = W[:, E.N_IN * E.N_HID:E.N_W].reshape(P, E.N_HID + 1, E.N_OUT)
    h = np.tanh(np.einsum("pi,pih->ph", inp, w1) + cuaca * W[:, E.N_W:])
    h = np.concatenate([h, np.ones((P, 1))], axis=1)
    return np.tanh(np.einsum("ph,pho->po", h, w2))


def make_policy(W, fz, expert=None):
    c = sensor_cuaca(fz.get("grip", E.GRIP) / E.GRIP)

    def policy(inp, idx, s):
        out = forward(W[idx], inp, c)
        if expert is not None:
            out = np.column_stack([expert.steer(*s)[0], out[:, 1]])
        return out
    return policy


def simulate(W, fz, expert=None):
    return E.simulate(W, fisika=fz, policy=make_policy(W, fz, expert))


def make_sim(expert=None, seed=11):
    rng = np.random.default_rng(seed)

    def sim(W, record=False):
        results = [simulate(W, H.physics_segala_cuaca(rng), expert) for _ in range(3)]
        fit = np.mean([r[0] for r in results], axis=0)
        sim.juara.append(W[int(np.argmax(fit))].copy())
        return fit, results[0][1], results[0][2]
    sim.juara = []
    return sim


def pick_validated(cands, expert=None, n=12, seed=999):
    """Sama seperti ketahanan.pick_validated, tapi dengan sensor cuaca."""
    rng = np.random.default_rng(seed)
    W = np.array(cands)
    ok = np.zeros(len(W)); lap_sum = np.zeros(len(W))
    for _ in range(n):
        _, st, _ = simulate(W, H.physics_segala_cuaca(rng), expert)
        clean = st["finished"] & (st["hits"] == 0)
        ok += clean
        lap_sum += np.where(clean, st["lap_time"], 0)
    b = int(np.argmax(ok * 1000 - lap_sum / np.maximum(ok, 1)))
    return W[b], b + 1, int(ok[b]), n


def lap(w, fz, expert=None):
    _, st, _ = simulate(w[None, :], fz, expert)
    return float(st["lap_time"][0]) if (st["finished"][0] and st["hits"][0] == 0) else None


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    unity = HERE.parents[1] / "Assets" / "_JalananNusantara" / "AI"
    expert = Expert(R.GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json")
    # Otak penuh dari NOL gagal total (validasi 1/12: belajar menyetir di fisika yang terus berubah
    # terlalu sulit). Jadi ia di-FINE-TUNE dari otak segala cuaca (bobot cuaca mulai dari 0).
    # Gas/rem dari nol sudah berhasil (setir dipegang pure pursuit, tugasnya lebih mudah).
    seg = np.array(json.loads((out / "otak_segala_cuaca.json").read_text(encoding="utf-8"))["bobot"])
    for name, ex, f, awal in [("setir + gas/rem, fine-tune", None, "otak_adaptif.json",
                               np.concatenate([seg, np.zeros(E.N_HID)])),
                              ("gas/rem saja (setir pure pursuit)", expert, "otak_gas_rem_adaptif.json", None)]:
        t0 = time.time()
        sim = make_sim(ex)
        E.evolve(150, 60, 1, verbose=False, sim=sim, n_w=N_W_ADAPTIF, awal=awal)
        w, g, ok, n = pick_validated(sim.juara, ex)
        laps = [lap(w, {"grip": E.GRIP * gr, "rem": 10.0 * gr}, ex) for gr in H.GRIP]
        print(f"Otak adaptif ({name}): generasi {g}, validasi {ok}/{n}, {time.time() - t0:.0f} s")
        print("   " + "  ".join(f"{int(gr * 100)}%: " + (f"{v:.1f}s" if v else "GUGUR") for gr, v in zip(H.GRIP, laps)))
        js = json.dumps({"metode": "evolusi + domain randomization grip 60-110% + sensor cuaca",
                         "sensor_cuaca": "(grip_factor - 0.85) / 0.25 -> hidden",
                         "generasi": g, "lolos_validasi": ok, "jumlah_validasi": n,
                         "bobot": [float(v) for v in w[:E.N_W]],
                         "bobot_cuaca": [float(v) for v in w[E.N_W:]]}, indent=1)
        (out / f).write_text(js, encoding="utf-8")
        if unity.is_dir():
            (unity / f).write_text(js, encoding="utf-8")


if __name__ == "__main__":
    main()
