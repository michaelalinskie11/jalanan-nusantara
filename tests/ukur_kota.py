"""Audit renderer offline pada rekaman yang sama. Angka headless bukan FPS laptop."""
import argparse
import json
import shutil
from pathlib import Path

from uji_browser import baca_dom, cari_browser, folder_uji, DOCS


def ukur(renderer, ringan, kondisi):
    with folder_uji("jn-kota-") as folder:
        for p in DOCS.iterdir():
            if p.suffix in (".js", ".css"):
                shutil.copyfile(p, folder / p.name)
        # Jalur pembanding hanya pada salinan audit di direktori sementara.
        sumber = renderer.read_text(encoding="utf8")
        awal = "function gambarKota(eye,forward,right,up,sx,sy){"
        if awal not in sumber:
            raise ValueError("Renderer tidak memiliki jalur pemangkasan yang dikenali")
        sumber = sumber.replace(awal, awal + """
            if(window.semua){
              const dari=eye[1]<0&&typeof akhirTanah!=="undefined"?akhirTanah:0;
              gl.drawArrays(gl.TRIANGLES,dari,kota.count-dari);return;
            }
            """)
        (folder / "sirkuit.js").write_text(sumber, encoding="utf8")
        halaman = (DOCS / "balap.html").read_text(encoding="utf8")
        skrip = Path(__file__).with_suffix(".js").read_text(encoding="utf8")
        target = folder / "uji.html"
        target.write_text(halaman.replace("</body>", "<script>" + skrip + "</script></body>"), encoding="utf8")
        args = [str(cari_browser()), "--headless=new", "--no-first-run", "--disable-sync",
                "--disable-background-networking", "--user-data-dir=" + str(folder / "profil"),
                "--window-size=1100,870", "--dump-dom", target.as_uri() + "#ukur-" + kondisi + ("-ringan" if ringan else "")]
        dom = baca_dom(args, timeout=300)
        data = dom.partition('<output id="ukur">')[2].partition("</output>")[0]
        if not data:
            raise RuntimeError("Hasil pengukuran tidak ditemukan")
        return json.loads(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", type=Path, default=DOCS / "sirkuit.js")
    parser.add_argument("--ringan", action="store_true")
    parser.add_argument("--kondisi", choices=["kering","malam","senja","fajar","basah"], default="basah")
    parser.add_argument("--simpan", type=Path)
    args = parser.parse_args()
    hasil = ukur(args.renderer, args.ringan, args.kondisi)
    if args.simpan:
        args.simpan.write_text(json.dumps(hasil, indent=2), encoding="utf8")
    for baris in hasil:
        print(baris["kamera"], baris["penuh"]["segitiga"], baris["segitiga"], baris["panggilan"], baris["ms"],
              baris["beda"], baris["maks"])
    if len(hasil) != 5 or any(baris["beda"] for baris in hasil):
        raise SystemExit("Gambar tidak cocok dengan jalur pembanding")
