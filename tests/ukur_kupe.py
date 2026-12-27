"""Periksa rem, aksesori dan sorot kupe pada lalu lintas malam."""
import json
import shutil

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur():
    with folder_uji("jn-kupe-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        sumber = (DOCS / "sirkuit.js").read_text(encoding="utf8")
        tanda = "draw(aksesori,[x,.012,z],axes);"
        assert sumber.count(tanda) == 1
        sakelar = "const sorotAktif="
        assert sumber.count(sakelar) == 1
        sumber = sumber.replace(sakelar, sakelar + "sorotUji&&")
        (folder / "sirkuit.js").write_text(sumber.replace(
            tanda, "detail.push(aksesori.count/3); if(tampil)" + tanda), encoding="utf8")
        target = folder / "kupe.html"
        target.write_text("""<!doctype html><meta charset="utf-8">
<canvas style="width:960px;height:540px"></canvas>
<script src="balap-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><output></output>
<script>
const canvas=document.querySelector("canvas"),render=buatSirkuit(canvas,ARENA);
const gl=canvas.getContext("webgl"),hasil=[];
const detail=[];
let tampil=true,sorotUji=true;
function ambil(pedal,malam,foto=null,basah=0,arus=[],mode=1){
  render([-70,-60,0,12,0,pedal,0],arus,mode,[],null,0,malam,basah,null,false,foto);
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
  const pulih=awal.every((v,i)=>v===lepas[i]);
  for(const jarak of [null,5.8,9]){
    const foto=jarak?{jarak}:null;
    detail.length=0;
    const gambar=ambil(0,malam,foto,1);
    tampil=false;
    const tanpa=ambil(0,malam,foto,1);
    tampil=true;
    const beda=gambar.some((v,i)=>v!==tanpa[i]);
    const aktif=ringan==="tidak"&&jarak!==9;
    hasil.push({ringan,malam,jarak,sayap,kiri,kanan,pulih,segitiga:detail[0]||0,
      sesuai:beda===aktif&&detail.length===(aktif?2:0)});
  }
}
const sorotan=[];
for(const mode of [1,4])for(const jenis of ["angkot","sedan"]){
  for(const [jarak,malam,ringan] of [[12,true,"tidak"],[0,true,"tidak"],
      [36,true,"tidak"],[12,false,"tidak"],[12,true,"ya"]]){
    canvas.dataset.ringan=ringan;
    const arus=[[0,[-70+jarak,-62.5,0,8,0,0,""],jenis]];
    const foto=aktif=>{
      sorotUji=aktif;
      return ambil(0,malam,null,1,arus,mode);
    };
    const tanpa=foto(false),dengan=foto(true);
    let terang=0;
    for(let i=1;i<tanpa.length;i+=4)if(dengan[i]>tanpa[i]+8)terang++;
    const aktif=malam&&ringan==="tidak"&&jarak===12;
    sorotan.push({mode,jenis,jarak,malam,ringan,terang,
      sesuai:aktif?terang>20:tanpa.every((v,i)=>v===dengan[i])});
  }
}
document.querySelector("output").textContent=JSON.stringify({hasil,sorotan});
</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", target.as_uri()])
        return json.loads(dom.partition("<output>")[2].partition("</output>")[0])


if __name__ == "__main__":
    data = ukur()
    hasil = data["hasil"]
    for uji in data["sorotan"]:
        print(uji)
    if len(data["sorotan"]) != 20 or not all(u["sesuai"] for u in data["sorotan"]):
        raise SystemExit("Periksa sorot kupe pada angkot dan sedan.")
    for baris in hasil:
        print(baris)
    if len(hasil) != 12 or not all(b["sesuai"] and b["pulih"] and b["sayap"] and b["kiri"] and b["kanan"]
                                  for b in hasil):
        raise SystemExit("Periksa aksesori, kedua lampu rem, lampu sayap dan pemulihan gambar.")
