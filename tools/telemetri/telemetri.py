"""
TELEMETRI ALA F1 - Jalanan Nusantara

Membandingkan satu lap dengan lap terbaik (ghost), lalu:
  1. Membuat dashboard grafik (PNG): peta sirkuit berwarna (di mana waktu hilang),
     kecepatan, selisih waktu, dan input gas/rem.
  2. Menemukan sendiri ZONA PENGEREMAN dan memberi saran otomatis per zona
     ("kamu ngerem 18 m terlalu awal", "keluar tikungan 7 km/j lebih pelan", ...).

Pakai:
  python telemetri.py                       -> lap terbaru vs rekor (otomatis cari folder rekaman)
  python telemetri.py lap.json              -> lap tertentu vs rekor
  python telemetri.py lap.json ghost.json   -> bandingkan dua lap mana saja
  python telemetri.py --folder <Rekaman>    -> pakai folder rekaman tertentu

Folder rekaman dicari berurutan:
  1. C:/Users/<nama>/AppData/LocalLow/DefaultCompany/JalananNusantara/Rekaman  (dari game)
  2. ./contoh_data/Rekaman                                                     (data simulasi)
"""
import argparse
import json
import os
import sys
import textwrap
from pathlib import Path

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm

# ---- Warna (palet tervalidasi; biru = lap ini, oranye = rekor) ----
C_LAP = "#257de0"
C_BEST = "#f47230"
INK = "#191919"
INK_2 = "#666666"
GRID = "#e6e6e6"
ZONE_BG = "#f3f3f3"
DIVERGING = LinearSegmentedColormap.from_list("untung_rugi", ["#1b64be", "#84b9f3", "#efefef", "#f39a9a", "#c42f30"])

N_GRID = 2000              # titik pembanding sepanjang lintasan
BRAKE_ON = -0.1            # throttle di bawah ini = sedang ngerem


# ------------------------------------------------------------------ Data

def find_folder(arg):
    if arg:
        return Path(arg)
    game = Path(os.environ.get("USERPROFILE", "~")).expanduser() / "AppData/LocalLow/DefaultCompany/JalananNusantara/Rekaman"
    if game.exists():
        return game
    return Path(__file__).parent / "contoh_data" / "Rekaman"


def load_lap(path):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    f = d["frames"]
    lap = {
        "name": Path(path).name,
        "lapTime": d["lapTime"],
        "splits": d.get("splits", []),
        "t": np.array([x["t"] for x in f]),
        "x": np.array([x["pos"]["x"] for x in f]),
        "z": np.array([x["pos"]["z"] for x in f]),
        "v": np.array([x["speedKmh"] for x in f]),
        "thr": np.array([x["throttle"] for x in f]),
        "steer": np.array([x["steer"] for x in f]),
    }
    seg = np.hypot(np.diff(lap["x"]), np.diff(lap["z"]))
    lap["s"] = np.concatenate([[0], np.cumsum(seg)])
    return lap


def on_grid(lap, length):
    """Petakan lap ke jarak 0..length (dinormalisasi), supaya dua lap bisa dibandingkan titik per titik."""
    d = np.linspace(0, length, N_GRID)
    s = lap["s"] / lap["s"][-1] * length
    return {k: np.interp(d, s, lap[k]) for k in ("t", "x", "z", "v", "thr", "steer")}, d


# ------------------------------------------------------------------ Analisis

def find_zones(ref, d):
    """Zona = dari titik mulai ngerem sampai gas dibuka lagi (>0.5) pada lap referensi."""
    braking = ref["thr"] < BRAKE_ON
    zones, i, n = [], 0, len(d)
    while i < n:
        if braking[i]:
            start = i
            while i < n and (braking[i] or ref["thr"][i] < 0.5):
                i += 1
            end = min(i, n - 1)
            if zones and d[start] - d[zones[-1][1]] < 10:     # gabung zona yang berdempetan
                zones[-1] = (zones[-1][0], end)
            elif d[end] - d[start] > 3:
                zones.append((start, end))
        i += 1
    return zones


def idx_at(d, meters):
    return int(np.clip(np.searchsorted(d, meters), 0, len(d) - 1))


def analyse(cur, ref, d, zones):
    delta = cur["t"] - ref["t"]
    out = []
    for k, (a, b) in enumerate(zones):
        # Wilayah zona tidak boleh tumpang-tindih dengan zona tetangga
        # (polisi tidur cuma berjarak 40 m!). Batasnya = titik tengah antar zona.
        prev_end = d[zones[k - 1][1]] if k > 0 else -1e9
        next_start = d[zones[k + 1][0]] if k + 1 < len(zones) else 1e9
        lo = max(d[a] - 60, (prev_end + d[a]) / 2, 0)
        hi = min(d[b] + 25, (d[b] + next_start) / 2, d[-1])
        look, exit_i = idx_at(d, lo), idx_at(d, hi)
        win_end = idx_at(d, min(d[b] + 10, hi))

        cur_brake = np.where(cur["thr"][look:win_end] < BRAKE_ON)[0]
        brake_diff = (d[look + cur_brake[0]] - d[a]) if len(cur_brake) else None  # negatif = lebih awal

        vmin_ref = ref["v"][a:win_end].min()
        vmin_cur = cur["v"][a:win_end].min()
        exit_ref, exit_cur = ref["v"][exit_i], cur["v"][exit_i]
        lost = delta[exit_i] - delta[look]

        # Urutan saran: akar masalah dulu. Kalau kecepatan minimum terlalu rendah,
        # ngerem lebih awal biasanya hanya AKIBATNYA.
        tips = []
        slow_min = vmin_cur < vmin_ref - 3
        if slow_min:
            tips.append(f"kecepatan minimum {vmin_ref - vmin_cur:.0f} km/j lebih rendah dari rekor; "
                        "bawa kecepatan lebih tinggi")
        if brake_diff is not None and brake_diff < -8:
            tips.append(f"ngerem {-brake_diff:.0f} m terlalu awal" +
                        ("" if slow_min else "; tahan gas sedikit lebih lama"))
        elif brake_diff is not None and brake_diff > 8:
            tips.append(f"ngerem {brake_diff:.0f} m lebih telat; hati-hati melebar")
        if exit_cur < exit_ref - 3 and not slow_min:
            tips.append(f"keluar zona {exit_ref - exit_cur:.0f} km/j lebih pelan; buka gas lebih awal")
        out.append({"zona": k + 1, "a": a, "b": b, "lost": lost, "brake_diff": brake_diff,
                    "vmin": (vmin_cur, vmin_ref), "exit": (exit_cur, exit_ref), "tips": tips})
    return out


def fmt_time(s):
    m = int(s // 60)
    return f"{m}:{s - m * 60:06.3f}"


def summary_lines(cur_lap, ref_lap, results):
    gap = cur_lap["lapTime"] - ref_lap["lapTime"]
    lines = [f"Lap ini {fmt_time(cur_lap['lapTime'])}  vs  rekor {fmt_time(ref_lap['lapTime'])}  ({gap:+.3f} s)", ""]
    # Zona dengan diagnosis jelas didahulukan; zona tanpa penyebab jelas hanya
    # disebut kalau ruginya besar (selisih kecil bisa sekadar variasi tangan).
    diagnosed = sorted([r for r in results if r["lost"] > 0.05 and r["tips"]], key=lambda r: -r["lost"])
    unclear = sorted([r for r in results if r["lost"] > 0.25 and not r["tips"]], key=lambda r: -r["lost"])
    good = [r for r in results if r["lost"] < -0.05]
    if not diagnosed and not unclear:
        lines.append("Tidak ada zona yang kehilangan waktu berarti. Mantap!")
    for r in diagnosed[:5]:
        lines.append(f"Zona {r['zona']}: -{r['lost']:.2f} s, {r['tips'][0]}")
        for extra in r["tips"][1:]:
            lines.append(f"          + {extra}")
    for r in unclear[:2]:
        lines.append(f"Zona {r['zona']}: -{r['lost']:.2f} s, penyebab kurang jelas; cek garis balapmu")
    for r in good[:2]:
        lines.append(f"Zona {r['zona']}: +{-r['lost']:.2f} s lebih cepat dari rekor. Pertahankan!")
    return lines


# ------------------------------------------------------------------ Grafik

def style(ax):
    ax.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color("#bbbbbb")
    ax.tick_params(colors=INK_2, labelsize=9)


def shade_zones(ax, d, results, label=False):
    for r in results:
        ax.axvspan(d[r["a"]], d[r["b"]], color=ZONE_BG, zorder=0, linewidth=0)
        if label:
            ax.text((d[r["a"]] + d[r["b"]]) / 2, 1.01, f"Z{r['zona']}", transform=ax.get_xaxis_transform(),
                    ha="center", va="bottom", fontsize=8, color=INK_2)


def draw(cur, ref, d, results, cur_lap, ref_lap, out_png):
    plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK, "axes.labelcolor": INK_2})
    fig = plt.figure(figsize=(15, 9), dpi=110, facecolor="white")
    gs = fig.add_gridspec(3, 2, width_ratios=[1, 1.55], height_ratios=[1.3, 0.8, 0.8], hspace=0.35, wspace=0.12)
    gap = cur_lap["lapTime"] - ref_lap["lapTime"]
    fig.suptitle(f"Telemetri  ·  Lap ini {fmt_time(cur_lap['lapTime'])}  vs  Rekor {fmt_time(ref_lap['lapTime'])}"
                 f"  ({gap:+.3f} s)", x=0.05, ha="left", fontsize=16, fontweight="bold")

    # -- Peta: warna = waktu yang hilang/didapat per 10 m
    ax_map = fig.add_subplot(gs[0:2, 0])
    delta = cur["t"] - ref["t"]
    step = max(1, int(10 / (d[1] - d[0])))
    rate = (np.roll(delta, -step) - delta)
    rate[-step:] = rate[-step - 1]
    lim = max(np.percentile(np.abs(rate), 98), 0.01)
    pts = np.stack([ref["x"], ref["z"]], axis=1).reshape(-1, 1, 2)
    lc = LineCollection(np.concatenate([pts[:-1], pts[1:]], axis=1), cmap=DIVERGING,
                        norm=TwoSlopeNorm(0, -lim, lim), linewidths=6, capstyle="round")
    lc.set_array(rate[:-1])
    ax_map.add_collection(lc)
    ax_map.set_xlim(ref["x"].min() - 25, ref["x"].max() + 25)
    ax_map.set_ylim(ref["z"].min() - 25, ref["z"].max() + 25)
    ax_map.set_aspect("equal")
    ax_map.axis("off")
    ax_map.set_title("Di mana waktumu hilang?", loc="left", fontsize=12, color=INK)
    ax_map.plot(ref["x"][0], ref["z"][0], marker="s", markersize=10, color=INK)
    ax_map.annotate("START", (ref["x"][0], ref["z"][0]), xytext=(0, -16), textcoords="offset points",
                    ha="center", fontsize=8, color=INK)
    cx, cz = ref["x"].mean(), ref["z"].mean()
    for r in results:
        i = r["a"]
        vx, vz = ref["x"][i] - cx, ref["z"][i] - cz
        n = np.hypot(vx, vz) or 1
        ax_map.annotate(f"Z{r['zona']}", (ref["x"][i], ref["z"][i]), xytext=(vx / n * 18, vz / n * 18),
                        textcoords="offset points", ha="center", va="center", fontsize=9, fontweight="bold",
                        color=INK, bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="#cccccc", lw=0.8))
    cb = fig.colorbar(lc, ax=ax_map, orientation="horizontal", fraction=0.05, pad=0.02, aspect=30)
    cb.set_label("detik per 10 m   (biru = lebih cepat dari rekor · merah = lebih lambat)", fontsize=8, color=INK_2)
    cb.ax.tick_params(labelsize=8, colors=INK_2)
    cb.outline.set_visible(False)

    # -- Ringkasan & saran
    ax_txt = fig.add_subplot(gs[2, 0])
    ax_txt.axis("off")
    wrapped = []
    for line in summary_lines(cur_lap, ref_lap, results)[2:]:
        wrapped += textwrap.wrap(line.strip(), width=62, subsequent_indent="      ") or [""]
    ax_txt.text(0, 1.05, "Saran pelatih AI", va="top", ha="left", fontsize=11, fontweight="bold", color=INK)
    ax_txt.text(0, 0.88, "\n".join(wrapped), va="top", ha="left", fontsize=9.5, color=INK, linespacing=1.5)

    # -- Kecepatan
    ax_v = fig.add_subplot(gs[0, 1])
    style(ax_v)
    shade_zones(ax_v, d, results, label=True)
    ax_v.plot(d, ref["v"], color=C_BEST, linewidth=2, label=f"Rekor ({fmt_time(ref_lap['lapTime'])})")
    ax_v.plot(d, cur["v"], color=C_LAP, linewidth=2, label=f"Lap ini ({fmt_time(cur_lap['lapTime'])})")
    ax_v.set_ylabel("Kecepatan (km/j)")
    ax_v.set_ylim(0, max(cur["v"].max(), ref["v"].max()) * 1.12)
    ax_v.legend(loc="lower right", frameon=False, fontsize=9, ncol=2)
    ax_v.tick_params(labelbottom=False)

    # -- Selisih waktu kumulatif
    ax_d = fig.add_subplot(gs[1, 1], sharex=ax_v)
    style(ax_d)
    shade_zones(ax_d, d, results)
    ax_d.axhline(0, color="#999999", linewidth=1)
    ax_d.fill_between(d, delta, 0, where=delta >= 0, color="#f39a9a", alpha=0.5, linewidth=0)
    ax_d.fill_between(d, delta, 0, where=delta < 0, color="#84b9f3", alpha=0.5, linewidth=0)
    ax_d.plot(d, delta, color=INK, linewidth=1.5)
    ax_d.set_ylabel("Selisih (s)\n+ = tertinggal")
    ax_d.annotate(f"{delta[-1]:+.2f} s", (d[-1], delta[-1]), xytext=(4, 0), textcoords="offset points",
                  va="center", fontsize=9, color=INK)
    ax_d.tick_params(labelbottom=False)

    # -- Gas / rem
    ax_t = fig.add_subplot(gs[2, 1], sharex=ax_v)
    style(ax_t)
    shade_zones(ax_t, d, results)
    ax_t.plot(d, ref["thr"], color=C_BEST, linewidth=1.6)
    ax_t.plot(d, cur["thr"], color=C_LAP, linewidth=1.6)
    ax_t.set_ylim(-1.15, 1.15)
    ax_t.set_yticks([-1, 0, 1], ["Rem", "0", "Gas"])
    ax_t.set_xlabel("Jarak dari garis start (m)")
    ax_t.set_xlim(0, d[-1])

    fig.text(0.05, 0.015, f"Lap ini: {cur_lap['name']}    ·    Rekor: {ref_lap['name']}    ·    "
             "Area abu-abu = zona pengereman (Z1, Z2, ...)", fontsize=8, color=INK_2)
    fig.savefig(out_png, facecolor="white", bbox_inches="tight")
    plt.close(fig)


# ------------------------------------------------------------------ Main

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    ap = argparse.ArgumentParser(description="Telemetri ala F1 untuk Jalanan Nusantara")
    ap.add_argument("lap", nargs="?", help="file lap yang dianalisis (default: lap terbaru)")
    ap.add_argument("pembanding", nargs="?", help="file lap pembanding (default: rekor terbaik)")
    ap.add_argument("--folder", help="folder Rekaman")
    ap.add_argument("--out", default="laporan", help="folder output laporan")
    args = ap.parse_args()

    folder = find_folder(args.folder)
    if args.lap:
        cur_path = Path(args.lap)
    else:
        history = sorted((folder / "riwayat").glob("lap_*.json"), key=lambda p: p.stat().st_mtime)
        if not history:
            sys.exit(f"Belum ada rekaman lap di {folder / 'riwayat'}. Main dulu, atau jalankan buat_data_contoh.py")
        cur_path = history[-1]
    ref_path = Path(args.pembanding) if args.pembanding else next(folder.glob("terbaik_*.json"), None)
    if ref_path is None:
        sys.exit(f"Belum ada rekor di {folder}")

    cur_lap, ref_lap = load_lap(cur_path), load_lap(ref_path)
    length = ref_lap["s"][-1]
    cur, d = on_grid(cur_lap, length)
    ref, _ = on_grid(ref_lap, length)

    zones = find_zones(ref, d)
    results = analyse(cur, ref, d, zones)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    out_png = out_dir / f"telemetri_{cur_path.stem}.png"
    draw(cur, ref, d, results, cur_lap, ref_lap, out_png)

    print("=" * 70)
    print("  TELEMETRI JALANAN NUSANTARA")
    print("=" * 70)
    print(f"  Folder rekaman : {folder}")
    for line in summary_lines(cur_lap, ref_lap, results):
        print("  " + line)
    print()
    print("  Detail per zona:")
    print(f"  {'Zona':<5}{'waktu':>8}{'titik rem':>12}{'v-min ini/rekor':>18}{'v-keluar ini/rekor':>21}")
    for r in results:
        bd = "-" if r["brake_diff"] is None else f"{r['brake_diff']:+.0f} m"
        print(f"  Z{r['zona']:<4}{-r['lost']:>+8.2f}{bd:>12}{r['vmin'][0]:>9.0f}/{r['vmin'][1]:<8.0f}{r['exit'][0]:>11.0f}/{r['exit'][1]:<9.0f}")
    print()
    print(f"  Grafik disimpan: {out_png.resolve()}")


if __name__ == "__main__":
    main()
