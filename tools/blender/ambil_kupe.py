"""Ambil geometri asli Garasi dari salinan WebGL tanpa mengubah aset game."""
import argparse
import json
from pathlib import Path
import shutil
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))
from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ambil():
    sumber = (DOCS / "sirkuit.js").read_text(encoding="utf8")
    # Simpan warna asli sebelum shader mengalikan pencahayaan per sisi.
    for tanda, ganti in [
        ("function shade(c,k=1) {", "function shade(c,k=1) {return [c,0,0];"),
        ("item.count=verts.length/6;", "item.tri=verts.slice();item.count=verts.length/6;"),
        ("const kaliper=upload();", """const kaliper=upload();
          const detail=buatDetailBan();
          const decal=document.createElement("canvas");
          decal.width=512;decal.height=256;
          [6,9].forEach((baris,i)=>decal.getContext("2d").drawImage(
            atlas,0,baris*128,512,128,0,i*128,512,128));
          document.querySelector("output").textContent=JSON.stringify({
            atlas:decal.toDataURL("image/png").split(",")[1],
            Bodi:utama.tri, Lis:aksesoriKupe().tri, Roda:banMobil.tri,
            Kaliper:kaliper.tri, Tapak:detail.putar.tri, Baut:detail.tetap.tri
          });
          return ()=>{};"""),
    ]:
        if sumber.count(tanda) != 1:
            raise ValueError(f"Periksa ulang struktur renderer pada {tanda}")
        sumber = sumber.replace(tanda, ganti)
    with folder_uji("jn-blend-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        (folder / "salinan.js").write_text(sumber, encoding="utf8")
        p = folder / "ambil.html"
        p.write_text("""<!doctype html><canvas></canvas><output></output>
          <script src="balap-data.js"></script><script src="bahan-kota.js"></script>
          <script src="salinan.js"></script>
          <script>buatSirkuit(document.querySelector('canvas'),ARENA)</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", p.as_uri()])
        data = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        for nama, nilai in data.items():
            if nama == "atlas":
                continue
            if not nilai or len(nilai) % 18:
                raise ValueError(nama)
        return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tujuan", type=Path)
    tujuan = parser.parse_args().tujuan
    data = ambil()
    with tujuan.open("x", encoding="utf8") as f:
        json.dump(data, f, separators=(",", ":"))
    print({k: len(v)//18 for k, v in data.items() if k != "atlas"})
