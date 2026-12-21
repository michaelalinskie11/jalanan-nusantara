"""Pembatas pedal terpisah dari klon DAgger. Uji berpasangan pada derau baru."""
import argparse
import json
from pathlib import Path

import numpy as np

from uji_sensor import D, E, M, HASIL, SIGMA, baca, ganggu, ruang

TARGET = E.BUMP_LIMIT - .01
BATCH = 100
SEED = 61200


def batasi(v, jarak, pedal):
    """Gunakan sensor laju dan jarak asli. Klon ini tidak membaca sudut miring.

    Koreksi saat satu langkah berikutnya bisa melintasi polisi tidur. Estimasi
    rem 95% sesuai lintasan lurus, bukan jaminan bila motor sedang miring.
    """
    rem = M.BRAKE*.95
    prediksi = v + E.DT*np.where(pedal >= 0, M.ACCEL*pedal, rem*pedal)
    cap = (TARGET-v)/(E.DT*np.where(v > TARGET, rem, M.ACCEL))
    return np.where((jarak <= prediksi*E.DT) & (prediksi > TARGET),
                    np.maximum(-1., np.minimum(pedal, cap)), pedal)


def jaga(policy, catat=None):
    def kendali(inp, idx, state):
        out = policy(inp, idx, state)
        pedal = out[:, 1].copy()
        out[:, 1] = batasi(state[3], inp[:, 8]*60, pedal)
        if catat is not None:
            catat(idx, pedal, out[:, 1])
        return out

    kendali.sensor_miring = policy.sensor_miring
    return kendali


def uji(klon, seed, aktif, sigma=SIGMA, n=BATCH):
    intervensi = np.zeros(n, int)

    def catat(idx, sebelum, sesudah):
        intervensi[idx] += sesudah < sebelum

    dasar = D.clone_policy(klon)
    policy = ganggu(jaga(dasar, catat) if aktif else dasar, seed, n, sigma)
    _, st, fr = M.simulate(np.zeros((n, E.N_W)), record=True, policy=policy)
    x = np.vstack([np.full(n, E.START_X-.5)] + [f[0] for f in fr])
    z = np.vstack([np.full(n, -E.HALF_Z)] + [f[1] for f in fr])
    ok = st["finished"] & (st["hits"] == 0) & (ruang(x,z) >= 0)
    return np.where(ok, np.rint(st["lap_time"]/E.DT), 0).astype(int), st["hits"], intervensi


def banding(klon, seed, sigma=SIGMA):
    a, ha, _ = uji(klon, seed, False, sigma)
    b, hb, jumlah = uji(klon, seed, True, sigma)
    ok = (a>0) & (b>0)
    return dict(seed=seed, sigma=sigma, n=len(a), asli=int((a>0).sum()), penjaga=int((b>0).sum()),
                jatuh_asli=int(ha.sum()), jatuh_penjaga=int(hb.sum()),
                dibantu=int((jumlah>0).sum()), regresi=int(((a>0)&(b==0)).sum()),
                pasangan=int(ok.sum()), lambat=int((b[ok]>a[ok]).sum()),
                delta_tick=int((b[ok]-a[ok]).sum()))


def ringkas(rows):
    return {k: sum(row[k] for row in rows) for k in rows[0] if k not in ("seed", "sigma")}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--batch", type=int, default=100)
    args = parser.parse_args()
    klon = baca(HASIL / "klon_aman.json")["klon"]
    hasil = [banding(klon, SEED+i) for i in range(args.batch)]
    data = dict(ringkasan=ringkas(hasil), batch=hasil)
    print(data["ringkasan"])
    args.out.write_text(json.dumps(data, indent=1)+"\n", encoding="utf8")
