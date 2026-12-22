"""Ukur biaya pantulan jalan pada versi yang sama, dengan urutan bergantian."""
import argparse
import json
from pathlib import Path
from statistics import median

from banding_lap import versi
from banding_versi import banding
from laporan_lap import baca_lap
from ukur_lap import ukur


def jalankan(folder, putaran):
    if putaran < 1:
        raise ValueError("Jumlah putaran harus positif")
    folder.mkdir(parents=True, exist_ok=True)
    sumber = versi()
    semua = []
    for i in range(putaran):
        seri = folder/str(i+1)
        for aktif in (False, True):
            tujuan = seri/("aktif" if aktif else "mati")
            tujuan.mkdir(parents=True, exist_ok=True)
            info = tujuan/"seri.json"
            data = dict(versi=sumber, profil=True, genangan=aktif, putaran=i+1)
            if info.exists():
                if json.loads(info.read_text(encoding="utf8")) != data:
                    raise ValueError("Identitas seri berubah, pilih folder baru")
            elif any(tujuan.iterdir()):
                raise ValueError("Pilih folder kosong")
            else:
                with info.open("x", encoding="utf8") as f:
                    json.dump(data, f)
        for kamera in ("Kejar", "Kabin"):
            for campur in (False, True):
                nama = "tiga-gaya" if campur else "cakrawala"
                pertama = (i % 2 == 0) ^ campur ^ (kamera == "Kabin")
                for aktif in (pertama, not pertama):
                    p = seri/("aktif" if aktif else "mati")/f"{kamera}-malam-0-{nama}.json"
                    if not p.exists():
                        if versi() != sumber:
                            raise RuntimeError("Versi sumber berubah saat pengukuran")
                        hasil = ukur("malam", kamera, False, 1100, campur, True, genangan=aktif)
                        if (hasil.get("genangan") is not aktif or hasil["hasil"] != "Finis bersih"
                                or hasil["spion"] != (kamera == "Kabin")):
                            raise ValueError(f"Periksa konfigurasi di {p}")
                        tmp = p.with_suffix(".tmp")
                        tmp.write_text(json.dumps(hasil, ensure_ascii=False, indent=2), encoding="utf8")
                        tmp.replace(p)
                    if json.loads(p.read_text(encoding="utf8"))["genangan"] != aktif:
                        raise ValueError(f"Status pantulan berbeda pada {p}")
                    lap = baca_lap(p)[2]
                    print(i+1,kamera,nama,p.parent.name,lap["fps"],"FPS",lap["p95"][3],"ms WebGL P95",flush=True)
        semua.extend(banding(seri/"mati", seri/"aktif", "malam"))
    for kamera in ("Kejar", "Kabin"):
        hasil = [r for r in semua if r["kamera"] == kamera]
        print(kamera, len(hasil), "pasang, median aktif dikurangi mati",
              {k:round(median(r[k] for r in hasil),3) for k in hasil[0] if k.endswith("_delta")})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--putaran",type=int,default=2)
    args = parser.parse_args()
    jalankan(args.folder, args.putaran)
