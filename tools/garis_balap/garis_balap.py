"""
AI PENCARI GARIS BALAP OPTIMAL - Jalanan Nusantara

Pertanyaan: jalur mana dan kecepatan berapa yang menghasilkan lap TERCEPAT
yang secara fisika masih mungkin?

Cara kerja:
  1. Lintasan dibagi jadi 64 titik kontrol. Tiap titik boleh digeser ke kiri/kanan
     jalan (maks 5 m dari tengah; lebar jalan 12 m, sisakan 1 m untuk badan mobil).
  2. Dari jalur itu dihitung kelengkungan tiap titik -> kecepatan maksimal yang
     masih bisa ditahan grip ban (v = akar(grip / kelengkungan)).
  3. Polisi tidur membatasi kecepatan 40 km/j (aturan yang sama dengan evolusi.py).
  4. Simulasi maju (akselerasi) + mundur (pengereman) -> waktu lap.
  5. Optimizer (L-BFGS-B, scipy) menggeser 64 titik itu sampai waktu lap minimum.

Fisika sama dengan tools/evolusi/evolusi.py, jadi hasilnya = "batas teoretis"
yang bisa dikejar pembalap AI hasil evolusi.

Pakai:   python garis_balap.py
Hasil:   hasil/garis_balap_optimal.png
         hasil/ghost_sempurna_sirkuit_tahap1.json  (format rekaman game -> bisa
         dibandingkan dengan telemetri.py, atau dipakai sebagai ghost di Unity)
"""
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize

# ---- Sirkuit & fisika (sama dengan evolusi.py)
HALF_X, HALF_Z, ROAD_HALF = 100.0, 60.0, 6.0
START_X = -HALF_X + 30.5
BUMPS_X = [40.0, 0.0, -40.0]
CORNER_R = 6.0              # garis tengah dibulatkan di tengah kotak tikungan
MAX_OFFSET = 9.0            # boleh jauh ke luar, supaya pojok kotak tikungan bisa dipakai
CAR_HALF_WIDTH = 0.9        # sama dengan evolusi.py: titik tengah mobil >= 0.9 m dari tepi aspal
GRIP = 1.05 * 9.81
ACCEL, BRAKE = 5.0, 10.0
V_MAX = 120 / 3.6
BUMP_V = 40 / 3.6
N_CTRL = 96
DS = 1.0

C_OPT, C_MID = "#257de0", "#f47230"
INK, INK_2, GRID = "#191919", "#666666", "#e6e6e6"


def centerline():
    """Titik-titik garis tengah (berlawanan arah jarum jam, mulai dari garis start) + normal kiri."""
    pts = []

    def straight(a, b):
        n = max(int(math.dist(a, b) / DS), 1)
        for i in range(n):
            f = i / n
            pts.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))

    def arc(cx, cz, a0, a1):
        n = max(int(abs(math.radians(a1 - a0)) * CORNER_R / DS * 3), 2)  # lebih rapat di tikungan
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((cx + CORNER_R * math.cos(a), cz + CORNER_R * math.sin(a)))

    r = CORNER_R
    straight((START_X, -HALF_Z), (HALF_X - r, -HALF_Z))
    arc(HALF_X - r, -HALF_Z + r, -90, 0)
    straight((HALF_X, -HALF_Z + r), (HALF_X, HALF_Z - r))
    arc(HALF_X - r, HALF_Z - r, 0, 90)
    straight((HALF_X - r, HALF_Z), (-HALF_X + r, HALF_Z))
    arc(-HALF_X + r, HALF_Z - r, 90, 180)
    straight((-HALF_X, HALF_Z - r), (-HALF_X, -HALF_Z + r))
    arc(-HALF_X + r, -HALF_Z + r, 180, 270)
    straight((-HALF_X + r, -HALF_Z), (START_X, -HALF_Z))
    p = np.array(pts)
    tang = np.roll(p, -1, axis=0) - np.roll(p, 1, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True)
    normal = np.stack([-tang[:, 1], tang[:, 0]], axis=1)     # kiri = ke dalam sirkuit
    seg = np.linalg.norm(np.diff(p, axis=0, append=p[:1]), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)[:-1]])
    return p, normal, s, seg.sum()


CL, NORMAL, S_CL, L_CL = centerline()
S_CTRL = np.linspace(0, L_CL, N_CTRL, endpoint=False)


def path_from(offsets):
    """64 offset -> jalur halus (spline periodik)."""
    cs = CubicSpline(np.append(S_CTRL, L_CL), np.append(offsets, offsets[0]), bc_type="periodic")
    off = np.clip(cs(S_CL), -MAX_OFFSET, MAX_OFFSET)
    return CL + NORMAL * off[:, None]


def curvature(p):
    a, b, c = np.roll(p, 1, axis=0), p, np.roll(p, -1, axis=0)
    ab, bc, ca = b - a, c - b, a - c
    cross = ab[:, 0] * bc[:, 1] - ab[:, 1] * bc[:, 0]
    denom = np.linalg.norm(ab, axis=1) * np.linalg.norm(bc, axis=1) * np.linalg.norm(ca, axis=1)
    return 2 * cross / np.maximum(denom, 1e-9)       # positif = belok kiri


def speed_profile(p, standing_start=False):
    seg = np.linalg.norm(np.roll(p, -1, axis=0) - p, axis=1)
    k = np.abs(curvature(p))
    v_lim = np.minimum(V_MAX, np.sqrt(GRIP / np.maximum(k, 1e-6)))
    on_north = np.abs(p[:, 1] - HALF_Z) < ROAD_HALF
    for bx in BUMPS_X:
        near = on_north & (np.abs(p[:, 0] - bx) < 1.0)
        v_lim[near] = np.minimum(v_lim[near], BUMP_V)

    n = len(p)
    v = v_lim.copy()
    for _ in range(1 if standing_start else 2):
        if standing_start:
            v[0] = 0.0
        for i in range(1, n) if standing_start else range(n):
            v[i] = min(v[i], math.sqrt(v[i - 1] ** 2 + 2 * ACCEL * seg[i - 1]))
        for i in range(n - 1, -1, -1):
            j = (i + 1) % n
            if standing_start and j == 0:
                continue
            v[i] = min(v[i], math.sqrt(v[j] ** 2 + 2 * BRAKE * seg[i]))
    v = np.maximum(v, 0.5)
    v_next = np.roll(v, -1)
    if standing_start:
        v_next[-1] = v[-1]
    dt = seg / ((v + v_next) / 2)
    return v, dt, seg


def outside_road(p):
    """Seberapa jauh (m) tiap titik berada di luar aspal yang boleh dipakai (0 = aman).
    Aspal = gabungan 4 persegi panjang, persis seperti scene Unity (tikungan berbentuk kotak)."""
    h = ROAD_HALF - CAR_HALF_WIDTH
    strips = [(0, -HALF_Z, HALF_X + h, h), (0, HALF_Z, HALF_X + h, h),
              (HALF_X, 0, h, HALF_Z + h), (-HALF_X, 0, h, HALF_Z + h)]
    best = np.full(len(p), np.inf)
    for cx, cz, hw, hh in strips:
        dx = np.maximum(np.abs(p[:, 0] - cx) - hw, 0)
        dz = np.maximum(np.abs(p[:, 1] - cz) - hh, 0)
        best = np.minimum(best, np.hypot(dx, dz))
    return best


def lap_time(offsets):
    _, dt, _ = speed_profile(path_from(offsets))
    return float(dt.sum())


def penalty(p):
    return 200.0 * float(np.sum(outside_road(p) ** 2))


def bending(p):
    """Integral kelengkungan^2 sepanjang jalur: makin kecil = makin 'lurus'."""
    seg = np.linalg.norm(np.roll(p, -1, axis=0) - p, axis=1)
    return float(np.sum(curvature(p) ** 2 * seg))


def objective_curvature(offsets):
    """Tahap 1: jalur dengan kelengkungan minimum (cara klasik insinyur balap)."""
    p = path_from(offsets)
    return 10.0 * bending(p) + penalty(p)


def objective(offsets):
    """Tahap 2: waktu lap + sedikit kehalusan (supaya tidak meliuk) + hukuman keluar aspal."""
    p = path_from(offsets)
    _, dt, _ = speed_profile(p)
    return float(dt.sum()) + 0.2 * bending(p) + penalty(p)


# ------------------------------------------------------------------ Ekspor ke format rekaman game

def export_ghost(p, out_path, standing=False):
    # Default: lap terbang (sudah melaju saat lewat garis start), sama seperti rekor di game
    # yang hampir selalu dicetak di lap ke-2 dst. standing=True: dari diam (untuk turnamen).
    v, dt, seg = speed_profile(p, standing_start=standing)
    t = np.concatenate([[0], np.cumsum(dt)])
    p_ext = np.vstack([p, p[:1]])
    v_ext = np.append(v, v[-1])
    total = float(t[-1])
    acc = np.diff(v_ext) / np.maximum(dt, 1e-6)
    thr = np.where(acc > 0.3, np.clip(acc / ACCEL, 0.4, 1.0), np.where(acc < -0.5, -np.clip(-acc / BRAKE, 0.25, 1.0), 0.3))
    thr = np.append(thr, thr[-1])
    k = curvature(p)
    steer = np.append(-np.clip(np.arctan(2.7 * k) / math.radians(30), -1, 1), 0)  # kiri = negatif di Unity
    heading = np.diff(p_ext, axis=0)
    heading = np.vstack([heading, heading[-1:]])
    yaw = np.unwrap(np.arctan2(heading[:, 0], heading[:, 1]))   # yaw Unity: 0 = +Z, searah jarum jam

    ts = np.append(np.arange(0, total, 0.05), total)
    frames = []
    for tk in ts:
        x = float(np.interp(tk, t, p_ext[:, 0]))
        z = float(np.interp(tk, t, p_ext[:, 1]))
        y = float(np.interp(tk, t, yaw)) / 2
        frames.append({"t": round(float(tk), 4),
                       "pos": {"x": round(x, 3), "y": 0.45, "z": round(z, 3)},
                       "rot": {"x": 0.0, "y": round(math.sin(y), 5), "z": 0.0, "w": round(math.cos(y), 5)},
                       "speedKmh": round(float(np.interp(tk, t, v_ext)) * 3.6, 2),
                       "throttle": round(float(np.interp(tk, t, thr)), 3),
                       "steer": round(float(np.interp(tk, t, steer)), 3),
                       "handbrake": False})

    # split di checkpoint yang sama dengan scene Unity
    s = np.concatenate([[0], np.cumsum(seg)])

    def first_s(cond):
        idx = np.where(cond)[0]
        return float(t[idx[0]]) if len(idx) else total

    px, pz = p_ext[:, 0], p_ext[:, 1]
    splits = [first_s((px >= 40) & (pz < 0)),
              first_s((px > 0) & (pz >= 0)),
              first_s((px <= 0) & (pz > 0) & (s > 300)),
              first_s((px < 0) & (pz <= 0) & (s > 400)),
              total]
    rec = {"trackId": "sirkuit_tahap1", "lapTime": round(total, 4), "recordedAt": "ghost-sempurna",
           "splits": [round(x, 4) for x in splits], "frames": frames}
    out_path.write_text(json.dumps(rec), encoding="utf-8")
    return total


# ------------------------------------------------------------------ Grafik

def style(ax):
    ax.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color("#bbbbbb")
    ax.tick_params(colors=INK_2, labelsize=9)


def plot(p_opt, p_mid, t_opt, t_mid, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.collections import LineCollection
    from matplotlib.colors import LinearSegmentedColormap
    from matplotlib.patches import Rectangle

    v_opt, _, seg_o = speed_profile(p_opt)
    v_mid, _, seg_m = speed_profile(p_mid)

    fig = plt.figure(figsize=(15, 6.8), dpi=110, facecolor="white")
    gs = fig.add_gridspec(2, 2, width_ratios=[1.35, 1], height_ratios=[1, 1], hspace=0.35, wspace=0.1)
    fig.suptitle(f"Garis balap optimal  ·  {t_mid:.2f} s di garis tengah  →  {t_opt:.2f} s di garis optimal "
                 f"({t_opt - t_mid:+.2f} s)", x=0.05, ha="left", fontsize=15, fontweight="bold", color=INK)

    # Peta penuh
    ax = fig.add_subplot(gs[:, 0])
    seq = LinearSegmentedColormap.from_list("kecepatan", ["#cce3fd", "#6aabf1", "#257de0", "#1757ac", "#0e3d7e"])

    def draw_map(ax, xlim=None, ylim=None, lw=4):
        for (cx, cz, w, h) in [(0, -HALF_Z, 2 * HALF_X + 12, 12), (0, HALF_Z, 2 * HALF_X + 12, 12),
                               (HALF_X, 0, 12, 2 * HALF_Z + 12), (-HALF_X, 0, 12, 2 * HALF_Z + 12)]:
            ax.add_patch(Rectangle((cx - w / 2, cz - h / 2), w, h, color="#e3e3e3", zorder=0, lw=0))
        for bx in BUMPS_X:
            ax.plot([bx, bx], [HALF_Z - 6, HALF_Z + 6], color="#f2a600", lw=3, zorder=1)
        ax.plot(*np.vstack([p_mid, p_mid[:1]]).T, color=C_MID, lw=1.2, ls=(0, (4, 3)), zorder=2)
        pts = np.vstack([p_opt, p_opt[:1]]).reshape(-1, 1, 2)
        lc = LineCollection(np.concatenate([pts[:-1], pts[1:]], axis=1), cmap=seq, linewidths=lw, capstyle="round", zorder=3)
        lc.set_array(v_opt * 3.6)
        lc.set_clim(30, 120)
        ax.add_collection(lc)
        ax.set_aspect("equal")
        ax.axis("off")
        if xlim:
            ax.set_xlim(*xlim); ax.set_ylim(*ylim)
        return lc

    lc = draw_map(ax, (-HALF_X - 10, HALF_X + 10), (-HALF_Z - 14, HALF_Z + 12))
    ax.plot(START_X, -HALF_Z, marker="s", color=INK, markersize=9, zorder=4)
    ax.text(START_X, -HALF_Z - 11, "START", ha="center", fontsize=8, color=INK)
    ax.text(0, HALF_Z + 8.5, "polisi tidur (maks 40 km/j)", ha="center", fontsize=8, color="#9a6a00")
    ax.set_title("Biru = garis optimal (makin gelap makin cepat) · putus-putus oranye = garis tengah",
                 loc="left", fontsize=10, color=INK_2)
    cb = fig.colorbar(lc, ax=ax, orientation="horizontal", fraction=0.04, pad=0.02, aspect=40)
    cb.set_label("Kecepatan di garis optimal (km/j)", fontsize=9, color=INK_2)
    cb.outline.set_visible(False)
    cb.ax.tick_params(labelsize=8, colors=INK_2)

    # Zoom tikungan 1
    axz = fig.add_subplot(gs[0, 1])
    draw_map(axz, (HALF_X - 50, HALF_X + 8), (-HALF_Z - 8, -HALF_Z + 24), lw=5)
    axz.set_title("Zoom tikungan 1: luar → dalam (apex) → luar", loc="left", fontsize=10, color=INK)

    # Profil kecepatan
    axv = fig.add_subplot(gs[1, 1])
    style(axv)
    so = np.concatenate([[0], np.cumsum(seg_o)[:-1]])
    sm = np.concatenate([[0], np.cumsum(seg_m)[:-1]])
    axv.plot(sm / sm[-1] * 100, v_mid * 3.6, color=C_MID, lw=1.8, label=f"Garis tengah ({t_mid:.2f} s)")
    axv.plot(so / so[-1] * 100, v_opt * 3.6, color=C_OPT, lw=2, label=f"Garis optimal ({t_opt:.2f} s)")
    axv.set_ylabel("Kecepatan (km/j)", color=INK_2)
    axv.set_xlabel("Posisi di lap (%)", color=INK_2)
    axv.set_ylim(0, 130)
    axv.set_xlim(0, 100)
    axv.legend(frameon=False, fontsize=9, loc="lower center", ncol=2)
    fig.savefig(out, facecolor="white", bbox_inches="tight")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = Path(__file__).parent / "hasil"
    out.mkdir(exist_ok=True)

    x0 = np.zeros(N_CTRL)
    t_mid = lap_time(x0)
    print(f"Garis tengah            : {t_mid:.3f} s (lap terbang)")
    print(f"Mengoptimasi {N_CTRL} titik kontrol... (sekitar 1 menit)")

    t0, it = time.time(), [0]

    def cb(xk):
        it[0] += 1
        if it[0] % 10 == 0:
            print(f"  iterasi {it[0]:3d}: {lap_time(xk):.3f} s")

    bounds = [(-MAX_OFFSET, MAX_OFFSET)] * N_CTRL
    print("Tahap 1: jalur kelengkungan minimum")
    res1 = minimize(objective_curvature, x0, method="L-BFGS-B", bounds=bounds, options={"maxiter": 400})
    print(f"  -> {lap_time(res1.x):.3f} s")
    print("Tahap 2: optimasi waktu lap")
    res = minimize(objective, res1.x, method="L-BFGS-B", bounds=bounds,
                   options={"maxiter": 300, "eps": 1e-3}, callback=cb)
    p_opt, p_mid = path_from(res.x), path_from(x0)
    t_opt = lap_time(res.x)
    print(f"Garis optimal           : {t_opt:.3f} s  ({t_opt - t_mid:+.3f} s, {time.time() - t0:.0f} detik)")
    print(f"Pelanggaran tepi jalan  : maks {outside_road(p_opt).max() * 100:.1f} cm (harus ~0)")

    t_ghost = export_ghost(p_opt, out / "ghost_sempurna_sirkuit_tahap1.json")
    export_ghost(p_opt, out / "ghost_sempurna_start_diam.json", standing=True)
    t_stand_mid = speed_profile(p_mid, standing_start=True)[1].sum()
    t_stand_opt = speed_profile(p_opt, standing_start=True)[1].sum()
    (out / "batas_teoretis.json").write_text(json.dumps({
        "lap_terbang_s": round(t_ghost, 3), "dari_start_diam_s": round(float(t_stand_opt), 3),
        "garis_tengah_dari_start_diam_s": round(float(t_stand_mid), 3)}, indent=1), encoding="utf-8")
    print(f"Ghost sempurna (lap terbang): {t_ghost:.2f} s")
    print(f"Dari start diam (bandingkan dengan evolusi.py): tengah {t_stand_mid:.2f} s -> optimal {t_stand_opt:.2f} s")

    plot(p_opt, p_mid, t_opt, t_mid, out / "garis_balap_optimal.png")
    print(f"Grafik : {(out / 'garis_balap_optimal.png').resolve()}")
    print(f"Ghost  : {(out / 'ghost_sempurna_sirkuit_tahap1.json').resolve()}")


if __name__ == "__main__":
    main()
