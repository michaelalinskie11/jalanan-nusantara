"""Bandingkan penjaga dua sigma dan estimasi berurutan pada derau yang sama."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from functools import partial
import json
from pathlib import Path

import numpy as np

from uji_instrumen import BATCH, E, M, HASIL, PROFIL, baca, batasi, ukur

KANDIDAT = [[a, k] for a in (.35, .6) for k in (1.5, 2)]
VALIDASI = range(882000, 882020)
UJI = range(892000, 892100)


class FilterPenjaga:
    def __init__(self, alpha, k, n=BATCH):
        self.alpha, self.k = alpha, k
        self.v = np.full(n, np.nan)
        self.d = np.full(n, np.nan)

    def __call__(self, idx, v, d, pedal, sv, sd):
        # Indeks asli tetap berlaku setelah peserta lain gugur.
        a = self.alpha
        lama = self.v[idx]
        laju = np.where(np.isnan(lama), v, a*v + (1-a)*lama)
        # Sensor jenuh di 60 m atau berpindah ke polisi tidur berikutnya.
        lalu = self.d[idx]
        sambung = (d < 55) & (np.abs(d-lalu) < 8)
        jarak = np.where(sambung, a*d + (1-a)*lalu, d)
        aksi = batasi(laju+self.k*sv, np.maximum(0, jarak-self.k*sd), pedal)
        # Pendekatan lurus, memakai pedal sesudah koreksi. Tanpa state simulator.
        acc = np.where(aksi >= 0, M.ACCEL, .95*M.BRAKE)*aksi
        self.v[idx] = np.clip(laju + E.DT*acc, 0, E.V_MAX)
        self.d[idx] = np.maximum(0, jarak - E.DT*self.v[idx])
        return aksi


def pasangan(dasar, baru):
    a, b = dasar > 0, baru > 0
    sama = a & b
    return [int((~a & b).sum()), int((a & ~b).sum()), int(sama.sum()),
            int((baru[sama]-dasar[sama]).sum())]


def batch(klon, seed, profil, pilihan):
    dasar, hits = ukur(klon, seed, profil, 2)
    hasil = []
    for opsi in pilihan:
        baru, jatuh = ukur(klon, seed, profil, None, filter_penjaga=FilterPenjaga(*opsi))
        hasil.append([jatuh, *pasangan(dasar, baru)])
    return [seed, hits, *hasil]


def ringkas(rows):
    return np.sum([row[2:] for row in rows], axis=0).tolist()


def pilih(data):
    if data["pilihan"] != KANDIDAT or len(data["profil"]) != len(PROFIL):
        raise ValueError("Butuh arsip validasi lengkap.")
    for p, (profil, rows) in zip(PROFIL, data["profil"]):
        if list(p) != profil or [r[0] for r in rows] != list(VALIDASI):
            raise ValueError("Profil atau seed validasi tidak cocok.")
    total = np.sum([ringkas(rows) for _, rows in data["profil"]], axis=0)
    # Utamakan jumlah lap bersih, lalu waktu berpasangan, lalu urutan awal.
    def skor(i):
        _, pulih, hilang, bersama, tick = total[i]
        return hilang-pulih, tick/max(1, bersama)
    return KANDIDAT[min(range(len(KANDIDAT)), key=skor)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--validasi", type=Path, help="Arsip validasi untuk membuka tahap uji")
    parser.add_argument("--pekerja", type=int, default=1, choices=range(1, 5))
    args = parser.parse_args()
    pilihan, seeds = KANDIDAT, VALIDASI
    if args.validasi:
        pilihan, seeds = [pilih(baca(args.validasi))], UJI
    klon = baca(HASIL / "klon_aman.json")["klon"]
    data = dict(pilihan=pilihan, kolom=["jatuh", "pulih", "hilang", "bersama", "delta_tick"], profil=[])
    print(pilihan, flush=True)
    with args.out.open("x", encoding="utf8") as f, ProcessPoolExecutor(args.pekerja) as pool:
        for profil in PROFIL:
            kerja = partial(batch, klon, profil=profil, pilihan=pilihan)
            rows = list(pool.map(kerja, seeds))
            data["profil"].append([profil, rows])
            print(profil, sum(r[1] for r in rows), ringkas(rows), flush=True)
        json.dump(data, f, separators=(",", ":"))
        f.write("\n")
    if not args.validasi:
        print("Terpilih", pilih(baca(args.out)))
