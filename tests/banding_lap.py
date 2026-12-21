"""Bandingkan Cakrawala dan Tiga Gaya, satu berkas per lap agar bisa dilanjutkan."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import random
import re
from statistics import median

from ukur_lap import DOCS, ukur


KAMERA = ("Kejar", "Kabin", "Drone", "Atas", "Sirkuit")
KONDISI = ("senja", "malam", "siang")


def versi():
    sumber = [Path(__file__), Path(__file__).with_name("profil_lap.js"), Path(__file__).with_name("ukur_lap.py"),
              Path(__file__).with_name("ukur_lap.js"), DOCS / "balap.html"]
    h = sha256()
    for p in sumber + sorted(DOCS.glob("*.js")) + sorted(DOCS.glob("*.css")):
        h.update(p.name.encode())
        h.update(sha256(p.read_bytes()).digest())
    return h.hexdigest()


def banding(folder, kamera, kondisi, balik, profil=False, seed=None):
    folder.mkdir(parents=True, exist_ok=True)
    identitas = {"versi": versi(), "balik": balik, "profil": profil, "seed": seed}
    info = folder / "seri.json"
    if info.exists():
        if json.loads(info.read_text(encoding="utf8")) != identitas:
            raise SystemExit("Sumber atau urutan berubah. Gunakan folder baru.")
    else:
        if any(folder.iterdir()):
            raise SystemExit("Pilih folder kosong atau seri yang sudah dikenali.")
        info.write_text(json.dumps(identitas), encoding="utf8")
    selisih = []
    pasangan = [(k, c, r) for k in kamera for c in kondisi for r in (False, True)]
    if seed is not None:
        random.Random(seed).shuffle(pasangan)
    for kam, cuaca, ringan in pasangan:
        awal = bool((KAMERA.index(kam) + KONDISI.index(cuaca) + ringan) % 2) ^ balik
        fps = {}
        ukuran = None
        for campur in (awal, not awal):
            nama = "tiga-gaya" if campur else "cakrawala"
            p = folder / f"{kam}-{cuaca}-{int(ringan)}-{nama}.json"
            baru = not p.exists()
            if baru:
                hasil = ukur(cuaca, kam, ringan, 1100, campur, profil)
            else:
                hasil = json.loads(p.read_text(encoding="utf8"))
            if (hasil["skenario"] != nama or hasil["kondisi"] != cuaca
                    or not hasil["kamera"].endswith(kam) or hasil["ringan"] != ringan
                    or hasil["hasil"] != "Finis bersih"
                    or ukuran is not None and hasil["ukuran"] != ukuran):
                raise SystemExit(f"Periksa lap {p.name} {hasil}")
            ukuran = hasil["ukuran"]
            nilai = re.search(r"([0-9]+(?:[.,][0-9]+)?) FPS", hasil["ringkasan"])
            if not nilai:
                raise SystemExit(f"FPS tidak terbaca di {p.name}")
            fps[campur] = float(nilai[1].replace(",", "."))
            if baru:
                tmp = p.with_suffix(".tmp")
                tmp.write_text(json.dumps(hasil, ensure_ascii=False, indent=2), encoding="utf8")
                tmp.replace(p)
            print(p.name, fps[campur], "FPS", "baru" if baru else "tersimpan", flush=True)
        selisih.append(fps[True] - fps[False])
    print(len(selisih), "pasang. Median selisih FPS Tiga Gaya dikurangi Cakrawala",
          round(median(selisih), 2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--kamera", choices=KAMERA, nargs="+", default=KAMERA)
    parser.add_argument("--kondisi", choices=KONDISI, nargs="+", default=KONDISI)
    parser.add_argument("--balik", action="store_true", help="Balik urutan kedua skenario tiap pasangan")
    parser.add_argument("--profil", action="store_true", help="Simpan waktu fungsi di setiap lap")
    parser.add_argument("--seed", type=int, help="Acak urutan pasangan secara deterministik")
    args = parser.parse_args()
    banding(args.folder, args.kamera, args.kondisi, args.balik, args.profil, args.seed)
