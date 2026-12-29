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
        tepi = "const terangTepi="
        assert sumber.count(tepi) == 1
        sumber = sumber.replace(tepi, tepi+"tepiUji&&")
        arus = "const airArus="
        assert sumber.count(arus) == 1
        sumber = sumber.replace(arus, arus+"arusUji&&")
        titik = "const ciprat="
        assert sumber.count(titik) == 1
        sumber = sumber.replace(titik, titik + "airUji&&")
        unggah = "ikat(upload(percikan));"
        assert sumber.count(unggah) == 1
        sumber = sumber.replace(unggah, "partikel=new Float32Array(verts);" + unggah)
        (folder / "sirkuit.js").write_text(sumber.replace(
            tanda, "detail.push(aksesori.count/3); if(tampil)" + tanda), encoding="utf8")
        target = folder / "kupe.html"
        target.write_text("""<!doctype html><meta charset="utf-8">
<canvas style="width:960px;height:540px"></canvas>
<script src="balap-data.js"></script><script src="bahan-kota.js"></script>
<script src="sirkuit.js"></script><output></output>
<script>
window.onerror=pesan=>{document.querySelector("output").textContent=JSON.stringify({galat:pesan});};
const canvas=document.querySelector("canvas"),render=buatSirkuit(canvas,ARENA);
const gl=canvas.getContext("webgl"),hasil=[];
const detail=[];
let tampil=true,sorotUji=true,tepiUji=true,arusUji=true,airUji=true,partikel;
function ambil(pedal,malam,foto=null,basah=0,arus=[],mode=1,laju=12,waktu=0){
  render([-70,-60,0,laju,0,pedal,0],arus,mode,[],null,0,malam,basah,null,false,foto,waktu);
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
const bahu=[];
for(const mode of [1,4])for(const [malam,ringan] of [[true,"tidak"],[false,"tidak"],[true,"ya"]]){
  canvas.dataset.ringan=ringan;
  const lihat=aktif=>{
    tepiUji=aktif;
    render([91,-60,0,13,0,0,0],[],mode,[],null,0,malam,0,null,false,null,1);
    const a=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
    return a;
  };
  const mati=lihat(false),nyala=lihat(true);
  let piksel=0;
  for(let i=1;i<mati.length;i+=4)if(nyala[i]>mati[i]+8)piksel++;
  bahu.push({mode,malam,ringan,piksel,sesuai:malam&&ringan==="tidak"?piksel>10:mati.every((v,i)=>v===nyala[i])});
}
const air=[];
for(const [basah,laju,ringan,mode] of [[1,22,"tidak",1],[0,22,"tidak",1],
    [1,0,"tidak",1],[1,22,"ya",1],[1,22,"tidak",4]]){
  canvas.dataset.ringan=ringan;
  const baca=(aktif,t)=>{
    airUji=aktif;
    return ambil(0,true,null,basah,[],mode,laju,t);
  };
  // Selesaikan perubahan ukuran buffer dari mode ringan sebelum menguji replay.
  baca(false,9);
  const awal=baca(true,9),posisi=partikel,kontrol=baca(false,9);
  let kiri=0,kanan=0;
  for(let i=0;i<awal.length;i+=4)if(Math.abs(awal[i+2]-kontrol[i+2])>4){
    if(i/4%canvas.width<canvas.width/2)kiri++;else kanan++;
  }
  const aktif=!!basah&&laju>3&&ringan==="tidak"&&mode===1;
  let sesuai=aktif?kiri>30&&kanan>30:awal.every((v,i)=>v===kontrol[i]);
  if(aktif){
    const maju=baca(true,9.12),gerak=partikel,lain=baca(false,9.12),ulang=baca(true,9);
    // Data masukan ke GPU dan hasil gambar harus identik setelah mundur.
    sesuai=sesuai&&posisi.length===partikel.length&&posisi.every((v,i)=>v===partikel[i])&&
      posisi.some((v,i)=>v!==gerak[i])&&awal.every((v,i)=>v===ulang[i])&&
      awal.some((v,i)=>Math.abs((v-kontrol[i])-(maju[i]-lain[i]))>8);
  }
  air.push({basah,laju,ringan,mode,kiri,kanan,sesuai});
}
const semprot=[];
for(const jenis of ["angkot","sedan"])for(const mode of [1,4]){
  for(const [laju,basah,ringan] of [[11,1,"tidak"],[0,1,"tidak"],[11,0,"tidak"],[11,1,"ya"]]){
    canvas.dataset.ringan=ringan;
    const arus=[[0,[-61,-61,0,laju,0,-1,""],jenis]];
    const foto=(aktif,t)=>{
      arusUji=aktif;
      return ambil(0,true,null,basah,arus,mode,0,t);
    };
    const mati=foto(false,9),awal=foto(true,9),lanjut=foto(true,9.13),ulang=foto(true,9);
    let piksel=0;
    for(let i=0;i<awal.length;i+=4)if(Math.abs(awal[i]-mati[i])>4)piksel++;
    const aktif=basah&&laju>3&&ringan==="tidak";
    const sesuai=awal.every((v,i)=>v===ulang[i])&&(aktif?piksel>2&&awal.some((v,i)=>v!==lanjut[i]):piksel===0);
    semprot.push({jenis,mode,laju,basah,ringan,piksel,sesuai});
  }
}
canvas.dataset.ringan="tidak";
// Isolasi lampu rem arus dari semprotan, genangan dan pijar.
canvas.dataset.bloom="tidak";
for(const jenis of ["angkot","sedan"])for(const malam of [false,true])for(const z of [-60,-58]){
  const gambar=pedal=>ambil(0,malam,null,0,[[1,[-61,z,0,10,0,pedal],jenis]]);
  const bebas=gambar(0),rem=gambar(-1),lepas=gambar(0);
  const kolom=new Set(),baris=new Set();
  for(let i=0;i<rem.length;i+=4){
    if(rem[i]-bebas[i]>18&&rem[i]>rem[i+1]*1.5){
      kolom.add(i/4%canvas.width);
      baris.add(Math.floor(i/4/canvas.width));
    }
  }
  const urut=[...kolom].sort((a,b)=>a-b);
  const ruas=urut.filter((x,i)=>!i||x>urut[i-1]+2);
  const vertikal=[...baris].sort((a,b)=>a-b);
  const tingkat=vertikal.filter((y,i)=>!i||y>vertikal[i-1]+2);
  if(tingkat.length!==2||(z===-60&&ruas.length!==3)||!bebas.every((v,i)=>v===lepas[i]))
    throw Error("Lampu rem "+jenis+" "+malam+" "+ruas.join());
}
const hujan=(aktif,t)=>{
  canvas.dataset.hujan=aktif?"ya":"tidak";
  const gambar=ambil(0,true,null,1,[],1,24,t);
  if(aktif!==canvas.hujanRuang||!gl.getParameter(gl.DEPTH_WRITEMASK)||gl.isEnabled(gl.BLEND))
    throw Error("Status hujan ruang");
  return gambar;
};
const tanpaGaris=hujan(false,7),garis=hujan(true,7);
hujan(true,7.4);
const balik=hujan(true,7);
if(!garis.every((v,i)=>v===balik[i])||!garis.some((v,i)=>v!==tanpaGaris[i]))
  throw Error("Hujan ruang tidak pulih");
for(const mode of ["ringan","hemat"]){
  canvas.dataset[mode]="ya";
  ambil(0,true,null,1);
  if(canvas.hujanRuang)throw Error("Partikel berat masih aktif");
  canvas.dataset[mode]="tidak";
}
canvas.dataset.hujan="tidak";
const papan=[];
for(const ringan of ["tidak","ya"]){
  canvas.dataset.ringan=ringan;
  const ukur=arus=>{
    render([-22,-58,0,12,0,0,0],arus,1,[],null,-Math.PI/2,true,1,null,false,{jarak:6.8,kuliner:true},8);
    if(canvas.sasaranFoto?.tipe!==13)throw Error("Kamera tidak mengarah ke es teh");
    const nilai=canvas.ukurPapan();
    if(gl.getError()||!gl.isEnabled(gl.DEPTH_TEST)||!gl.getParameter(gl.DEPTH_WRITEMASK))
      throw Error("Status WebGL setelah mengukur papan");
    return nilai;
  };
  const awal=ukur([]),terhalang=ukur([[0,[-22,-64,0,0,0,0,"Di halte"],"angkot"]]),ulang=ukur([]);
  papan.push({ringan,awal,terhalang,ulang});
}
document.querySelector("output").textContent=JSON.stringify({hasil,sorotan,air,papan,bahu,semprot});
</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", target.as_uri()])
        data = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        if "galat" in data:
            raise RuntimeError(data["galat"])
        return data


if __name__ == "__main__":
    data = ukur()
    hasil = data["hasil"]
    print(data["papan"])
    if not all(p["awal"] == p["ulang"] and p["awal"] > .9 and p["terhalang"] < .4 for p in data["papan"]):
        raise SystemExit("Periksa keterlihatan papan di belakang angkot.")
    print(data["air"])
    if len(data["air"]) != 5 or not all(u["sesuai"] for u in data["air"]):
        raise SystemExit("Periksa percikan ban dan pemulihan waktu.")
    print(data["semprot"])
    if len(data["semprot"]) != 16 or not all(u["sesuai"] for u in data["semprot"]):
        raise SystemExit("Periksa percikan angkot dan sedan")
    print(data["bahu"])
    if len(data["bahu"]) != 6 or not all(u["sesuai"] for u in data["bahu"]):
        raise SystemExit("Periksa pantulan di tepi jalan")
    for uji in data["sorotan"]:
        print(uji)
    if len(data["sorotan"]) != 20 or not all(u["sesuai"] for u in data["sorotan"]):
        raise SystemExit("Periksa sorot kupe pada angkot dan sedan.")
    for baris in hasil:
        print(baris)
    if len(hasil) != 12 or not all(b["sesuai"] and b["pulih"] and b["sayap"] and b["kiri"] and b["kanan"]
                                  for b in hasil):
        raise SystemExit("Periksa aksesori, kedua lampu rem, lampu sayap dan pemulihan gambar.")
