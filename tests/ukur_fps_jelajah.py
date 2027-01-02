"""Ukur interval frame nyata di salinan ZIP lokal dengan Chrome headless."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

from uji_browser import folder_uji
from uji_sentuh import chrome_lokal, kendali, tunggu


def ukur(paket, lebar, tinggi, detik):
    with folder_uji("jn-fps-") as folder:
        with ZipFile(paket) as arsip:
            for nama in arsip.namelist():
                if Path(nama).name == nama and nama.endswith((".js", ".css", "index.html")):
                    (folder/nama).write_bytes(arsip.read(nama))
        with chrome_lokal(folder, timeout=120) as ws:
            kirim, js = kendali(ws)
            kirim("Emulation.setDeviceMetricsOverride", width=lebar, height=tinggi,
                  deviceScaleFactor=1, mobile=False)
            kirim("Page.navigate", url=(folder/"index.html").as_uri())
            tunggu(lambda: js("""document.getElementById('world')?.bahanSiap===2 &&
                 document.getElementById('world').kampungSiap===true"""), 120)
            js("""
              const canvasUji=document.getElementById('world');
              const gpu=canvasUji.getContext('webgl'),asli=gpu.drawElements.bind(gpu);
              let total=0,bodi=0,jauh=0;
              const jumlah=nama=>atob(KUPE_JELAJAH[nama][1]).length/2;
              const utama=jumlah('bodi'),lod=KUPE_JELAJAH.jauh?jumlah('jauh'):0;
              gpu.drawElements=(tipe,n,format,offset)=>{
                if(tipe===gpu.TRIANGLES){
                  total+=n/3;
                  if(n===utama)bodi++;
                  if(n===lod)jauh++;
                }
                asli(tipe,n,format,offset);
              };
              window.ukurKota=(mode,durasi)=>{
                const c=document.getElementById('world'),gl=c.getContext('webgl');
                if(c.dataset.model!=='g82')throw Error('G82 belum siap');
                Object.assign(c.dataset,{otomatis:mode==='auto'?'ya':'tidak',
                  hemat:['hemat','irit'].includes(mode)?'ya':'tidak',
                  irit:mode==='irit'?'ya':'tidak'});
                window.hasilFPS=null;
                let awal=null,lalu=null,siap=null,putaran=-1;
                const t=[];
                function catat(now){
                  if(awal===null)awal=now;
                  if(now-awal>=4000){
                    if(siap===null){siap=now;total=bodi=jauh=0;}
                    const nomor=Math.floor((now-siap)/6000);
                    if(putaran!==nomor&&now-siap<durasi){
                      putaran=nomor;
                      document.getElementById('pulih').click();
                      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
                    }
                    if(lalu!==null)t.push(now-lalu);
                    lalu=now;
                    if(now-siap>=durasi && t.length>=4){
                      t.sort((a,b)=>a-b);
                      dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
                      window.hasilFPS={mode,ms:now-siap,n:t.length,bodi,jauh,
                        segitigaTerindeks:total/t.length,
                        fps:1000*t.length/(now-siap),p95:t[Math.ceil(.95*t.length)-1],
                        ukuran:[c.width,c.height],hemat:c.dataset.hemat,irit:c.dataset.irit,
                        galat:gl.getError(),putus:gl.isContextLost()};
                      return;
                    }
                  }
                  requestAnimationFrame(catat);
                }
                requestAnimationFrame(catat);
              };
            """)
            for mode in ("penuh", "hemat", "irit", "auto"):
                js(f"ukurKota('{mode}',{detik*1000})")
                hasil = tunggu(lambda: js("window.hasilFPS"), detik+150)
                assert not hasil["galat"] and not hasil["putus"] and hasil["bodi"]+hasil["jauh"]>0, hasil
                print(json.dumps(hasil), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("paket", type=Path)
    p.add_argument("--lebar", type=int, default=880)
    p.add_argument("--tinggi", type=int, default=540)
    p.add_argument("--detik", type=int, default=20)
    a = p.parse_args()
    ukur(a.paket, a.lebar, a.tinggi, a.detik)
