"""
MODE MOTOR - Jalanan Nusantara 🛵

Otak yang SAMA (jaringan saraf 10-8-2, algoritma genetika yang sama), badan BERBEDA.
Mobil berbelok dengan memutar roda; motor berbelok dengan MIRING:

  - setir AI = sudut miring yang diinginkan (maks 46°), tapi memiringkan badan butuh
    waktu (maks 55°/detik), jadi motor harus "merencanakan" tikungan lebih awal
  - jari-jari belok ditentukan oleh miring & kecepatan:  kelengkungan = g·tan(miring) / v²
    (grip sama dengan mobil: tan 46° ≈ 1,04 g)
  - akselerasi lebih galak (7 m/s² vs 5), tapi rem & gas berkurang saat miring
    (ban hanya punya grip terbatas: dipakai untuk belok ATAU mengerem, tidak penuh keduanya)
  - badan ramping (lebar 0,8 m vs 1,8 m): bisa memakai lebih banyak lebar jalan

Pakai:   python motor.py                 (~1 menit + animasi)
Hasil:   hasil/otak_motor.json, hasil/mobil_vs_motor.png, hasil/mobil_vs_motor.gif
"""
import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "evolusi"))
import evolusi as E   # noqa: E402  (sirkuit, sensor, otak, algoritma genetika)

G = 9.81
LEAN_MAX = math.radians(46)          # tan(46°) = 1,036 -> grip ~ sama dengan mobil (1,05 g)
LEAN_RATE = math.radians(55)         # derajat per detik
ACCEL, BRAKE = 7.0, 10.0             # m/s²
K_MAX = 0.45                         # belok paling tajam (setang mentok) saat sangat pelan, 1/m
MOTOR_HALF_WIDTH = 0.4

C_MOBIL, C_MOTOR = "#257de0", "#f47230"
INK, INK_2, GRID = E.INK, E.INK_2, E.GRID


def simulate(W, record=False, policy=None):
    """Antarmuka sama dengan evolusi.simulate, tapi dengan fisika motor.
    Frame rekaman: (x, z, alive, finished, arah, kecepatan, miring)."""
    P = W.shape[0]
    x = np.full(P, E.START_X - 0.5)
    z = np.full(P, -E.HALF_Z)
    th = np.zeros(P)
    v = np.zeros(P)
    lean = np.zeros(P)                     # + = miring ke kiri (belok kiri)
    alive = np.ones(P, bool)
    finished = np.zeros(P, bool)
    lap_time = np.full(P, np.nan)
    progress = np.zeros(P)
    hits = np.zeros(P, int)
    hit_speed = np.zeros(P)             # m/s tepat sebelum penalti, untuk analisis replay
    s_prev = E.track_s(x, z)
    slow_for = np.zeros(P)
    frames = []

    t = 0.0
    while t < E.T_MAX and alive.any():
        idx = np.where(alive)[0]
        xa, za, tha, va, la = x[idx], z[idx], th[idx], v[idx], lean[idx]
        inp = E.sense(xa, za, tha, va)
        if policy is not None and getattr(policy, "sensor_miring", False):
            inp = np.column_stack([inp, la / LEAN_MAX])      # kolom ekstra: sudut miring saat ini (-1..1)
        out = policy(inp, idx, (xa, za, tha, va)) if policy else E.brains_forward(W[idx], inp)
        steer, thr = out[:, 0], out[:, 1]

        # --- Miring: menuju target, tapi kecepatan memiringkan badan terbatas
        target = steer * LEAN_MAX
        la_new = la + np.clip(target - la, -LEAN_RATE * E.DT, LEAN_RATE * E.DT)
        frac = np.abs(la_new) / LEAN_MAX                                   # 0 tegak .. 1 miring penuh

        # --- Gas & rem berebut grip dengan belokan (lingkaran gesek, disederhanakan)
        grip_left = np.sqrt(np.maximum(1 - frac ** 2, 0.0625))             # sisa grip, min 25%
        acc = np.where(thr >= 0, ACCEL * thr * (1 - 0.5 * frac), BRAKE * thr * grip_left)
        v_new = np.clip(va + acc * E.DT, 0, E.V_MAX)

        # --- Belok karena miring
        k = G * np.tan(la_new) / np.maximum(v_new ** 2, 1.0)
        k = np.clip(k, -K_MAX, K_MAX)
        th_new = tha + v_new * k * E.DT
        x_new = xa + np.cos(th_new) * v_new * E.DT
        z_new = za + np.sin(th_new) * v_new * E.DT

        # --- Polisi tidur (aturan sama dengan mobil)
        # Beda dengan mobil: motor yang menghantam polisi tidur > 40 km/j JATUH (gugur).
        # Versi awal memakai aturan mobil (kecepatan dipotong ke 15 km/j), dan AI motor
        # "curang" memakai polisi tidur sebagai rem gratis - reward hacking jilid 2.
        jatuh = np.zeros(len(idx), bool)
        on_north = np.abs(z_new - E.HALF_Z) <= E.ROAD_HALF
        for bx in E.BUMPS_X:
            crossed = on_north & ((xa - bx) * (x_new - bx) <= 0) & (xa != x_new)
            brak = crossed & (v_new > E.BUMP_LIMIT)
            hit_speed[idx[brak]] = v_new[brak]
            v_new = np.where(brak, 15 / 3.6, v_new)
            hits[idx[brak]] += 1
            jatuh |= brak

        s_new = E.track_s(x_new, z_new)
        ds = s_new - s_prev[idx]
        ds = np.where(ds < -E.PERIM / 2, ds + E.PERIM, np.where(ds > E.PERIM / 2, ds - E.PERIM, ds))
        progress[idx] += ds
        s_prev[idx] = s_new
        x[idx], z[idx], th[idx], v[idx], lean[idx] = x_new, z_new, th_new, v_new, la_new
        t += E.DT

        slow_for[idx] = np.where(v_new < 1.0, slow_for[idx] + E.DT, 0)
        # Cek keluar jalan di 4 titik sepanjang langkah, bukan hanya di ujungnya. Tanpa ini motor
        # "curang": melompati ujung rumput di sudut dalam tikungan di antara dua langkah (tunneling).
        off = np.zeros(len(idx), bool)
        for f in (0.25, 0.5, 0.75, 1.0):
            off |= ~E.on_road(xa + (x_new - xa) * f, za + (z_new - za) * f, MOTOR_HALF_WIDTH)
        dead = off | jatuh | (slow_for[idx] > 2.0) | (progress[idx] < -5)
        done = progress[idx] >= E.PERIM
        lap_time[idx[done]] = t
        finished[idx[done]] = True
        alive[idx[dead | done]] = False

        if record:
            frames.append((x.copy(), z.copy(), alive.copy(), finished.copy(), th.copy(), v.copy(), lean.copy()))

    fitness = np.clip(progress, 0, E.PERIM) - E.BUMP_PENALTY * hits
    fitness = np.where(finished, E.PERIM + 1000 + 20 * (E.T_MAX - np.nan_to_num(lap_time, nan=E.T_MAX))
                       - E.BUMP_PENALTY * hits, fitness)
    return fitness, {"progress": progress, "finished": finished, "lap_time": lap_time,
                     "hits": hits, "hit_speed": hit_speed}, frames


# ------------------------------------------------------------------ Satu lap, direkam

def ride(sim, w):
    _, st, frames = sim(w[None, :], record=True)
    r = {"x": np.array([f[0][0] for f in frames]), "z": np.array([f[1][0] for f in frames]),
         "v": np.array([f[5][0] for f in frames]) * 3.6,
         "lean": np.degrees(np.array([f[6][0] for f in frames])) if len(frames[0]) > 6 else None,
         "finished": bool(st["finished"][0]), "lap": float(st["lap_time"][0]), "hits": int(st["hits"][0])}
    r["s"] = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r["x"]), np.diff(r["z"])))])
    r["t"] = np.arange(1, len(r["x"]) + 1) * E.DT
    return r


# ------------------------------------------------------------------ Grafik

def style(ax):
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color("#bbbbbb"); ax.spines["bottom"].set_color("#bbbbbb")
    ax.tick_params(colors=INK_2, labelsize=8.5)
    ax.grid(color=GRID, lw=0.8); ax.set_axisbelow(True)


def plot_compare(mobil, motor, hist_mobil, hist_motor, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig = plt.figure(figsize=(11, 7.6), dpi=110)
    gs = fig.add_gridspec(3, 2, height_ratios=[1.1, 1, 0.8], hspace=0.55, wspace=0.18)
    fig.suptitle("Otak sama, badan beda: mobil vs motor hasil evolusi", x=0.06, ha="left",
                 fontsize=14, fontweight="bold", color=INK)

    # 1) Peta lintasan
    ax = fig.add_subplot(gs[0, 0])
    E.draw_track(ax)
    ax.plot(mobil["x"], mobil["z"], color=C_MOBIL, lw=1.6, label=f"Mobil  {mobil['lap']:.1f} s")
    ax.plot(motor["x"], motor["z"], color=C_MOTOR, lw=1.6, label=f"Motor  {motor['lap']:.1f} s")
    ax.legend(loc="center", frameon=False, fontsize=10, labelcolor=INK)
    ax.set_title("Garis yang dipilih", loc="left", fontsize=10.5, color=INK)

    # 2) Zoom tikungan 1 (kanan bawah)
    ax = fig.add_subplot(gs[0, 1])
    E.draw_track(ax)
    for r, c in ((mobil, C_MOBIL), (motor, C_MOTOR)):
        ax.plot(r["x"], r["z"], color=c, lw=2)
    for txt in list(ax.texts):          # label START/polisi tidur berada di luar area zoom
        txt.remove()
    ax.set_xlim(E.HALF_X - 40, E.HALF_X + 9); ax.set_ylim(-E.HALF_Z - 9, -E.HALF_Z + 25)
    ax.set_title("Zoom tikungan 1 (kanan bawah)", loc="left", fontsize=10.5, color=INK)

    # 3) Kecepatan vs jarak
    ax = fig.add_subplot(gs[1, :])
    style(ax)
    for r, c, n in ((mobil, C_MOBIL, "Mobil"), (motor, C_MOTOR, "Motor")):
        ax.plot(r["s"], r["v"], color=c, lw=2, label=n)
    ax.set_ylabel("km/j", color=INK_2); ax.set_xlim(0, max(mobil["s"][-1], motor["s"][-1]))
    ax.set_title("Kecepatan sepanjang lap", loc="left", fontsize=10.5, color=INK)
    ax.legend(loc="lower right", frameon=False, fontsize=9, ncol=2)
    ax.set_xlabel("jarak dari start (m)", color=INK_2)

    # 4) Sudut miring motor
    ax = fig.add_subplot(gs[2, 0])
    style(ax)
    ax.plot(motor["s"], np.abs(motor["lean"]), color=C_MOTOR, lw=1.8)
    ax.axhline(math.degrees(LEAN_MAX), color=INK_2, lw=1, ls="--")
    ax.text(motor["s"][-1], math.degrees(LEAN_MAX) + 2, "batas 46°", ha="right", fontsize=8, color=INK_2)
    ax.set_ylim(0, 58); ax.set_ylabel("derajat", color=INK_2)
    ax.set_title("Sudut miring motor", loc="left", fontsize=10.5, color=INK)
    ax.set_xlabel("jarak dari start (m)", color=INK_2)

    # 5) Kurva belajar
    ax = fig.add_subplot(gs[2, 1])
    style(ax)
    for h, c, n in ((hist_mobil, C_MOBIL, "Mobil"), (hist_motor, C_MOTOR, "Motor")):
        g = [r["gen"] for r in h if r["best_lap"] and r["best_hits"] == 0]
        lap = [r["best_lap"] for r in h if r["best_lap"] and r["best_hits"] == 0]
        ax.plot(g, lap, color=c, lw=2, label=n)
    ax.set_ylabel("waktu lap (s)", color=INK_2); ax.set_xlabel("generasi", color=INK_2)
    ax.set_title("Belajar per generasi (lap bersih)", loc="left", fontsize=10.5, color=INK)
    ax.legend(frameon=False, fontsize=9)
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_gif(mobil, motor, out, fps=15, every=2):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation, PillowWriter
    fig = plt.figure(figsize=(7.2, 4.6), dpi=80)
    ax = fig.add_axes([0.01, 0.02, 0.98, 0.84])
    E.draw_track(ax)
    title = fig.text(0.02, 0.93, "", fontsize=12.5, fontweight="bold", color=INK)
    info = fig.text(0.02, 0.875, "", fontsize=9.5, color=INK_2)
    arts = []
    for r, c in ((mobil, C_MOBIL), (motor, C_MOTOR)):
        trail, = ax.plot([], [], color=c, lw=1.5, alpha=0.55)
        dot = ax.scatter([], [], s=80, color=c, edgecolor="white", linewidth=1.5, zorder=5)
        arts.append((r, trail, dot))
    label = ax.text(0, 0, "", fontsize=9, color=INK, ha="center", va="center")
    n = max(len(mobil["x"]), len(motor["x"])) + 15

    def update(k):
        i = k * every
        for r, trail, dot in arts:
            j = min(i, len(r["x"]) - 1)
            trail.set_data(r["x"][max(0, j - 25):j + 1], r["z"][max(0, j - 25):j + 1])
            dot.set_offsets([[r["x"][j], r["z"][j]]])
        jm = min(i, len(motor["x"]) - 1); jc = min(i, len(mobil["x"]) - 1)
        title.set_text(f"Mobil vs Motor · {i * E.DT:4.1f} s")
        st = lambda r, j: f"FINISH {r['lap']:.1f} s" if j == len(r["x"]) - 1 else f"{r['v'][j]:3.0f} km/j"  # noqa: E731
        info.set_text(f"● mobil (biru): {st(mobil, jc)}     ● motor (oranye): {st(motor, jm)}, "
                      f"miring {abs(motor['lean'][jm]):2.0f}°")
        label.set_text("MOBIL VS MOTOR\notak sama, badan beda")
        return []

    anim = FuncAnimation(fig, update, frames=n // every, blit=False)
    anim.save(out, writer=PillowWriter(fps=fps))
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Evolusi pembalap motor")
    ap.add_argument("--generasi", type=int, default=300)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--tanpa-gif", action="store_true")
    args = ap.parse_args()
    out = Path(__file__).parent / "hasil"
    out.mkdir(exist_ok=True)

    print("🛵 Evolusi MOTOR (otak & algoritma sama dengan mobil)")
    hist, wb, rb, _ = E.evolve(args.generasi, 60, args.seed, verbose=False, sim=simulate)
    for r in hist[:: max(1, args.generasi // 10)] + [hist[-1]]:
        lap = f"{r['best_lap']:.1f} s" if r["best_lap"] else "-"
        print(f"  gen {r['gen']:>3}: terbaik {r['best_progress_pct']:3.0f}% lap, finish {r['finished']:>2}/60, "
              f"lap {lap}, BRAK {r['best_hits']}")
    (out / "otak_motor.json").write_text(json.dumps({
        "kendaraan": "motor", "generasi": rb["gen"], "waktu_lap": rb["best_lap"],
        "bobot": [float(w) for w in wb]}, indent=1), encoding="utf-8")

    # Perbandingan adil: mobil juga berevolusi dengan jumlah generasi & seed yang SAMA
    # (hasil resmi mobil di tools/evolusi tidak ditimpa)
    print(f"🚗 Evolusi MOBIL pembanding ({args.generasi} generasi, seed sama)")
    hist_mobil, wb_mobil, _, _ = E.evolve(args.generasi, 60, args.seed, verbose=False)
    mobil = ride(E.simulate, wb_mobil)
    motor = ride(simulate, np.array([float(w) for w in wb]))   # presisi penuh: motor sangat peka (chaos)
    for n, r in (("Mobil", mobil), ("Motor", motor)):
        status = f"{r['lap']:.1f} s" if r["finished"] else "GUGUR"
        print(f"{n}: {status}, BRAK {r['hits']}x, puncak {r['v'].max():.0f} km/j")
    (out / "riwayat.json").write_text(json.dumps({"mobil": hist_mobil, "motor": hist}, indent=1), encoding="utf-8")
    plot_compare(mobil, motor, hist_mobil, hist, out / "mobil_vs_motor.png")
    print(f"Grafik : {(out / 'mobil_vs_motor.png').resolve()}")
    if not args.tanpa_gif:
        make_gif(mobil, motor, out / "mobil_vs_motor.gif")
        print(f"Animasi: {(out / 'mobil_vs_motor.gif').resolve()}")


if __name__ == "__main__":
    main()
