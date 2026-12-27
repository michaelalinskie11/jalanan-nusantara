"""Jalankan Tantang AI dengan pelatih Ollama di komputer ini."""
import argparse
import http.client
import json
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

import pelatih

DOCS = Path(__file__).resolve().parents[2] / "docs"
ALAMAT = ("127.0.0.1", 8765)
HOST = "%s:%d" % ALAMAT
HOST_LOKAL = {HOST, f"localhost:{ALAMAT[1]}"}
SIBUK = Lock()


def saran(fakta):
    daftar = pelatih.ollama_models() or []
    model = pelatih.pick_model(None, [m for m in daftar if m in pelatih.PREFERRED])
    if not model:
        raise ValueError("Model lokal belum tersedia")
    latihan = [
        "Ulangi kondisi yang sama di mode Kopilot. Ambil alih setir saja dan biarkan AI mengatur pedal.",
        "Aktifkan Sensor. Ulangi tikungan dengan laju masuk lebih rendah dan bandingkan jarak ke tepi jalan.",
        "Pilih Lalu lintas dan Bandingkan saat hujan. Setelah kontak, tekan Uji dengan bantuan untuk membandingkan hasil.",
        "Saat mendekati polisi tidur, pantau jarak dan mulai mengerem sebelum mencapai batas 40 km/j.",
        "Coba Manual. Tahan gas saat start sampai mobil melaju, lalu lepaskan sebelum tikungan pertama.",
        "Tonton lap dengan kamera Atas dan perhatikan posisi mobil sebelum pengereman terkuat.",
    ]
    if fakta.startswith("Jaga jarak · "):
        latihan = [
            "Ulangi Jaga jarak di Kopilot. Ikuti angkot pertama dan amati penghitung saat masuk pita hijau 12–25 m.",
            "Buka grafik jarak dan geser ke awal. Amati kapan angkot pertama terlihat di kamera Kejar.",
        ]
        if "Terlama " in fakta:
            latihan[1] = "Pilih Tinjau durasi terlama lalu mundurkan grafik jarak satu detik. Amati perubahan jarak ke angkot."
        if "Terlalu dekat pada " in fakta:
            latihan.append("Pilih Tinjau momen. Ulangi di Kopilot dan coba tekan Rem sebentar sebelum jarak turun ke 12 m. Lepaskan untuk mengembalikan pedal ke AI.")
        elif "Terlalu jauh pada " in fakta:
            latihan.append("Tinjau momen keluar dari pita hijau. Amati kapan jarak mulai bertambah sebelum melewati 25 m.")
        elif "Angkot keluar dari pantauan." in fakta:
            latihan.append("Pilih kamera Atas. Mundurkan rekaman dari Tinjau momen dan amati arah kedua kendaraan sebelum garis terputus.")
        if "Pedal sebelumnya · Pemain" in fakta:
            latihan.append("Ulangi di Kopilot tanpa menyentuh pedal. Bandingkan durasi terlama dengan percobaanmu.")
        if "Target tercapai." in fakta:
            latihan.append("Ulangi Jaga jarak saat hujan. Bandingkan durasi terlama dalam pita hijau dengan hasil lap ini.")
    elif fakta.startswith("Manuver menyalip · "):
        latihan = [
            "Putar manuver ½×. Bandingkan posisi kendaraan di depan, di samping, lalu di belakang kupe.",
            "Geser grafik dari Mendekat ke Sejajar. Perhatikan perubahan gas saat kedua kendaraan berdampingan.",
        ]
        if "Rem aktif selama " in fakta:
            latihan.append("Cari batang oranye pada grafik pedal. Bandingkan posisi kupe saat mulai mengerem dengan saat sejajar.")
        if "Kamu memegang pedal" in fakta:
            latihan.append("Periksa pita kuning pada grafik. Ulangi di Kopilot tanpa menyentuh pedal dan bandingkan laju saat sejajar.")
    elif "Menerobos lampu merah" in fakta or "Berhenti di garis." in fakta:
        latihan = [
            "Tinjau rekaman sebelum garis putih dari kamera Atas. Ulangi latihan lampu merah dan mulai mengerem lebih awal.",
            "Ulangi latihan lampu merah di mode Kopilot. Perhatikan kapan AI melepas gas dan mulai mengerem sebelum garis putih.",
        ]
        if "Berhenti di garis." in fakta:
            latihan[0] = "Pilih momen Lampu hijau di rekaman. Bandingkan perubahan warna lampu dengan saat pedal gas mulai ditekan."
    elif "Angkot mengerem menuju halte." in fakta or "Angkot berhenti di halte." in fakta:
        latihan = [
            "Tinjau momen pelatih dari kamera Kejar. Saat sein angkot berkedip, amati ruang di sampingnya sebelum menyusul.",
            "Ulangi skenario Halte di mode Kopilot. Lepas gas saat mendekati halte dan perhatikan jarak ke kendaraan di depan.",
        ]
    # Jangan tampilkan penjelasan bebas yang bisa mengarang penyebab kecelakaan.
    pesan = "Pilih satu latihan paling relevan untuk ringkasan game balap. Balas hanya nomor latihan. " + " ".join(
        f"{i+1}. {teks}" for i, teks in enumerate(latihan))
    hasil = pelatih.chat(model, [{"role": "system", "content": pesan},
                                  {"role": "user", "content": fakta}]).strip().rstrip(".")
    if hasil not in {str(i+1) for i in range(len(latihan))}:
        raise ValueError("Pilihan tidak valid")
    return {"model": model, "saran": latihan[int(hasil)-1]}


class PelatihWeb(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DOCS), **kwargs)

    def do_GET(self):
        if self.headers.get("Host") not in HOST_LOKAL:
            return self.send_error(403)
        if urlsplit(self.path).path == "/balap.html":
            html = (DOCS / "balap.html").read_text(encoding="utf8")
            for tombol in ("askCoach", "askPass"):
                html = html.replace(f'id="{tombol}" hidden', f'id="{tombol}"')
            return self.kirim(html, "text/html")
        super().do_GET()

    def kirim(self, teks, jenis):
        data = teks.encode()
        self.send_response(200)
        self.send_header("Content-Type", jenis+"; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if (self.path != "/pelatih" or self.headers.get("Host") not in HOST_LOKAL or
                self.headers.get("Origin") != "http://"+self.headers["Host"] or
                self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= 4096:
                return self.send_error(400)
            fakta = json.loads(self.rfile.read(n))
            if not isinstance(fakta, str) or not fakta.strip():
                return self.send_error(400)
        except ValueError:
            return self.send_error(400)
        if not SIBUK.acquire(False):
            return self.send_error(429)
        try:
            data = saran(fakta)
        except (ValueError, OSError, http.client.HTTPException):
            data = None
        finally:
            SIBUK.release()
        try:
            if data is None:
                return self.send_error(503)
            self.kirim(json.dumps(data), "application/json")
        except ConnectionError:
            # Browser bisa membatalkan permintaan sebelum model selesai.
            self.close_connection = True


def sudah_aktif():
    koneksi = http.client.HTTPConnection(*ALAMAT, timeout=2)
    try:
        koneksi.request("GET", "/balap.html")
        respons = koneksi.getresponse()
        halaman = respons.read(256*1024)
        return (respons.status == 200 and b'id="askCoach">' in halaman
                and b'src="balap-data.js"' in halaman)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        koneksi.close()


class ServerLokal(ThreadingHTTPServer):
    allow_reuse_address = False


def mulai(buka=False):
    url = f"http://localhost:{ALAMAT[1]}/balap.html"
    if sudah_aktif():
        print("Server Jalanan Nusantara sudah aktif.", url)
        if buka:
            webbrowser.open(url)
        return
    try:
        server = ServerLokal(ALAMAT, PelatihWeb)
    except OSError as exc:
        raise SystemExit(f"Port 8765 tidak tersedia. Periksa aplikasi yang memakainya. ({exc})") from exc
    with server:
        print("Buka", url, flush=True)
        print("Biarkan jendela ini terbuka selama bermain. Tekan Ctrl+C untuk berhenti.", flush=True)
        if buka:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--buka", action="store_true", help="Buka game di browser")
    mulai(parser.parse_args().buka)
