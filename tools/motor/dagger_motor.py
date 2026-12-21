"""
DAgger UNTUK MOTOR - Jalanan Nusantara 🛵

Ahli pure pursuit mobil langsung keluar jalan setelah 20 m saat dipakai di motor: motor tidak
memutar roda, tapi MIRING, dan miring butuh waktu. Jadi dibuat ahli khusus motor:

  AHLI MOTOR = pure pursuit -> kelengkungan yang dibutuhkan k
               -> sudut miring yang dibutuhkan: miring = atan(k * v^2 / g)
               -> setir = miring / 46°
               gas/rem mengikuti profil kecepatan motor hasil evolusi (dengan margin)

Lalu klon (jaringan saraf, hanya sensor: 7 sinar, kecepatan, jarak polisi tidur) belajar dari ahli:
  iterasi 0  : behavior cloning murni dari demonstrasi ahli
  iterasi 1+ : DAgger - klon menyetir (dibantu ahli, bantuan berkurang setengah tiap iterasi),
               semua situasi yang ia alami diberi label oleh ahli, lalu klon dilatih ulang

Pakai:   python dagger_motor.py      (~3-5 menit)
Hasil:   hasil/dagger_motor.png, hasil/klon_motor.json
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "evolusi"))
sys.path.insert(0, str(HERE.parent / "turnamen"))
import evolusi as E                                  # noqa: E402
import motor as M                                    # noqa: E402
from dagger import train, to_json  # noqa: E402

ITERASI = 15


SUDUT_AMAN = 1.2      # m: jarak minimum jalur acuan dari titik sudut dalam tikungan


def jauhi_sudut_dalam(x, z, r=SUDUT_AMAN):
    """Tikungan sirkuit bersudut siku. Jalur motor evolusi lewat SANGAT dekat titik sudut dalamnya, dan
    pengikut jalur yang sedikit meleset memotong rumput di antara dua langkah simulasi (tunneling).
    Dorong titik jalur yang berada di 'pojok' sudut dalam supaya minimal r meter dari titik sudut."""
    x, z = x.copy(), z.copy()
    cx, cz = E.HALF_X - E.ROAD_HALF, E.HALF_Z - E.ROAD_HALF
    for sx in (-1, 1):
        for sz in (-1, 1):
            dx, dz = x - sx * cx, z - sz * cz
            pojok = (dx * sx > 0) & (dz * sz > 0)            # di luar persegi dalam, dekat sudutnya
            d = np.hypot(dx, dz)
            m = pojok & (d < r)
            x[m] = sx * cx + dx[m] / np.maximum(d[m], 1e-6) * r
            z[m] = sz * cz + dz[m] / np.maximum(d[m], 1e-6) * r
    return x, z


class MotorExpert:
    """Pure pursuit + koreksi cross-track (ala Stanley controller), diterjemahkan ke sudut MIRING.
    Parameter dari pencarian grid; tanpa koreksi cross-track ahli memotong sudut dalam tikungan 3."""
    BASE, FAC, KE = 4.0, 0.3, 0.4

    def __init__(self, x, z, v, margin=0.95):
        x, z = jauhi_sudut_dalam(np.asarray(x, float), np.asarray(z, float))
        # Jalur TERBUKA (start -> finish) diperpanjang lurus 30 m, supaya di dekat finish titik yang
        # dikejar tidak "melompat" kembali ke awal jalur (dulu: gugur 1 m sebelum garis finish).
        d = np.array([x[-1] - x[-2], z[-1] - z[-2]]); d /= np.linalg.norm(d)
        ext = np.arange(1, 31)
        self.n_main = len(x)            # titik terdekat hanya dicari di jalur utama (perpanjangan
                                        # menumpuk di atas lintasan start dan membingungkan ahli)
        self.px = np.concatenate([x, x[-1] + d[0] * ext])
        self.pz = np.concatenate([z, z[-1] + d[1] * ext])
        self.v = np.concatenate([v, np.full(len(ext), v[-1])]) * margin
        self.s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(self.px), np.diff(self.pz)))])
        tx, tz = np.gradient(self.px), np.gradient(self.pz)
        n = np.hypot(tx, tz)
        self.tx, self.tz = tx / n, tz / n

    def act(self, x, z, th, v):
        d2 = (self.px[None, :self.n_main] - x[:, None]) ** 2 + (self.pz[None, :self.n_main] - z[:, None]) ** 2
        i = d2.argmin(axis=1)
        look = np.maximum(self.BASE, self.FAC * v)
        j = np.minimum(np.searchsorted(self.s, self.s[i] + look), len(self.s) - 1)
        dx, dz = self.px[j] - x, self.pz[j] - z
        alpha = (np.arctan2(dz, dx) - th + np.pi) % (2 * np.pi) - np.pi
        k = 2 * np.sin(alpha) / np.maximum(np.hypot(dx, dz), 1e-3)
        lean = np.arctan(k * np.maximum(v, 3.0) ** 2 / M.G)                  # miring yang dibutuhkan
        e = self.tx[i] * (z - self.pz[i]) - self.tz[i] * (x - self.px[i])     # + = di kiri garis
        steer = np.clip(lean / M.LEAN_MAX - self.KE * e, -1, 1)
        ahead = np.maximum(10.0, v ** 2 / 10)
        v_target = np.empty(len(x))
        for n_, (si, a) in enumerate(zip(self.s[i], ahead)):
            ds = self.s - si
            v_target[n_] = self.v[(ds >= 0) & (ds <= a)].min()
        thr = np.clip((v_target - v) * 1.5, -1, 1)
        return np.column_stack([steer, thr])


def potong_rumput(xs, zs):
    """Jumlah langkah yang melintasi rumput DI ANTARA dua titik simulasi (19 titik cek per langkah)."""
    f = np.linspace(0, 1, 21)[1:-1]
    px = xs[:-1, None] + np.diff(xs)[:, None] * f
    pz = zs[:-1, None] + np.diff(zs)[:, None] * f
    return int((~E.on_road(px, pz, M.MOTOR_HALF_WIDTH)).any(axis=1).sum())


def rollout(policy):
    _, st, fr = M.simulate(np.zeros((1, E.N_W)), record=True, policy=policy)
    xs = np.array([f[0][0] for f in fr]); zs = np.array([f[1][0] for f in fr])
    ths = np.array([f[4][0] for f in fr]); vs = np.array([f[5][0] for f in fr])
    rollout.lean = np.array([f[6][0] for f in fr])          # sudut miring tiap langkah (untuk fitur klon)
    res = {"progress": float(np.clip(st["progress"][0], 0, E.PERIM) / E.PERIM * 100),
           "lap": float(st["lap_time"][0]) if st["finished"][0] else None, "hits": int(st["hits"][0]),
           "rumput": potong_rumput(xs, zs)}
    return xs, zs, ths, vs, res


def load_expert():
    w = np.array(json.loads((HERE / "hasil" / "otak_motor.json").read_text(encoding="utf-8"))["bobot"])
    r = M.ride(M.simulate, w)
    return MotorExpert(r["x"], r["z"], r["v"] / 3.6), r["lap"]


def fitur(xs, zs, ths, vs, lean, miring):
    """Masukan klon: 7 sinar + kecepatan + jarak polisi tidur (+ sudut miring saat ini, kalau miring=True)."""
    X = E.sense(xs, zs, ths, vs)[:, :9]
    return np.column_stack([X, lean / M.LEAN_MAX]) if miring else X


def clone_policy(js):
    """Policy klon. Klon bersensor miring membaca kolom ekstra yang disisipkan motor.simulate."""
    miring = js.get("sensor_miring", False)
    Ws = [np.array(w) for w in js["bobot"]]
    bs = [np.array(b) for b in js["bias"]]
    cols = list(range(9)) + ([10] if miring else [])

    def policy(inp, idx, _state):
        h = inp[:, cols]
        for li, (W, b) in enumerate(zip(Ws, bs)):
            h = h @ W + b
            if li < len(Ws) - 1:
                h = np.tanh(h)
        return np.clip(h, -1, 1)
    policy.sensor_miring = miring
    return policy


def run_dagger(expert, miring, label, seed=0):
    xs, zs, ths, vs, _ = rollout(lambda inp, idx, s: expert.act(*s))
    X = fitur(xs, zs, ths, vs, rollout.lean, miring)
    Y = expert.act(xs, zs, ths, vs)
    rng = np.random.default_rng(seed)
    hist, best = [], None
    print(f"\n{label}")
    print(f"{'Iter':>4} {'beta':>5} {'data':>6} {'klon menyetir sendiri':>30}")
    for it in range(ITERASI + 1):
        js = dict(to_json(train(X, Y, seed=seed)), sensor_miring=miring)
        if miring:
            js["input"] += ", miring/LEAN_MAX"
        pol = clone_policy(js)
        *_, r = rollout(pol)
        clean = bool(r["lap"] and r["hits"] == 0 and r["rumput"] == 0)
        score = (0, r["lap"]) if clean else (1, -r["progress"])
        if best is None or score < best[0]:
            best = (score, it, js)
        beta = 0.5 ** (it + 1)
        status = f"FINISH {r['lap']:.1f} s" if r["lap"] else f"gugur di {r['progress']:.0f}%"
        if r["hits"]:
            status += f" ({r['hits']}x BRAK)"
        if r["rumput"]:
            status += f" ({r['rumput']}x potong rumput)"
        print(f"{it:>4} {beta:>5.2f} {len(X):>6} {status:>30}")
        hist.append({"iterasi": it, "data": int(len(X)), "bersih": clean, **r})
        if it == ITERASI:
            break
        for _ in range(3):
            def mixed(inp, idx, s):
                if rng.random() < beta:
                    return expert.act(*s)
                a = pol(inp, idx, s).copy()
                a[:, 0] += rng.normal(0, 0.08, len(a))
                return np.clip(a, -1, 1)
            mixed.sensor_miring = miring
            xs, zs, ths, vs, _ = rollout(mixed)
            X = np.vstack([X, fitur(xs, zs, ths, vs, rollout.lean, miring)])
            Y = np.vstack([Y, expert.act(xs, zs, ths, vs)])
    return hist, best


def plot_banding(runs, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(10, 4.2), dpi=110)
    for (label, hist, _), c in zip(runs, ["#257de0", "#f47230"]):
        it = [h["iterasi"] for h in hist]
        prog = [h["progress"] if h["bersih"] else min(h["progress"], 99.0) for h in hist]
        ax.plot(it, prog, color=c, lw=2, label=label)
        ok = [h for h in hist if h["bersih"]]
        ax.scatter([h["iterasi"] for h in ok], [100] * len(ok), s=60, color=c, zorder=3,
                   edgecolor="white", linewidth=2)
    ax.axhline(100, color=E.INK_2, lw=1, ls=":")
    ax.text(0, 101.5, "finish bersih (titik)", color=E.INK_2, fontsize=9)
    ax.set_ylim(0, 108); ax.set_xlabel("iterasi DAgger", color=E.INK_2)
    ax.set_ylabel("% lap sebelum gugur", color=E.INK_2)
    ax.set_title("Klon motor: apakah merasakan sudut miring membantu?", loc="left", fontsize=12,
                 fontweight="bold", color=E.INK)
    E.style(ax)
    ax.legend(frameon=False, loc="lower right")
    fig.tight_layout()
    fig.savefig(out, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    expert, t_ref = load_expert()
    *_, res = rollout(lambda inp, idx, s: expert.act(*s))
    print(f"Ahli motor (mengikuti jalur motor evolusi {t_ref:.1f} s): "
          f"{'FINISH %.1f s' % res['lap'] if res['lap'] else 'gugur di %.0f%%' % res['progress']}, BRAK {res['hits']}")
    if not res["lap"]:
        sys.exit("Ahli belum bisa finish; DAgger dibatalkan.")

    runs = []
    for miring, label in [(False, "Klon tanpa sensor miring (9 masukan)"),
                          (True, "Klon + sensor miring (10 masukan)")]:
        hist, best = run_dagger(expert, miring, label)
        runs.append((label, hist, best))
        n_ok = sum(h["bersih"] for h in hist)
        print(f"-> finish bersih di {n_ok}/{len(hist)} iterasi; terbaik iterasi {best[1]}")

    winner = min(runs, key=lambda r: r[2][0])
    (out / "klon_motor.json").write_text(json.dumps(dict(winner[2][2], iterasi=winner[2][1])), encoding="utf-8")
    (out / "dagger_motor_riwayat.json").write_text(json.dumps(
        {label: hist for label, hist, _ in runs}, indent=1), encoding="utf-8")
    plot_banding(runs, out / "dagger_motor.png")
    print(f"Klon terbaik: {winner[0]}, iterasi {winner[2][1]} -> {(out / 'klon_motor.json').resolve()}")


if __name__ == "__main__":
    main()
