"""
EVOLUSI GAS & REM SAJA - Jalanan Nusantara

Temuan sebelumnya (hibrida.py): jalur hasil evolusi sudah hampir sempurna; AI evolusi
kalah ~1,4 s karena cara memakai GAS & REM. Eksperimen ini memisahkan dua keterampilan:

  - SETIR  : dipegang pure pursuit (algoritma klasik mobil otonom) yang mengikuti garis hibrida
  - GAS/REM: dipelajari evolusi (jaringan & sensor sama: 7 sinar, kecepatan, jarak polisi tidur)

Pembanding: pure pursuit + gas/rem buatan tangan (dari dagger.py) dan batas garis hibrida (jalur terbuka).

Pakai:   python gas_rem.py            (~2-3 menit)
Hasil:   hasil/gas_rem.png, hasil/otak_gas_rem.json
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "turnamen"))
import evolusi as E           # noqa: E402
from dagger import Expert     # noqa: E402

GHOST = HERE.parent / "garis_balap" / "hasil" / "ghost_hibrida_start_diam.json"   # jalur terbuka (dari diam)


def make_sim(expert):
    def sim(W, record=False):
        def policy(inp, idx, s):
            steer, _ = expert.steer(*s)
            thr = E.brains_forward(W[idx], inp)[:, 1]
            return np.column_stack([steer, thr])
        return E.simulate(W, record=record, policy=policy)
    return sim


def ride(sim, w=None, policy=None):
    W = w[None, :] if w is not None else np.zeros((1, E.N_W))
    _, st, fr = sim(W, record=True) if policy is None else E.simulate(W, record=True, policy=policy)
    x = np.array([f[0][0] for f in fr]); z = np.array([f[1][0] for f in fr]); v = np.array([f[5][0] for f in fr])
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    return {"s": s, "v": v * 3.6, "lap": float(st["lap_time"][0]), "finished": bool(st["finished"][0]),
            "hits": int(st["hits"][0])}


def ghost_profile():
    sd = json.loads((GHOST.parent / "ghost_hibrida_start_diam.json").read_text(encoding="utf-8"))
    x = np.array([f["pos"]["x"] for f in sd["frames"]]); z = np.array([f["pos"]["z"] for f in sd["frames"]])
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    return {"s": s, "v": np.array([f["speedKmh"] for f in sd["frames"]]), "lap": sd["lapTime"]}


def plot(rows, hist, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(11, 7), dpi=110, gridspec_kw={"height_ratios": [1.4, 1], "hspace": 0.45})
    for name, r, c, lw, ls in rows:
        a1.plot(r["s"], r["v"], color=c, lw=lw, ls=ls, label=f"{name}  {r['lap']:.2f} s")
    a1.set_title("Kecepatan sepanjang lap (setir sama: mengikuti garis hibrida)", loc="left", fontsize=11, color=E.INK)
    a1.set_ylabel("km/j", color=E.INK_2); a1.set_xlabel("jarak dari start (m)", color=E.INK_2)
    a1.legend(loc="lower right", frameon=False, fontsize=9.5)
    g = [h["gen"] for h in hist if h["best_lap"] and h["best_hits"] == 0]
    lap = [h["best_lap"] for h in hist if h["best_lap"] and h["best_hits"] == 0]
    a2.plot(g, lap, color="#257de0", lw=2)
    a2.axhline(rows[0][1]["lap"], color="#f47230", lw=1.2, ls="--")
    a2.text(g[-1] if g else 1, rows[0][1]["lap"] - 1.4, "batas garis hibrida", ha="right", fontsize=8.5, color=E.INK_2)
    a2.set_title("Evolusi gas & rem per generasi (lap bersih)", loc="left", fontsize=11, color=E.INK)
    a2.set_xlabel("generasi", color=E.INK_2); a2.set_ylabel("waktu lap (s)", color=E.INK_2)
    for ax in (a1, a2):
        E.style(ax)
    fig.suptitle("Setir dari pure pursuit, gas & rem dari evolusi", x=0.06, ha="left",
                 fontsize=13.5, fontweight="bold", color=E.INK)
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    expert = Expert(GHOST)
    sim = make_sim(expert)
    t0 = time.time()
    hist, wb, rb, _ = E.evolve(150, 60, 1, verbose=False, sim=sim)
    for h in hist[::15] + [hist[-1]]:
        lap = f"{h['best_lap']:.1f} s" if h["best_lap"] else "-"
        print(f"  gen {h['gen']:>3}: terbaik {h['best_progress_pct']:3.0f}%, lap {lap}, BRAK {h['best_hits']}")
    print(f"selesai {time.time() - t0:.0f} s")

    evo = ride(sim, wb)
    # Pembanding buatan tangan: ahli DAgger butuh jalur melingkar, jadi pakai garis hibrida tertutup
    expert_loop = Expert(GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json")
    hand = ride(None, policy=lambda inp, idx, s: expert_loop.act(*s))
    ghost = ghost_profile()
    for n, r in (("Gas/rem evolusi", evo), ("Gas/rem buatan tangan", hand)):
        print(f"{n}: {'%.2f s' % r['lap'] if r['finished'] else 'GUGUR'}, BRAK {r['hits']}")
    print(f"Batas garis hibrida: {ghost['lap']:.2f} s")
    (out / "otak_gas_rem.json").write_text(json.dumps({"setir": "pure pursuit garis hibrida", "generasi": rb["gen"],
                                                       "waktu_lap": evo["lap"], "bobot": [float(w) for w in wb]}),
                                           encoding="utf-8")
    # Salin ke Unity: rival "gas & rem" di scene memakai otak ini + garis hibrida loop tertutup
    # (loop tertutup supaya bisa banyak lap; di Python hasilnya sama: 34,4 s tanpa BRAK)
    unity_ai = HERE.resolve().parents[1] / "Assets" / "_JalananNusantara" / "AI"
    if unity_ai.parent.exists():
        unity_ai.mkdir(exist_ok=True)
        (unity_ai / "otak_gas_rem.json").write_text((out / "otak_gas_rem.json").read_text(encoding="utf-8"), encoding="utf-8")
        (unity_ai / "garis_hibrida.json").write_text(
            (GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json").read_text(encoding="utf-8"), encoding="utf-8")
        print(f"Disalin ke Unity: {unity_ai / 'otak_gas_rem.json'} + garis_hibrida.json")
    plot([("Batas teoretis garis hibrida", ghost, "#f47230", 2.2, "-"),
          ("Gas/rem hasil evolusi", evo, "#257de0", 1.8, "-"),
          ("Gas/rem buatan tangan (ahli DAgger, garis tertutup)", hand, "#9a9a9a", 1.5, "--")], hist, out / "gas_rem.png")
    print(f"Grafik: {(out / 'gas_rem.png').resolve()}")


if __name__ == "__main__":
    main()
