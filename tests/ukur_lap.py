"""Ukur interval frame satu lap AI dengan jam asli Chrome, tanpa mengirim data keluar."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Event, Thread
from urllib.parse import urlsplit

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur(kondisi, kamera, ringan, lebar, tiga_gaya=False, profil=False, *, tanpa_spion=False, genangan=None):
    selesai = Event()
    halaman = (DOCS / "balap.html").read_text(encoding="utf8")
    # Chrome kadang menutup koneksi saat meminta favicon setelah lap selesai.
    halaman = halaman.replace("</head>", '<link rel="icon" href="data:,"></head>')
    skrip = Path(__file__).with_suffix(".js").read_text(encoding="utf8")
    if genangan is not None:
        skrip = "window.ujiGenangan=" + json.dumps(genangan) + ";\n" + skrip
    # Tahan load sampai lap selesai supaya --dump-dom menunggu frame sungguhan.
    tambahan = '<img hidden src="/tunggu"><script>' + skrip + '</script>'
    halaman = halaman.replace("</body>", tambahan + "</body>")
    aset = {"/" + p.name: p for p in DOCS.iterdir()
            if p.suffix in (".css", ".js") and p.name in halaman}
    renderer = None
    if genangan is not None:
        if (kamera not in ("Kejar", "Kabin") or ringan or kondisi != "malam"
                or tanpa_spion or type(genangan) is not bool):
            raise ValueError("Kontrol genangan memerlukan Kejar atau Kabin malam grafis penuh")
        sumber = aset["/sirkuit.js"].read_text(encoding="utf8")
        syarat = 'if(canvas.dataset.pantul!=="tidak"&&basah>.01&&canvas.dataset.ringan!=="ya"&&canvas.dataset.irit!=="ya"){'
        if sumber.count(syarat) != 1:
            raise RuntimeError("Periksa kondisi genangan di sirkuit.js")
        # Tandai hanya jika rekamAir benar-benar dipanggil di salinan browser.
        # Gunakan tombol asli. Jangan mengganti cabang renderer dengan if(false).
        kontrol = "canvas.ujiAir=false;" + syarat + "canvas.ujiAir=true;"
        renderer = sumber.replace(syarat, kontrol).encode()
    if tanpa_spion:
        if kamera != "Kabin" or ringan:
            raise ValueError("Kontrol spion hanya untuk Kabin grafis penuh")
        # Perlakuan hanya pada respons server lokal. Efek hujan, resolusi dan lampu tetap.
        sumber = aset["/sirkuit.js"].read_text(encoding="utf8")
        syarat = 'if(canvas.dataset.ringan!=="ya"&&canvas.clientWidth>=560){'
        if sumber.count(syarat) != 1:
            raise RuntimeError("Periksa kondisi spion di sirkuit.js")
        renderer = sumber.replace(syarat, "if(false){").encode()
    balap = None
    if profil:
        # Pasang pengukur hanya pada respons HTTP lokal, tanpa mengubah game.
        kode = aset["/balap.js"].read_text(encoding="utf8")
        tanda = "  function frame(now){"
        # Animasi Garasi juga memanggil gambarHujan, tetapi tidak termasuk dalam lap.
        panggil = 'gambarHujan($("rain"),visual,'
        if kode.count(tanda) != 1 or kode.count(panggil) != 1:
            raise RuntimeError("Periksa titik pemasangan profil di balap.js")
        kode = kode.replace(panggil, 'hujanProfil($("rain"),visual,')
        alat = Path(__file__).with_name("profil_lap.js").read_text(encoding="utf8")
        balap = kode.replace(tanda, alat + "\n  function frameAsli(now){").encode()

    class Uji(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            nama = urlsplit(self.path).path
            if nama == "/":
                isi, tipe = halaman.encode(), "text/html"
            elif nama == "/balap.js" and balap is not None:
                isi, tipe = balap, "text/javascript"
            elif nama == "/sirkuit.js" and renderer is not None:
                isi, tipe = renderer, "text/javascript"
            elif nama in aset:
                isi = aset[nama].read_bytes()
                tipe = "text/css" if nama.endswith(".css") else "text/javascript"
            elif nama in ("/tunggu", "/selesai"):
                if nama == "/selesai":
                    selesai.set()
                else:
                    selesai.wait(180)
                self.send_response(204)
                self.end_headers()
                return
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", tipe + "; charset=utf-8")
            self.send_header("Content-Length", str(len(isi)))
            self.end_headers()
            self.wfile.write(isi)

    with folder_uji("jn-lap-") as folder, ThreadingHTTPServer(("127.0.0.1", 0), Uji) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        skenario = "tiga-gaya" if tiga_gaya else "cakrawala"
        url = (f"http://127.0.0.1:{server.server_port}/?kondisi={kondisi}&kamera={kamera}"
               f"&ringan={int(ringan)}#{skenario}")
        try:
            dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                            "--disable-sync", "--disable-background-networking",
                            f"--window-size={lebar},870", "--user-data-dir=" + str(folder / "profil"),
                            "--dump-dom", url], timeout=200)
        finally:
            selesai.set()
            server.shutdown()
            thread.join()
    data = dom.partition('<output id="hasilUkur">')[2].partition("</output>")[0]
    if not data:
        raise RuntimeError("Lap belum selesai atau browser tidak merender")
    hasil = json.loads(data)
    if "galat" in hasil:
        raise RuntimeError(hasil["galat"])
    if profil and not hasil.get("profil"):
        raise RuntimeError("Profil waktu tidak tersedia")
    return hasil


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kondisi", choices=["senja", "malam", "siang"], default="senja")
    parser.add_argument("--kamera", choices=["Kejar", "Atas", "Sirkuit", "Kabin", "Drone"], default="Kejar")
    parser.add_argument("--ringan", action="store_true")
    parser.add_argument("--tiga-gaya", action="store_true", help="Gunakan profil lalu lintas campuran")
    parser.add_argument("--profil", action="store_true", help="Ukur waktu fungsi di dalam callback frame")
    parser.add_argument("--lebar", type=int, default=1100)
    parser.add_argument("--simpan", type=Path)
    args = parser.parse_args()
    hasil = ukur(args.kondisi, args.kamera, args.ringan, args.lebar, args.tiga_gaya, args.profil)
    print(hasil)
    if args.simpan:
        args.simpan.write_text(json.dumps(hasil, indent=2, ensure_ascii=False), encoding="utf8")
