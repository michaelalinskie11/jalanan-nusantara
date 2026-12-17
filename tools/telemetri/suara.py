"""
Suara Bang Pelatih (text-to-speech OFFLINE).

Memilih mesin suara terbaik yang tersedia, berurutan:
  1. Piper  - suara neural Bahasa Indonesia (siapkan dulu: python siapkan_suara.py, ~82 MB)
  2. Windows - suara bawaan berbahasa Indonesia (kalau paket suara "Indonesian" terpasang)
  3. Tidak ada -> pelatih tetap jalan dalam mode teks

Pakai sendiri:  python suara.py "Halo, ini Bang Pelatih!"
"""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

SUARA_DIR = Path(__file__).resolve().parent.parent / "suara"
PIPER_EXE = SUARA_DIR / "piper" / "piper.exe"
PIPER_MODEL = SUARA_DIR / "id_ID-news_tts-medium.onnx"


def bersihkan(teks):
    """Buang markdown & emoji supaya tidak ikut dibacakan."""
    teks = re.sub(r"[*_`#>]", "", teks)
    teks = re.sub(r"[^\w\s.,!?;:()%/+\-'\"]", "", teks)
    teks = teks.replace("km/j", "kilometer per jam").replace(" s ", " detik ")
    teks = re.sub(r"(\d)\.(\d)", r"\1 koma \2", teks)        # 0.53 -> 0 koma 53
    return re.sub(r"\s+", " ", teks).strip()


def _sapi_id_voice():
    """Nama suara Windows berbahasa Indonesia, atau None."""
    if os.name != "nt":
        return None
    ps = ("Add-Type -AssemblyName System.Speech; "
          "(New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | "
          "Where-Object { $_.VoiceInfo.Culture.Name -eq 'id-ID' } | "
          "Select-Object -First 1 | ForEach-Object { $_.VoiceInfo.Name }")
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True, timeout=20)
        return out.stdout.strip() or None
    except (OSError, subprocess.TimeoutExpired):
        return None


class Suara:
    def __init__(self, paksa_suara_windows=None):
        """paksa_suara_windows: nama suara Windows tertentu (dipakai untuk pengujian)."""
        self.mesin, self.nama = None, None
        if paksa_suara_windows:
            self.mesin, self.nama = "windows", paksa_suara_windows
        elif PIPER_EXE.exists() and PIPER_MODEL.exists():
            self.mesin, self.nama = "piper", PIPER_MODEL.stem
        else:
            v = _sapi_id_voice()
            if v:
                self.mesin, self.nama = "windows", v

    @property
    def siap(self):
        return self.mesin is not None

    def keterangan(self):
        if self.mesin == "piper":
            return f"Piper ({self.nama}), offline"
        if self.mesin == "windows":
            return f"suara Windows ({self.nama})"
        return ("belum ada suara Bahasa Indonesia. Jalankan: python siapkan_suara.py "
                "(sekitar 82 MB, cukup sekali)")

    def ke_file(self, teks, wav_path):
        teks = bersihkan(teks)
        if not teks or not self.siap:
            return False
        if self.mesin == "piper":
            r = subprocess.run([str(PIPER_EXE), "--model", str(PIPER_MODEL), "--output_file", str(wav_path)],
                               input=teks.encode("utf-8"), capture_output=True, timeout=120)
            return r.returncode == 0 and Path(wav_path).exists()
        # Windows System.Speech; teks dikirim lewat variabel lingkungan supaya aman dari tanda kutip
        ps = ("Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
              "$s.SelectVoice($env:JN_VOICE); $s.Rate = 1; $s.SetOutputToWaveFile($env:JN_WAV); "
              "$s.Speak($env:JN_TEXT); $s.Dispose()")
        env = dict(os.environ, JN_VOICE=self.nama, JN_WAV=str(wav_path), JN_TEXT=teks)
        r = subprocess.run(["powershell", "-NoProfile", "-Command", ps], env=env, capture_output=True, timeout=120)
        return r.returncode == 0 and Path(wav_path).exists()

    def ucapkan(self, teks):
        """Bacakan teks lewat speaker. Mengembalikan True kalau berhasil."""
        if not self.siap:
            return False
        wav = Path(tempfile.gettempdir()) / "bang_pelatih.wav"
        if not self.ke_file(teks, wav):
            return False
        if os.name == "nt":
            import winsound
            winsound.PlaySound(str(wav), winsound.SND_FILENAME)
        return True


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    s = Suara()
    print("Mesin suara:", s.keterangan())
    if s.siap:
        s.ucapkan(" ".join(sys.argv[1:]) or "Halo! Ini Bang Pelatih. Ayo kita pecahkan rekor hari ini!")
