"""Periksa respons lampu rem kupe pada pose kamera Kejar yang tetap."""
import json
import shutil

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur():
    with folder_uji("jn-kupe-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js", "sirkuit.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        target = folder / "kupe.html"
        target.write_text("""<!doctype html><meta charset="utf-8">
<canvas style="width:960px;height:540px"></canvas>
<script src="balap-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><output></output>
<script>
const canvas=document.querySelector("canvas"),render=buatSirkuit(canvas,ARENA);
const gl=canvas.getContext("webgl"),hasil=[];
function ambil(pedal,malam){
  render([-70,-60,0,12,0,pedal,0],[],1,[],null,0,malam);
  const w=canvas.width,h=canvas.height,out=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
  if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL");
  return out;
}
for(const ringan of ["tidak","ya"])for(const malam of [false,true]){
  canvas.dataset.ringan=ringan;
  const awal=ambil(0,malam),rem=ambil(-1,malam),lepas=ambil(0,malam);
  const w=canvas.width,h=canvas.height;
  let sayap=0,kiri=0,kanan=0;
  for(let i=0;i<awal.length;i+=4){
    const x=(i/4%w+.5)/w-.5,y=1-(Math.floor(i/4/w)+.5)/h;
    if(rem[i]-awal[i]<20)continue;
    if(Math.abs(x)<.025&&y>.60&&y<.70)sayap++;
    if(y>.74&&y<.82&&Math.abs(x)>.025&&Math.abs(x)<.09){
      if(x<0)kiri++;else kanan++;
    }
  }
  hasil.push({ringan,malam,sayap,kiri,kanan,pulih:awal.every((v,i)=>v===lepas[i])});
}
document.querySelector("output").textContent=JSON.stringify(hasil);
</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", target.as_uri()])
        return json.loads(dom.partition("<output>")[2].partition("</output>")[0])


if __name__ == "__main__":
    hasil = ukur()
    for baris in hasil:
        print(baris)
    if len(hasil) != 4 or not all(b["pulih"] and b["sayap"] and b["kiri"] and b["kanan"]
                                  for b in hasil):
        raise SystemExit("Periksa kedua lampu rem, lampu sayap dan pemulihan gambar.")
