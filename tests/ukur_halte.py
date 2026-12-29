"""Ambil foto kedua halte dari sisi jalan memakai kamera foto WebGL."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
import shutil

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


HALAMAN = """<!doctype html><meta charset="utf-8"><output></output>
<canvas style="width:960px;height:540px"></canvas>
<script src="balap-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><script>
const c=document.querySelector("canvas"),render=buatSirkuit(c,ARENA);
const gl=c.getContext("webgl"),hasil={};
// Isolasi etalase dari perubahan resolusi dan efek lain di mode ringan.
for(const x of [-4,22,35,38,41,48,61]){
  const foto=aktif=>{
    c.toko=aktif;
    render([38,-64,0,0,0,0,0],[],1,[],null,0,true,0,null,false,
           {jarak:8,zoom:1,toko:x},9);
    if(gl.getError())throw Error("WebGL etalase");
    return c.toDataURL("image/jpeg",.92).split(",")[1];
  };
  const awal=foto(true);
  if(awal===foto(false)||awal!==foto(true))throw Error("Etalase tidak berubah atau tidak pulih");
  hasil["etalase-"+x]=awal;
}
for(const [i,[x,z]] of [[107,-67],[107,67],[-107,67],[-107,-67]].entries()){
  for(const malam of [false,true]){
    render([0,-60,0,0,0,0,0],[],1,[],null,0,malam,+malam,null,false,{jarak:8,zoom:1,tugu:[x,z]},9);
    if(gl.getError())throw Error("WebGL tugu");
    hasil["tugu-"+i+(malam?"-malam":"")]=c.toDataURL("image/jpeg",.92).split(",")[1];
  }
}
for(const x of [-91,-22,25]){
  render([0,-60,0,0,0,0,0],[],1,[],null,0,true,1,null,false,{jarak:8,zoom:1,kios:x},9);
  if(gl.getError())throw Error("WebGL gerobak");
  hasil["gerobak-"+x]=c.toDataURL("image/jpeg",.92).split(",")[1];
}
for(const taman of [true,false]){
  render([taman?30:55,-60,0,16,0,0,0],[],taman?1:4,[],null,0,false,0,null,false,
         taman?{jarak:8,zoom:1,taman}:null,9);
  if(gl.getError())throw Error("WebGL taman");
  hasil[taman?"kelapa":"kabin"]=c.toDataURL("image/jpeg",.92).split(",")[1];
}
for(const [i,x,z] of [[0,55,-60],[1,100,15],[2,-55,60],[3,-100,-15]]){
  render([x,z,i*Math.PI/2,16,0,0,0],[],1,[],null,0,i%2===1,i%2,null,false,null,9);
  if(gl.getError())throw Error("WebGL penunjuk");
  hasil["arah-"+i]=c.toDataURL("image/jpeg",.92).split(",")[1];
}
for(const s of [-1,1]){
  const lokasi=s<0?"selatan":"utara";
  for(const [nama,malam,basah] of [["siang",false,0],["hujan",true,1]]){
    const tampil=t=>render([-20*s,s*64,0,0,0,0,0],[],1,[],null,s*1.24,malam,basah,null,false,
                          {jarak:8,zoom:1},t);
    tampil(9);
    if(basah){
      const jalan=t=>{
        tampil(t);
        const w=gl.drawingBufferWidth,h=Math.floor(gl.drawingBufferHeight*.16);
        const rgb=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
        return rgb;
      };
      const awal=jalan(9),lanjut=jalan(9.14),ulang=jalan(9);
      if(!awal.some((v,i)=>Math.abs(v-lanjut[i])>3))throw Error("Riak tidak bergerak");
      if(!awal.every((v,i)=>v===ulang[i]))throw Error("Riak tidak pulih saat tinjau");
    }
    if(gl.getError())throw Error("WebGL");
    hasil[lokasi+"-"+nama]=c.toDataURL("image/jpeg",.92).split(",")[1];
  }
}
document.querySelector("output").textContent=JSON.stringify(hasil);
</script>"""


def rekam(tujuan):
    with folder_uji("jn-halte-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        # Mata di jalan, fokus pada halte. Kupe di luar bingkai.
        sumber = (DOCS / "sirkuit.js").read_text(encoding="utf8")
        kunci = "kameraJalan(mataFoto,pusatFoto,skalaFoto);"
        assert sumber.count(kunci) == 1
        sumber = sumber.replace(kunci, """
          const s=Math.sign(z);
          if(foto.tugu){
            const [u,v]=foto.tugu;
            kameraJalan([u-9*Math.sign(u),1.5,v-9*Math.sign(v)],[u,2.7,v],2.36);
          }else if(foto.kios)kameraJalan([foto.kios+1.65,1.58,-65.7],[foto.kios,1.28,-69.53],1.91);
          else if(foto.toko)kameraJalan([foto.toko,1.6,-66],[foto.toko===38||foto.toko===41?35:foto.toko,1.63,-71],1.55);
          else if(foto.taman)kameraJalan([59,1.6,-60],[64,4,-69],1.27);
          else kameraJalan([-43*s,1.55,s*60.6],[-40*s,1.65,s*69],1.84);
        """)
        sakelar = "uniform.etalase,ringan?0:1"
        assert sumber.count(sakelar) == 1
        sumber = sumber.replace(sakelar, "uniform.etalase,ringan||canvas.toko===false?0:1")
        (folder / "sirkuit.js").write_text(sumber, encoding="utf8")
        halaman = folder / "halte.html"
        halaman.write_text(HALAMAN, encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", halaman.as_uri()])
        foto = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        assert len(set(foto.values())) == 28
        tujuan.mkdir()
        for nama, gambar in foto.items():
            (tujuan / (nama+".jpg")).write_bytes(b64decode(gambar))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tujuan", type=Path, help="Folder keluaran baru")
    rekam(parser.parse_args().tujuan)
