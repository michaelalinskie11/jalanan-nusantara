"""
TURNAMEN KETAHANAN - "Juara Segala Medan" - Jalanan Nusantara 🏁

Semua otak mobil balapan di 100 kondisi acak yang SAMA untuk semua peserta, dan belum pernah
dipakai saat latihan maupun validasi (seed terpisah):
  grip 65-110% (kering sampai basah), rem x0,8-1,2 dari grip, akselerasi ±20%, setir ±15%,
  derau sensor. Parameter diacak INDEPENDEN (lihat pelajaran spurious correlation di adaptif.py).

Peringkat: jumlah lap bersih (tanpa gugur & tanpa BRAK), lalu median waktu lap.

Pakai:   python turnamen_ketahanan.py      (~1-2 menit)
Hasil:   hasil/turnamen_ketahanan.png, hasil/turnamen_ketahanan.json
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
import evolusi as E           # noqa: E402
import hujan as H             # noqa: E402

N_KONDISI = 100
SEED = 2026                   # beda dari latihan (7, 11, 21), validasi (999), uji ketahanan (12345)


def kondisi_acak(rng):
    g = rng.uniform(0.65, 1.1)
    return {"akselerasi": 5.0 * rng.uniform(0.8, 1.2), "rem": 10.0 * g * rng.uniform(0.8, 1.2),
            "grip": E.GRIP * g, "setir": rng.uniform(0.85, 1.15),
            "derau_sensor": 0.02, "seed": int(rng.integers(1 << 30))}


def kondisi():
    rng = np.random.default_rng(SEED)
    return [kondisi_acak(rng) for _ in range(N_KONDISI)]


def tanding():
    semua = kondisi()
    grips = np.array([fz["grip"] / E.GRIP for fz in semua])
    rows = []
    for nama, w, ex, warna in H.racers():
        laps = [H.lap(w, fz, ex) for fz in semua]
        ok = [v for v in laps if v is not None]
        basah = [v for v, g in zip(laps, grips) if g < 0.8]
        rows.append({"nama": nama, "warna": warna, "lap": laps, "lolos": len(ok),
                     "median": float(np.median(ok)) if ok else None,
                     "lolos_basah": sum(v is not None for v in basah), "jumlah_basah": len(basah)})
    rows.sort(key=lambda r: (-r["lolos"], r["median"] if r["median"] is not None else 1e9))
    return rows, grips


def plot(rows, grips, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(13, 5.6), dpi=110, gridspec_kw={"width_ratios": [1, 1.25]})
    y = np.arange(len(rows))[::-1]
    names = [f"{i + 1}. {r['nama']}" for i, r in enumerate(rows)]
    a1.barh(y, [r["lolos"] for r in rows], color=[r["warna"] for r in rows], height=0.62)
    for yi, r in zip(y, rows):
        med = f"   median {r['median']:.1f} s" if r["median"] else ""
        a1.text(r["lolos"] + 1.5, yi, f"{r['lolos']}{med}", va="center", fontsize=9, color=E.INK)
    a1.set_yticks(y, names)
    a1.set_xlim(0, 135)
    a1.set_xlabel(f"lap bersih dari {N_KONDISI} kondisi acak", color=E.INK_2)
    a1.set_title("Papan peringkat", loc="left", fontsize=11, color=E.INK)

    # kanan: per kondisi (diurutkan menurut grip), siapa yang selamat
    order = np.argsort(-grips)
    for yi, r in zip(y, rows):
        ok = np.array([r["lap"][j] is not None for j in order])
        a2.scatter(np.where(ok)[0], np.full(ok.sum(), yi), s=9, marker="s", color=r["warna"], linewidths=0)
        a2.scatter(np.where(~ok)[0], np.full((~ok).sum(), yi), s=9, marker="s", color="#e6e6e6", linewidths=0)
    ticks = [0, N_KONDISI // 4, N_KONDISI // 2, 3 * N_KONDISI // 4, N_KONDISI - 1]
    a2.set_xticks(ticks, [f"{grips[order][t] * 100:.0f}%" for t in ticks])
    a2.set_yticks(y, [""] * len(rows))
    a2.set_xlabel("100 kondisi, diurutkan dari grip tertinggi (kering) ke terendah (basah)", color=E.INK_2)
    a2.set_title("Selamat (berwarna) atau gugur (abu-abu) di tiap kondisi", loc="left", fontsize=11, color=E.INK)
    for ax in (a1, a2):
        E.style(ax)
        ax.grid(False)
    fig.suptitle("Turnamen ketahanan: siapa juara segala medan?", x=0.01, ha="left", fontsize=13,
                 fontweight="bold", color=E.INK)
    fig.tight_layout()
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    rows, grips = tanding()
    print(f"TURNAMEN KETAHANAN: {N_KONDISI} kondisi acak ({(grips < 0.8).sum()} di antaranya basah, grip < 80%)")
    for i, r in enumerate(rows):
        med = f"median {r['median']:.1f} s" if r["median"] else "-"
        print(f"{i + 1:>3}. {r['nama']:26s} {r['lolos']:>3}/{N_KONDISI}  basah {r['lolos_basah']:>2}/{r['jumlah_basah']}  {med}")
    out = HERE / "hasil"
    (out / "turnamen_ketahanan.json").write_text(json.dumps(
        {"seed": SEED, "jumlah_kondisi": N_KONDISI,
         "peringkat": [{k: v for k, v in r.items() if k != "lap"} for r in rows]}, indent=1), encoding="utf-8")
    plot(rows, grips, out / "turnamen_ketahanan.png")
    print(f"Grafik: {(out / 'turnamen_ketahanan.png').resolve()}")


if __name__ == "__main__":
    main()
