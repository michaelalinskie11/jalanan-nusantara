"""Bandingkan dua lap Kabin malam dengan dan tanpa spion pada resolusi tetap."""
import argparse
import json
from pathlib import Path
from statistics import median

from banding_lap import versi
from laporan_lap import baca_lap
from ukur_lap import ukur


def banding(folder, putaran):
    if putaran < 1:
        raise ValueError("Jumlah putaran harus positif")
    folder.mkdir(parents=True, exist_ok=True)
    info = folder / "spion.json"
    konfigurasi = dict(versi=versi(), putaran=putaran)
    if info.exists():
        if json.loads(info.read_text(encoding="utf8")) != konfigurasi:
            raise ValueError("Sumber atau jumlah putaran berubah, gunakan folder baru")
    elif any(folder.iterdir()):
        raise ValueError("Pilih folder kosong")
    else:
        with info.open("x", encoding="utf8") as f:
            json.dump(konfigurasi, f)
    delta = []
    for i in range(putaran):
        for campur in (False, True):
            skenario = "tiga-gaya" if campur else "cakrawala"
            pasangan = {}
            pertama = (i % 2 == 0) != campur
            for aktif in (pertama, not pertama):
                jalur = folder / str(i+1) / ("aktif" if aktif else "mati")
                jalur.mkdir(parents=True, exist_ok=True)
                path = jalur / f"Kabin-malam-0-{skenario}.json"
                if not path.exists():
                    hasil = ukur("malam", "Kabin", False, 1100, campur, True, tanpa_spion=not aktif)
                    if hasil.get("spion") is not aktif or hasil["hasil"] != "Finis bersih":
                        raise ValueError(f"Periksa lap {path.name}, spion {aktif}")
                    tmp = path.with_suffix(".tmp")
                    tmp.write_text(json.dumps(hasil, ensure_ascii=False, indent=2), encoding="utf8")
                    tmp.replace(path)
                hasil = json.loads(path.read_text(encoding="utf8"))
                if hasil.get("spion") is not aktif:
                    raise ValueError(f"Status spion tidak sesuai di {path}")
                lap = baca_lap(path)[2]
                pasangan[aktif] = (lap, hasil["waktu"])
                print(i+1, skenario, jalur.name, lap["fps"], "FPS,", lap["lambat"],
                      "interval > 50 ms,", lap["p95"][3], "ms WebGL P95", flush=True)
            (a, ta), (b, tb) = pasangan[True], pasangan[False]
            if a["ukuran"] != b["ukuran"] or ta != tb:
                raise ValueError("Resolusi atau waktu lap simulasi berbeda")
            delta.append((a["fps"]-b["fps"], a["lambat"]-b["lambat"], a["p95"][3]-b["p95"][3]))
    print(len(delta), "pasang. Median selisih aktif dikurangi mati (FPS, jeda, WebGL P95 ms)",
          [round(median(k), 2) for k in zip(*delta)])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--putaran", type=int, default=2)
    args = parser.parse_args()
    banding(args.folder, args.putaran)
