"""Audit rem rival kuning. Tidak mengubah bobot, turnamen arsip, atau aset Unity."""
import argparse
import json
import math
import time
from pathlib import Path

import numpy as np

import adaptif as A
import evolusi as E
import turnamen_ketahanan as T

SEED_UJI = 48501


def batas_pedal(v, jarak, grip):
    """Batasi perintah berikutnya berdasarkan jarak, laju dan sensor grip saja.

    Gunakan kasus terburuk dalam rentang turnamen (akselerasi 6, rem 8 x grip).
    Sisakan satu langkah gerak sebelum menghitung jarak pengereman.
    """
    if jarak >= 60:
        return 1.
    rem = 8 * grip
    target = E.BUMP_LIMIT - .01
    aman = max(target, math.sqrt(target**2 + 2*rem*jarak + (rem*E.DT)**2) - rem*E.DT)
    pedal = (aman-v) / (E.DT * (6 if aman >= v else rem))
    return min(1., max(-1., pedal))


def mobil():
    return next((w[None, :], ex) for nama, w, ex, _ in T.H.racers()
                if nama == "Gas/rem adaptif tangguh")


def lap(model, fz, aktif):
    w, ex = model
    kendali = A.make_policy(w, fz, ex)
    intervensi = 0

    def policy(inp, idx, state):
        nonlocal intervensi
        out = kendali(inp, idx, state)
        if aktif:
            maksimum = batas_pedal(state[3][0], inp[0, 8]*60., fz["grip"]/E.GRIP)
            if out[0, 1] > maksimum:
                out[0, 1] = maksimum
                intervensi += 1
        return out

    _, st, _ = E.simulate(w, fisika=dict(fz, cek_segmen=True), policy=policy)
    return [int(round(st["lap_time"][0]/E.DT)) if st["finished"][0] else None,
            int(st["hits"][0]), intervensi]


def ringkas(rows):
    def bersih(l):
        return l[0] is not None and not l[1]

    hasil = {"jumlah": len(rows)}
    for i, nama in enumerate(("asli", "penjaga")):
        hasil[nama] = dict(lolos=sum(bersih(r[i]) for r in rows),
                           benturan=sum(r[i][1] for r in rows),
                           gugur=sum(r[i][0] is None for r in rows))
    pasangan = [(a[0], b[0]) for a, b in rows if bersih(a) and bersih(b)]
    hasil["keduanya"] = len(pasangan)
    hasil["median_detik"] = (np.median(pasangan, axis=0)*E.DT).round(3).tolist() if pasangan else []
    hasil["lebih_lambat"] = sum(b > a for a, b in pasangan)
    hasil["diselamatkan"] = sum(not bersih(a) and bersih(b) for a,b in rows)
    hasil["regresi"] = sum(bersih(a) and not bersih(b) for a,b in rows)
    return hasil


def audit(out, jumlah, menit):
    model = mobil()
    awal = time.monotonic()
    rng = np.random.default_rng(SEED_UJI)
    rows = []
    if out.exists():
        data = json.loads(out.read_text(encoding="utf8"))
        if data.get("seed") != SEED_UJI or data.get("versi") != 1:
            raise ValueError("Arsip tidak cocok")
        rows = data["lap"]
    for i in range(jumlah):
        fz = T.kondisi_acak(rng)
        if i < len(rows):
            continue
        rows.append([lap(model, fz, False), lap(model, fz, True)])
        habis = menit and time.monotonic()-awal >= menit*60
        if len(rows) % 100 == 0 or habis or len(rows) == jumlah:
            data = dict(versi=1, seed=SEED_UJI, ringkasan=ringkas(rows), lap=rows)
            tmp = out.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, separators=(",", ":"))+"\n", encoding="utf8")
            tmp.replace(out)
            print(len(rows), round(time.monotonic()-awal, 1), data["ringkasan"], flush=True)
        if habis:
            break


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--jumlah", type=int, default=100)
    parser.add_argument("--menit", type=float, default=0)
    args = parser.parse_args()
    audit(args.out, args.jumlah, args.menit)
