"""Bandingkan foto dari dua folder uji_sentuh.py --foto pada kamera yang sama."""
import argparse
import base64
import json
from pathlib import Path


def banding(lama, baru, keluaran, kamera="eksterior"):
    html = (Path(__file__).resolve().parents[1] / "tests/galeri_garasi.html").read_text(encoding="utf8")
    gambar = {}
    ukuran = None
    for waktu in ("siang", "senja", "malam"):
        for cuaca in ("kering", "hujan"):
            nama = f"{kamera}-{waktu}-{cuaca}.png"
            pasangan = []
            for folder in (lama, baru):
                data = (folder/nama).read_bytes()
                if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) < 24:
                    raise ValueError(f"PNG tidak valid di {folder/nama}")
                ukuran = ukuran or data[16:24]
                if data[16:24] != ukuran:
                    raise ValueError(f"Ukuran gambar berbeda di {folder/nama}")
                pasangan.append("data:image/png;base64,"+base64.b64encode(data).decode("ascii"))
            gambar[f"{cuaca}-{waktu}"] = pasangan
    penanda = 'id="perbandingan">null</script>'
    if html.count(penanda) != 1:
        raise ValueError('Penanda data tidak ditemukan dalam templat galeri')
    with keluaran.open('x', encoding='utf8') as f:
        gambar["kamera"] = kamera
        f.write(html.replace(penanda, penanda.replace('null', json.dumps(gambar))))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kamera", choices=("kabin", "eksterior"), default="eksterior")
    for kunci in ("lama", "baru", "keluaran"):
        parser.add_argument(kunci, type=Path)
    banding(**vars(parser.parse_args()))
