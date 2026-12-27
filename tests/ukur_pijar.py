"""Bandingkan sebaran cahaya pada aspal malam dengan urutan berpasangan."""
import argparse
import json
from pathlib import Path
import random
from statistics import median
from unittest.mock import patch

from banding_lap import KAMERA, versi
from laporan_lap import baca_lap
import ukur_lap
from uji_browser import folder_uji


def banding(folder, putaran, seed):
    folder.mkdir(parents=True, exist_ok=True)
    identitas = {"versi": versi(), "seed": seed, "uji": Path(__file__).read_text(encoding="utf8")}
    info = folder / "seri.json"
    if info.exists():
        if json.loads(info.read_text(encoding="utf8")) != identitas:
            raise ValueError("Gunakan folder baru setelah mengganti sumber atau seed")
    elif any(folder.iterdir()):
        raise ValueError("Pilih folder kosong")
    else:
        info.write_text(json.dumps(identitas), encoding="utf8")

    with folder_uji("jn-pijar-") as temp:
        # Bekukan kedua versi, termasuk HTML dan aset, sepanjang pengukuran.
        for mode in ("tanpa", "dengan"):
            (temp / mode).mkdir()
        for p in ukur_lap.DOCS.iterdir():
            if p.name != "balap.html" and p.suffix not in (".css", ".js"):
                continue
            data = p.read_bytes()
            (temp / "dengan" / p.name).write_bytes(data)
            if p.name == "sirkuit.js":
                kunci = b"if(malam&&dekat>0.){"
                if data.count(kunci) != 1:
                    raise ValueError("Periksa kembali cabang sorotGenangan")
                data = data.replace(kunci, b"if(false){")
            (temp / "tanpa" / p.name).write_bytes(data)
        delta = []
        for i in range(putaran):
            daftar = [(k, g) for k in KAMERA for g in (False, True)]
            random.Random(seed+i).shuffle(daftar)
            for kamera, gaya in daftar:
                skenario = "tiga-gaya" if gaya else "cakrawala"
                pasangan = {}
                urutan = ["tanpa", "dengan"]
                if (i + KAMERA.index(kamera) + gaya) % 2:
                    urutan.reverse()
                for mode in urutan:
                    p = folder / str(i) / mode / f"{kamera}-malam-0-{skenario}.json"
                    if not p.exists():
                        with patch.object(ukur_lap, "DOCS", temp / mode):
                            hasil = ukur_lap.ukur("malam", kamera, False, 1100, gaya, True)
                        p.parent.mkdir(parents=True, exist_ok=True)
                        tmp = p.with_suffix(".tmp")
                        tmp.write_text(json.dumps(hasil, ensure_ascii=False), encoding="utf8")
                        tmp.replace(p)
                    _, _, lap = baca_lap(p)
                    pasangan[mode] = lap
                    print(i, kamera, skenario, mode, lap["fps"], "FPS", lap["lambat"], ">50 ms", flush=True)
                a, b = pasangan["tanpa"], pasangan["dengan"]
                if a["ukuran"] != b["ukuran"]:
                    raise ValueError("Resolusi kedua lap berbeda")
                delta.append(b["fps"] - a["fps"])
        print(len(delta), "pasang. Median selisih FPS dengan dikurangi tanpa pijar", median(delta))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--putaran", type=int, default=2)
    parser.add_argument("--seed", type=int, default=271226)
    args = parser.parse_args()
    if args.putaran < 1:
        parser.error("Minimal satu putaran")
    banding(args.folder, args.putaran, args.seed)
