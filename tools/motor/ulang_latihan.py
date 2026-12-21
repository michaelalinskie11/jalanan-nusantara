"""Uji pengaruh jalur dan koreksi kemudi ahli menggunakan sensor klon dan seed yang sama."""
import argparse
import json
from pathlib import Path

from jalur_aman import D, ahli, jalur, ukur
from uji_sensor import baca


def ulang(pemenang, seed, jenis):
    miring = pemenang["klon"]["sensor_miring"]
    if jenis == "awal":
        guru = D.load_expert()[0]
    elif jenis == "jalur":
        # Profil kecepatan dan jalur baru, tetapi jarak pandang dan koreksi setir lama.
        guru = D.MotorExpert(*jalur(*pemenang["jalur"]), margin=1)
    elif jenis == "aman":
        guru = ahli(*pemenang["jalur"])
    else:
        raise ValueError(jenis)
    hasil = ukur(lambda inp, idx, s: guru.act(*s))
    if not hasil["lap"] or hasil["hits"] or hasil["rumput"]:
        raise ValueError(f"Ahli {jenis} tidak bisa memberi contoh lap bersih.")
    hist, _ = D.run_dagger(guru, miring, f"{jenis}, seed {seed}", seed=seed)
    return dict(ahli=jenis, seed=seed, bersih=sum(h["bersih"] for h in hist),
                lap=[h["lap"] if h["bersih"] else None for h in hist])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("model", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--seed", type=int, nargs="+", default=[1, 2, 3])
    args = parser.parse_args()
    pemenang = baca(args.model)
    data = dict(jalur=pemenang["jalur"], miring=pemenang["klon"]["sensor_miring"], percobaan=[])
    for seed in args.seed:
        for jenis in ("awal", "jalur", "aman"):
            data["percobaan"].append(ulang(pemenang, seed, jenis))
            sementara = args.out.with_suffix(".tmp")
            sementara.write_text(json.dumps(data, indent=1), encoding="utf-8")
            sementara.replace(args.out)


if __name__ == "__main__":
    main()
