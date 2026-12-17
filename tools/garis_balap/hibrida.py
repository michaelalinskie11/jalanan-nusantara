"""
GARIS BALAP HIBRIDA - evolusi + optimasi gradien. Jalanan Nusantara

Kenapa ada file ini? garis_balap.py menggambarkan jalur sebagai GESERAN dari garis tengah
(maks ±9 m). Ternyata bentuk itu tidak bisa meniru cara mobil hasil evolusi (300 generasi)
memakai sudut kotak tikungan, sehingga "batas teoretis" 37,72 s dikalahkan evolusi (36,6 s).

Solusi hibrida (pola umum di optimasi: pencarian global + penyempurnaan lokal):
  1. EVOLUSI (algoritma genetika) menemukan BENTUK jalur yang bagus -> jalur acuan
  2. L-BFGS-B menyempurnakannya: 120 titik kontrol digeser ke kiri/kanan dari jalur ACUAN
     (bukan dari garis tengah), dengan model fisika yang sama persis dengan garis_balap.py

Pakai:   python hibrida.py               (~1,5 menit: evolusi 300 generasi + optimasi)
Hasil:   hasil/ghost_hibrida_start_diam.json, hasil/ghost_hibrida_sirkuit_tahap1.json,
         hasil/batas_hibrida.json, hasil/garis_hibrida.png
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "evolusi"))
import evolusi as E          # noqa: E402
import garis_balap as G      # noqa: E402

N_CTRL = 120
MAX_OFFSET = 6.0
SMOOTH = 7                   # titik simulasi tiap 0,1 s bergerigi -> haluskan (rata-rata 7 m)


def evolved_path(generasi=300, seed=1):
    """Jalur mobil terbaik hasil evolusi, sebagai loop tertutup (dimulai di garis start)."""
    _, wb, rb, _ = E.evolve(generasi, 60, seed, verbose=False)
    _, st, frames = E.simulate(wb[None, :], record=True)
    q = np.array([[f[0][0], f[1][0]] for f in frames])
    q = np.vstack([[E.START_X - 0.5, -E.HALF_Z], q])
    # potong tepat sebelum melewati garis start lagi (supaya sambungan loop tidak terlipat)
    h = len(q) // 2
    sx = E.START_X - 0.5
    c = h + np.where((q[h:-1, 0] < sx) & (q[h + 1:, 0] >= sx) & (q[h:-1, 1] < 0))[0][0]
    return q[:c + 1], float(st["lap_time"][0])


class Reference:
    def __init__(self, q):
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
        ss = np.arange(0, s[-1], 1.0)
        ref = np.column_stack([np.interp(ss, s, q[:, 0]), np.interp(ss, s, q[:, 1])])
        k = np.ones(SMOOTH) / SMOOTH
        pad = SMOOTH // 2
        self.p = np.column_stack([np.convolve(np.pad(ref[:, i], (pad, pad), mode="wrap"), k, "valid")
                                  for i in range(2)])
        tang = np.roll(self.p, -1, 0) - np.roll(self.p, 1, 0)
        tang /= np.linalg.norm(tang, axis=1, keepdims=True)
        self.normal = np.stack([-tang[:, 1], tang[:, 0]], 1)
        seg = np.linalg.norm(np.diff(self.p, axis=0, append=self.p[:1]), axis=1)
        self.s = np.concatenate([[0], np.cumsum(seg)[:-1]])
        self.L = seg.sum()
        self.s_ctrl = np.linspace(0, self.L, N_CTRL, endpoint=False)

    def path(self, offsets):
        cs = CubicSpline(np.append(self.s_ctrl, self.L), np.append(offsets, offsets[0]), bc_type="periodic")
        return self.p + self.normal * np.clip(cs(self.s), -MAX_OFFSET, MAX_OFFSET)[:, None]


# ------------------------------------------------------------------ Jalur TERBUKA (lap dari start diam)
# Lap dari diam tidak perlu jalur tertutup: mobil cukup melewati garis finish di posisi mana pun.
# Memaksa loop tertutup membuat mobil harus kembali ke posisi start di akhir lap (anjlok ke ~18 km/j).

class OpenReference(Reference):
    """Jalur acuan terbuka: titik awal = posisi start (geser 0), titik akhir bebas di garis finish."""
    def __init__(self, q):
        # Rekaman evolusi berakhir di titik terakhir SEBELUM garis finish -> perpanjang lurus sampai
        # tepat di garis finish (x = posisi start), supaya lap benar-benar lengkap.
        sx = q[0, 0]
        d = q[-1] - q[-2]
        q = np.vstack([q, q[-1] + d * (sx - q[-1, 0]) / d[0]])
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
        ss = np.append(np.arange(0, s[-1], 1.0), s[-1])
        ref = np.column_stack([np.interp(ss, s, q[:, 0]), np.interp(ss, s, q[:, 1])])
        k = np.ones(SMOOTH) / SMOOTH
        pad = SMOOTH // 2
        sm = np.column_stack([np.convolve(np.pad(ref[:, i], (pad, pad), mode="edge"), k, "valid") for i in range(2)])
        sm[0], sm[-1] = ref[0], ref[-1]                 # posisi start & titik di garis finish tidak bergeser
        self.p = sm
        tang = np.gradient(self.p, axis=0)
        tang /= np.linalg.norm(tang, axis=1, keepdims=True)
        self.normal = np.stack([-tang[:, 1], tang[:, 0]], 1)
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.p, axis=0), axis=1))])
        self.L = self.s[-1]
        self.s_ctrl = np.linspace(0, self.L, N_CTRL + 1)[1:]

    def path(self, offsets):
        cs = CubicSpline(np.append(0.0, self.s_ctrl), np.append(0.0, offsets), bc_type="natural")
        return self.p + self.normal * np.clip(cs(self.s), -MAX_OFFSET, MAX_OFFSET)[:, None]


def open_profile(p):
    """Seperti garis_balap.speed_profile(standing_start=True), tapi untuk jalur terbuka."""
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    k = np.abs(G.curvature(p)); k[0], k[-1] = k[1], k[-2]       # ujung tidak dibungkus ke awal
    v = np.minimum(G.V_MAX, np.sqrt(G.GRIP / np.maximum(k, 1e-6)))
    on_north = np.abs(p[:, 1] - G.HALF_Z) < G.ROAD_HALF
    for bx in G.BUMPS_X:
        near = on_north & (np.abs(p[:, 0] - bx) < 1.0)
        v[near] = np.minimum(v[near], G.BUMP_V)
    v[0] = 0.0
    for i in range(1, len(p)):
        v[i] = min(v[i], np.sqrt(v[i - 1] ** 2 + 2 * G.ACCEL * seg[i - 1]))
    for i in range(len(p) - 2, -1, -1):
        v[i] = min(v[i], np.sqrt(v[i + 1] ** 2 + 2 * G.BRAKE * seg[i]))
    dt = seg / np.maximum((v[:-1] + v[1:]) / 2, 0.25)
    return v, dt, seg


def export_open_ghost(p, out_path):
    """Ghost format rekaman game untuk jalur terbuka (dari diam)."""
    v, dt, _ = open_profile(p)
    t = np.concatenate([[0], np.cumsum(dt)])
    head = np.gradient(p, axis=0)
    yaw = np.unwrap(np.arctan2(head[:, 0], head[:, 1]))
    frames = []
    for tk in np.append(np.arange(0, t[-1], 0.05), t[-1]):
        y = float(np.interp(tk, t, yaw)) / 2
        frames.append({"t": round(float(tk), 4),
                       "pos": {"x": round(float(np.interp(tk, t, p[:, 0])), 3), "y": 0.45,
                               "z": round(float(np.interp(tk, t, p[:, 1])), 3)},
                       "rot": {"x": 0.0, "y": round(np.sin(y), 5), "z": 0.0, "w": round(np.cos(y), 5)},
                       "speedKmh": round(float(np.interp(tk, t, v)) * 3.6, 2),
                       "throttle": 0.0, "steer": 0.0, "handbrake": False})
    out_path.write_text(json.dumps({"trackId": "sirkuit_tahap1", "lapTime": round(float(t[-1]), 4),
                                    "recordedAt": "ghost-hibrida-terbuka", "splits": [round(float(t[-1]), 4)],
                                    "frames": frames}), encoding="utf-8")
    return float(t[-1])


def lap(p, standing=False):
    return float(G.speed_profile(p, standing_start=standing)[1].sum())


def plot(p_old, q_evo, p_hyb, t_old, t_evo, t_hyb, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    C_OLD, C_EVO, C_HYB = "#9a9a9a", "#257de0", "#f47230"
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.6), dpi=110, gridspec_kw={"width_ratios": [1.5, 1]})
    for ax in axes:
        E.draw_track(ax)
        ax.plot(*p_old.T, color=C_OLD, lw=1.6, ls="--", label=f"Optimizer lama (offset garis tengah)  {t_old:.2f} s")
        ax.plot(*p_hyb.T, color=C_HYB, lw=3.2, label=f"Hibrida: evolusi + L-BFGS  {t_hyb:.2f} s")
        ax.plot(*q_evo.T, color=C_EVO, lw=1.2, label=f"Evolusi 300 generasi  {t_evo:.1f} s (simulasi)")
    axes[0].legend(loc="center", frameon=False, fontsize=9.5, labelcolor=E.INK)
    axes[0].set_title("Lap dari start diam, fisika sama", loc="left", fontsize=11, color=E.INK)
    z = axes[1]
    for txt in list(z.texts):
        txt.remove()
    z.set_xlim(E.HALF_X - 35, E.HALF_X + 8); z.set_ylim(E.HALF_Z - 30, E.HALF_Z + 8)
    z.set_title("Zoom tikungan 2 (kanan atas)", loc="left", fontsize=11, color=E.INK)
    fig.suptitle("Garis balap hibrida: evolusi menemukan bentuk, gradien menyempurnakan",
                 x=0.02, ha="left", fontsize=13, fontweight="bold", color=E.INK)
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    out.mkdir(exist_ok=True)

    print("1) Evolusi 300 generasi (mencari bentuk jalur)...")
    q, t_evo = evolved_path()
    ref = Reference(q)
    x0 = np.zeros(N_CTRL)
    print(f"   simulasi evolusi: {t_evo:.1f} s | jalur acuan (dihaluskan) di model fisika: "
          f"{lap(ref.path(x0), True):.2f} s dari diam")

    print("2) L-BFGS-B menyempurnakan jalur acuan...")
    t0 = time.time()

    def objective(o):
        p = ref.path(o)
        return lap(p) + 0.05 * G.bending(p) + G.penalty(p)

    res = minimize(objective, x0, method="L-BFGS-B", bounds=[(-MAX_OFFSET, MAX_OFFSET)] * N_CTRL,
                   options={"maxiter": 300, "eps": 1e-3})
    p = ref.path(res.x)
    viol = G.outside_road(p).max()
    t_fly, t_stand = lap(p), lap(p, True)
    print(f"   hibrida: terbang {t_fly:.2f} s, dari diam {t_stand:.2f} s, keluar jalan maks {viol * 100:.1f} cm "
          f"({time.time() - t0:.0f} s)")

    old = json.loads((out / "batas_teoretis.json").read_text(encoding="utf-8"))
    G.export_ghost(p, out / "ghost_hibrida_sirkuit_tahap1.json")
    t_loop_stand = t_stand

    print("3) Lap dari diam dengan jalur TERBUKA (tidak perlu kembali ke posisi start di akhir)...")
    oref = OpenReference(q)

    def objective_open(o):
        p_ = oref.path(o)
        return float(open_profile(p_)[1].sum()) + 0.05 * G.bending(p_) + G.penalty(p_)

    res_o = minimize(objective_open, np.zeros(N_CTRL), method="L-BFGS-B",
                     bounds=[(-MAX_OFFSET, MAX_OFFSET)] * N_CTRL, options={"maxiter": 300, "eps": 1e-3})
    p_open = oref.path(res_o.x)
    viol_o = G.outside_road(p_open).max()
    t_stand = export_open_ghost(p_open, out / "ghost_hibrida_start_diam.json")
    # jalur persis (titik tiap ~1 m) supaya tes bisa menghitung ulang tanpa galat pencuplikan ghost
    (out / "jalur_hibrida_terbuka.json").write_text(json.dumps(np.round(p_open, 4).tolist()), encoding="utf-8")
    print(f"   terbuka: dari diam {t_stand:.2f} s (loop tertutup {t_loop_stand:.2f} s), keluar jalan maks "
          f"{viol_o * 100:.1f} cm, finish di x={p_open[-1, 0]:.1f} z={p_open[-1, 1]:.1f}")
    viol = max(viol, viol_o)
    (out / "batas_hibrida.json").write_text(json.dumps({
        "lap_terbang_s": round(t_fly, 3), "dari_start_diam_s": round(t_stand, 3),
        "dari_start_diam_loop_tertutup_s": round(t_loop_stand, 3),
        "keluar_jalan_maks_cm": round(viol * 100, 2), "evolusi_acuan_s": round(t_evo, 2),
        "optimizer_lama_dari_start_diam_s": old["dari_start_diam_s"]}, indent=1), encoding="utf-8")

    old_p = np.array([[f["pos"]["x"], f["pos"]["z"]] for f in
                      json.loads((out / "ghost_sempurna_start_diam.json").read_text(encoding="utf-8"))["frames"]])
    plot(old_p, q, p_open, old["dari_start_diam_s"], t_evo, t_stand, out / "garis_hibrida.png")
    print(f"\nOptimizer lama {old['dari_start_diam_s']:.2f} s -> evolusi {t_evo:.1f} s -> hibrida {t_stand:.2f} s "
          f"(dari start diam)")
    print(f"Grafik: {(out / 'garis_hibrida.png').resolve()}")


if __name__ == "__main__":
    main()
