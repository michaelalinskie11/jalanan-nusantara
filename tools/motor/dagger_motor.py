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
from dagger import train, to_json, policy_from_json  # noqa: E402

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
    res = {"progress": float(np.clip(st["progress"][0], 0, E.PERIM) / E.PERIM * 100),
           "lap": float(st["lap_time"][0]) if st["finished"][0] else None, "hits": int(st["hits"][0]),
           "rumput": potong_rumput(xs, zs)}
    return xs, zs, ths, vs, res


def load_expert():
    w = np.array(json.loads((HERE / "hasil" / "otak_motor.json").read_text(encoding="utf-8"))["bobot"])
    r = M.ride(M.simulate, w)
    return MotorExpert(r["x"], r["z"], r["v"] / 3.6), r["lap"]


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    out = HERE / "hasil"
    expert, t_ref = load_expert()
    xs, zs, ths, vs, res = rollout(lambda inp, idx, s: expert.act(*s))
    print(f"Ahli motor (mengikuti jalur motor evolusi {t_ref:.1f} s): "
          f"{'FINISH %.1f s' % res['lap'] if res['lap'] else 'gugur di %.0f%%' % res['progress']}, BRAK {res['hits']}")
    if not res["lap"]:
        sys.exit("Ahli belum bisa finish; DAgger dibatalkan.")
    X = E.sense(xs, zs, ths, vs)[:, :9]
    Y = expert.act(xs, zs, ths, vs)

    rng = np.random.default_rng(0)
    hist, best = [], None
    print(f"{'Iter':>4} {'beta':>5} {'data':>6} {'klon menyetir sendiri':>24}")
    for it in range(ITERASI + 1):
        js = to_json(train(X, Y))
        pol = policy_from_json(js)
        *_, r = rollout(pol)
        score = (0, r["lap"]) if (r["lap"] and r["hits"] == 0 and r["rumput"] == 0) else (1, -r["progress"])
        if best is None or score < best[0]:
            best = (score, it, js)
        beta = 0.5 ** (it + 1)
        status = f"FINISH {r['lap']:.1f} s" if r["lap"] else f"gugur di {r['progress']:.0f}%"
        if r["hits"]:
            status += f" ({r['hits']}x BRAK)"
        if r["rumput"]:
            status += f" ({r['rumput']}x potong rumput)"
        print(f"{it:>4} {beta:>5.2f} {len(X):>6} {status:>24}")
        hist.append({"iterasi": it, "data": int(len(X)), **r})
        if it == ITERASI:
            break
        for _ in range(3):
            def mixed(inp, idx, s):
                if rng.random() < beta:
                    return expert.act(*s)
                a = pol(inp, idx, s).copy()
                a[:, 0] += rng.normal(0, 0.08, len(a))
                return np.clip(a, -1, 1)
            xs, zs, ths, vs, _ = rollout(mixed)
            X = np.vstack([X, E.sense(xs, zs, ths, vs)[:, :9]])
            Y = np.vstack([Y, expert.act(xs, zs, ths, vs)])

    (out / "klon_motor.json").write_text(json.dumps(dict(best[2], iterasi=best[1])), encoding="utf-8")
    (out / "dagger_motor_riwayat.json").write_text(json.dumps(hist, indent=1), encoding="utf-8")
    sys.path.insert(0, str(HERE.parent / "turnamen"))
    from dagger import plot
    plot(hist, out / "dagger_motor.png", best[1])
    print(f"Klon terbaik: iterasi {best[1]} -> {(out / 'klon_motor.json').resolve()}")


if __name__ == "__main__":
    main()
