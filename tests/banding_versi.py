"""Bandingkan dua seri profil pada kamera, kondisi dan lalu lintas yang sama."""
import argparse
import csv
import json
import re
from pathlib import Path
from statistics import median

from laporan_lap import SKENARIO, baca_lap, kumpulkan


def seri(folder, kondisi):
    info = kumpulkan(folder)
    hasil = {}
    for path in sorted(folder.glob(f"*-{kondisi}-*.json")):
        (kamera, _, ringan), nama, lap = baca_lap(path)
        sumber = json.loads(path.read_text(encoding="utf8"))
        if not re.fullmatch(r"[0-9]+(?:[.,][0-9]+)? s", str(sumber.get("waktu"))) or type(sumber.get("spion")) is not bool:
            raise ValueError(f"Waktu lap atau status spion tidak tersedia di {path.name}")
        lap.update(waktu=sumber["waktu"], spion=sumber["spion"])
        hasil[kamera, ringan, nama] = lap
    if not hasil:
        raise ValueError(f"Tidak ada lap {kondisi}")
    for kamera, ringan, _ in hasil:
        if any((kamera, ringan, nama) not in hasil for nama in SKENARIO):
            raise ValueError(f"Pasangan belum lengkap untuk {kamera} ringan={ringan}")
    return info["versi"], hasil


def banding(awal, akhir, kondisi):
    versi_a, a = seri(awal, kondisi)
    versi_b, b = seri(akhir, kondisi)
    if a.keys() != b.keys():
        raise ValueError(f"Daftar lap berbeda: {sorted(a.keys() ^ b.keys())}")
    baris = []
    for kunci, lama in a.items():
        kamera, ringan, nama = kunci
        baru = b[kunci]
        for kolom in ("ukuran", "waktu", "spion"):
            if lama[kolom] != baru[kolom]:
                raise ValueError(f"{kolom} berbeda pada {kunci}")
        r = dict(kamera=kamera, kondisi=kondisi, grafis="ringan" if ringan else "penuh",
                 skenario=nama, ukuran="x".join(map(str, lama["ukuran"])),
                 spion=lama["spion"], lap=lama["waktu"])
        for label, nilai in (("fps", lambda p: p["fps"]),
                             ("jeda_50ms", lambda p: p["lambat"]),
                             ("interval_p95_ms", lambda p: p["p95"][0]),
                             ("webgl_p95_ms", lambda p: p["p95"][3]),
                             ("interval_maks_ms", lambda p: p["puncak"][0])):
            r[label+"_awal"] = nilai(lama)
            r[label+"_akhir"] = nilai(baru)
            r[label+"_delta"] = round(nilai(baru) - nilai(lama), 3)
        r.update(sumber_awal=versi_a, sumber_akhir=versi_b)
        baris.append(r)
    return baris


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for nama in ("awal", "akhir", "keluaran"):
        parser.add_argument(nama, type=Path)
    parser.add_argument("--kondisi", choices=("malam", "senja", "siang"), default="malam")
    args = parser.parse_args()
    data = banding(args.awal, args.akhir, args.kondisi)
    with args.keluaran.open("x", newline="", encoding="utf-8-sig") as f:
        penulis = csv.DictWriter(f, fieldnames=list(data[0]))
        penulis.writeheader()
        penulis.writerows(data)
    print("Median perubahan akhir dikurangi awal per pasangan")
    for grafis in ("penuh", "ringan"):
        for kamera in sorted({r["kamera"] for r in data}):
            grup = [r for r in data if r["grafis"] == grafis and r["kamera"] == kamera]
            if grup:
                print(kamera, grafis, len(grup), "lap",
                      {k: round(median(r[k] for r in grup), 3) for k in grup[0] if k.endswith("_delta")})
