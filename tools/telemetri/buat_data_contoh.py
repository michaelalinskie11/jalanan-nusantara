"""
Membuat data lap CONTOH (hasil simulasi) dengan format JSON yang sama persis
dengan rekaman dari game Unity (LapRecording.cs). Gunanya: alat telemetri bisa
dicoba sekarang, sebelum Unity terinstall.

Simulasi memakai "lap time simulator" sederhana: kecepatan dibatasi
tikungan (grip ban) dan polisi tidur, lalu dihitung maju (akselerasi) dan
mundur (pengereman) - cara yang sama dipakai tim balap sungguhan.

Pakai:  python buat_data_contoh.py
Hasil:  contoh_data/Rekaman/terbaik_sirkuit_tahap1.json
        contoh_data/Rekaman/riwayat/lap_*.json
"""
import json
import math
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np

TRACK_ID = "sirkuit_tahap1"
HALF_X, HALF_Z = 100.0, 60.0          # sama dengan Tahap1SceneBuilder.cs
START_X = -HALF_X + 30.0 + 0.5        # posisi gapura start
R = 14.0                              # radius garis balap di tikungan
BUMPS_X = [-40.0, 0.0, 40.0]          # polisi tidur di lintasan utara
DS = 0.5                              # jarak antar titik lintasan (m)
G = 9.81


def build_path():
    """Garis balap: persegi panjang dengan sudut membulat, berlawanan arah jarum jam."""
    pts, kappa, zone = [], [], []

    def straight(p0, p1):
        n = max(int(math.dist(p0, p1) / DS), 1)
        for i in range(n):
            f = i / n
            pts.append((p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f))
            kappa.append(0.0)
            zone.append(-1)

    def arc(cx, cz, a0, a1, zid):
        n = max(int(abs(math.radians(a1 - a0)) * R / DS), 1)
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((cx + R * math.cos(a), cz + R * math.sin(a)))
            kappa.append(1.0 / R)
            zone.append(zid)

    straight((START_X, -HALF_Z), (HALF_X - R, -HALF_Z))
    arc(HALF_X - R, -HALF_Z + R, -90, 0, 0)          # tikungan 1
    straight((HALF_X, -HALF_Z + R), (HALF_X, HALF_Z - R))
    arc(HALF_X - R, HALF_Z - R, 0, 90, 1)            # tikungan 2
    straight((HALF_X - R, HALF_Z), (-HALF_X + R, HALF_Z))
    arc(-HALF_X + R, HALF_Z - R, 90, 180, 2)         # tikungan 3
    straight((-HALF_X, HALF_Z - R), (-HALF_X, -HALF_Z + R))
    arc(-HALF_X + R, -HALF_Z + R, 180, 270, 3)       # tikungan 4
    straight((-HALF_X + R, -HALF_Z), (START_X, -HALF_Z))

    p = np.array(pts)
    zone = np.array(zone)
    # Polisi tidur = zona 4, 5, 6 (dalam radius 2 m)
    on_north = np.abs(p[:, 1] - HALF_Z) < 0.5
    for k, bx in enumerate(BUMPS_X):
        zone[on_north & (np.abs(p[:, 0] - bx) < 2.0)] = 4 + k
    seg = np.linalg.norm(np.diff(p, axis=0, append=p[:1]), axis=1)
    return p, np.array(kappa), zone, seg


def simulate(driver, rng):
    """driver: dict parameter gaya menyetir per zona. Mengembalikan dict frame-frame lap."""
    p, kappa, zone, seg = build_path()
    n = len(p)
    v_max = 120 / 3.6

    # 1) Batas kecepatan tiap titik
    v_lim = np.full(n, v_max)
    for i in range(n):
        z = zone[i]
        if 0 <= z <= 3:
            v_lim[i] = math.sqrt(driver["grip"] * G / kappa[i]) * driver["corner"][z]
        elif z >= 4:
            v_lim[i] = driver["bump_kmh"][z - 4] / 3.6

    # Zona yang sedang "didekati" setiap titik (untuk tahu pengereman mana yang dipakai)
    upcoming = np.full(n, -1)
    nxt = -1
    for _ in range(2):
        for i in range(n - 1, -1, -1):
            if zone[i] >= 0:
                nxt = zone[i]
            upcoming[i] = nxt
    # Zona terakhir yang dilewati + jaraknya (untuk telat buka gas setelah tikungan)
    last_zone, since = np.full(n, -1), np.full(n, 1e9)
    lz, dist = -1, 1e9
    for _ in range(2):
        for i in range(n):
            if zone[i] >= 0:
                lz, dist = zone[i], 0.0
            else:
                dist += seg[i - 1]
            last_zone[i], since[i] = lz, dist

    def acc_at(i):
        a = driver["accel"]
        if since[i] < 30 and last_zone[i] >= 0:
            a *= driver["exit_gas"][last_zone[i]]
        return a

    # 2) Maju (akselerasi) & mundur (pengereman), diulang supaya lap tersambung
    v = v_lim.copy()
    for _ in range(3):
        for i in range(n):
            j = i - 1
            v[i] = min(v[i], math.sqrt(v[j] ** 2 + 2 * acc_at(j) * seg[j]))
        for i in range(n - 1, -1, -1):
            j = (i + 1) % n
            b = driver["brake"][upcoming[i]] if upcoming[i] >= 0 else 8.0
            v[i] = min(v[i], math.sqrt(v[j] ** 2 + 2 * b * seg[i]))

    v *= 1 + rng.normal(0, 0.004, n).cumsum() * 0.05  # sedikit "tangan manusia"
    v = np.clip(v, 3, None)

    # 3) Waktu, input gas/rem, setir
    dt = seg / ((v + np.roll(v, -1)) / 2)
    t = np.concatenate([[0], np.cumsum(dt)[:-1]])
    lap_time = float(np.sum(dt))
    dv = np.roll(v, -1) - v
    accel = dv * (v + np.roll(v, -1)) / 2 / seg
    throttle = np.where(accel > 0.3, np.clip(accel / driver["accel"], 0.4, 1.0),
               np.where(accel < -0.5, -np.clip(-accel / 10.0, 0.25, 1.0), 0.3))
    steer = -np.clip(np.arctan(2.7 * kappa) / math.radians(30), 0, 1)  # belok kiri = negatif

    heading = np.diff(p, axis=0, append=p[:1])
    yaw = np.unwrap(np.arctan2(heading[:, 0], heading[:, 1]))
    lateral = np.convolve(rng.normal(0, 0.4, n), np.ones(40) / 40, mode="same")  # goyang kecil kiri-kanan
    normal = np.stack([np.cos(yaw), -np.sin(yaw)], axis=1)
    pos = p + normal * lateral[:, None]

    # 4) Ambil sampel 20x per detik, seperti GhostRecorder.cs
    ts = np.arange(0, lap_time, 0.05)
    ts = np.append(ts, lap_time)
    t_ext = np.append(t, lap_time)

    def res(a):
        return np.interp(ts, t_ext, np.append(a, a[0]))

    yaw_s = np.interp(ts, t_ext, np.append(yaw, yaw[0] + 2 * math.pi * round((yaw[-1] - yaw[0]) / (2 * math.pi))))
    frames = []
    for k, tk in enumerate(ts):
        half = yaw_s[k] / 2
        frames.append({
            "t": round(float(tk), 4),
            "pos": {"x": round(float(res(pos[:, 0])[k]), 3), "y": 0.45, "z": round(float(res(pos[:, 1])[k]), 3)},
            "rot": {"x": 0.0, "y": round(math.sin(half), 5), "z": 0.0, "w": round(math.cos(half), 5)},
            "speedKmh": round(float(res(v)[k] * 3.6), 2),
            "throttle": round(float(res(throttle)[k]), 3),
            "steer": round(float(res(steer)[k]), 3),
            "handbrake": False,
        })

    # 5) Split di 4 checkpoint + finish (posisi sama dengan scene Unity)
    s = np.concatenate([[0], np.cumsum(seg)[:-1]])
    L1 = (HALF_X - R) - START_X
    arc_len = math.pi * R / 2
    L_ew, L_ns = 2 * HALF_Z - 2 * R, 2 * HALF_X - 2 * R
    cp_s = [40 - START_X,
            L1 + arc_len + (HALF_Z - R),
            L1 + 2 * arc_len + L_ew + (HALF_X - R),
            L1 + 3 * arc_len + L_ew + L_ns + (HALF_Z - R)]
    splits = [round(float(np.interp(c, s, t)), 4) for c in cp_s] + [round(lap_time, 4)]
    return {"lapTime": round(lap_time, 4), "splits": splits, "frames": frames}


def driver(**over):
    base = {
        "grip": 1.05,
        "accel": 4.2,
        "brake": [8.5] * 7,               # m/s^2 per zona (4 tikungan + 3 polisi tidur)
        "corner": [1.0] * 4,              # faktor kecepatan menikung per tikungan
        "exit_gas": [1.0] * 7,            # 1 = langsung gas penuh setelah zona
        "bump_kmh": [45.0, 45.0, 45.0],
    }
    for k, val in over.items():
        if isinstance(base[k], list) and isinstance(val, dict):
            for idx, x in val.items():
                base[k][idx] = x
        else:
            base[k] = val
    return base


def save(rec, path, when):
    rec = {"trackId": TRACK_ID, "lapTime": rec["lapTime"], "recordedAt": when.strftime("%Y-%m-%dT%H:%M:%S"),
           "splits": rec["splits"], "frames": rec["frames"]}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(rec), encoding="utf-8")


def main():
    out = Path(__file__).parent / "contoh_data" / "Rekaman"
    rng = np.random.default_rng(7)
    now = datetime(2026, 12, 17, 15, 0, 0)

    laps = [
        ("lap pertama, masih kagok", driver(brake={0: 5.0, 1: 5.5, 2: 5.0, 3: 5.5}, corner={0: 0.8, 1: 0.8, 2: 0.82, 3: 0.8},
                                             exit_gas={0: 0.6, 1: 0.6, 2: 0.6, 3: 0.6}, bump_kmh=[30, 30, 30])),
        ("lap terbaik", driver()),
        # Kesalahan yang sengaja ditanam (untuk menguji apakah telemetri bisa menemukannya):
        # Z2 = tikungan 2 ngerem kepagian, Z3 = polisi tidur pertama terlalu pelan,
        # Z6 = tikungan 3 kurang cepat, Z7 = tikungan 4 telat buka gas.
        ("lap terakhir: 4 kesalahan tersembunyi di Z2, Z3, Z6, Z7",
         driver(brake={1: 5.5}, corner={2: 0.88}, exit_gas={3: 0.55}, bump_kmh=[45, 45, 32])),
    ]
    best = None
    for i, (desc, d) in enumerate(laps):
        rec = simulate(d, rng)
        when = now + timedelta(minutes=2 * i)
        name = f"lap_{TRACK_ID}_{when:%Y%m%d_%H%M%S}_{rec['lapTime']:.3f}s.json"
        save(rec, out / "riwayat" / name, when)
        print(f"{rec['lapTime']:7.3f} s  {name}  ({desc})")
        if best is None or rec["lapTime"] < best[0]["lapTime"]:
            best = (rec, when)
    save(best[0], out / f"terbaik_{TRACK_ID}.json", best[1])
    print(f"\nRekor: {best[0]['lapTime']:.3f} s -> {out / f'terbaik_{TRACK_ID}.json'}")


if __name__ == "__main__":
    main()
