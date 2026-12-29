"""Uji jalur cadangan grafis di salinan sementara, tanpa mengubah browser pengguna."""
import argparse
import json
import shutil
from pathlib import Path

from uji_browser import baca_dom, cari_browser, folder_uji


AWAL = """
const profil=new URLSearchParams(location.search);
const proto=WebGLRenderingContext.prototype;
const asli=proto.getExtension,cek=proto.checkFramebufferStatus;
let ditolak=0;
const cadangan=profil.has("halo")||profil.has("gagal");
if(profil.has("gagal")){
  const buat=proto.createFramebuffer;
  proto.createFramebuffer=function(){
    if(++ditolak===+profil.get("gagal"))return null;
    return buat.call(this);
  };
}
proto.getExtension=function(nama){
  if(profil.has("mesh")&&nama==="ANGLE_instanced_arrays")return null;
  if(profil.has("dasar")&&nama==="OES_standard_derivatives")return null;
  return asli.call(this,nama);
};
proto.checkFramebufferStatus=function(target){
  if(profil.has("halo")&&++ditolak===Number(profil.get("halo")))
    return this.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
  return cek.call(this,target);
};
"""
AKHIR = """
window.addEventListener("load",()=>{
  const get=id=>document.getElementById(id),c=get("world"),gl=c.getContext("webgl");
  const hasil=document.createElement("output");
  hasil.id="hasilGPU";
  document.body.prepend(hasil);
  try{
    const cek=(ok,nama)=>{if(!ok)throw Error(nama);};
    const log=[];
    const foto=()=>{
      get("garageAngle").oninput();
      cek(get("fallback").hidden,"Peta cadangan");
      cek(gl.getError()===gl.NO_ERROR,"Galat WebGL");
      const w=c.width,h=c.height;
      const data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      let jumlah=0;
      for(let i=0;i<data.length;i+=4)jumlah+=data[i]+data[i+1]+data[i+2];
      cek(jumlah>10*w*h&&jumlah<740*w*h,"Gambar kosong");
      return {w,h,data};
    };
    const awal=foto();
    cek(!!c.dataset.salinan!==profil.has("mesh"),"Instancing");
    cek(!!c.catTersedia!==profil.has("dasar"),"Pantulan cat");
    cek(!!c.pijarSelektif!==cadangan,"Pijar");
    for(let i=0;i<4;i++){
      get("light").click();foto();
      cek(!c.pijarSelektif&&!c.ukuranPantulan,"Ringan");
      get("light").click();
      const pulih=foto();
      cek(awal.w===pulih.w&&awal.h===pulih.h,"Resolusi setelah pulih");
      let beda=0,puncak=0,total=0;
      for(let j=0;j<awal.data.length;j++){
        if(j%4===3)continue;
        const d=Math.abs(awal.data[j]-pulih.data[j]);
        if(d){beda++;total+=d;puncak=Math.max(puncak,d);}
      }
      // Catat setiap perubahan. Batas rata-rata 0,1% rentang kanal 8-bit.
      const simpangan=total/(3*awal.w*awal.h);
      if(beda)log.push({siklus:i+1,beda,puncak,simpangan});
      cek(simpangan<=.255,"Perubahan gambar "+JSON.stringify(log));
      cek(!!c.pijarSelektif!==cadangan&&c.ukuranPantulan,"Pemulihan");
    }
    if(cadangan)cek(ditolak===Number(profil.get("halo")||profil.get("gagal")),"Alokasi berulang");
    hasil.textContent=JSON.stringify({ditolak,log});
  }catch(e){hasil.textContent=JSON.stringify({galat:String(e)});}
});
"""


def jalankan(browser):
    docs = Path(__file__).resolve().parents[1] / "docs"
    with folder_uji("jn-gpu-") as folder:
        for src in docs.iterdir():
            if src.suffix in (".js", ".css"):
                shutil.copyfile(src, folder / src.name)
        html = (docs / "balap.html").read_text(encoding="utf8")
        html = html.replace("<head>", "<head><script>" + AWAL + "</script>")
        target = folder / "uji.html"
        target.write_text(html.replace("</body>", "<script>" + AKHIR + "</script></body>"), encoding="utf8")
        for profil in ("penuh", "mesh", "dasar", "halo=1", "halo=2", "halo=3",
                       "gagal=1", "gagal=2", "gagal=3", "mesh&dasar&halo=2"):
            dom = baca_dom([str(browser), "--headless=new", "--no-first-run",
                            "--window-size=1100,870", "--user-data-dir=" + str(folder / ("profil-" + profil)),
                            "--dump-dom", target.as_uri() + "?" + profil + "#tiang"], timeout=240)
            nilai = dom.partition('<output id="hasilGPU">')[2].partition("</output>")[0]
            if not nilai or "galat" in nilai:
                raise RuntimeError((profil, nilai[:200]))
            print(profil, json.loads(nilai), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", type=Path)
    jalankan(parser.parse_args().browser or cari_browser())
