"""Bandingkan satu langkah simulator dengan setiap pasangan keputusan Unity."""
import argparse
import csv
import json
from pathlib import Path
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "evolusi"))
import evolusi as E

KOLOM = "rival,t,x,z,yaw,v,setir,pedal,grip".split(",")
RIVAL = ("Rival_AI_Evolusi", "Rival_AI_GasRem")


def baca(path):
    data = {nama: [] for nama in RIVAL}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream)
        if next(rows, []) != KOLOM:
            raise ValueError("Kolom jejak tidak sesuai dengan -jnTrace")
        for n, row in enumerate(rows, 2):
            if len(row) != len(KOLOM) or row[0] not in data:
                raise ValueError(f"Format atau rival tidak dikenal pada baris {n}")
            angka = np.array(row[1:], dtype=float)
            t, x, z, yaw, v, setir, pedal, grip = angka
            if not np.isfinite(angka).all() or t < 0 or v < 0 or max(abs(setir), abs(pedal)) > 1 or grip <= 0:
                raise ValueError(f"Nilai tidak valid pada baris {n}")
            sampel = data[row[0]]
            if sampel and t <= sampel[-1][0]:
                raise ValueError(f"Waktu tidak meningkat pada baris {n}")
            sampel.append(angka)
    if any(len(rows) < 2 for rows in data.values()):
        raise ValueError("Perlu sedikitnya dua keputusan dari setiap rival")
    return data


def ringkas(rows, rincian=None):
    a = np.asarray(rows)
    durasi = np.diff(a[:, 0])
    tetap = np.isclose(durasi, E.DT, rtol=0, atol=1e-5)
    cuaca = np.diff(a[:, -1]) != 0
    pakai = tetap & ~cuaca
    if not pakai.any():
        raise ValueError("Tidak ada pasangan keputusan dengan durasi dan grip yang sesuai")
    t, x, z, yaw, v, setir, pedal, grip = a[:-1][pakai].T
    _, ux, uz, uyaw, uv = a[1:][pakai, :5].T
    px, pz, pyaw, pv, tabrak = E.langkah_mobil(
        x, z, yaw, v, setir, pedal, 5., 10.*grip, E.GRIP*grip, 1.)
    posisi = np.hypot(px-ux, pz-uz)
    arah = np.abs(np.degrees(np.arctan2(np.sin(pyaw-uyaw), np.cos(pyaw-uyaw))))
    laju = np.abs(pv-uv)*3.6
    if rincian is not None:
        rincian.extend(np.column_stack((t, x, z, ux, uz, px, pz, posisi, arah, laju,
                                        setir, pedal, grip)).tolist())

    def statistik(nilai):
        return {"median": float(np.median(nilai)), "p95": float(np.percentile(nilai, 95)),
                "maks": float(nilai.max()), "awal_maks_s": float(t[nilai.argmax()])}

    return {"pasangan": int(pakai.sum()), "lewati_durasi": int((~tetap).sum()),
            "lewati_grip": int((tetap & cuaca).sum()), "benturan_python": int(tabrak.sum()),
            "posisi_m": statistik(posisi), "arah_derajat": statistik(arah),
            "laju_kmj": statistik(laju)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jejak", type=Path)
    parser.add_argument("--simpan", type=Path)
    args = parser.parse_args()
    try:
        hasil = {nama: ringkas(rows) for nama, rows in baca(args.jejak).items()}
        teks = json.dumps(hasil, indent=2, allow_nan=False)
        if args.simpan:
            with args.simpan.open("x", encoding="utf8") as out:
                out.write(teks + "\n")
        print(teks)
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
