"""Ekspor populasi eksperimen evolusi untuk lab WebGL. Tidak menimpa otak Unity."""
import base64
import json
from pathlib import Path
import struct

import numpy as np

import evolusi as E

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "docs" / "evolusi-data.js"
SEED, GEN, POP = 1, 150, 60


def kemas(w, sebelumnya):
    """Satu byte menunjuk kolom gen yang sama di populasi sebelumnya.
    Nilai baru memakai penanda 255 diikuti delapan byte IEEE 754 little endian.
    Indeks menunjuk nilai, bukan identitas orang tua (ada bobot duplikat).
    """
    out = bytearray()
    for j, kolom in enumerate(w.T):
        indeks = {} if sebelumnya is None else {v: i for i, v in enumerate(sebelumnya[:, j])}
        for nilai in kolom:
            kode = indeks.get(nilai, 255)
            out.append(kode)
            if kode == 255:
                out.extend(struct.pack("<d", nilai))
    return base64.b64encode(out).decode("ascii")


def bangun():
    populasi, acuan = [], []
    sebelumnya = None

    def pantau(w):
        nonlocal sebelumnya
        populasi.append(kemas(w, sebelumnya))
        sebelumnya = w.copy()
        fit, st, frames = E.simulate(w, record=True)
        # Waktu berhenti, status dan jumlah benturan untuk tes paritas setiap mobil.
        langkah = np.sum([f[2] for f in frames], axis=0)
        langkah += ~frames[-1][2]
        kode = langkah + 1024 * st["finished"] + 2048 * st["hits"]
        x = np.vstack([np.full(POP, E.START_X - .5)] + [f[0] for f in frames])
        z = np.vstack([np.full(POP, -E.HALF_Z)] + [f[1] for f in frames])
        lewat = E.potong_dalam(x[:-1], z[:-1], x[1:], z[1:]) & E.on_road(x[1:], z[1:], E.CAR_HALF_WIDTH)
        acuan.append(dict(id=int(fit.argmax()), hasil=kode.tolist(),
                          potong=np.flatnonzero(lewat.any(axis=0)).tolist()))
        return fit, st, []

    hist, wb, _, _ = E.evolve(GEN, POP, seed=SEED, verbose=False, sim=pantau)
    lama = json.loads((HERE / "hasil/riwayat.json").read_text(encoding="utf-8"))
    otak = json.loads((HERE / "hasil/otak_terbaik.json").read_text(encoding="utf-8"))
    if not np.array_equal(wb, otak["bobot"]) or any(
        h["finished"] != l["finished"] or h["best_lap"] != l["best_lap"] for h, l in zip(hist, lama)
    ):
        raise ValueError("Hasil latihan berbeda dari arsip resmi. Periksa lingkungan numerik.")
    return dict(konfigurasi(), seed=SEED, populasi=POP, riwayat=hist, acuan=acuan, genom=populasi)


def konfigurasi():
    return dict(dt=E.DT, tMax=E.T_MAX, x=E.HALF_X, z=E.HALF_Z,
                lebar=E.ROAD_HALF, start=E.START_X, polisi=E.BUMPS_X.tolist(), sudut=E.RAY_ANGLES.tolist(),
                batas=E.BUMP_LIMIT, penalti=E.BUMP_PENALTY, vmax=E.V_MAX, grip=E.GRIP,
                poros=E.WHEELBASE, margin=E.CAR_HALF_WIDTH, n=E.N_W)


def ekspor(out=OUTPUT):
    data = bangun()
    js = json.dumps(data, separators=(",", ":"), allow_nan=False)
    out.write_text("// Dibuat oleh tools/evolusi/lab.py\nwindow.EVOLUSI = " + js + ";\n", encoding="utf-8")


if __name__ == "__main__":
    ekspor()
