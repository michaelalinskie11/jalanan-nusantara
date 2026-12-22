"""Uji tambahan saat laju dan jarak polisi tidur ikut terukur dengan derau."""
import argparse
import json
from pathlib import Path

import numpy as np

from penjaga_motor import BATCH, D, E, M, HASIL, baca, batasi, ganggu, ruang

# Simpangan baku (km/j, meter). Ini skenario sintetis, bukan spesifikasi perangkat.
PROFIL = [(0.1, 0.05), (0.5, 0.25), (1., .5)]
SEED = 71000


def pengendali(klon, seed, profil, cadangan, n=BATCH, *, filter_penjaga=None, catat=None):
    if filter_penjaga is not None and cadangan is not None:
        raise ValueError("Pilih satu pembatas pedal.")
    rng = np.random.default_rng(seed+1_000_000)
    sv, sd = profil[0]/3.6, profil[1]
    asli = D.clone_policy(klon)

    def policy(inp, idx, state):
        # Bangkitkan seluruh kolom, termasuk peserta yang sudah gugur.
        e = rng.normal(size=(n, 2))[idx]
        baca = inp.copy()
        v = np.clip(inp[:, 7]*E.V_MAX + sv*e[:, 0], 0, E.V_MAX)
        jarak = np.clip(inp[:, 8]*60 + sd*e[:, 1], 0, 60)
        baca[:, 7], baca[:, 8] = v/E.V_MAX, jarak/60
        aksi = asli(baca, idx, state)
        if catat is not None:
            catat(baca.copy(), aksi.copy())
        if filter_penjaga is not None:
            aksi[:, 1] = filter_penjaga(idx, v, jarak, aksi[:, 1], sv, sd)
        elif cadangan is not None:
            aksi[:, 1] = batasi(v+cadangan*sv, np.maximum(0, jarak-cadangan*sd), aksi[:, 1])
        return aksi

    policy.sensor_miring = asli.sensor_miring
    return ganggu(policy, seed, n)


def ukur(klon, seed, profil, cadangan, n=BATCH, *, filter_penjaga=None):
    driver = pengendali(klon, seed, profil, cadangan, n, filter_penjaga=filter_penjaga)
    _, st, fr = M.simulate(np.zeros((n, E.N_W)), record=True, policy=driver)
    x = np.vstack([np.full(n, E.START_X-.5)] + [f[0] for f in fr])
    z = np.vstack([np.full(n, -E.HALF_Z)] + [f[1] for f in fr])
    ok = st["finished"] & (st["hits"] == 0) & (ruang(x, z) >= 0)
    return np.where(ok, np.rint(st["lap_time"]/E.DT), 0).astype(int), int(st["hits"].sum())


def uji(klon, seed, profil, n=BATCH):
    rows = [ukur(klon, seed, profil, k, n) for k in (None, 0, 2)]
    t = np.stack([x for x, _ in rows])
    ok = (t > 0).all(axis=0)
    return dict(seed=seed, lolos=(t > 0).sum(axis=1).tolist(), jatuh=[v for _, v in rows],
                bersama=int(ok.sum()), tick=t[:, ok].sum(axis=1).tolist())


def ringkas(rows):
    return {k: np.sum([r[k] for r in rows], axis=0).tolist()
            for k in ("lolos", "jatuh", "bersama", "tick")}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--batch", type=int, default=100)
    args = parser.parse_args()
    if args.out.exists() or args.batch < 1:
        parser.error("Berikan berkas tujuan baru dan jumlah batch positif.")
    klon = baca(HASIL / "klon_aman.json")["klon"]
    hasil = []
    for profil in PROFIL:
        rows = [uji(klon, SEED+i, profil) for i in range(args.batch)]
        hasil.append(dict(profil=profil, ringkasan=ringkas(rows), batch=rows))
        print(profil, hasil[-1]["ringkasan"], flush=True)
        tmp = args.out.with_suffix(".tmp")
        tmp.write_text(json.dumps(hasil, separators=(",", ":"))+"\n", encoding="utf8")
        tmp.replace(args.out)
