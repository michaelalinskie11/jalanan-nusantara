"""Buat laporan HTML lokal dari CSV -jnTrace. Tidak memerlukan server."""
import argparse
import json
from pathlib import Path

from banding_fisika import baca, ringkas, E


def laporan(jejak, sintetis=False):
    data = {}
    for nama, rows in baca(jejak).items():
        langkah = []
        data[nama] = {"ringkasan": ringkas(rows, langkah), "langkah": langkah}
    payload = {"rival": data, "sintetis": sintetis, "dt": E.DT,
               "x": E.HALF_X, "z": E.HALF_Z, "lebar": E.ROAD_HALF}
    # Hanya kunci rival yang dikenali dan nilai numerik dari parser.
    teks = json.dumps(payload, allow_nan=False, separators=(",", ":"))
    templat = Path(__file__).with_name("laporan_fisika.html").read_text(encoding="utf8")
    return templat.replace("/*DATA_JN*/", teks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jejak", type=Path)
    parser.add_argument("tujuan", type=Path)
    parser.add_argument("--sintetis", action="store_true", help="Tandai data uji buatan")
    args = parser.parse_args()
    try:
        html = laporan(args.jejak, args.sintetis)
        with args.tujuan.open("x", encoding="utf8") as f:
            f.write(html)
        print(args.tujuan)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
