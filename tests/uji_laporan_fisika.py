"""Uji kontrol laporan lokal di Chrome. Seluruh sampel dihasilkan secara sintetis."""
import argparse
import csv
import math
from pathlib import Path
import sys

from uji_browser import baca_dom, cari_browser, folder_uji

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools/unity"))
from banding_fisika import KOLOM, RIVAL
from laporan_fisika import laporan


def contoh(path):
    with path.open("w", newline="", encoding="utf8") as f:
        out = csv.writer(f)
        out.writerow(KOLOM)
        for j, nama in enumerate(RIVAL):
            for i in range(321):
                s = i*2
                if s < 200:
                    x, z, yaw = s-100, -60, 0
                elif s < 320:
                    x, z, yaw = 100, s-260, math.pi/2
                elif s < 520:
                    x, z, yaw = 420-s, 60, math.pi
                else:
                    x, z, yaw = -100, 580-s, -math.pi/2
                # Gangguan buatan untuk menguji pencarian puncak dan perpindahan rival.
                v = 20 + math.sin(i/11) + (3 if i == 55+j*25 else 0)
                out.writerow([nama, i/10, x, z, yaw, v, 0, .2, 1])


UJI = """<script>
const cek=ok=>{if(!ok)throw Error("Isi laporan berbeda");};
cek(!el("contoh").hidden&&el("jumlah").textContent==="320");
for(let j=0;j<2;j++){
  el("rival").selectedIndex=j;
  el("rival").dispatchEvent(new Event("change"));
  for(let k=0;k<3;k++){
    el("metrik").selectedIndex=k;
    el("metrik").dispatchEvent(new Event("change"));
    const awal=el("nilai").textContent;
    cek(awal===el("maks").textContent&&el("titik").children.length===320);
    el("urutan").value=10;
    el("urutan").dispatchEvent(new Event("input"));
    cek(el("waktu").textContent==="1 → 1,1 s");
    const p=new DOMPoint(100,-60).matrixTransform(el("sirkuit").getScreenCTM());
    el("sirkuit").dispatchEvent(new MouseEvent("click",{clientX:p.x,clientY:p.y}));
    cek(+el("urutan").value===160);
    el("puncak").click();
    cek(el("nilai").textContent===awal);
  }
}
cek(document.documentElement.scrollWidth<=innerWidth+1);
document.title="UJI LAPORAN OK";
</script>"""

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--contoh", type=Path)
    args = parser.parse_args()
    with folder_uji("jn-fisika-") as folder:
        path = folder / "jejak.csv"
        contoh(path)
        html = laporan(path, sintetis=True)
        uji = folder / "uji.html"
        uji.write_text(html.replace("</html>", UJI + "</html>"), encoding="utf8")
        for ukuran in ("1060,920", "510,900"):
            dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                            "--disable-sync", "--user-data-dir=" + str(folder / "profil"),
                            "--window-size=" + ukuran, "--dump-dom", uji.as_uri()])
            if "<title>UJI LAPORAN OK</title>" not in dom:
                raise RuntimeError("Periksa grafik dan navigasi pada " + ukuran)
            print("OK", ukuran)
        if args.contoh:
            with args.contoh.open("x", encoding="utf8") as f:
                f.write(html)
