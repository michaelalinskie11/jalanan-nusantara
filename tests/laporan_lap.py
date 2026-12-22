"""Buat laporan HTML lokal dari satu folder banding_lap.py --profil."""
import argparse
import json
import math
from pathlib import Path
import re

from banding_lap import KAMERA, KONDISI


SKENARIO = ("cakrawala", "tiga-gaya")
TAHAP = ("interval", "callback", "simulasi", "webgl", "hujan", "peta")


def baca_lap(path):
    data = json.loads(path.read_text(encoding="utf8"))
    kamera = data["kamera"].removeprefix("Kamera · ")
    kondisi, ringan, nama = data["kondisi"], data["ringan"], data["skenario"]
    if (kamera not in KAMERA or kondisi not in KONDISI or type(ringan) is not bool
            or nama not in SKENARIO or data["hasil"] != "Finis bersih"
            or path.name != f"{kamera}-{kondisi}-{int(ringan)}-{nama}.json"):
        raise ValueError("Identitas lap atau hasil tidak cocok")
    ukuran = data["ukuran"]
    if len(ukuran) != 2 or not all(type(n) is int and n > 0 for n in ukuran):
        raise ValueError("Resolusi tidak valid")
    fps = re.search(r"(?<![\d.,-])([0-9]+(?:[.,][0-9]+)?) FPS", data["ringkasan"])
    if not fps or not 0 < float(fps[1].replace(",", ".")) < math.inf:
        raise ValueError("FPS tidak tersedia")
    profil = data["profil"]
    jumlah, lambat, callback = (profil[k] for k in ("jumlah", "lambat", "callbackDiAtas50"))
    if (not all(type(n) is int for n in (jumlah, lambat, callback))
            or jumlah <= 0 or not 0 <= callback <= lambat <= jumlah):
        raise ValueError("Hitungan interval tidak valid")
    p95 = [profil["p95"][k] for k in TAHAP]
    puncak = [profil["terlama"][k] for k in TAHAP]
    detik = profil["terlama"]["detik"]
    if not all(type(n) in (int, float) and math.isfinite(n) and n >= 0 for n in p95+puncak+[detik]):
        raise ValueError("Waktu tidak valid")
    if p95[0] > puncak[0] or (lambat and puncak[0] < 50) or (not lambat and puncak[0] > 50):
        raise ValueError("Interval terpanjang tidak sesuai")
    lap = dict(fps=float(fps[1].replace(",", ".")), jumlah=jumlah, lambat=lambat,
               callback=callback, p95=p95, puncak=puncak, detik=detik, ukuran=ukuran)
    return (kamera, kondisi, ringan), nama, lap


def kumpulkan(folder):
    info = json.loads((folder/"seri.json").read_text(encoding="utf8"))
    if not isinstance(info, dict) or info.get("profil") is not True:
        raise ValueError("Gunakan seri dengan --profil")
    if not isinstance(info.get("versi"), str) or not re.fullmatch("[0-9a-f]{64}", info["versi"]):
        raise ValueError("Identitas sumber tidak valid")
    if info.get("seed") is not None and type(info["seed"]) is not int:
        raise ValueError("Seed tidak valid")
    data = {}
    for path in sorted(folder.glob("*.json")):
        if path.name == "seri.json":
            continue
        try:
            kunci, nama, lap = baca_lap(path)
        except (KeyError, AttributeError, ValueError, TypeError) as exc:
            raise ValueError(f"Periksa {path.name}: {exc}") from exc
        data.setdefault(kunci, {})[nama] = lap
    pasangan, tunggu = [], []
    for (kamera, kondisi, ringan), hasil in data.items():
        if len(hasil) == 1:
            tunggu.append(f"{kamera} · {kondisi} · {'ringan' if ringan else 'penuh'}")
            continue
        a, b = (hasil[nama] for nama in SKENARIO)
        if a["ukuran"] != b["ukuran"]:
            raise ValueError(f"Resolusi berbeda untuk {kamera} {kondisi}")
        pasangan.append(dict(kamera=kamera, kondisi=kondisi, grafis="ringan" if ringan else "penuh",
                             lap=[a, b]))
    if not pasangan:
        raise ValueError("Belum ada pasangan lap lengkap")
    return dict(versi=info["versi"], seed=info.get("seed"), pasangan=pasangan, tunggu=tunggu)


def laporan(folder):
    data = json.dumps(kumpulkan(folder), allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    return Path(__file__).with_suffix(".html").read_text(encoding="utf8").replace("/*DATA_JN*/", data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("tujuan", type=Path)
    args = parser.parse_args()
    try:
        html = laporan(args.folder)
        with args.tujuan.open("x", encoding="utf8") as f:
            f.write(html)
        print(args.tujuan)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
