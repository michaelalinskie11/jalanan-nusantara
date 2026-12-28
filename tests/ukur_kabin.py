"""Bandingkan Kabin malam basah dengan dan tanpa angkot pada tiga posisi tetap."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
import shutil

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


HALAMAN = """<!doctype html><meta charset="utf-8">
<canvas style="width:960px;height:540px"></canvas><output></output>
<script src="balap-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><script src="hujan.js"></script><script>
const c=document.querySelector("canvas"),render=buatSirkuit(c,ARENA);
const air=document.createElement("canvas"),foto=document.createElement("canvas");
air.width=960;air.height=540;
const W=foto.width=c.clientWidth,H=foto.height=c.clientHeight;
const ctx=foto.getContext("2d",{willReadFrequently:true});
const frame=[6,-58,0,15,0,-.32,0];
function ambil(arus){
  render(frame,arus,4,[],null,0,true,1,null,false,null,14,instrumenKabin(frame,{rem:true},false));
  if(!!c.spion!==(W>=560)||!c.kacaDepan||c.getContext("webgl").getError())throw Error("Kabin WebGL");
  gambarHujan(air,.7,14,c.kacaDepan,c.spion);
  ctx.drawImage(c,0,0,W,H);ctx.drawImage(air,0,0,W,H);
  return ctx.getImageData(0,0,W,H).data;
}
const hasil=[];
for(const jarak of [12,0,-12]){
  const acuan=ambil([]),gambar=ambil([[0,[6+jarak,-62,0,8,0,-1,"Ke halte"],"angkot"]]);
  const [u,v,w,h]=c.spion||[0,0,0,0];
  let spion=0,luar=0,dasbor=0;
  for(let i=0;i<gambar.length;i+=4){
    if(Math.abs(gambar[i]-acuan[i])<16&&Math.abs(gambar[i+1]-acuan[i+1])<16&&
       Math.abs(gambar[i+2]-acuan[i+2])<16)continue;
    const x=i/4%W,y=Math.floor(i/4/W);
    if(x>=W*u&&x<W*(u+w)&&y>=H*v&&y<H*(v+h))spion++;
    else if(x>=.1*W&&x<.625*W&&y>=.66*H&&y<.91*H)dasbor++;
    else luar++;
  }
  hasil.push({jarak,spion,luar,dasbor,png:foto.toDataURL().split(",")[1]});
}
document.querySelector("output").textContent=JSON.stringify(hasil);
// Bandingkan permukaan dasbor di bawah lampu dan di antara dua tiang.
function kabin(x,ringan,aktif){
  c.dataset.ringan=ringan?"ya":"tidak";
  c.ujiLampu=aktif;
  const f=[x,-63,0,15,0,-.32,0];
  render(f,[],4,[],null,0,true,1,null,false,null,14,instrumenKabin(f,{rem:true},false));
  ctx.drawImage(c,0,0,W,H);
  return ctx.getImageData(0,Math.floor(H*.65),W,Math.floor(H*.35)).data;
}
for(const ringan of [false,true]){
  const asli=kabin(-2,ringan,false),dekat=kabin(-2,ringan,true);
  const jauh=kabin(12,ringan,true),ulang=kabin(-2,ringan,true);
  if(!dekat.every((v,i)=>v===ulang[i]))throw Error("Sorot kabin tidak pulih");
  const beda=dekat.some((v,i)=>Math.abs(v-asli[i])>8);
  if(beda===ringan)throw Error("Sakelar lampu kabin");
  if(!ringan&&!dekat.some((v,i)=>Math.abs(v-jauh[i])>8&&Math.abs(v-asli[i])>8))
    throw Error("Sorot tidak bergeser");
}
document.querySelector("output").dataset.lampu="ok";
</script>"""


def ukur(sempit=False):
    with folder_uji("jn-kabin-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        shader = (DOCS / "sirkuit.js").read_text(encoding="utf8")
        kunci = "if(etalase){"
        assert shader.count(kunci) == 1
        shader = shader.replace(kunci, "if(etalase&&ujiLampu){")
        shader = shader.replace("uniform bool malam,senja", "uniform bool ujiLampu,malam,senja")
        sakelar = "gl.uniform1i(uniform.etalase,ringan?0:1);"
        assert shader.count(sakelar) == 1
        shader = shader.replace(sakelar, sakelar + """
          gl.uniform1i(gl.getUniformLocation(program,"ujiLampu"),canvas.ujiLampu===false?0:1);""")
        (folder / "sirkuit.js").write_text(shader, encoding="utf8")
        sumber = (DOCS / "balap.js").read_text(encoding="utf8")
        bagian = sumber[sumber.index("function proyeksiKaca"):sumber.index("function jaringan")]
        (folder / "hujan.js").write_text(bagian, encoding="utf8")
        halaman = folder / "cek.html"
        html = HALAMAN.replace("960px;height:540px", "390px;height:380px") if sempit else HALAMAN
        halaman.write_text(html, encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", halaman.as_uri()])
        assert '<output data-lampu="ok">' in dom, "Periksa cahaya dasbor dan pemulihan kamera"
        return json.loads(dom.partition('<output data-lampu="ok">')[2].partition("</output>")[0])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--simpan", type=Path, help="folder baru untuk tiga PNG")
    parser.add_argument("--sempit", action="store_true", help="kanvas 390 × 380 tanpa spion")
    args = parser.parse_args()
    hasil = ukur(args.sempit)
    if args.simpan:
        args.simpan.mkdir(parents=True, exist_ok=False)
    for baris, nama in zip(hasil, ("depan", "sejajar", "belakang"), strict=True):
        png = baris.pop("png")
        if args.simpan:
            (args.simpan / (nama+".png")).write_bytes(b64decode(png))
        print(nama, baris)
    depan, sejajar, belakang = hasil
    if (any(b["dasbor"] for b in hasil) or depan["spion"] or belakang["luar"]
            or not depan["luar"] or bool(belakang["spion"]) == args.sempit
            or (not args.sempit and not sejajar["luar"])):
        raise SystemExit("Periksa keterlihatan angkot, spion dan panel instrumen.")
