"""Uji berpasangan: latihan dengan cek di ujung langkah vs sepanjang segmen.

python tools/evolusi/uji_segmen.py --out tools/evolusi/hasil/uji_segmen.json
"""
import argparse
import json
from pathlib import Path

import numpy as np

import evolusi as E

GENERASI = 150
POPULASI = 60
# Seed 1 dipakai menemukan masalah. Percobaan pembanding menggunakan seed lain.
SEEDS = range(2, 34)


def periksa(bobot):
    """Uji setiap finalis pada aturan yang sama, termasuk seluruh ruas di antara dua frame."""
    _, st, _ = E.simulate(np.asarray(bobot), fisika={"cek_segmen": True})
    return [float(t) if ok and not hits else None
            for t, ok, hits in zip(st["lap_time"], st["finished"], st["hits"])]


def latih(seed, ketat):
    def simulator(w):
        return E.simulate(w, fisika={"cek_segmen": ketat})

    hist, w, best, _ = E.evolve(GENERASI, POPULASI, seed=seed, sim=simulator, verbose=False)
    pertama = next((h["gen"] for h in hist if h["finished"]), None)
    return dict(seed=seed, cek_segmen=ketat, pertama=pertama, terbaik=best, bobot=w.tolist())


def rangkum(hasil):
    """Bandingkan kecepatan hanya saat kedua metode lolos pada seed yang sama."""
    pasang = {}
    for h in hasil:
        pasang.setdefault(h["seed"], {})[h["cek_segmen"]] = h["uji"]
    bersama = [p for p in pasang.values() if p[False] is not None and p[True] is not None]
    return dict(jumlah=len(pasang), berpasangan=len(bersama),
                lolos=[sum(p[k] is not None for p in pasang.values()) for k in (False, True)],
                median=[float(np.median([p[k] for p in bersama])) if bersama else None for k in (False, True)])


def eksperimen(folder):
    folder.mkdir(exist_ok=True, parents=True)
    hasil = []
    for seed in SEEDS:
        for ketat in (False, True):
            path = folder / f"segmen-{seed}-{int(ketat)}.json"
            if not path.exists():
                catatan = latih(seed, ketat)
                tmp = path.with_suffix(".tmp")
                tmp.write_text(json.dumps(catatan), encoding="utf-8")
                tmp.replace(path)
            catatan = json.loads(path.read_text(encoding="utf-8"))
            if (catatan["seed"], catatan["cek_segmen"]) != (seed, ketat):
                raise ValueError(f"Cache tidak cocok: {path}")
            hasil.append(catatan)
            print(seed, ketat, catatan["terbaik"]["best_lap"], flush=True)
    for h, lap in zip(hasil, periksa([h["bobot"] for h in hasil])):
        h["uji"] = lap
    return dict(generasi=GENERASI, populasi=POPULASI, hasil=hasil, ringkasan=rangkum(hasil))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, default=Path("Temp") / "uji_segmen")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    data = eksperimen(args.cache)
    args.out.write_text(json.dumps(data, allow_nan=False, indent=1), encoding="utf-8")
    print(data["ringkasan"])
