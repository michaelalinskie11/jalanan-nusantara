"""
TURNAMEN AI - Jalanan Nusantara

Tiga "spesies" pembalap diadu di sirkuit & fisika yang SAMA, start dari diam:

  🧬 Evolusi  - otak hasil seleksi alam (tools/evolusi)
  🏎️ Optimal  - garis balap sempurna hasil optimasi (tools/garis_balap), diputar ulang
  🪞 Klon     - jaringan saraf yang belajar MENIRU rekaman lap kamu (behavior cloning):
               dari setiap frame rekaman, dihitung apa yang "dilihat" sensor
               (7 sinar, kecepatan, polisi tidur), lalu jaringan dilatih menebak
               setir & gas yang kamu pakai saat itu.

Pakai:   python turnamen.py
Hasil:   hasil/turnamen.gif    animasi balapan + papan peringkat
         hasil/hasil.json      waktu & status tiap pembalap
"""
import json
import math
import sys
import warnings
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "evolusi"))
sys.path.insert(0, str(ROOT / "telemetri"))
import evolusi as E           # noqa: E402  (fisika, sensor, sirkuit)
import telemetri as T         # noqa: E402  (lokasi folder rekaman)

C_EVO, C_OPT, C_KLON, C_DAGGER, C_MOTOR = "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"  # slot 1-5
INK, INK_2 = "#191919", "#666666"


# ------------------------------------------------------------------ Klon: behavior cloning

def load_dataset(folder):
    """Ubah rekaman lap -> pasangan (apa yang dilihat sensor, apa yang dilakukan pengemudi)."""
    files = sorted((folder / "riwayat").glob("lap_*.json"))
    X, Y = [], []
    for f in files:
        frames = json.loads(f.read_text(encoding="utf-8"))["frames"]
        x = np.array([fr["pos"]["x"] for fr in frames])
        z = np.array([fr["pos"]["z"] for fr in frames])
        yaw = np.array([2 * math.atan2(fr["rot"]["y"], fr["rot"]["w"]) for fr in frames])  # yaw Unity
        th = math.pi / 2 - yaw                     # Unity (0 = +Z, searah jarum jam) -> Python (0 = +X)
        v = np.array([fr["speedKmh"] for fr in frames]) / 3.6
        X.append(E.sense(x, z, th, v)[:, :9])       # tanpa bias
        steer = -np.array([fr["steer"] for fr in frames])   # Unity: + kanan; Python: + kiri
        thr = np.array([fr["throttle"] for fr in frames])
        Y.append(np.column_stack([steer, thr]))
    return np.vstack(X), np.vstack(Y), files


def train_clone(X, Y):
    from sklearn.neural_network import MLPRegressor
    model = MLPRegressor(hidden_layer_sizes=(32, 32), activation="tanh", max_iter=3000,
                         random_state=0, early_stopping=True, validation_fraction=0.15)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        model.fit(X, Y)
    return model


# ------------------------------------------------------------------ Balapan

def run_motor(w):
    """Motor hasil evolusi (tools/motor) dengan fisika miringnya sendiri."""
    sys.path.insert(0, str(ROOT / "motor"))
    import motor as M
    r = M.ride(M.simulate, w)
    return {"x": r["x"], "z": r["z"], "finished": r["finished"], "lap": r["lap"] if r["finished"] else None,
            "progress": 100.0 if r["finished"] else 0.0, "hits": r["hits"]}


def run_driver(policy=None, W=None):
    """Satu mobil di simulator evolusi. Mengembalikan lintasan per 0.1 s + statistik."""
    Wm = W if W is not None else np.zeros((1, E.N_W))
    _, st, frames = E.simulate(Wm, record=True, policy=policy)
    xs = np.array([f[0][0] for f in frames])
    zs = np.array([f[1][0] for f in frames])
    return {"x": xs, "z": zs, "finished": bool(st["finished"][0]),
            "lap": float(st["lap_time"][0]) if st["finished"][0] else None,
            "progress": float(np.clip(st["progress"][0], 0, E.PERIM) / E.PERIM * 100),
            "hits": int(st["hits"][0])}


def run_ghost(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    t = np.array([f["t"] for f in d["frames"]])
    x = np.array([f["pos"]["x"] for f in d["frames"]])
    z = np.array([f["pos"]["z"] for f in d["frames"]])
    ts = np.arange(0, d["lapTime"] + E.DT, E.DT)
    return {"x": np.interp(ts, t, x), "z": np.interp(ts, t, z), "finished": True,
            "lap": float(d["lapTime"]), "progress": 100.0, "hits": 0}


def progress_curve(r):
    """Jarak tempuh kumulatif sepanjang lintasan (untuk papan peringkat)."""
    s = E.track_s(r["x"], r["z"])
    ds = np.diff(s)
    ds = np.where(ds < -E.PERIM / 2, ds + E.PERIM, np.where(ds > E.PERIM / 2, ds - E.PERIM, ds))
    return np.concatenate([[0], np.cumsum(ds)])


# ------------------------------------------------------------------ Animasi

def make_gif(racers, out, every=2, fps=15):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation, PillowWriter

    n_ticks = max(len(r["x"]) for r in racers) + 15
    for r in racers:
        r["prog"] = progress_curve(r)

    fig = plt.figure(figsize=(8.4, 5.4), dpi=80)
    ax = fig.add_axes([0.01, 0.02, 0.68, 0.86])
    side = fig.add_axes([0.70, 0.02, 0.29, 0.86])
    side.axis("off")
    E.draw_track(ax)
    title = fig.text(0.02, 0.95, "", fontsize=13, fontweight="bold", color=INK)
    arts = []
    for r in racers:
        trail, = ax.plot([], [], color=r["color"], lw=1.5, alpha=0.5)
        dot = ax.scatter([], [], s=70, color=r["color"], edgecolor="white", linewidth=1.5, zorder=5)
        arts.append((trail, dot))
    side.set_xlim(0, 1); side.set_ylim(0, 1)
    rows_y = [0.9 - i * 0.17 for i in range(len(racers))]
    board = [side.text(0.09, y, "", fontsize=10.5, color=INK, va="top") for y in rows_y]
    marks = side.scatter([0.03] * len(racers), [y - 0.025 for y in rows_y], s=90,
                         edgecolor="white", linewidth=1.5)
    side.text(0.02, 0.99, "Papan peringkat", fontsize=11, fontweight="bold", color=INK, va="top")

    def update(k):
        i = k * every
        t = i * E.DT
        title.set_text(f"Turnamen AI · {t:5.1f} s")
        rows = []
        for r, (trail, dot) in zip(racers, arts):
            j = min(i, len(r["x"]) - 1)
            lo = max(0, j - 25)
            trail.set_data(r["x"][lo:j + 1], r["z"][lo:j + 1])
            dot.set_offsets([[r["x"][j], r["z"][j]]])
            done = i >= len(r["x"]) - 1
            if done and r["finished"]:
                status, key = f"FINISH {r['lap']:.1f} s", (0, r["lap"])
            elif done:
                status, key = f"GUGUR di {r['progress']:.0f}%", (2, -r["progress"])
            else:
                status, key = f"{r['prog'][j] / E.PERIM * 100:3.0f}% lap", (1, -r["prog"][j])
            rows.append((key, r, status))
        rows.sort(key=lambda q: q[0])
        for line, (pos, (_, r, status)) in zip(board, enumerate(rows, 1)):
            line.set_text(f"{pos}. {r['name']}\n    {status}")       # teks tetap warna tinta
        marks.set_facecolor([r["color"] for _, r, _ in rows])         # identitas = bulatan berwarna
        return []

    anim = FuncAnimation(fig, update, frames=n_ticks // every, blit=False)
    anim.save(out, writer=PillowWriter(fps=fps))
    plt.close(fig)


# ------------------------------------------------------------------ Main

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = Path(__file__).parent / "hasil"
    out.mkdir(exist_ok=True)

    # 1) Evolusi
    brain_file = ROOT / "evolusi" / "hasil" / "otak_terbaik.json"
    # Optimal = garis hibrida (evolusi + L-BFGS) kalau sudah dibuat, selain itu optimizer lama
    ghost_file = ROOT / "garis_balap" / "hasil" / "ghost_hibrida_start_diam.json"
    if not ghost_file.exists():
        ghost_file = ROOT / "garis_balap" / "hasil" / "ghost_sempurna_start_diam.json"
    for f, how in [(brain_file, "python ../evolusi/evolusi.py"), (ghost_file, "python ../garis_balap/garis_balap.py")]:
        if not f.exists():
            sys.exit(f"Belum ada {f.name}. Jalankan dulu: {how}")
    w = np.array(json.loads(brain_file.read_text(encoding="utf-8"))["bobot"])[None, :]

    # 2) Klon
    folder = T.find_folder(None)
    X, Y, files = load_dataset(folder)
    print(f"Klon belajar dari {len(files)} rekaman lap ({len(X)} frame) di {folder}")
    clone = train_clone(X, Y)
    print(f"  akurasi meniru (R², data latih): {clone.score(X, Y):.3f}")

    def clone_policy(inp, idx, _state):
        return np.clip(clone.predict(inp[:, :9]), -1, 1)

    # 3) Balapan
    racers = [
        {"name": "Evolusi", "color": C_EVO, **run_driver(W=w)},
        {"name": "Optimal", "color": C_OPT, **run_ghost(ghost_file)},
        {"name": "Klon (meniru saja)", "color": C_KLON, **run_driver(policy=clone_policy)},
    ]
    dagger_file = Path(__file__).parent / "hasil" / "klon_dagger.json"
    if dagger_file.exists():
        from dagger import policy_from_json
        pol = policy_from_json(json.loads(dagger_file.read_text(encoding="utf-8")))
        racers.append({"name": "Klon + DAgger", "color": C_DAGGER, **run_driver(policy=pol)})
    motor_file = ROOT / "motor" / "hasil" / "otak_motor.json"
    if motor_file.exists():
        wm = np.array(json.loads(motor_file.read_text(encoding="utf-8"))["bobot"])
        racers.append({"name": "Motor (evolusi)", "color": C_MOTOR, **run_motor(wm)})
    else:
        print("(Klon + DAgger belum ada. Jalankan python dagger.py supaya ikut balapan.)")

    print("\nHASIL TURNAMEN (start dari diam, fisika sama)")
    ranked = sorted(racers, key=lambda r: (0, r["lap"]) if r["finished"] else (1, -r["progress"]))
    for i, r in enumerate(ranked, 1):
        status = f"{r['lap']:.2f} s" if r["finished"] else f"GUGUR di {r['progress']:.0f}% lap"
        brak = f"  ({r['hits']}x BRAK polisi tidur)" if r["hits"] else ""
        print(f"  {i}. {r["name"]:<19} {status}{brak}")

    (out / "hasil.json").write_text(json.dumps(
        [{k: r[k] for k in ("name", "finished", "lap", "progress", "hits")} for r in ranked], indent=1), encoding="utf-8")
    print("\nMembuat animasi...")
    make_gif(racers, out / "turnamen.gif")
    print(f"Animasi: {(out / 'turnamen.gif').resolve()}")


if __name__ == "__main__":
    main()
