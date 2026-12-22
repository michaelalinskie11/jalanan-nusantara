"""Audit piksel kamera motor dan respons lampu rem, dengan opsi menyimpan PNG."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
import shutil

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur(simpan=None):
    with folder_uji("jn-motor-") as folder:
        for nama in ("sirkuit.js", "motor-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        target = folder / "audit.html"
        target.write_text("""<!doctype html><meta charset="utf-8">
<canvas width="800" height="480" style="width:800px;height:480px"></canvas>
<script src="motor-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><output></output>
<script>
const canvas=document.querySelector("canvas"), render=buatSirkuit(canvas,REPLAY);
const gl=canvas.getContext("webgl"), hasil={}, foto={};
const frame=REPLAY.tersaring.frame, rem=frame[REPLAY.tersaring.koreksi[0][0]];
const miring=frame.reduce((a,b)=>Math.abs(a[4])>Math.abs(b[4])?a:b);
function ambil(cam,f,pedal,nama,jarak=0){
  const keputusan=f.slice();
  keputusan[6]=pedal;
  render(f,keputusan,cam,false,null,3,jarak);
  const w=canvas.width,h=canvas.height,out=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
  if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL");
  if(nama&&location.hash==="#foto")foto[nama]=canvas.toDataURL("image/png").split(",")[1];
  return out;
}
function beda(a,b){
  let n=0;
  for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;
  return n;
}
for(const [i,nama] of ["kejar","drone","samping","detail"].entries()){
  const awal=ambil(i,rem,0), aktif=ambil(i,rem,rem[6],nama);
  const lepas=ambil(i,rem,.5);
  hasil[nama]=[beda(awal,aktif),beda(awal,lepas)];
}
const a=ambil(3,miring,0,"miring"), b=ambil(3,miring,0,null,.1);
hasil.putar=beda(a,b);
hasil.ulang=beda(a,ambil(3,miring,0));
document.querySelector("output").textContent=JSON.stringify({hasil,foto});
</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom",
                        target.as_uri()+("#foto" if simpan else "")])
        data = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        if simpan:
            simpan.mkdir(parents=True, exist_ok=False)
            for nama in ("kejar", "drone", "samping", "detail", "miring"):
                (simpan / (nama+".png")).write_bytes(b64decode(data["foto"][nama]))
        return data["hasil"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--simpan", type=Path, help="Direktori baru untuk lima tangkapan kamera")
    hasil = ukur(parser.parse_args().simpan)
    print(hasil)
    if (hasil["ulang"] or not hasil["putar"] or not hasil["kejar"][0] or not hasil["detail"][0]
            or any(hasil[k][1] for k in ("kejar", "drone", "samping", "detail"))):
        raise SystemExit("Periksa lampu rem, putaran roda dan pemulihan frame.")
