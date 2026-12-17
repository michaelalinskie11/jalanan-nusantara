"""
UJI KETAHANAN + DOMAIN RANDOMIZATION - Jalanan Nusantara

Masalah: fisika Unity tidak akan sama persis dengan simulasi Python (sim-to-real gap).
Otak hasil evolusi ternyata RAPUH: menggeser bobotnya 0,00001 saja membuat separuh percobaan gagal.

1) UJI KETAHANAN: setiap pembalap diuji di 40 variasi fisika acak
     akselerasi & rem ±20%, grip ±10%, respons setir ±15%, derau sensor 0,02
2) DOMAIN RANDOMIZATION: evolusi baru di mana tiap generasi dinilai di 3 variasi fisika acak
   (nilai = rata-rata), jadi yang bertahan adalah otak yang TANGGUH, bukan yang kebetulan
   cocok dengan satu versi fisika. (Teknik yang dipakai OpenAI melatih tangan robot di simulasi.)

Pakai:   python ketahanan.py         (~4-6 menit)
Hasil:   hasil/ketahanan.png, hasil/otak_tangguh.json (juga disalin ke Unity)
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
from dagger import Expert     # noqa: E402

N_UJI = 40
VARIASI_PER_GENERASI = 3


def random_physics(rng):
    return {"akselerasi": 5.0 * rng.uniform(0.8, 1.2), "rem": 10.0 * rng.uniform(0.8, 1.2),
            "grip": E.GRIP * rng.uniform(0.9, 1.1), "setir": rng.uniform(0.85, 1.15),
            "derau_sensor": 0.02, "seed": int(rng.integers(1 << 30))}


def test_set():
    rng = np.random.default_rng(12345)               # sama untuk semua pembalap = adil
    return [random_physics(rng) for _ in range(N_UJI)]


def evaluate(run, variants):
    """run(fisika) -> (finished, lap, hits). Kembalikan statistik ketahanan."""
    laps, ok = [], 0
    for fz in variants:
        fin, lap, hits = run(fz)
        if fin and hits == 0:
            ok += 1
            laps.append(lap)
    return {"lolos": ok, "persen": 100 * ok / len(variants), "laps": laps,
            "median": float(np.median(laps)) if laps else None}


def brain_runner(w):
    def run(fz):
        _, st, _ = E.simulate(w[None, :], fisika=fz)
        return bool(st["finished"][0]), float(st["lap_time"][0]), int(st["hits"][0])
    return run


def gas_rem_runner(w, expert):
    def run(fz):
        def policy(inp, idx, s):
            return np.column_stack([expert.steer(*s)[0], E.brains_forward(w[None, :], inp)[:, 1]])
        _, st, _ = E.simulate(w[None, :], policy=policy, fisika=fz)
        return bool(st["finished"][0]), float(st["lap_time"][0]), int(st["hits"][0])
    return run


def make_dr_sim(seed=7, expert=None, gen=None):
    """Simulator untuk evolusi: tiap generasi, 3 variasi fisika BARU; fitness = rata-rata.
    expert diisi -> setir dari pure pursuit, otak hanya gas/rem (versi tangguh rival kuning)."""
    rng = np.random.default_rng(seed)

    def sim(W, record=False):
        variants = [(gen or random_physics)(rng) for _ in range(VARIASI_PER_GENERASI)]
        policy = None
        if expert is not None:
            def policy(inp, idx, s):
                return np.column_stack([expert.steer(*s)[0], E.brains_forward(W[idx], inp)[:, 1]])
        results = [E.simulate(W, fisika=fz, policy=policy) for fz in variants]
        fit = np.mean([r[0] for r in results], axis=0)
        sim.juara.append(W[int(np.argmax(fit))].copy())        # kandidat untuk validasi
        # statistik dilaporkan dari variasi pertama (untuk log)
        return fit, results[0][1], results[0][2]
    sim.juara = []
    return sim


def pick_validated(candidates, expert=None, n=12, seed=999, gen=None):
    """PELAJARAN: dengan fisika acak, 'nilai tertinggi sepanjang sejarah' = otak yang KEBETULAN dapat
    fisika mudah (grip tinggi, rem kuat), bukan yang tangguh. Jadi juara tiap generasi diuji ulang di
    set VALIDASI tetap (beda dari set uji) dan yang paling sering lolos bersih yang dipilih."""
    rng = np.random.default_rng(seed)
    W = np.array(candidates)
    ok = np.zeros(len(W)); lap_sum = np.zeros(len(W))
    policy = None
    if expert is not None:
        def policy(inp, idx, s):
            return np.column_stack([expert.steer(*s)[0], E.brains_forward(W[idx], inp)[:, 1]])
    for _ in range(n):
        _, st, _ = E.simulate(W, fisika=(gen or random_physics)(rng), policy=policy)
        clean = st["finished"] & (st["hits"] == 0)
        ok += clean
        lap_sum += np.where(clean, st["lap_time"], 0)
    score = ok * 1000 - lap_sum / np.maximum(ok, 1)
    b = int(np.argmax(score))
    return W[b], b + 1, int(ok[b]), n


def plot(rows, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(12, 4.4), dpi=110, gridspec_kw={"width_ratios": [1, 1.3]})
    names = [r[0] for r in rows]
    y = np.arange(len(rows))[::-1]
    a1.barh(y, [r[1]["persen"] for r in rows], color=[r[2] for r in rows], height=0.6)
    for yi, r in zip(y, rows):
        a1.text(r[1]["persen"] + 1.5, yi, f"{r[1]['lolos']}/{N_UJI}", va="center", fontsize=9.5, color=E.INK)
    a1.set_yticks(y, names); a1.set_xlim(0, 112)
    a1.set_xlabel("% variasi fisika yang diselesaikan bersih", color=E.INK_2)
    a1.set_title("Lolos di fisika yang 'meleset'", loc="left", fontsize=11, color=E.INK)
    for yi, r in zip(y, rows):
        if r[1]["laps"]:
            a2.scatter(r[1]["laps"], np.full(len(r[1]["laps"]), yi) + np.random.default_rng(0).uniform(-0.15, 0.15, len(r[1]["laps"])),
                       s=22, color=r[2], alpha=0.75, edgecolor="none")
    a2.set_yticks(y, names)
    a2.set_xlabel("waktu lap di tiap variasi yang lolos (s)", color=E.INK_2)
    a2.set_title("Waktu lap (yang lolos saja)", loc="left", fontsize=11, color=E.INK)
    for ax in (a1, a2):
        E.style(ax)
        ax.grid(axis="y", visible=False)
    fig.suptitle(f"Uji ketahanan: {N_UJI} variasi fisika acak (akselerasi & rem ±20%, grip ±10%, setir ±15%, derau sensor)",
                 x=0.01, ha="left", fontsize=12.5, fontweight="bold", color=E.INK)
    fig.tight_layout()
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    variants = test_set()

    print("1) Evolusi dengan domain randomization (tiap generasi 3 variasi fisika acak)...")
    t0 = time.time()
    sim = make_dr_sim()
    _, w_lucky, rb_lucky, _ = E.evolve(150, 60, 1, verbose=False, sim=sim)
    w_robust, gen_robust, v_ok, v_n = pick_validated(sim.juara)
    print(f"   selesai {time.time() - t0:.0f} s: dipilih juara generasi {gen_robust} "
          f"(lolos validasi {v_ok}/{v_n}); 'nilai tertinggi' ada di generasi {rb_lucky['gen']}")
    _, st, _ = E.simulate(w_robust[None, :])
    print(f"   di fisika normal: {'%.1f s' % st['lap_time'][0] if st['finished'][0] else 'GUGUR'}, BRAK {st['hits'][0]}")

    expert = Expert(R.GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json")
    print("   ...dan versi gas/rem saja (setir pure pursuit) dengan domain randomization")
    t0 = time.time()
    sim_gr = make_dr_sim(expert=expert)
    _, w_gr_lucky, rb_gr_lucky, _ = E.evolve(150, 60, 1, verbose=False, sim=sim_gr)
    w_gr_robust, gen_gr, v_ok, v_n = pick_validated(sim_gr.juara, expert)
    print(f"   selesai {time.time() - t0:.0f} s: dipilih juara generasi {gen_gr} (lolos validasi {v_ok}/{v_n})")

    print(f"2) Uji ketahanan di {N_UJI} variasi fisika acak...")
    w_evo = np.array(json.loads((out / "otak_terbaik.json").read_text(encoding="utf-8"))["bobot"])
    w_gr = np.array(json.loads((out / "otak_gas_rem.json").read_text(encoding="utf-8"))["bobot"])
    rows = [("Evolusi biasa (rival hijau)", evaluate(brain_runner(w_evo), variants), "#257de0"),
            ("Evolusi + domain randomization", evaluate(brain_runner(w_robust), variants), "#00b894"),
            ("Pure pursuit + gas/rem (rival kuning)", evaluate(gas_rem_runner(w_gr, expert), variants), "#f2a600"),
            ("Pure pursuit + gas/rem + domain rand.", evaluate(gas_rem_runner(w_gr_robust, expert), variants), "#f47230")]
    lucky = {"otak 'nilai tertinggi' (evolusi + DR)": evaluate(brain_runner(w_lucky), variants),
             "otak 'nilai tertinggi' (gas/rem + DR)": evaluate(gas_rem_runner(w_gr_lucky, expert), variants)}
    for n, r, _ in rows:
        med = f"median {r['median']:.1f} s" if r["median"] else "-"
        print(f"   {n:40s}: lolos {r['lolos']:>2}/{N_UJI} ({r['persen']:.0f}%), {med}")
    print("   Pembanding - kalau yang dipilih 'nilai tertinggi sepanjang sejarah' (cara lama):")
    for n, r in lucky.items():
        print(f"   {n:40s}: lolos {r['lolos']:>2}/{N_UJI} ({r['persen']:.0f}%)")

    (out / "otak_tangguh.json").write_text(json.dumps({
        "metode": "evolusi + domain randomization", "generasi": gen_robust,
        "lolos_uji_ketahanan": rows[1][1]["lolos"], "jumlah_uji": N_UJI,
        "bobot": [float(w) for w in w_robust]}, indent=1), encoding="utf-8")
    (out / "otak_gas_rem_tangguh.json").write_text(json.dumps({
        "metode": "pure pursuit + gas/rem, evolusi + domain randomization", "generasi": gen_gr,
        "lolos_uji_ketahanan": rows[3][1]["lolos"], "jumlah_uji": N_UJI,
        "bobot": [float(w) for w in w_gr_robust]}, indent=1), encoding="utf-8")
    (out / "ketahanan.json").write_text(json.dumps(
        [{"nama": n, **{k: v for k, v in r.items()}} for n, r, _ in rows]
        + [{"nama": n + " [cara lama]", **r} for n, r in lucky.items()], indent=1), encoding="utf-8")
    unity = HERE.parents[1] / "Assets" / "_JalananNusantara" / "AI"
    if unity.is_dir():
        for f in ("otak_tangguh.json", "otak_gas_rem_tangguh.json"):
            (unity / f).write_text((out / f).read_text(encoding="utf-8"), encoding="utf-8")
        print(f"Otak tangguh disalin ke Unity: {unity}")
    plot(rows, out / "ketahanan.png")
    print(f"Grafik: {(out / 'ketahanan.png').resolve()}")


if __name__ == "__main__":
    main()
