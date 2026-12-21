"""
EVOLUSI PEMBALAP AI - Jalanan Nusantara

60 mobil, masing-masing punya "otak" jaringan saraf kecil (neural network).
Tidak ada yang mengajari mereka menyetir. Mereka belajar lewat SELEKSI ALAM:
  1. Semua mobil dilepas di sirkuit.
  2. Yang paling jauh & paling cepat = paling "fit".
  3. Mobil terbaik jadi induk: otaknya disilangkan (crossover) + dimutasi sedikit.
  4. Ulangi. Tiap generasi makin pintar.

Sensor tiap mobil (sama konsepnya dengan RayPerceptionSensor di Unity ML-Agents, Tahap 2):
  - 7 sinar jarak ke tepi jalan (-90..+90 derajat), maks 40 m
  - kecepatan
  - jarak ke polisi tidur berikutnya
Output otak: setir (-1..1) dan gas/rem (-1..1).

Aturan dunia:
  - Keluar aspal = gugur.
  - Lewat polisi tidur > 40 km/j = "BRAK!": kecepatan jatuh ke 15 km/j dan dapat penalti.
  - Ban punya batas grip: belok terlalu kencang = mobil melebar (understeer).

Pakai:   python evolusi.py                (150 generasi, ~1-2 menit termasuk animasi)
         python evolusi.py --generasi 80 --populasi 100 --seed 3
Hasil:   hasil/grafik_evolusi.png   perkembangan tiap generasi
         hasil/evolusi.gif          animasi: dari mobil "bodoh" sampai jago
         hasil/otak_terbaik.json    bobot otak pembalap terbaik
"""
import argparse
import json
import math
import sys
import time
from pathlib import Path

import numpy as np

# ------------------------------------------------------------------ Sirkuit (sama dengan scene Unity Tahap 1)
HALF_X, HALF_Z, ROAD_HALF = 100.0, 60.0, 6.0
START_X = -HALF_X + 30.5
BUMPS_X = np.array([40.0, 0.0, -40.0])       # urutan dilewati (lintasan utara, arah -X)
PERIM = 2 * (2 * HALF_X) + 2 * (2 * HALF_Z)  # panjang garis tengah = 640 m
S0 = START_X + HALF_X                        # posisi start di sepanjang garis tengah
BUMP_S = (2 * HALF_X + 2 * HALF_Z + (HALF_X - BUMPS_X) - S0) % PERIM

# ------------------------------------------------------------------ Fisika & sensor
DT = 0.1
T_MAX = 60.0
V_MAX = 120 / 3.6
GRIP = 1.05 * 9.81
WHEELBASE = 2.7
CAR_HALF_WIDTH = 0.9                         # badan mobil 1.8 m: roda tidak boleh keluar aspal
RAY_ANGLES = np.radians([-90, -45, -20, 0, 20, 45, 90])
RAY_STEPS = np.arange(1.0, 41.0, 1.0)        # 1..40 m
BUMP_LIMIT = 40 / 3.6
BUMP_PENALTY = 100.0                         # coba ganti ke 15 dan lihat AI "curang"!

# ------------------------------------------------------------------ Otak
N_IN = len(RAY_ANGLES) + 2 + 1               # sinar + kecepatan + polisi tidur + bias
N_HID = 8
N_OUT = 2
N_W = N_IN * N_HID + (N_HID + 1) * N_OUT


def on_road(x, z, margin=0.0):
    """margin > 0: titik harus sejauh itu dari tepi aspal (dipakai untuk lebar badan mobil)."""
    h = ROAD_HALF - margin
    south = (np.abs(z + HALF_Z) <= h) & (np.abs(x) <= HALF_X + h)
    north = (np.abs(z - HALF_Z) <= h) & (np.abs(x) <= HALF_X + h)
    east = (np.abs(x - HALF_X) <= h) & (np.abs(z) <= HALF_Z + h)
    west = (np.abs(x + HALF_X) <= h) & (np.abs(z) <= HALF_Z + h)
    return south | north | east | west


def potong_dalam(x, z, nx, nz, margin=CAR_HALF_WIDTH):
    """Apakah ruas menyentuh bagian dalam rumput? Batas aspal sendiri masih legal.

    Uji sumbu pemisah persegi panjang dan segmen: x, z dan normal segmen.
    Untuk ruas tak bergerak, posisi tetap diperiksa oleh on_road.
    """
    hx, hz = HALF_X - ROAD_HALF + margin, HALF_Z - ROAD_HALF + margin
    dx, dz = nx - x, nz - z
    return ((np.minimum(x, nx) < hx) & (np.maximum(x, nx) > -hx)
            & (np.minimum(z, nz) < hz) & (np.maximum(z, nz) > -hz)
            & (np.abs(dx * z - dz * x) < hx * np.abs(dz) + hz * np.abs(dx)))


def track_s(x, z):
    """Posisi di sepanjang garis tengah (0..640 m), dihitung dari garis start."""
    segs = [((-HALF_X, -HALF_Z), (HALF_X, -HALF_Z), 0.0),
            ((HALF_X, -HALF_Z), (HALF_X, HALF_Z), 2 * HALF_X),
            ((HALF_X, HALF_Z), (-HALF_X, HALF_Z), 2 * HALF_X + 2 * HALF_Z),
            ((-HALF_X, HALF_Z), (-HALF_X, -HALF_Z), 4 * HALF_X + 2 * HALF_Z)]
    best_d = np.full(x.shape, np.inf)
    best_s = np.zeros(x.shape)
    for (ax, az), (bx, bz), off in segs:
        dx, dz = bx - ax, bz - az
        L = math.hypot(dx, dz)
        u = np.clip(((x - ax) * dx + (z - az) * dz) / (L * L), 0, 1)
        d = np.hypot(x - (ax + u * dx), z - (az + u * dz))
        m = d < best_d
        best_d[m], best_s[m] = d[m], off + u[m] * L
    return (best_s - S0) % PERIM


def brains_forward(W, inputs):
    """W: (P, N_W), inputs: (P, N_IN) -> (P, 2) dalam -1..1"""
    P = W.shape[0]
    w1 = W[:, :N_IN * N_HID].reshape(P, N_IN, N_HID)
    w2 = W[:, N_IN * N_HID:].reshape(P, N_HID + 1, N_OUT)
    h = np.tanh(np.einsum("pi,pih->ph", inputs, w1))
    h = np.concatenate([h, np.ones((P, 1))], axis=1)
    return np.tanh(np.einsum("ph,pho->po", h, w2))


def sense(xa, za, tha, va):
    """Sensor mobil: 7 sinar + kecepatan + jarak polisi tidur + bias -> (n, N_IN)."""
    ang = tha[:, None] + RAY_ANGLES[None, :]                      # (n, R)
    px = xa[:, None, None] + np.cos(ang)[:, :, None] * RAY_STEPS  # (n, R, S)
    pz = za[:, None, None] + np.sin(ang)[:, :, None] * RAY_STEPS
    off = ~on_road(px, pz)
    first = np.where(off.any(axis=2), off.argmax(axis=2), len(RAY_STEPS))
    rays = first / len(RAY_STEPS)
    s_now = track_s(xa, za)
    to_bump = ((BUMP_S[None, :] - s_now[:, None]) % PERIM).min(axis=1)
    return np.column_stack([rays, va / V_MAX, np.clip(to_bump / 60.0, 0, 1), np.ones(len(xa))])


def langkah_mobil(xa, za, tha, va, steer, thr, ACC, BRK, GRP, STEER_GAIN):
    # Satu langkah bersama untuk simulasi dan pembandingan jejak Unity.
    acc = np.where(thr >= 0, ACC * thr, BRK * thr)
    v_new = np.clip(va + acc * DT, 0, V_MAX)
    k_req = np.tan(np.clip(steer * STEER_GAIN, -1, 1) * math.radians(30)) / WHEELBASE
    k_max = GRP / np.maximum(v_new ** 2, 1.0)
    k = np.clip(k_req, -k_max, k_max)                               # batas grip = understeer
    th_new = tha + v_new * k * DT
    x_new = xa + np.cos(th_new) * v_new * DT
    z_new = za + np.sin(th_new) * v_new * DT

    # --- Polisi tidur
    on_north = np.abs(z_new - HALF_Z) <= ROAD_HALF
    benturan = np.zeros_like(va, dtype=int)
    for bx in BUMPS_X:
        crossed = on_north & ((xa - bx) * (x_new - bx) <= 0) & (xa != x_new)
        brak = crossed & (v_new > BUMP_LIMIT)
        v_new = np.where(brak, 15 / 3.6, v_new)
        benturan += brak

    return x_new, z_new, th_new, v_new, benturan


def simulate(W, record=False, policy=None, fisika=None):
    """Jalankan satu generasi. Kembalikan fitness + statistik (+ lintasan kalau record).

    policy: fungsi opsional (inputs (n, N_IN), indeks mobil, (x, z, arah, kecepatan)) -> (n, 2) [setir, gas].
            Argumen ketiga = kondisi persis mobil; hanya "ahli" (dagger.py) yang boleh memakainya.
            Kalau diisi, W hanya dipakai untuk jumlah mobil (W.shape[0]).
            Dipakai turnamen.py supaya "otak" jenis lain (mis. klon) bisa ikut balapan.
    fisika: dict opsional untuk menguji ketahanan (sim-to-real gap), default = fisika normal:
            akselerasi (5), rem (10), grip (1.05 g), setir (pengali respons setir, 1),
            derau_sensor (simpangan baku derau pada 7 sinar, 0), seed (untuk derau).
            cek_segmen=True juga menggugurkan mobil yang memotong sudut di antara frame.
            Bawaan tetap False agar eksperimen yang sudah diterbitkan dapat diulang.
    """
    fz = fisika or {}
    cek_segmen = fz.get("cek_segmen", False)
    ACC, BRK = fz.get("akselerasi", 5.0), fz.get("rem", 10.0)
    GRP, STEER_GAIN = fz.get("grip", GRIP), fz.get("setir", 1.0)
    NOISE = fz.get("derau_sensor", 0.0)
    noise_rng = np.random.default_rng(fz.get("seed", 0)) if NOISE > 0 else None
    P = W.shape[0]
    x = np.full(P, START_X - 0.5)
    z = np.full(P, -HALF_Z)
    th = np.zeros(P)                      # arah hadap; 0 = +X
    v = np.zeros(P)
    alive = np.ones(P, bool)
    finished = np.zeros(P, bool)
    lap_time = np.full(P, np.nan)
    progress = np.zeros(P)
    hits = np.zeros(P, int)
    s_prev = track_s(x, z)
    slow_for = np.zeros(P)
    frames = []

    t = 0.0
    while t < T_MAX and alive.any():
        idx = np.where(alive)[0]
        xa, za, tha, va = x[idx], z[idx], th[idx], v[idx]

        # --- Sensor
        inp = sense(xa, za, tha, va)
        if noise_rng is not None:
            inp[:, :7] = np.clip(inp[:, :7] + noise_rng.normal(0, NOISE, (len(idx), 7)), 0, 1)

        # --- Otak memutuskan
        out = policy(inp, idx, (xa, za, tha, va)) if policy else brains_forward(W[idx], inp)
        steer, thr = out[:, 0], out[:, 1]

        # --- Fisika
        x_new, z_new, th_new, v_new, benturan = langkah_mobil(
            xa, za, tha, va, steer, thr, ACC, BRK, GRP, STEER_GAIN)
        hits[idx] += benturan

        # --- Progres
        s_new = track_s(x_new, z_new)
        ds = s_new - s_prev[idx]
        ds = np.where(ds < -PERIM / 2, ds + PERIM, np.where(ds > PERIM / 2, ds - PERIM, ds))
        progress[idx] += ds
        s_prev[idx] = s_new
        x[idx], z[idx], th[idx], v[idx] = x_new, z_new, th_new, v_new
        t += DT

        # --- Siapa gugur / finish
        slow_for[idx] = np.where(v_new < 1.0, slow_for[idx] + DT, 0)
        dead = ~on_road(x_new, z_new, CAR_HALF_WIDTH) |(slow_for[idx] > 2.0) | (progress[idx] < -5)
        if cek_segmen:
            dead |= potong_dalam(xa, za, x_new, z_new)
        done = progress[idx] >= PERIM
        if cek_segmen:
            done &= ~dead
        lap_time[idx[done]] = t
        finished[idx[done]] = True
        alive[idx[dead | done]] = False

        if record:
            # (x, z, alive, finished, arah hadap, kecepatan) - dua terakhir dipakai DAgger
            frames.append((x.copy(), z.copy(), alive.copy(), finished.copy(), th.copy(), v.copy()))

    # Catatan "reward hacking": dengan penalti 15, AI memilih menabrak polisi tidur kencang-kencang
    # karena lebih murah daripada mengerem. Penalti 100 = "suspensi rusak", baru AI mau sopan.
    fitness = np.clip(progress, 0, PERIM) - BUMP_PENALTY * hits
    fitness = np.where(finished, PERIM + 1000 + 20 * (T_MAX - np.nan_to_num(lap_time, nan=T_MAX)) - BUMP_PENALTY * hits,
                       fitness)
    stats = {"progress": progress, "finished": finished, "lap_time": lap_time, "hits": hits}
    return fitness, stats, frames


# ------------------------------------------------------------------ Algoritma genetika

def next_generation(W, fit, rng, elite=6, mut_rate=0.15, mut_sigma=0.3):
    P, n_w = W.shape                                         # n_w > N_W: genom dengan gen ekstra (adaptif.py)
    order = np.argsort(-fit)
    new = [W[i].copy() for i in order[:elite]]               # elit lolos tanpa diubah
    while len(new) < P:
        def pick():                                          # turnamen: ambil 3 acak, pilih terbaik
            c = rng.choice(P, 3, replace=False)
            return W[c[np.argmax(fit[c])]]
        a, b = pick(), pick()
        child = np.where(rng.random(n_w) < 0.5, a, b)        # crossover seragam
        m = rng.random(n_w) < mut_rate
        child = child + m * rng.normal(0, mut_sigma, n_w)    # mutasi
        reset = rng.random(n_w) < 0.01
        child = np.where(reset, rng.normal(0, 1, n_w), child)
        new.append(child)
    return np.array(new)


# ------------------------------------------------------------------ Visualisasi

C_BEST, C_MEAN = "#257de0", "#f47230"
INK, INK_2, GRID = "#191919", "#666666", "#e6e6e6"


def style(ax):
    ax.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color("#bbbbbb")
    ax.tick_params(colors=INK_2, labelsize=9)


def plot_history(hist, out):
    import matplotlib.pyplot as plt
    g = np.arange(1, len(hist) + 1)
    best_p = np.array([h["best_progress_pct"] for h in hist])
    mean_p = np.array([h["mean_progress_pct"] for h in hist])
    lap = np.array([h["best_lap"] if h["best_lap"] is not None else np.nan for h in hist])
    fin = np.array([h["finished"] for h in hist])

    fig, axes = plt.subplots(3, 1, figsize=(10, 9), dpi=110, sharex=True,
                             gridspec_kw={"height_ratios": [1.2, 1, 0.8], "hspace": 0.25})
    fig.suptitle("Evolusi pembalap AI  ·  dari nol sampai bisa satu lap", x=0.07, ha="left",
                 fontsize=15, fontweight="bold", color=INK)

    ax = axes[0]; style(ax)
    ax.plot(g, best_p, color=C_BEST, lw=2, label="Mobil terbaik")
    ax.plot(g, mean_p, color=C_MEAN, lw=2, label="Rata-rata populasi")
    ax.set_ylabel("Jarak tempuh (% lap)", color=INK_2)
    ax.set_ylim(0, 105)
    ax.legend(frameon=False, fontsize=9, loc="lower right")

    ax = axes[1]; style(ax)
    limit_file = Path(__file__).parent.parent / "garis_balap" / "hasil" / "batas_teoretis.json"
    limit = None
    if limit_file.exists():
        limit = json.loads(limit_file.read_text(encoding="utf-8"))["dari_start_diam_s"]
        ax.axhline(limit, color=INK_2, lw=1.2, ls=(0, (4, 3)))
        ax.text(g[0], limit, f" batas teoretis {limit:.1f} s (garis_balap.py)", va="bottom", fontsize=8.5, color=INK_2)
    hits = np.array([h["best_hits"] for h in hist])
    ax.plot(g, lap, color=C_BEST, lw=1.5)
    clean = ~np.isnan(lap) & (hits == 0)
    dirty = ~np.isnan(lap) & (hits > 0)
    ax.scatter(g[clean], lap[clean], s=14, color=C_BEST, zorder=3, label="Lap bersih")
    ax.scatter(g[dirty], lap[dirty], s=22, facecolor="white", edgecolor=C_BEST, linewidth=1.3, zorder=3,
               label="Lap yang menabrak polisi tidur (kena penalti)")
    ax.set_ylabel("Waktu lap mobil terbaik (s)", color=INK_2)
    ax.legend(frameon=False, fontsize=8.5, loc="upper right")
    first = np.where(~np.isnan(lap))[0]
    if len(first):
        i = first[0]
        ax.annotate(f"Gen {i + 1}: lap pertama selesai ({lap[i]:.1f} s)", (g[i], lap[i]), xytext=(0, 10),
                    textcoords="offset points", ha="left", va="bottom", fontsize=8.5, color=INK)
        j = np.nanargmin(lap)
        ax.annotate(f"Terbaik {lap[j]:.1f} s", (g[j], lap[j]), xytext=(-8, 14), textcoords="offset points",
                    ha="right", fontsize=9, color=INK,
                    arrowprops=dict(arrowstyle="-", color=INK_2, lw=0.8))
        lo = min(np.nanmin(lap), limit if limit else np.inf)
        ax.set_ylim(lo - 2, np.nanmax(lap) + 3)

    ax = axes[2]; style(ax)
    ax.bar(g, fin, color=C_BEST, width=0.75)
    ax.set_ylabel("Mobil yang finish", color=INK_2)
    ax.set_xlabel("Generasi", color=INK_2)
    fig.savefig(out, facecolor="white", bbox_inches="tight")
    plt.close(fig)


def draw_track(ax):
    from matplotlib.patches import Rectangle
    road = "#d9d9d9"
    for (cx, cz, w, h) in [(0, -HALF_Z, 2 * HALF_X + 12, 12), (0, HALF_Z, 2 * HALF_X + 12, 12),
                           (HALF_X, 0, 12, 2 * HALF_Z + 12), (-HALF_X, 0, 12, 2 * HALF_Z + 12)]:
        ax.add_patch(Rectangle((cx - w / 2, cz - h / 2), w, h, color=road, zorder=0, lw=0))
    for bx in BUMPS_X:
        ax.plot([bx, bx], [HALF_Z - 6, HALF_Z + 6], color="#383838", lw=3, zorder=1)
    ax.plot([START_X, START_X], [-HALF_Z - 6, -HALF_Z + 6], color=INK, lw=2, zorder=1)
    ax.text(START_X, -HALF_Z - 11, "START", ha="center", fontsize=7, color=INK)
    ax.text(0, HALF_Z + 9, "polisi tidur", ha="center", fontsize=7, color=INK_2)
    ax.set_xlim(-HALF_X - 12, HALF_X + 12)
    ax.set_ylim(-HALF_Z - 16, HALF_Z + 14)
    ax.set_aspect("equal")
    ax.axis("off")


def make_gif(snapshots, out, fps=15, every=3):
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation, PillowWriter

    clips = []
    for gen, W, fit in snapshots:
        _, stats, frames = simulate(W, record=True)
        best = int(np.argmax(fit))
        clips.append((gen, frames[::every] + [frames[-1]] * 10, best, stats))

    fig, ax = plt.subplots(figsize=(6.4, 4.4), dpi=80)
    fig.subplots_adjust(0.01, 0.01, 0.99, 0.88)
    plan = [(c, i) for c in range(len(clips)) for i in range(len(clips[c][1]))]
    state = {"clip": -1}
    art = {}

    def init_clip(c):
        ax.clear()
        draw_track(ax)
        gen, _, best, stats = clips[c]
        n_fin = int(stats["finished"].sum())
        lt = np.nanmin(stats["lap_time"]) if n_fin else None
        sub = f"{n_fin} mobil finish" + (f" · tercepat {lt:.1f} s" if lt else "")
        ax.set_title(f"Generasi {gen}\n{sub}", fontsize=11, color=INK, loc="left")
        art["others"] = ax.scatter([], [], s=10, color="#9a9a9a", zorder=2)
        art["dead"] = ax.scatter([], [], s=8, marker="x", color="#c42f30", alpha=0.5, zorder=2, linewidths=0.8)
        art["trail"], = ax.plot([], [], color=C_BEST, lw=1.5, alpha=0.6, zorder=3)
        art["best"] = ax.scatter([], [], s=40, color=C_BEST, edgecolor="white", linewidth=1, zorder=4)
        art["trail_xy"] = ([], [])

    def update(k):
        c, i = plan[k]
        if c != state["clip"]:
            state["clip"] = c
            init_clip(c)
        _, frames, best, _ = clips[c]
        x, z, alive, fin = frames[i][:4]
        others = np.ones(len(x), bool); others[best] = False
        moving = others & (alive | fin)
        art["others"].set_offsets(np.column_stack([x[moving], z[moving]]) if moving.any() else np.empty((0, 2)))
        crashed = others & ~alive & ~fin
        art["dead"].set_offsets(np.column_stack([x[crashed], z[crashed]]) if crashed.any() else np.empty((0, 2)))
        tx, tz = art["trail_xy"]
        tx.append(x[best]); tz.append(z[best])
        art["trail"].set_data(tx, tz)
        art["best"].set_offsets([[x[best], z[best]]])
        return []

    anim = FuncAnimation(fig, update, frames=len(plan), blit=False)
    anim.save(out, writer=PillowWriter(fps=fps))
    plt.close(fig)


# ------------------------------------------------------------------ Main

def evolve(generasi=150, populasi=60, seed=1, verbose=True, sim=None, n_w=N_W, awal=None):
    """Jalankan evolusi. Kembalikan (riwayat per generasi, bobot otak terbaik, catatan otak terbaik,
    snapshot populasi untuk animasi). Deterministik untuk seed yang sama (dipakai tes otomatis).
    sim: simulator lain dengan antarmuka sama (mis. fisika motor di tools/motor).
    awal: genom awal (fine-tuning): populasi = awal + sedikit mutasi, individu pertama = awal persis."""
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 1, (populasi, n_w))
    if awal is not None:
        W = awal[None, :] + rng.normal(0, 0.1, (populasi, n_w))
        W[0] = awal
    hist, snaps = [], {}
    keep = {1, max(2, generasi // 8), max(3, generasi // 3), generasi}
    best_overall = (-np.inf, None, None)
    log = print if verbose else (lambda *a, **k: None)

    log(f"Populasi {populasi} mobil · otak {N_IN}-{N_HID}-{N_OUT} ({N_W} bobot) · {generasi} generasi\n")
    log(f"{'Gen':>4} {'terbaik':>9} {'rata2':>7} {'finish':>7} {'lap':>8} {'BRAK':>5}")
    for gen in range(1, generasi + 1):
        fit, st, _ = (sim or simulate)(W)
        b = int(np.argmax(fit))
        # waktu lap milik mobil TERBAIK (fitness tertinggi), bukan sekadar yang tercepat
        # (yang tercepat bisa saja "curang" menabrak polisi tidur)
        lt = st["lap_time"][[b]] if st["finished"][b] else np.array([])
        rec = {
            "gen": gen,
            "best_progress_pct": float(np.clip(st["progress"][b], 0, PERIM) / PERIM * 100),
            "mean_progress_pct": float(np.clip(st["progress"], 0, PERIM).mean() / PERIM * 100),
            "finished": int(st["finished"].sum()),
            "best_lap": float(lt.min()) if len(lt) else None,
            "best_hits": int(st["hits"][b]),
        }
        hist.append(rec)
        lap_s = f"{rec['best_lap']:.1f}s" if rec["best_lap"] else "-"
        log(f"{gen:>4} {rec['best_progress_pct']:>8.0f}% {rec['mean_progress_pct']:>6.0f}% "
              f"{rec['finished']:>7} {lap_s:>8} {rec['best_hits']:>5}")
        if fit[b] > best_overall[0]:
            best_overall = (fit[b], W[b].copy(), rec)
        if gen in keep:
            snaps[gen] = (W.copy(), fit.copy())
        W = next_generation(W, fit, rng)
    _, wb, rb = best_overall
    return hist, wb, rb, snaps


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Evolusi pembalap AI")
    ap.add_argument("--generasi", type=int, default=150)
    ap.add_argument("--populasi", type=int, default=60)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--tanpa-gif", action="store_true", help="lewati pembuatan animasi (lebih cepat)")
    args = ap.parse_args()

    out = Path(__file__).parent / "hasil"
    out.mkdir(exist_ok=True)
    t0 = time.time()
    hist, wb, rb, snaps = evolve(args.generasi, args.populasi, args.seed)
    print(f"\nSelesai dalam {time.time() - t0:.0f} detik.")

    brain_text = json.dumps({
        "arsitektur": {"input": N_IN, "hidden": N_HID, "output": N_OUT, "aktivasi": "tanh"},
        "input": ["sinar_-90", "sinar_-45", "sinar_-20", "sinar_0", "sinar_20", "sinar_45", "sinar_90",
                  "kecepatan/33.3", "jarak_polisi_tidur/60", "bias"],
        "output": ["setir", "gas_rem"],
        "generasi": rb["gen"], "waktu_lap": rb["best_lap"],
        "bobot": [float(w) for w in wb],   # presisi penuh: dibulatkan 5 desimal saja sudah mengubah lap (38,2 -> 37,9 s)
    }, indent=1)
    (out / "otak_terbaik.json").write_text(brain_text, encoding="utf-8")
    # Salin juga ke project Unity -> rival AI di game langsung pakai otak terbaru
    unity_ai = Path(__file__).resolve().parents[2] / "Assets" / "_JalananNusantara" / "AI"
    if unity_ai.parent.exists():
        unity_ai.mkdir(exist_ok=True)
        (unity_ai / "otak_terbaik.json").write_text(brain_text, encoding="utf-8")
        print(f"Otak juga disalin ke Unity: {unity_ai / 'otak_terbaik.json'}")
    (out / "riwayat.json").write_text(json.dumps(hist, indent=1), encoding="utf-8")

    plot_history(hist, out / "grafik_evolusi.png")
    print(f"Grafik : {(out / 'grafik_evolusi.png').resolve()}")
    print(f"Otak   : {(out / 'otak_terbaik.json').resolve()}")
    if not args.tanpa_gif:
        print("Membuat animasi... (sekitar 1 menit)")
        make_gif([(g, *snaps[g]) for g in sorted(snaps)], out / "evolusi.gif")
        print(f"Animasi: {(out / 'evolusi.gif').resolve()}")


if __name__ == "__main__":
    main()
