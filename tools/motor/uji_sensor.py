"""Bandingkan klon motor pada gangguan bacaan sinar yang sama, tanpa mengubah fisika."""
import argparse
import json
from pathlib import Path

import numpy as np

from jalur_aman import D, E, M, HASIL, latih, ruang, ukur

VALIDASI = (1801, 32)
UJI = (1802, 100)
SIGMA = 0.20
GRID = [(r, 9, v, miring) for v in (15, 13, 17) for r in (11, 13, 10) for miring in (True, False)]


def ganggu(policy, seed, jumlah, sigma=SIGMA):
    """Derau normal independen dalam meter pada tujuh sinar sebelum masuk ke jaringan."""
    rng = np.random.default_rng(seed)
    n = len(E.RAY_ANGLES)

    def gangguan(inp, idx, state):
        # Ambil juga sampel untuk peserta yang telah gugur agar urutan tetap sama antarklon.
        noise = rng.normal(0, sigma / len(E.RAY_STEPS), (jumlah, n))
        sensor = inp.copy()
        sensor[:, :n] = np.clip(inp[:, :n] + noise[idx], 0, 1)
        return policy(sensor, idx, state)

    gangguan.sensor_miring = policy.sensor_miring
    return gangguan


def tantangan(klon, seed, jumlah, sigma=SIGMA):
    gangguan = ganggu(D.clone_policy(klon), seed, jumlah, sigma)
    _, st, frames = M.simulate(np.zeros((jumlah, E.N_W)), record=True, policy=gangguan)
    x = np.vstack([np.full(jumlah, E.START_X - 0.5)] + [f[0] for f in frames])
    z = np.vstack([np.full(jumlah, -E.HALF_Z)] + [f[1] for f in frames])
    margin = ruang(x, z)
    ok = st["finished"] & (st["hits"] == 0) & (margin >= 0)
    return dict(seed=seed, jumlah=jumlah, sigma=sigma, lolos=int(ok.sum()),
                median_lap=float(np.median(st["lap_time"][ok])) if ok.any() else None,
                jatuh_pertama=int(np.flatnonzero(st["hits"])[0]) if st["hits"].any() else None,
                jatuh=int((st["hits"] > 0).sum()), keluar=int((margin < 0).sum()))


def baca(path):
    return json.loads(path.read_text(encoding="utf-8"))


def grid(folder, indeks=None):
    """Simpan tiap percobaan terpisah agar latihan bisa dilanjutkan setelah interupsi."""
    folder.mkdir(parents=True, exist_ok=True)
    paths = []
    for i, (r, tikungan, lurus, miring) in enumerate(GRID):
        if indeks is not None and i not in indeks:
            continue
        path = folder / f"jn_aman_{i}.json"
        if not path.exists():
            hasil = latih((r, tikungan, lurus), miring)
            sementara = path.with_suffix(".tmp")
            sementara.write_text(json.dumps(hasil), encoding="utf-8")
            sementara.replace(path)
        data = baca(path)
        if (data.get("presisi") != "float64" or data["jalur"] != [r, tikungan, lurus]
                or data["klon"]["sensor_miring"] != miring):
            raise ValueError(f"Konfigurasi salah di {path}. Gunakan folder latihan baru.")
        paths.append(path)
    return paths


def seleksi(paths):
    """Urutkan hanya kandidat bersih. Utamakan kelulusan validasi, stabilitas latihan, lalu waktu."""
    kandidat = []
    ringkasan = []
    for path in paths:
        data = baca(path)
        hasil = ukur(D.clone_policy(data["klon"]))
        baris = dict(jalur=data["jalur"], miring=data["klon"]["sensor_miring"],
                     bersih=data["bersih"], lap=hasil["lap"], lolos=0)
        ringkasan.append(baris)
        if not hasil["lap"] or hasil["hits"] or hasil["margin"] < 0:
            continue
        validasi = tantangan(data["klon"], *VALIDASI)
        baris["lolos"] = validasi["lolos"]
        print(path.name, data["bersih"], validasi["lolos"], round(hasil["lap"], 1))
        skor = (validasi["lolos"], data["bersih"], -hasil["lap"])
        kandidat.append((skor, dict(data, uji=hasil, validasi=validasi)))
    if not kandidat:
        raise ValueError("Tidak ada kandidat yang finis bersih.")
    return dict(max(kandidat, key=lambda k: k[0])[1], kandidat=ringkasan)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("kandidat", type=Path, nargs="*")
    parser.add_argument("--grid", type=Path, help="Folder cache untuk melatih semua konfigurasi")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if bool(args.kandidat) == bool(args.grid):
        parser.error("Pilih daftar file kandidat atau --grid FOLDER")
    pemenang = seleksi(grid(args.grid) if args.grid else args.kandidat)
    pemenang["uji_sensor"] = tantangan(pemenang["klon"], *UJI)
    pemenang["uji_lama"] = tantangan(baca(HASIL / "klon_motor.json"), *UJI)
    print("Uji terpisah:", pemenang["uji_sensor"])
    args.out.write_text(json.dumps(pemenang, indent=1), encoding="utf-8")
