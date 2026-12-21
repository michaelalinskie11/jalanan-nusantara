"""
DAgger - menyelamatkan si klon. Jalanan Nusantara

Masalah: klon (behavior cloning) hanya belajar dari rekaman saat mobil BERADA DI JALUR.
Begitu melenceng sedikit, ia tidak tahu cara kembali -> kesalahan menumpuk -> gugur.

Solusi DAgger (Dataset Aggregation, Ross et al. 2011):
  ulangi:
    1. biarkan KLON menyetir sendiri, rekam semua situasi yang ia alami (termasuk saat melenceng)
    2. minta AHLI memberi label: "di situasi ini, setir & gas yang benar adalah ..."
    3. gabungkan ke dataset, latih ulang klon

Ahli = pengemudi "pure pursuit" (algoritma klasik mobil otonom) yang mengikuti
garis balap optimal dari tools/garis_balap. Ahli boleh "curang" melihat posisi
persis mobil; klon tetap hanya memakai sensor (7 sinar, kecepatan, polisi tidur).

Pakai:   python dagger.py
Hasil:   hasil/dagger.png           perkembangan per iterasi
         hasil/klon_dagger.json     bobot jaringan klon akhir (dipakai turnamen.py)
"""
import json
import math
import sys
import warnings
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "evolusi"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import evolusi as E                                   # noqa: E402
from turnamen import load_dataset, run_driver         # noqa: E402
import telemetri as T                                 # noqa: E402  (path disiapkan turnamen)

ITERASI = 20
HIDDEN = (32, 32)


# ------------------------------------------------------------------ Ahli: pure pursuit di garis optimal

class Expert:
    def __init__(self, ghost_json):
        d = json.loads(Path(ghost_json).read_text(encoding="utf-8"))
        f = d["frames"][:-1]
        self.px = np.array([q["pos"]["x"] for q in f])
        self.pz = np.array([q["pos"]["z"] for q in f])
        self.v = np.array([q["speedKmh"] for q in f]) / 3.6
        seg = np.hypot(np.diff(self.px, append=self.px[0]), np.diff(self.pz, append=self.pz[0]))
        self.s = np.concatenate([[0], np.cumsum(seg)[:-1]])
        self.L = seg.sum()

    def steer(self, x, z, th, v):
        """Setir pure pursuit saja (dipakai juga oleh tools/evolusi/gas_rem.py). Kembalikan (setir, indeks titik terdekat)."""
        d2 = (self.px[None, :] - x[:, None]) ** 2 + (self.pz[None, :] - z[:, None]) ** 2
        i = d2.argmin(axis=1)
        look = np.maximum(6.0, 0.55 * v)                                      # jarak pandang
        target_s = (self.s[i] + look) % self.L
        j = np.searchsorted(self.s, target_s) % len(self.s)
        dx, dz = self.px[j] - x, self.pz[j] - z
        alpha = np.arctan2(dz, dx) - th
        alpha = (alpha + np.pi) % (2 * np.pi) - np.pi
        k = 2 * np.sin(alpha) / np.maximum(np.hypot(dx, dz), 1e-3)             # pure pursuit
        return np.clip(np.arctan(k * E.WHEELBASE) / math.radians(30), -1, 1), i

    def act(self, x, z, th, v):
        """Aksi ahli untuk banyak mobil sekaligus -> (n, 2) [setir, gas], konvensi Python."""
        steer, i = self.steer(x, z, th, v)
        # Kecepatan target = kecepatan TERENDAH di depan (sejauh jarak pengereman), dengan margin
        # 4%, supaya ahli mengerem tepat waktu dan tidak pernah "BRAK" di polisi tidur.
        ahead = np.maximum(8.0, v ** 2 / (2 * 9.0))
        v_target = np.empty(len(x))
        for n_, (si, a) in enumerate(zip(self.s[i], ahead)):
            ds = (self.s - si) % self.L
            v_target[n_] = self.v[ds <= a].min() * 0.96
        thr = np.clip((v_target - v) * 2.0, -1, 1)
        return np.column_stack([steer, thr])


# ------------------------------------------------------------------ Klon: MLP + simpan/muat JSON

def train(X, Y, seed=0):
    from sklearn.neural_network import MLPRegressor
    m = MLPRegressor(hidden_layer_sizes=HIDDEN, activation="tanh", max_iter=3000, random_state=seed,
                     early_stopping=True, validation_fraction=0.15)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        m.fit(X, Y)
    return m


def to_json(m):
    return {"arsitektur": [m.n_features_in_, *HIDDEN, 2], "aktivasi": "tanh (output: linear lalu dipotong -1..1)",
            "input": "7 sinar, kecepatan/33.3, jarak_polisi_tidur/60",
            "bobot": [w.tolist() for w in m.coefs_], "bias": [b.tolist() for b in m.intercepts_]}


def policy_from_json(d):
    Ws = [np.array(w) for w in d["bobot"]]
    bs = [np.array(b) for b in d["bias"]]

    def policy(inp, idx, _state):            # klon hanya memakai sensor, tidak melihat posisi
        h = inp[:, :9]
        for li, (W, b) in enumerate(zip(Ws, bs)):
            h = h @ W + b
            if li < len(Ws) - 1:
                h = np.tanh(h)
        return np.clip(h, -1, 1)
    return policy


# ------------------------------------------------------------------ Loop DAgger

def rollout(policy):
    """Jalankan satu mobil; kembalikan semua (x, z, arah, kecepatan) yang dialami + hasil.
    Semua situasi disimpan, termasuk detik-detik menjelang gugur (justru paling berharga)."""
    _, st, frames = E.simulate(np.zeros((1, E.N_W)), record=True, policy=policy)
    xs = np.array([f[0][0] for f in frames]); zs = np.array([f[1][0] for f in frames])
    ths = np.array([f[4][0] for f in frames]); vs = np.array([f[5][0] for f in frames])
    res = {"progress": float(np.clip(st["progress"][0], 0, E.PERIM) / E.PERIM * 100),
           "lap": float(st["lap_time"][0]) if st["finished"][0] else None, "hits": int(st["hits"][0])}
    return xs, zs, ths, vs, res


def mixed_policy(student, expert, beta, rng, noise=0.08):
    """Campuran DAgger: tiap langkah, ahli yang menyetir dengan peluang beta, sisanya klon
    (+ sedikit gangguan acak supaya klon juga mengalami situasi 'melenceng')."""
    def policy(inp, idx, s):
        if rng.random() < beta:
            return expert.act(*s)
        a = student(inp, idx, s).copy()
        a[:, 0] += rng.normal(0, noise, len(a))
        return np.clip(a, -1, 1)
    return policy


def main(out=None, rekaman=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if out is None:
        out = Path(__file__).parent / "hasil"
    out.mkdir(parents=True, exist_ok=True)
    expert = Expert(ROOT / "garis_balap" / "hasil" / "ghost_sempurna_sirkuit_tahap1.json")

    # Cek dulu: apakah ahlinya sendiri bisa menyelesaikan lap di simulator ini?
    _, st, _ = E.simulate(np.zeros((1, E.N_W)), policy=lambda inp, idx, s: expert.act(*s))
    print(f"Ahli (pure pursuit di garis optimal): "
          f"{'FINISH %.2f s' % st['lap_time'][0] if st['finished'][0] else 'GUGUR'}"
          f", BRAK {int(st['hits'][0])}x")

    X, Y, files = load_dataset(T.find_folder(rekaman))
    print(f"Iterasi 0 = behavior cloning murni dari {len(files)} rekaman lap ({len(X)} frame)\n")
    print(f"{'Iter':>4} {'beta':>5} {'data':>7} {'hasil klon (menyetir sendiri)':>32}")
    rng = np.random.default_rng(0)
    hist = []
    best = None      # (skor, iterasi, json) - simpan klon TERBAIK, bukan sekadar yang terakhir

    def score(r):    # finish bersih > finish dengan BRAK > gugur; lalu waktu tercepat / paling jauh
        if r["lap"] is None:
            return (2, -r["progress"])
        return (1 if r["hits"] else 0, r["lap"])

    for it in range(ITERASI + 1):
        model = train(X, Y)
        js = to_json(model)
        pol = policy_from_json(js)
        *_, res = rollout(pol)                       # ujian: klon menyetir 100% sendiri
        if best is None or score(res) < best[0]:
            best = (score(res), it, js)
        status = f"FINISH {res['lap']:.2f} s" if res["lap"] else f"gugur di {res['progress']:.0f}%"
        if res["hits"]:
            status += f" ({res['hits']}x BRAK)"
        beta = 0.5 ** it if it < ITERASI else 0.0
        print(f"{it:>4} {beta:>5.2f} {len(X):>7} {status:>32}")
        hist.append({"iterasi": it, "data": int(len(X)), **res})
        if it == ITERASI:
            break
        # DAgger: kumpulkan situasi (3 percobaan, campuran ahli-klon), beri label ahli, gabungkan
        for _ in range(3):
            xs, zs, ths, vs, _r = rollout(mixed_policy(pol, expert, beta, rng))
            X = np.vstack([X, E.sense(xs, zs, ths, vs)[:, :9]])
            Y = np.vstack([Y, expert.act(xs, zs, ths, vs)])

    js = dict(best[2], iterasi=best[1])
    (out / "klon_dagger.json").write_text(json.dumps(js), encoding="utf-8")
    (out / "dagger_riwayat.json").write_text(json.dumps(hist, indent=1), encoding="utf-8")
    plot(hist, out / "dagger.png", best[1])
    print(f"\nKlon terbaik dari iterasi {best[1]} disimpan: {(out / 'klon_dagger.json').resolve()}")
    print(f"Grafik     : {(out / 'dagger.png').resolve()}")


def plot(hist, path, best_it=None):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    it = [h["iterasi"] for h in hist]
    prog = [h["progress"] for h in hist]
    from matplotlib.patches import Patch
    BLUE, GRAY = "#257de0", "#9a9a9a"
    plt.rcParams["hatch.color"] = "white"
    fig, ax = plt.subplots(figsize=(10, 4.4), dpi=110)
    for h in hist:
        ax.bar(h["iterasi"], h["progress"], width=0.7, color=BLUE if h["lap"] else GRAY,
               hatch="///" if (h["lap"] and h["hits"]) else None, linewidth=0)
        label = f"{h['lap']:.1f}" if h["lap"] else f"{h['progress']:.0f}%"
        if h["iterasi"] == best_it:
            label = "★ dipilih\n" + label
        ax.text(h["iterasi"], h["progress"] + 2, label, ha="center", fontsize=8, color="#191919",
                fontweight="bold" if h["iterasi"] == best_it else None)
    ax.set_ylim(0, 128)
    ax.set_xticks(it, ["BC\nmurni"] + [str(i) for i in it[1:]])
    ax.set_xlabel("Iterasi DAgger", color="#666666")
    ax.set_ylabel("Jarak tempuh klon (% lap)", color="#666666")
    ax.set_title("DAgger: klon belajar dari kesalahannya sendiri  (angka di atas bar biru = waktu lap, detik)",
                 loc="left", fontsize=11.5, color="#191919")
    ax.legend(handles=[Patch(color=BLUE, label="finish"),
                       Patch(facecolor=BLUE, hatch="///", linewidth=0, label="finish, tapi BRAK polisi tidur"),
                       Patch(color=GRAY, label="gugur (keluar jalan)")],
              loc="upper left", bbox_to_anchor=(0, -0.2), ncol=3, frameon=False, fontsize=9)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.grid(axis="y", color="#e6e6e6"); ax.set_axisbelow(True)
    fig.savefig(path, bbox_inches="tight", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, help="Folder keluaran (bawaan: hasil)")
    parser.add_argument("--rekaman", type=Path, help="Folder rekaman demonstrasi")
    args = parser.parse_args()
    main(args.out, args.rekaman)
