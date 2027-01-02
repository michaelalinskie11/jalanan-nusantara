"""Kemas demo WebGL offline dari daftar aset eksplisit, tanpa dependensi eksternal."""
import argparse
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "Builds" / "Jalanan-Nusantara-Web.zip"
ASET = ("kota.html", "kota.js", "kota.css", "kupe-jelajah.js", "balap.html", "motor.html", "evolusi.html", "balap.css", "motor.css", "evolusi.css",
        "balap.js", "balap-data.js", "motor.js", "motor-data.js", "evolusi.js",
    "evolusi-data.js", "bahan-kota.js", "aset-kampung.js", "sirkuit.js", "lab-ai.js", "lalu-lintas.js", "sensor-data.js")
PANDUAN = """JALANAN NUSANTARA
Demo WebGL untuk komputer dan ponsel

Ekstrak seluruh isi ZIP, lalu buka index.html di browser dengan WebGL.
Semua model pengemudi sudah tersedia di dalam paket.
Jelajah bebas langsung terbuka. Gunakan WASD atau panah untuk menyetir.
Tahan S untuk mundur, Spasi untuk rem, V untuk kamera dan M untuk peta.
Pilih tujuan jika ingin. Tidak ada waktu lap atau garis finis.
Menu menyediakan pilihan waktu, hujan, efek dan Balap vs AI.

Di balap.html, pilih Main sekarang · Hujan malam lalu Mulai balap untuk berkendara
bersama Kopilot. Tekan WASD atau tombol arah untuk mengambil alih.
Tombol Efek membuka 15 pilihan visual dan angka FPS selama berkendara.
Data lap menampilkan kembali panel waktu dan kendali.

Untuk langsung melihat kota saat hujan malam, tambahkan #garasi-malam
atau #kabin-malam setelah balap.html di bilah alamat, lalu muat ulang halaman.
Di Garasi, geser gambar untuk mengganti sudut. Pilih Kabin untuk menoleh
dari kursi pengemudi atau Eksterior untuk mengitari kupe. Pilih PNG untuk
menyimpan gambar tanpa panel. Hujan di Garasi hanya mengubah pratinjau.
Tekan Esc untuk kembali, lalu pilih Hujan jika ingin balapan di jalan basah.
Gunakan Grafis ringan untuk melewati penggambaran pantulan tambahan.

Pilih Tonton AI untuk melihat satu lap atau Kopilot untuk mengambil alih sebagian kontrol.
Klik Lalu lintas dan Bandingkan saat hujan untuk melihat dua pendekatan AI.
Pilih Cakrawala · Tiga gaya di Susunan kendaraan untuk bertemu pengemudi
santai, agresif dan hati-hati. Lihat gaya kendaraan terdekat saat replay.
Untuk uji jalan mengering, pilih Tonton AI, Lalu lintas, Tikungan licin dan Hujan reda.
Bandingkan Setir + prediksi rem dengan Prediksi perubahan grip.
Untuk uji pengukuran, pilih Tonton AI, Lalu lintas, Uji sensor grip dan Hujan.
Bandingkan Tren + sensor terganggu dengan Tren + sensor tersaring.
Gunakan Uji dengan filter atau Uji tanpa filter di akhir lap. Lihat kedua hasil
dan tinjau selisih kendali. Coba Saat filter gagal untuk melihat contoh sebaliknya.
Aktifkan Sensor untuk melihat jalur perkiraan saat prediksi rem aktif.
Spion kabin aktif di area 3D selebar minimal 560 piksel dengan grafis standar.
Setelah lap berakhir, pilih titik pada grafik laju, grip dan rem untuk meninjau rekaman.

WASD atau panah   Setir dan pedal
Spasi             Rem
P                 Jeda
R                 Ulang
V                 Kamera, termasuk kabin setir kanan
N                 Malam
F                 Layar penuh jika didukung

Pilih Senja untuk pencahayaan sore atau tekan N untuk malam.
Coba Hujan dan Malam dengan grafis standar untuk melihat pantulan lampu.
Klik Kelancaran di ringkasan lap untuk melihat interval frame browser.
Gunakan Tonton AI dan pertahankan kamera saat membandingkan dua pengaturan.
Setelah lap selesai, pilih Mode foto, atur waktu, sudut dan jarak lalu Simpan PNG.
Tekan Momen pelatih untuk meninjau sorotan lap.
Foto tersimpan di perangkat tanpa panel permainan. Memulai lap baru menutup mode foto.
Tekstur CC0 dari Poly Haven, disertakan untuk permainan offline.
"Asia 3D Assets" by PandhuWibowo, https://github.com/PandhuWibowo/asia-3d-assets, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
Adaptasi mesh LOD2, warna, skala dan pencahayaan.
https://polyhaven.com/a/asphalt_01
https://polyhaven.com/a/concrete_wall_001

Pilih Grafis ringan jika animasi tersendat. Coba juga motor.html dan evolusi.html.
Rekor disimpan lokal bila browser mengizinkan. Pelatih berbasis aturan tetap tersedia.
Pilihan latihan melalui Ollama membutuhkan server Python dari repositori proyek.
"""


class Tautan(HTMLParser):
    def __init__(self, nama, berkas):
        super().__init__()
        self.berkas = berkas
        self.feed(berkas[nama].decode("utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("src", "href") and value and not value.startswith("#"):
                if value.split("#")[0] not in self.berkas:
                    raise ValueError(f"Tautan di luar paket atau tidak ditemukan: {value}")


def kumpulkan(docs):
    berkas = {}
    for nama in ASET:
        src = docs / nama
        if src.resolve().parent != docs.resolve() or not src.is_file():
            raise ValueError(f"Aset tidak valid: {nama}")
        teks = src.read_text(encoding="utf-8")
        if nama.endswith(".html"):
            if nama == "kota.html":
                for url, label in (("https://github.com/PandhuWibowo/asia-3d-assets", "Asia 3D Assets · PandhuWibowo"),
                                   ("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")):
                    teks = teks.replace(f'<a href="{url}" target="_blank" rel="noopener">{label}</a>', label)
            teks = teks.replace('href="kota.html"', 'href="index.html"')
            teks = teks.replace("Kembali ke proyek", "Jelajah bebas")
        berkas["index.html" if nama == "kota.html" else nama] = teks.encode()
    berkas["MULAI.txt"] = PANDUAN.encode()
    for nama in berkas:
        if nama.endswith(".html"):
            Tautan(nama, berkas)
    return berkas


def kemas(out=OUTPUT, docs=ROOT / "docs"):
    return simpan(out, kumpulkan(docs))


def simpan(out, berkas):
    out.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=out.parent, delete=False) as stream:
        tmp = Path(stream.name)
    try:
        with ZipFile(tmp, "w") as z:
            for nama, data in sorted(berkas.items()):
                info = ZipInfo(nama)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(tmp) as z:
            if z.testzip() is not None or any(z.read(k) != v for k, v in berkas.items()):
                raise ValueError("Verifikasi berkas ZIP gagal")
        hasil = sha256(tmp.read_bytes()).hexdigest()
        tmp.replace(out)
        return hasil
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=OUTPUT)
    args = parser.parse_args()
    print(kemas(args.out), args.out)
