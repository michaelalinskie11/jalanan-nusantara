"""Uji interaksi offline di Chrome/Edge dalam profil sementara, di luar pytest."""
import argparse
from contextlib import contextmanager
import time
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

DOCS = Path(__file__).resolve().parents[1] / "docs"


def cari_browser():
    for nama in ("google-chrome", "chromium", "chrome", "msedge"):
        if path := shutil.which(nama):
            return Path(path)
    for root in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
        if root not in os.environ:
            continue
        for aplikasi in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"):
            path = Path(os.environ[root]) / aplikasi
            if path.is_file():
                return path
    raise FileNotFoundError("Masukkan lokasi browser lewat --browser.")


@contextmanager
def folder_uji(prefix):
    tmp = tempfile.TemporaryDirectory(prefix=prefix)
    try:
        yield Path(tmp.name)
    finally:
        # Proses GPU dapat memegang cache sesaat setelah Chrome keluar.
        for i in range(9):
            try:
                tmp.cleanup()
                break
            except PermissionError:
                if i == 8:
                    print("Profil sementara masih terkunci:", tmp.name)
                else:
                    time.sleep(min(2, .1 * 2 ** i))


def baca_dom(args, timeout=120):
    # Proses pendamping Chrome kadang mewarisi pipe dan menunda EOF di Windows.
    # Berkas sementara bisa dibaca segera sesudah proses browser utama selesai.
    with tempfile.TemporaryFile() as keluaran, tempfile.TemporaryFile() as galat:
        proses = subprocess.run(args, stdout=keluaran, stderr=galat, timeout=timeout,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        keluaran.seek(0)
        galat.seek(0)
        if proses.returncode:
            raise RuntimeError(galat.read().decode("utf8", errors="replace")[-500:])
        return keluaran.read().decode("utf8", errors="replace")


def cek_sampul(browser, folder):
    sumber = (DOCS / "index.html").read_text(encoding="utf8")
    for nama in ("jalan-pasar.webp", "pilih-halte.webp", "pilih-jelajah.webp", "pilih-rem.webp",
                 "pendopo-senja.webp", "pendopo-malam.webp", "etalase-malam.webp", "garasi-fajar.webp"):
        shutil.copyfile(DOCS / nama, folder / nama)
    target = folder / "sampul.html"
    target.write_text(sumber.split("</header>", 1)[0] + """</header></main>
        <output></output><script>
        const uji=document.querySelector("output"),foto=document.getElementById("fotoGarasi");
        const cek=()=>{
          const tujuan=[...document.querySelectorAll(".perjalanan a")];
          if(tujuan.length!==3||tujuan.some((a,i)=>a.hash!==["#sehari","#angkot","#latihan-rem"][i]||
            a.querySelector("img").naturalWidth!==560))throw Error("Pilihan perjalanan");
          if(!foto.naturalWidth||!foto.naturalHeight||!document.querySelector('a[href="balap.html#lintas-hujan"]'))
            throw Error("Sampul belum siap");
          const aktif=document.querySelectorAll('[data-lokasi][aria-pressed="true"]');
          if(aktif.length!==1||!document.getElementById("bukaGarasi").href.endsWith(aktif[0].dataset.lokasi==="main"?"kota.html":"#"+aktif[0].dataset.lokasi))
            throw Error("Lokasi Garasi");
        };
        window.addEventListener("load",()=>{
          cek();
          const antre=[["fajar","garasi-fajar"],["pendopo","pendopo-senja"],["pendopo-malam","pendopo-malam"],["etalase","etalase-malam"],["main","jalan-pasar"]];
          const pilih=()=>{
            if(!antre.length){uji.textContent="SAMPUL OK";return;}
            const [lokasi,berkas]=antre.shift();
            foto.onload=()=>{
              cek();
              if(!foto.src.endsWith(berkas+".webp"))throw Error("Foto salah");
              pilih();
            };
            document.querySelector('[data-lokasi="'+lokasi+'"]').click();
          };
          pilih();
        });
        </script></body></html>""", encoding="utf8")
    dom = baca_dom([str(browser), "--headless=new", "--disable-background-networking",
                    "--disable-sync", "--no-first-run", "--virtual-time-budget=3000",
                    "--user-data-dir=" + str(folder / "profil"), "--dump-dom", target.as_uri()])
    if "<output>SAMPUL OK</output>" not in dom:
        raise RuntimeError("Tautan atau foto Garasi tidak sesuai")
    print("Portofolio OK pasar malam, empat foto Garasi dan tiga perjalanan")


def cek_perbandingan(browser, folder):
    # Ambil komponen asli tanpa memuat gambar lain dari jaringan.
    sumber = (DOCS / "index.html").read_text(encoding="utf8")
    bagian = "".join(sumber.split(f'<section id="{nama}">', 1)[1].split("</section>", 1)[0]
                     for nama in ("kupe", "malam", "cakrawala"))
    gaya = sumber.split("<style>", 1)[1].split("</style>", 1)[0]
    for nama in ("sebelum", "siang", "senja"):
        gambar = "cakrawala-" + nama + ".png"
        shutil.copyfile(DOCS / gambar, folder / gambar)
    for gambar in DOCS.glob("kupe-*.png"):
        shutil.copyfile(gambar, folder / gambar.name)
    for gambar in ("etalase-tanpa-pantulan.webp", "etalase-malam.webp"):
        shutil.copyfile(DOCS / gambar, folder / gambar)
    target = folder / "banding.html"
    target.write_text('<!doctype html><meta charset="utf-8"><style>' + gaya + '</style>' + bagian + """
        <script>
        const hasil=document.createElement("output");
        document.body.prepend(hasil);
        const kap=document.getElementById("geserKupe"),waktu=document.getElementById("waktuKupe");
        kap.value=61;kap.dispatchEvent(new Event("input"));
        for(const saat of ["siang","senja","malam"]){
          waktu.value=saat;waktu.dispatchEvent(new Event("change"));
          for(const [id,versi] of [["kupeBaru","kini"],["kupeLama","awal"]]){
            const img=document.getElementById(id);
            if(!img.src.endsWith("kupe-"+versi+"-"+saat+".png"))throw Error(id);
            document.body.append(img.cloneNode());
          }
        }
        const tuas=document.getElementById("geserKota");
        const malam=document.getElementById("geserHujan");
        malam.value=23;malam.dispatchEvent(new Event("input"));
        tuas.value=77;tuas.dispatchEvent(new Event("input"));
        const mode=document.getElementById("soreKota");
        const foto=document.getElementById("versiKota");
        const siang=new Image();
        siang.src=foto.src;
        document.body.append(siang);
        mode.click();
        window.addEventListener("load",()=>{
          if(kap.parentElement.style.getPropertyValue("--batas")==="61%"&&
             [...document.images].every(p=>p.src.includes("/kupe-")?
              p.naturalWidth===971&&p.naturalHeight===522:p.src.includes("/etalase-")?
              p.naturalWidth===1171&&p.naturalHeight===631:p.naturalWidth===900&&p.naturalHeight===530)&&
             malam.parentElement.style.getPropertyValue("--batas")==="23%"&&
             document.querySelector('a[href="balap.html#garasi-malam"]')&&
             document.querySelector('a[href="balap.html#kabin-malam"]')&&
             foto.src.endsWith("cakrawala-senja.png")&&siang.src.endsWith("cakrawala-siang.png")&&
             tuas.parentElement.style.getPropertyValue("--batas")==="77%")
            hasil.textContent="BANDING OK";
        });
        </script>""", encoding="utf8")
    dom = baca_dom([str(browser), "--headless=new", "--disable-background-networking",
                    "--disable-sync", "--no-first-run", "--no-default-browser-check",
                    "--user-data-dir=" + str(folder / "profil"), "--dump-dom", target.as_uri()])
    if "<output>BANDING OK</output>" not in dom:
        raise RuntimeError("Perbandingan visual Cakrawala gagal")
    print("Portofolio OK perbandingan malam hujan dan senja")


def jalankan(browser, folder, nama, ukuran, hash_url=""):
    # Sisipkan langkah uji hanya di salinan sementara. Seluruh aset tetap lokal.
    skrip = Path(__file__).with_name("uji_browser.js").read_text(encoding="utf8")
    html = (DOCS / (nama+".html")).read_text(encoding="utf8")
    salinan = folder / ("cek-"+nama+".html")
    salinan.write_text(html.replace("</body>", "<script>"+skrip+"</script></body>"), encoding="utf8")
    if int(ukuran.split(",")[0]) < 500:
        # Chrome desktop dapat membatasi lebar minimum jendelanya di atas 390 px.
        lebar, tinggi = map(int, ukuran.split(","))
        bingkai = folder / "cek-ponsel.html"
        bingkai.write_text(
            '<output id="hasil-uji"></output><script>onmessage=e=>{'
            'if(e.source===frames[0])document.querySelector("output").textContent=e.data'
            '}</script>'
            f'<iframe width="{lebar}" height="{tinggi}" src="{salinan.name}{hash_url}"></iframe>',
            encoding="utf8")
        salinan = bingkai
        hash_url = ""
    dom = baca_dom([
        str(browser), "--headless=new", "--disable-background-networking", "--disable-sync",
        "--no-first-run", "--no-default-browser-check", "--user-data-dir="+str(folder/"profil"),
        *(["--disable-webgl"] if hash_url == "#tanpa-webgl" else []),
        "--window-size="+ukuran, "--dump-dom", salinan.as_uri()+hash_url,
    ])
    baris = dom.partition('<output id="hasil-uji">')[2].partition("</output>")[0]
    if not baris.startswith("OK "):
        raise RuntimeError(f"{nama} {ukuran} {baris or 'Tidak ada hasil uji'}")
    print(nama, ukuran, baris)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", type=Path)
    parser.add_argument("--paket", type=Path, help="Periksa ZIP hasil tools/rilis_web.py")
    args = parser.parse_args()
    browser = args.browser or cari_browser()
    with folder_uji("jn-uji-") as folder:
        if args.paket:
            with ZipFile(args.paket) as arsip:
                for nama in arsip.namelist():
                    if Path(nama).name != nama or "/" in nama or chr(92) in nama or ":" in nama:
                        raise ValueError("Nama aset tidak valid")
                    (folder / nama).write_bytes(arsip.read(nama))
            DOCS = folder
            utama = "balap"
        else:
            for p in DOCS.iterdir():
                if p.suffix in (".js", ".css"):
                    shutil.copyfile(p, folder/p.name)
            utama = "balap"
            cek_sampul(browser, folder)
            cek_perbandingan(browser, folder)
        jalankan(browser, folder, utama, "1100,870", "#cakrawala")
        jalankan(browser, folder, utama, "390,844", "#lampu")
        jalankan(browser, folder, utama, "1100,870", "#lampu")
        jalankan(browser, folder, utama, "390,844", "#angkot")
        jalankan(browser, folder, utama, "1100,870", "#angkot")
        jalankan(browser, folder, utama, "320,640", "#halte")
        jalankan(browser, folder, utama, "390,844", "#halte")
        jalankan(browser, folder, utama, "1100,870", "#halte")
        jalankan(browser, folder, utama, "390,844", "#jarak")
        jalankan(browser, folder, utama, "1100,870", "#jarak")
        jalankan(browser, folder, utama, "390,844", "#menyalip")
        jalankan(browser, folder, utama, "1100,870", "#menyalip")
        jalankan(browser, folder, utama, "1100,870", "#tiga-gaya")
        jalankan(browser, folder, utama, "1100,870", "#garasi")
        jalankan(browser, folder, utama, "390,844", "#garasi")
        jalankan(browser, folder, utama, "1100,870", "?cat=lasem#metalik")
        jalankan(browser, folder, utama, "390,844", "#angkringan")
        jalankan(browser, folder, utama, "390,844", "#pendopo")
        jalankan(browser, folder, utama, "390,844", "?cat=giok#jelajah")
        jalankan(browser, folder, utama, "1100,870", "#jelajah")
        jalankan(browser, folder, utama, "390,844", "#konsisten")
        jalankan(browser, folder, utama, "1100,870", "#konsisten")
        jalankan(browser, folder, utama, "390,844", "#sehari")
        jalankan(browser, folder, utama, "1100,870", "#sehari")
        jalankan(browser, folder, utama, "390,844", "#latihan-rem")
        jalankan(browser, folder, utama, "1100,870", "#latihan-rem")
        jalankan(browser, folder, utama, "1100,870", "#angkringan")
        jalankan(browser, folder, utama, "1100,870", "#pendopo")
        jalankan(browser, folder, utama, "320,640", "#pendopo-malam")
        jalankan(browser, folder, utama, "320,640", "#ruko")
        jalankan(browser, folder, utama, "1100,870", "#ruko")
        jalankan(browser, folder, utama, "320,640", "#etalase")
        jalankan(browser, folder, utama, "1100,870", "#etalase")
        jalankan(browser, folder, utama, "390,844", "#main")
        jalankan(browser, folder, utama, "1100,870", "#main")
        jalankan(browser, folder, utama, "390,844", "#lintas-hujan")
        jalankan(browser, folder, utama, "1100,870", "#lintas-hujan")
        jalankan(browser, folder, utama, "320,640", "#tiang")
        jalankan(browser, folder, utama, "1100,870", "#tiang")
        jalankan(browser, folder, utama, "390,844", "#fajar")
        jalankan(browser, folder, utama, "1100,870", "#fajar")
        jalankan(browser, folder, utama, "320,640", "#kuliner")
        jalankan(browser, folder, utama, "1100,870", "#kuliner")
        jalankan(browser, folder, utama, "1100,870", "#garasi-malam")
        jalankan(browser, folder, utama, "390,844", "#kabin-malam")
        jalankan(browser, folder, utama, "1100,870", "#lalu-lintas")
        jalankan(browser, folder, utama, "390,844", "#lalu-lintas")
        jalankan(browser, folder, utama, "390,844", "#dua-keputusan")
        jalankan(browser, folder, utama, "1100,870", "#dua-pengereman")
        jalankan(browser, folder, utama, "650,780")
        jalankan(browser, folder, utama, "1050,800", "#sensor-grip")
        jalankan(browser, folder, utama, "390,844", "#sensor-grip")
        jalankan(browser, folder, utama, "390,844", "#hujan-reda")
        jalankan(browser, folder, "motor", "1024,830")
        jalankan(browser, folder, "motor", "390,844", "#filter")
        jalankan(browser, folder, "evolusi", "1024,830")
        for halaman in (utama, "motor", "evolusi"):
            jalankan(browser, folder, halaman, "650,780", "#tanpa-webgl")
