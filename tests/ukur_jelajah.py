"""Rekam kamera Kejar dari permainan lokal, termasuk belokan dengan input kemudi."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
from zipfile import ZipFile

from uji_browser import baca_dom, cari_browser, folder_uji


def rekam(paket, tujuan):
    tujuan.mkdir()
    with folder_uji("jn-jelajah-") as folder:
        with ZipFile(paket) as arsip:
            for berkas in arsip.namelist():
                if Path(berkas).name == berkas and berkas.endswith((".js", ".css", "index.html")):
                    (folder / berkas).write_bytes(arsip.read(berkas))
        js = folder / "kota.js"
        sumber = js.read_text(encoding="utf8")
        # Kendalikan jam hanya di salinan uji. Tetap gunakan frame, HUD dan WebGL game.
        assert sumber.count("requestAnimationFrame(frame);") == 2
        sumber = sumber.replace("requestAnimationFrame(frame);", "", 1)
        sumber = sumber.replace("requestAnimationFrame(frame);", """
        const hasil={};
        function foto(nama){
          frame(1000);
          const gl=c.getContext("webgl");
          if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL "+nama);
          hasil[nama]=c.toDataURL("image/png").split(",")[1];
        }
        function jalankan(){
          if(c.bahanSiap!==2)return requestAnimationFrame(jalankan);
          // Jam sintetis 100 ms tidak boleh memicu penurunan kualitas adaptif.
          c.dataset.otomatis="tidak";
          waktu=3;
          foto("malam");
          basah=false;langit=2;foto("siang");
          basah=true;langit=0;
          Object.assign(m,{x:-52,z:-55,a:.84,v:8});foto("belok");
          Object.assign(m,{x:102,z:8,a:1.57,v:9});foto("pasar");
          Object.assign(m,{x:97,z:24,a:2.88,v:0});foto("los");
          Object.assign(m,{x:102,z:-47,a:1.97,v:7});foto("angkutan");
          d.awal();waktu=0;lalu=0;frame(1000);
          for(let i=1;i<=65;i++){
            if(m.v<10)tombol.add("KeyW");else tombol.delete("KeyW");
            if(m.x>-59&&m.a<1.46)tombol.add("KeyA");else tombol.delete("KeyA");
            frame(1000+100*i);
            if(m.a>.72&&!hasil.kemudi)hasil.kemudi=c.toDataURL("image/png").split(",")[1];
          }
          if(m.z<=-47||m.a<1.1)throw Error("Belokan gagal");
          document.body.innerHTML="<output>"+JSON.stringify(hasil)+"</output>";
        }
        jalankan();
        """)
        js.write_text(sumber, encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--window-size=880,540",
                        "--dump-dom", "--virtual-time-budget=15000", (folder/"index.html").as_uri()], timeout=180)
        data = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        assert set(data) == {"malam", "siang", "belok", "pasar", "kemudi", "los", "angkutan"}
        assert len(set(data.values())) == len(data)
        for nama, gambar in data.items():
            (tujuan / (nama+".png")).write_bytes(b64decode(gambar))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paket", type=Path)
    parser.add_argument("tujuan", type=Path)
    args = parser.parse_args()
    rekam(args.paket, args.tujuan)
