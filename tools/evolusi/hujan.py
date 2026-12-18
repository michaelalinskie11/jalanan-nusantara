"""
MODE HUJAN - Jalanan Nusantara 🌧️

Semua otak AI dilatih di aspal kering. Bagaimana kalau hujan? Aspal basah ~70% grip kering.
Grip ban turun, dan karena rem juga dibatasi grip, kemampuan rem ikut turun dengan faktor yang sama.

Uji ini TIDAK melatih ulang apa pun: ia hanya mengambil otak yang sudah ada dan memasangnya
di jalan yang makin licin, untuk melihat siapa yang masih bisa pulang dengan selamat.
Otak "tangguh" (domain randomization) hanya pernah melihat grip 90-110%, jadi 70% adalah
kondisi di LUAR latihannya: ujian yang jujur.

Pakai:   python hujan.py           (~10 detik, uji otak yang sudah ada)
         python hujan.py --latih   (~10 menit: latih dulu OTAK SEGALA CUACA, lalu uji)
Hasil:   hasil/hujan.png, hasil/hujan.json
Unity:   tombol C di game (Cuaca.cs) mengalikan grip semua ban dengan 0,7.
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "turnamen"))
import evolusi as E           # noqa: E402
import gas_rem as R           # noqa: E402
from dagger import Expert     # noqa: E402

GRIP = [1.0, 0.9, 0.8, 0.7, 0.6]           # 1,0 = kering; 0,7 = basah (sama dengan Cuaca.cs)


def physics_segala_cuaca(rng):
    """Domain randomization LEBAR: dari aspal basah parah (60%) sampai kering (110%).
    Rem ikut grip (ban yang licin tidak bisa mengerem sekuat ban yang kering)."""
    g = rng.uniform(0.6, 1.1)
    return {"akselerasi": 5.0 * rng.uniform(0.8, 1.2), "rem": 10.0 * g * rng.uniform(0.9, 1.1),
            "grip": E.GRIP * g, "setir": rng.uniform(0.85, 1.15),
            "derau_sensor": 0.02, "seed": int(rng.integers(1 << 30))}


def latih():
    import time
    import ketahanan as K
    out = HERE / "hasil"
    expert = Expert(R.GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json")
    for name, ex, f in [("setir + gas/rem", None, "otak_segala_cuaca.json"),
                        ("gas/rem saja (setir pure pursuit)", expert, "otak_gas_rem_segala_cuaca.json")]:
        t0 = time.time()
        sim = K.make_dr_sim(seed=11, expert=ex, gen=physics_segala_cuaca)
        E.evolve(150, 60, 1, verbose=False, sim=sim)
        w, g, ok, n = K.pick_validated(sim.juara, ex, gen=physics_segala_cuaca)
        print(f"Otak segala cuaca ({name}): juara generasi {g}, lolos validasi {ok}/{n}, {time.time() - t0:.0f} s")
        (out / f).write_text(json.dumps({"metode": "evolusi + domain randomization grip 60-110%",
                                         "generasi": g, "lolos_validasi": ok, "jumlah_validasi": n,
                                         "bobot": [float(v) for v in w]}, indent=1), encoding="utf-8")
        unity = HERE.parents[1] / "Assets" / "_JalananNusantara" / "AI"
        if unity.is_dir():
            (unity / f).write_text((out / f).read_text(encoding="utf-8"), encoding="utf-8")


def lap(w, fz, expert=None):
    if len(w) > E.N_W:                      # otak adaptif (punya bobot sensor cuaca)
        import adaptif
        return adaptif.lap(w, fz, expert)
    policy = None
    if expert is not None:
        def policy(inp, idx, s):
            return np.column_stack([expert.steer(*s)[0], E.brains_forward(w[None, :], inp)[:, 1]])
    _, st, _ = E.simulate(w[None, :], policy=policy, fisika=fz)
    return float(st["lap_time"][0]) if (st["finished"][0] and st["hits"][0] == 0) else None


WARNA = {"biasa": "#257de0", "tangguh": "#f47230", "segala cuaca": "#00b894", "adaptif": "#f2a600", "adaptif tangguh": "#ee7fac"}


def racers():
    """(nama, bobot, expert atau None, warna). Expert = setir pure pursuit, otak hanya gas/rem."""
    out = HERE / "hasil"

    def load(f):
        d = json.loads((out / f).read_text(encoding="utf-8"))
        return np.array(d["bobot"] + d.get("bobot_cuaca", []))
    expert = Expert(R.GHOST.parent / "ghost_hibrida_sirkuit_tahap1.json")
    daftar = [("Evolusi", "biasa", "otak_terbaik.json", None),
              ("Evolusi", "tangguh", "otak_tangguh.json", None),
              ("Evolusi", "segala cuaca", "otak_segala_cuaca.json", None),
              ("Evolusi", "adaptif", "otak_adaptif.json", None),
              ("Evolusi", "adaptif tangguh", "otak_adaptif_tangguh.json", None),
              ("Gas/rem", "biasa", "otak_gas_rem.json", expert),
              ("Gas/rem", "tangguh", "otak_gas_rem_tangguh.json", expert),
              ("Gas/rem", "segala cuaca", "otak_gas_rem_segala_cuaca.json", expert),
              ("Gas/rem", "adaptif", "otak_gas_rem_adaptif.json", expert),
              ("Gas/rem", "adaptif tangguh", "otak_gas_rem_adaptif_tangguh.json", expert)]
    names = {"tangguh": "tangguh (DR)"}
    return [(f"{fam} {names.get(k, k)}", load(f), ex, WARNA[k]) for fam, k, f, ex in daftar if (out / f).exists()]


def run():
    rows = []
    for name, w, expert, color in racers():
        laps = [lap(w, {"grip": E.GRIP * g, "rem": 10.0 * g}, expert) for g in GRIP]
        rows.append({"nama": name, "warna": color, "lap": laps})
    return rows


def plot(rows, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8), dpi=110, sharey=True)
    x = np.arange(len(GRIP))
    top = max(v for r in rows for v in r["lap"] if v is not None) + 1.5
    panels = [("Evolusi", "Otak penuh (setir + gas/rem)"), ("Gas/rem", "Gas/rem saja (setir pure pursuit)")]
    for ax, (fam, title) in zip(axes, panels):
        mine = [r for r in rows if r["nama"].startswith(fam)]
        ax.axvspan(-0.25, 1.0, color="#f2f2f2", zorder=0)          # latihan otak tangguh: grip 90-110%
        for k, r in enumerate(mine):
            y = np.array([np.nan if v is None else v for v in r["lap"]])
            jenis = r["nama"][len(fam) + 1:]
            ax.plot(x, y, color=r["warna"], lw=2, marker="o", ms=8, mec="white", mew=2, label=jenis)
            for i, v in enumerate(r["lap"]):
                if v is None:
                    ax.scatter(i + (k - (len(mine) - 1) / 2) * 0.08, top, marker="x", s=55, color=r["warna"], lw=2.2)
        ax.set_xticks(x, [f"{int(g * 100)}%" + ("\nkering" if g == 1 else "\nbasah" if g == 0.7 else "")
                          for g in GRIP])
        ax.set_xlim(-0.25, len(GRIP) - 0.6)
        ax.set_title(title, loc="left", fontsize=11, color=E.INK)
        ax.set_xlabel("grip ban & kemampuan rem", color=E.INK_2)
        E.style(ax)
    axes[0].set_ylabel("waktu lap (s)", color=E.INK_2)
    axes[0].set_ylim(top=top + 0.8)
    axes[0].text(0.375, top - 1.4, "latihan otak\ntangguh (90-110%)", ha="center", fontsize=8.5, color=E.INK_2)
    axes[1].scatter([], [], marker="x", s=55, color=E.INK_2, lw=2.2, label="gugur / BRAK (baris atas)")
    axes[1].legend(frameon=False, loc="upper left", bbox_to_anchor=(1.01, 1), fontsize=9.5)
    fig.suptitle("Mode hujan: siapa yang selamat di jalan licin?", x=0.01, ha="left", fontsize=13,
                 fontweight="bold", color=E.INK)
    fig.tight_layout()
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if "--latih" in sys.argv:
        latih()
    rows = run()
    print(f"{'Pembalap':26s} " + " ".join(f"{int(g * 100):>6}%" for g in GRIP))
    for r in rows:
        print(f"{r['nama']:26s} " + " ".join(f"{v:6.1f}s" if v else " GUGUR " for v in r["lap"]))
    out = HERE / "hasil"
    (out / "hujan.json").write_text(json.dumps({"grip": GRIP, "pembalap": rows}, indent=1), encoding="utf-8")
    plot(rows, out / "hujan.png")
    print(f"Grafik: {(out / 'hujan.png').resolve()}")


if __name__ == "__main__":
    main()
