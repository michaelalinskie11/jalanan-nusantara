"""Bandingkan efek pada pose tetap. Interval buatan hanya menguji pengendali kualitas."""
import json
import shutil
from pathlib import Path

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur():
    with folder_uji("jn-efek-") as folder:
        for path in DOCS.iterdir():
            if path.suffix in (".js", ".css"):
                shutil.copyfile(path, folder / path.name)
        game = folder / "balap.js"
        sumber = game.read_text(encoding="utf8")
        awal = "function ukurGrafis(ms){"
        if sumber.count(awal) != 1:
            raise ValueError("Periksa pengendali kualitas di balap.js")
        game.write_text(sumber.replace(awal, "window.ukur=ukurGrafis;" + awal), encoding="utf8")
        halaman = (DOCS / "balap.html").read_text(encoding="utf8")
        skrip = Path(__file__).with_suffix(".js").read_text(encoding="utf8")
        target = folder / "efek.html"
        target.write_text(halaman.replace("</body>", "<script>" + skrip + "</script></body>"), encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--window-size=1100,870", "--user-data-dir=" + str(folder / "profil"),
                        "--dump-dom", target.as_uri() + "#fajar"], timeout=240)
        return json.loads(dom.partition('<output id="uji-efek">')[2].partition("</output>")[0])


if __name__ == "__main__":
    hasil = ukur()
    print(hasil)
    normal, hemat, kembali = hasil["lebar"]
    if not normal == kembali > hemat:
        raise SystemExit("Resolusi tidak turun atau pulih")
    biasa, kecil, pulih = hasil["pantulan"]
    if not biasa == pulih > kecil > 0 or kecil > 320:
        raise SystemExit("Resolusi pantulan tidak turun atau pulih")
    for nama, beda, sisa in hasil["efek"]:
        if beda <= sisa:
            raise SystemExit(f"Perubahan {nama} tidak terpisah dari variasi antargambar")
