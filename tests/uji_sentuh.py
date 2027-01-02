"""Uji multitouch di Chrome lokal terisolasi. Memerlukan websocket-client."""
import argparse
from contextlib import closing, contextmanager
import itertools
import json
from pathlib import Path
import shutil
import subprocess
import time
from urllib.request import urlopen
from zipfile import ZipFile

import websocket

from uji_browser import DOCS, cari_browser, folder_uji


def tunggu(fn, detik=30):
    akhir = time.monotonic() + detik
    while time.monotonic() < akhir:
        nilai = fn()
        if nilai:
            return nilai
        time.sleep(.1)
    raise TimeoutError("Chrome belum siap")


def foto_garasi(kirim, js, url, folder):
    """Ekspor dari tombol PNG dengan gerak dikurangi agar foto dapat dibandingkan."""
    from base64 import b64decode
    folder.mkdir(parents=True, exist_ok=False)
    kirim("Emulation.setDeviceMetricsOverride", width=1200, height=920,
          deviceScaleFactor=1, mobile=False)
    kirim("Emulation.setEmulatedMedia", features=[
        dict(name="prefers-reduced-motion", value="reduce")])
    kirim("Page.navigate", url=url+"#garasi")
    tunggu(lambda: js("document.readyState==='complete' && document.getElementById('world')?.bahanSiap===2"))
    js("""window.potret=()=>{
        let hasil;
        const asli=HTMLAnchorElement.prototype.click;
        try{
            HTMLAnchorElement.prototype.click=function(){hasil=[this.download,this.href]};
            document.getElementById('garageSave').click();
            return hasil;
        }finally{HTMLAnchorElement.prototype.click=asli}
    }""")
    def klik(tombol):
        js(f"document.getElementById('{tombol}').click()")

    gambar = set()
    for kamera, tombol in (("eksterior","garageOutside"), ("kabin","garageCabin")):
        klik(tombol)
        for cahaya in ("senja","malam","siang"):
            for cuaca in ("kering","hujan"):
                nama, data = js("potret()")
                galat = js("document.getElementById('world').getContext('webgl').getError()")
                if galat:
                    raise RuntimeError(f"Galat WebGL {galat} saat menyimpan {nama}")
                if not nama.startswith("cakrawala-"+cahaya+"-") or not nama.endswith("-"+cuaca+".png"):
                    raise RuntimeError(f"Pilihan waktu atau cuaca salah di {nama}")
                if not data.startswith("data:image/png;base64,"):
                    raise RuntimeError("Ekspor PNG tidak tersedia")
                png = b64decode(data.split(",",1)[1], validate=True)
                if png in gambar or not png.startswith(b"\x89PNG\r\n\x1a\n"):
                    raise RuntimeError(f"PNG duplikat atau rusak di {nama}")
                gambar.add(png)
                (folder/f"{kamera}-{cahaya}-{cuaca}.png").write_bytes(png)
                klik("garageRain")
            klik("garageLight")
    if not js("document.getElementById('clock').textContent==='0,0 s' && document.getElementById('dry').getAttribute('aria-pressed')==='true'"):
        raise RuntimeError("Pratinjau mengubah waktu atau kondisi balap")
    shutil.copyfile(Path(__file__).with_name("galeri_garasi.html"), folder/"index.html")
    kirim("Page.navigate", url=(folder/"index.html").resolve().as_uri())
    tunggu(lambda: js("document.readyState==='complete' && !!document.querySelector('#kering')"))
    for i, kamera in enumerate(("eksterior", "kabin")):
        for j, cahaya in enumerate(("siang", "senja", "malam")):
            js(f"document.querySelectorAll('button')[{i}].click();document.querySelectorAll('button')[{j+2}].click()")
            tunggu(lambda: js("""Array.from(document.images).every((im,i)=>
                im.complete && im.naturalWidth>0 && im.src===document.links[i].href)"""))
            if not js(f"document.images[1].src.endsWith('{kamera}-{cahaya}-hujan.png')"):
                raise RuntimeError("Tombol galeri menampilkan foto yang keliru")
    if not js("""(()=>{
        const s=document.querySelector('input');
        s.value=27;s.dispatchEvent(new Event('input'));
        return document.querySelector('figure').style.getPropertyValue('--batas')==='27%';
    })()"""):
        raise RuntimeError("Penggeser perbandingan tidak bergerak")
    print(len(gambar), "foto Garasi di", folder, flush=True)


def foto_sampul(kirim, js, url, folder, semua):
    """Rekam lokasi Garasi untuk sampul web memakai kanvas game."""
    from base64 import b64decode
    folder.mkdir(parents=True, exist_ok=False)
    kirim("Emulation.setDeviceMetricsOverride", width=1100, height=810,
          deviceScaleFactor=1, mobile=False)
    kirim("Emulation.setEmulatedMedia", features=[
        dict(name="prefers-reduced-motion", value="reduce")])
    lokasi = [("senja", "pendopo", "garageHall"), ("malam", "pendopo-malam", "garageHall")]
    if semua:
        lokasi.append(("malam", "etalase", "garageShop"))
        lokasi.append(("fajar", "fajar", "garageDawn"))
    for saat, fragmen, tombol in lokasi:
        # Kueri berbeda memaksa navigasi penuh agar pintasan dibaca saat inisialisasi.
        kirim("Page.navigate", url=f"{url}?foto={fragmen}#{fragmen}")
        tunggu(lambda: js(f"""location.search==='?foto={fragmen}' &&
          document.readyState==='complete' && document.getElementById('world')?.bahanSiap===2 &&
          document.getElementById('{tombol}')?.getAttribute('aria-pressed')==='true'"""))
        for pantul in ([True, False] if fragmen == "etalase" else [True]):
            if not pantul:
                js("""document.querySelector('[data-efek="pantul"]').click()""")
            if fragmen == "etalase" and js("!!document.getElementById('world').ukuranPantulan") != pantul:
                raise RuntimeError("Periksa pantulan Garasi")
            nama, data = js("""(()=>{
              const link=HTMLAnchorElement.prototype, canvas=HTMLCanvasElement.prototype;
              const klik=link.click, ekspor=canvas.toDataURL;
              let hasil;
              try{
                link.click=function(){hasil=[this.download,this.href];};
                canvas.toDataURL=function(){return ekspor.call(this,"image/webp",.95);};
                document.getElementById("garageSave").click();
                return hasil;
              }finally{link.click=klik;canvas.toDataURL=ekspor;}
            })()""")
            cuaca = "hujan" if saat == "malam" else "kering"
            tempat = "garasi" if saat == "fajar" else fragmen.split("-")[0]
            if not (nama.startswith("cakrawala-"+saat+"-") and tempat+"-" in nama
                    and nama.endswith("-"+cuaca+".png") and data.startswith("data:image/webp;base64,")):
                raise RuntimeError(f"Periksa suasana foto {nama}")
            berkas = folder / (f"{tempat}-{saat}.webp" if pantul else "etalase-tanpa-pantulan.webp")
            berkas.write_bytes(b64decode(data.split(",", 1)[1], validate=True))
            print(berkas, flush=True)


@contextmanager
def chrome_lokal(folder, timeout=30):
    profil = folder / "profil"
    proses = subprocess.Popen([str(cari_browser()), "--headless=new", "--no-first-run",
        "--disable-sync", "--disable-background-networking", "--remote-debugging-port=0",
        "--user-data-dir="+str(profil), "about:blank"], stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    try:
        port = profil / "DevToolsActivePort"
        tunggu(port.exists)
        alamat = "http://127.0.0.1:" + str(int(port.read_text().splitlines()[0]))
        with urlopen(alamat+"/json/list", timeout=10) as response:
            tab = next(t for t in json.load(response) if t["type"] == "page" and t["url"] == "about:blank")
        with closing(websocket.create_connection(tab["webSocketDebuggerUrl"], timeout=timeout,
                                                 suppress_origin=True)) as ws:
            try:
                yield ws
            finally:
                ws.send(json.dumps({"id": 0, "method": "Browser.close"}))
    finally:
        try:
            # Chrome masih bisa menulis cache GPU sesudah Browser.close.
            proses.wait(45)
        except subprocess.TimeoutExpired:
            proses.terminate()
            proses.wait(30)


def kendali(ws):
    nomor = itertools.count(1)

    def kirim(method, **params):
        idx = next(nomor)
        ws.send(json.dumps(dict(id=idx, method=method, params=params)))
        while True:
            balasan = json.loads(ws.recv())
            if balasan.get("id") == idx:
                if "error" in balasan:
                    raise RuntimeError(balasan["error"])
                return balasan["result"]

    def js(kode):
        out = kirim("Runtime.evaluate", expression=kode, returnByValue=True)
        if "exceptionDetails" in out:
            raise RuntimeError(out["exceptionDetails"]["exception"]["description"])
        return out["result"].get("value")

    return kirim, js


def periksa(ws, url, foto=None, pendopo=None, sampul=None):
    kirim, js = kendali(ws)
    if foto:
        return foto_garasi(kirim, js, url, foto)
    if pendopo or sampul:
        return foto_sampul(kirim, js, url, pendopo or sampul, bool(sampul))

    def sentuh(jenis, *titik):
        kirim("Input.dispatchTouchEvent", type="touch"+jenis, touchPoints=list(titik))

    def tombol(nama, idx):
        x, y, w, h, bisa = js(f"""(()=>{{
            const b=document.querySelector('[data-key="{nama}"]');
            const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
            return [x,y,r.width,r.height,b.contains(document.elementFromPoint(x,y))];
        }})()""")
        if not bisa or min(w,h)<44 or y+h/2>js("innerHeight"):
            raise RuntimeError(f"Tombol {nama} tertutup atau terlalu kecil di {x}, {y} ({w} × {h})")
        return dict(id=idx, x=x, y=y), (round(w), round(h))

    def aktif(*nama):
        ada = js("Array.from(document.querySelectorAll('.keys button.pressed'),b=>b.dataset.key)")
        if sorted(ada) != sorted(nama):
            raise RuntimeError(f"Tombol aktif {ada}, diharapkan {nama}")

    kirim("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5)
    for lebar, tinggi in [(320, 640), (640, 320), (390, 844), (844, 390), (360, 740), (740, 360)]:
        kirim("Emulation.setDeviceMetricsOverride", width=lebar, height=tinggi,
              deviceScaleFactor=1, mobile=True)
        kirim("Page.navigate", url=url+f"?uji={lebar}")
        tunggu(lambda: js(f"location.search==='?uji={lebar}' && document.readyState==='complete' && !!document.querySelector('#start')?.onclick"))
        js("""document.getElementById("garageOpen").click();
            document.querySelector(".console").scrollIntoView({block:"start",behavior:"instant"})""")
        titik, sudut, bawah = js("""(()=>{
            const r=document.getElementById('world').getBoundingClientRect();
            return [{x:r.x+r.width/2,y:r.y+r.height/2,id:7},
                document.getElementById('garageAngle').value,
                document.getElementById('garageGo').getBoundingClientRect().bottom];
        })()""")
        if not 0 < bawah <= tinggi:
            raise RuntimeError(f"Tombol Balap Garasi tidak terlihat pada {lebar} × {tinggi}")
        sentuh("Start", titik)
        sentuh("Move", dict(titik, x=titik["x"]+60))
        sentuh("End")
        if js("document.getElementById('garageAngle').value") == sudut:
            raise RuntimeError("Geser Garasi tidak mengubah kamera")
        js("document.getElementById('garageCabin').click();document.getElementById('garageRain').click()")
        if not js("""(()=>{
            const layar=document.getElementById('world').getBoundingClientRect();
            const panel=document.querySelector('.garageFoot').getBoundingClientRect();
            return panel.bottom<=innerHeight && panel.right<=innerWidth &&
                (panel.top>=layar.bottom-6 || panel.left>=layar.right);
        })()"""):
            raise RuntimeError(f"Panel menutupi kabin atau terpotong pada {lebar} × {tinggi}")
        sentuh("Start", titik)
        sentuh("Move", dict(titik, x=titik["x"]-60))
        sentuh("End")
        if js("document.getElementById('garageAngle').value") == "0":
            raise RuntimeError("Geser kabin tidak mengubah pandangan")
        js("""document.getElementById("garageClose").click();
            document.getElementById("manual").click();document.getElementById("start").click();
            document.querySelector(".console").scrollIntoView({block:"start",behavior:"instant"})""")
        gas, ukuran = tombol("gas", 1)
        kiri, _ = tombol("left", 2)
        kanan, _ = tombol("right", 3)
        rem, _ = tombol("brake", 4)
        sentuh("Start", gas)
        sentuh("Start", gas, kiri)
        aktif("gas", "left")
        sentuh("Move", gas, dict(kiri, y=40))
        aktif("gas", "left")
        sentuh("End", dict(kiri, y=40))
        aktif("gas")
        sentuh("Cancel")
        aktif()
        sentuh("Start", kanan, rem)
        aktif("right", "brake")
        js("document.getElementById('pause').click()")
        aktif()
        sentuh("End")
        print(lebar, tinggi, "tombol gas", ukuran, "OK Garasi, multitouch, lepas, batal, jeda", flush=True)

    for lebar, tinggi in [(320,640),(640,320),(844,390)]:
        kirim("Emulation.setDeviceMetricsOverride", width=lebar, height=tinggi,
              deviceScaleFactor=1, mobile=True)
        kirim("Page.navigate", url=url+f"?panel={lebar}#dua-keputusan")
        tunggu(lambda: js(f"location.search==='?panel={lebar}' && document.getElementById('world')?.bahanSiap===2"))
        titik = js("""(()=>{
          const $=id=>document.getElementById(id);
          let frame,now=performance.now();
          window.requestAnimationFrame=f=>{frame=f;return 1};
          window.cancelAnimationFrame=()=>frame=null;
          $("start").click();
          for(let n=0;n<250&&frame;n++)frame(now+=201);
          $("moments").lastElementChild.click();$("decisionDash").click();
          document.querySelector(".console").scrollIntoView({block:"start",behavior:"instant"});
          const layar=$("world").getBoundingClientRect(),waktu=$("photoTime").getBoundingClientRect();
          if(waktu.bottom>innerHeight||waktu.right>innerWidth||document.documentElement.scrollWidth>innerWidth+1||
             (innerWidth>innerHeight?layar.right>waktu.left:layar.bottom>waktu.top))return null;
          return {x:layar.left+layar.width/2,y:layar.top+layar.height/2,id:1};
        })()""")
        if not titik:
            raise RuntimeError(f"Kontrol replay terpotong atau menutupi kamera di {lebar} × {tinggi}")
        sentuh("Start", titik)
        sentuh("Move", dict(titik,x=titik["x"]+60))
        sentuh("End")
        if js("document.getElementById('dashAngle').value")== "37":
            raise RuntimeError("Geser foto kabin tidak mengubah sudut")
        js("document.getElementById('photoMode').click()")
        if not js("document.querySelector('.transport').offsetHeight>0"):
            raise RuntimeError("Kontrol balap tidak kembali")
        print(lebar, tinggi, "OK waktu dan sudut foto kabin", flush=True)

    motor = url.rsplit("/", 1)[0]+"/motor.html"
    for lebar, tinggi in [(320, 640), (390, 844), (844, 390)]:
        kirim("Emulation.setDeviceMetricsOverride", width=lebar, height=tinggi,
              deviceScaleFactor=1, mobile=True)
        kirim("Page.navigate", url=motor+f"?foto={lebar}#regresi")
        tunggu(lambda: js(f"location.search==='?foto={lebar}' && document.readyState==='complete' && !!document.querySelector('#photo')?.onclick"))
        titik = js("""(()=>{
            document.getElementById('photo').click();
            const r=document.getElementById('world').getBoundingClientRect();
            return {id:1,x:r.left+r.width/2,y:r.top+Math.min(r.height/2,150)};
        })()""")
        if not js("document.documentElement.scrollWidth<=innerWidth && !document.getElementById('studio').hidden"):
            raise RuntimeError(f"Periksa lebar mode foto di {lebar} × {tinggi}")
        for akhir in ("Cancel", "End"):
            awal = js("document.getElementById('orbit').value")
            sentuh("Start", titik)
            sentuh("Move", dict(titik, x=titik["x"]+65, y=titik["y"]-25))
            sentuh(akhir)
            if js("document.getElementById('orbit').value") == awal:
                raise RuntimeError("Kamera motor tidak mengikuti sentuhan")
        js("document.getElementById('leaveStudio').click()")
        if not js("document.getElementById('studio').hidden && document.getElementById('filteredGuard').getAttribute('aria-pressed')==='true'"):
            raise RuntimeError("Replay motor tidak pulih")
        print(lebar, tinggi, "OK kamera motor, batal, geser dan kembali", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--paket", type=Path, help="ZIP hasil tools/rilis_web.py")
    potret = parser.add_mutually_exclusive_group()
    potret.add_argument("--foto", type=Path, help="Ekspor perbandingan Garasi ke folder baru sebagai pengganti uji sentuh")
    potret.add_argument("--pendopo", type=Path, help="Ekspor dua sampul WebP ke folder baru sebagai pengganti uji sentuh")
    potret.add_argument("--sampul", type=Path, help="Ekspor sampul pendopo, etalase dan fajar ke folder baru")
    args = parser.parse_args()
    with folder_uji("jn-sentuh-") as folder:
        utama = "balap.html"
        if args.paket:
            with ZipFile(args.paket) as arsip:
                for nama in arsip.namelist():
                    if Path(nama).name != nama or any(k in nama for k in "/\\:"):
                        raise ValueError("Nama aset tidak valid")
                    if nama in (utama, "motor.html") or nama.endswith((".js", ".css")):
                        (folder / nama).write_bytes(arsip.read(nama))
        else:
            for p in DOCS.iterdir():
                if p.suffix in (".js", ".css") or p.name in (utama, "motor.html"):
                    shutil.copyfile(p, folder/p.name)
        with chrome_lokal(folder) as ws:
            periksa(ws, (folder/utama).as_uri(), args.foto, args.pendopo, args.sampul)
