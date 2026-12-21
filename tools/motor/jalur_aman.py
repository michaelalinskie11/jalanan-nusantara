"""Eksperimen jalur khusus motor. Artefak lama tetap disimpan terpisah."""
import json
import math
from pathlib import Path

import numpy as np

import dagger_motor as D
from dagger_motor import E, M

HASIL = Path(__file__).resolve().parent / "hasil"


def jalur(radius=11, tikungan=9, lurus=15):
    """Empat busur seperempat lingkaran, disambung garis lurus yang menyinggung busur."""
    a, b = E.HALF_X, E.HALF_Z
    if not 9 <= radius <= 15 or not 0 < tikungan <= lurus <= E.V_MAX:
        raise ValueError("Periksa radius (9–15 m) dan kecepatan (m/s).")
    start = E.START_X - 0.5
    titik = [[start, -b]]
    for i, (sx, sz) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        sudut = np.linspace((i - 1) * np.pi / 2, i * np.pi / 2, 51)
        busur = np.column_stack([sx * (a - radius) + radius * np.cos(sudut),
                                 sz * (b - radius) + radius * np.sin(sudut)])
        titik.extend(np.linspace(titik[-1], busur[0], math.ceil(math.dist(titik[-1], busur[0])), endpoint=False)[1:])
        titik.extend(busur)
    # Sisakan jarak ke posisi start agar pencarian titik terdekat tidak melompat.
    titik.extend(np.linspace(titik[-1], [start - 2, -b], 24)[1:])
    x, z = np.array(titik).T
    dekat = (abs(x) >= a - radius - 4) & (abs(z) >= b - radius - 4)
    polisi = (z > 0) & (abs(x) <= max(abs(E.BUMPS_X)) + 3)
    return x, z, np.where(dekat, tikungan, np.where(polisi, 10.5, lurus))


def ahli(*args):
    guru = D.MotorExpert(*jalur(*args), margin=1)
    # Lihat lebih jauh dan koreksi penyimpangan perlahan agar klon sempat memiringkan motor.
    guru.BASE, guru.FAC, guru.KE = 8, 0.6, 0.025
    return guru


def ruang(x, z, setengah_lebar=M.MOTOR_HALF_WIDTH):
    """Margin aspal sepanjang segmen linear, dalam meter menurut aturan E.on_road.

    d = max(±x - HALF_X, ±z - HALF_Z). Keluar jika |d| > lebar efektif.
    Maksimum d ada di ujung segmen. Minimum juga bisa ada di perpotongan
    dua dari empat garis, termasuk jika motor melewati ujung rumput.
    """
    garis = np.stack((x - E.HALF_X, -x - E.HALF_X, z - E.HALF_Z, -z - E.HALF_Z))
    ekstrem = np.abs(garis.max(axis=0)).max(axis=0)
    for i, j in zip(*np.triu_indices(4, k=1)):
        beda = garis[i] - garis[j]
        selisih = beda[:-1] - beda[1:]
        u = np.divide(beda[:-1], selisih, out=np.zeros_like(selisih, dtype=float), where=selisih != 0)
        potong = garis[:, :-1] + np.clip(u, 0, 1) * np.diff(garis, axis=1)
        ekstrem = np.maximum(ekstrem, -potong.max(axis=0).min(axis=0))
    return E.ROAD_HALF - setengah_lebar - ekstrem


def ukur(p):
    x, z, _, _, hasil = D.rollout(p)
    hasil["margin"] = float(ruang(np.r_[E.START_X - 0.5, x], np.r_[-E.HALF_Z, z]))
    return hasil


def latih(args, miring):
    a = ahli(*args)
    acuan = ukur(lambda inp, idx, s: a.act(*s))
    if not acuan["lap"] or acuan["margin"] < 1 or acuan["hits"]:
        raise ValueError(f"Jalur acuan gagal: {acuan}")
    hist, best = D.run_dagger(a, miring, str((args, miring)))
    hasil = ukur(D.clone_policy(best[2]))
    return dict(jalur=args, presisi="float64", ahli=acuan, riwayat=hist, bersih=sum(h["bersih"] for h in hist),
                iterasi=best[1], klon=best[2], uji=hasil)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--radius", type=float, default=11)
    parser.add_argument("--tikungan", type=float, default=9)
    parser.add_argument("--lurus", type=float, default=15)
    parser.add_argument("--miring", action="store_true")
    parser.add_argument("--out", type=Path, required=True)
    opt = parser.parse_args()
    data = latih((opt.radius, opt.tikungan, opt.lurus), opt.miring)
    opt.out.write_text(json.dumps(data, indent=1), encoding="utf-8")
