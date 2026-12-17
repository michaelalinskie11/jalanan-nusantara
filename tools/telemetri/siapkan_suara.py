"""
Mengunduh mesin suara Piper + suara Bahasa Indonesia (total ~82 MB, cukup sekali).

Aman untuk jaringan tidak stabil: kalau putus, jalankan lagi -> download
DILANJUTKAN dari bagian terakhir, bukan diulang dari awal.

Pakai:  python siapkan_suara.py
Hasil:  tools/suara/piper/piper.exe
        tools/suara/id_ID-news_tts-medium.onnx (+ .onnx.json)
"""
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

from suara import SUARA_DIR, PIPER_EXE, PIPER_MODEL

PIPER_ZIP_URL = "https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip"
VOICE_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/"
FILES = [
    (PIPER_ZIP_URL, SUARA_DIR / "piper_windows_amd64.zip"),
    (VOICE_BASE + "id_ID-news_tts-medium.onnx", PIPER_MODEL),
    (VOICE_BASE + "id_ID-news_tts-medium.onnx.json", SUARA_DIR / "id_ID-news_tts-medium.onnx.json"),
]


def total_size(url):
    req = urllib.request.Request(url, method="HEAD")
    with urllib.request.urlopen(req, timeout=30) as r:
        return int(r.headers.get("Content-Length", 0))


def download(url, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_suffix(dest.suffix + ".part")
    size = total_size(url)
    if dest.exists() and (size == 0 or dest.stat().st_size == size):
        print(f"  sudah ada : {dest.name}")
        return
    have = part.stat().st_size if part.exists() else 0
    req = urllib.request.Request(url, headers={"Range": f"bytes={have}-"} if have else {})
    with urllib.request.urlopen(req, timeout=60) as r:
        if have and r.status != 206:      # server tidak mendukung lanjut -> ulang
            have = 0
        mode = "ab" if have else "wb"
        with open(part, mode) as f:
            done = have
            while True:
                chunk = r.read(256 * 1024)
                if not chunk:
                    break
                f.write(chunk)
                done += len(chunk)
                pct = done / size * 100 if size else 0
                print(f"\r  mengunduh : {dest.name}  {done / 1e6:6.1f}/{size / 1e6:.1f} MB ({pct:3.0f}%)", end="", flush=True)
    print()
    part.replace(dest)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(f"Menyiapkan suara Bang Pelatih di {SUARA_DIR}")
    try:
        for url, dest in FILES:
            download(url, dest)
    except (urllib.error.URLError, OSError, TimeoutError) as e:
        print(f"\nKoneksi bermasalah: {e}\nJalankan lagi nanti; download akan dilanjutkan dari bagian terakhir.")
        sys.exit(1)

    if not PIPER_EXE.exists():
        print("  mengekstrak piper...")
        with zipfile.ZipFile(SUARA_DIR / "piper_windows_amd64.zip") as z:
            z.extractall(SUARA_DIR)
        (SUARA_DIR / "piper_windows_amd64.zip").unlink()

    from suara import Suara
    s = Suara()
    print("Selesai! Mesin suara:", s.keterangan())
    print("Coba: python suara.py \"Halo, ini Bang Pelatih\"")


if __name__ == "__main__":
    main()
