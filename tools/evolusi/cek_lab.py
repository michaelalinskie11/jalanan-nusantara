"""Verifikasi independen hasil ekspor lab browser sebelum dipakai oleh rival Unity."""
import argparse
import json
from pathlib import Path

import numpy as np

import evolusi as E


def verifikasi(data):
    if not isinstance(data, dict):
        raise ValueError("Berkas harus berisi satu objek otak.")
    if data.get("arsitektur") != dict(input=10, hidden=8, output=2, aktivasi="tanh"):
        raise ValueError("Arsitektur harus 10-8-2 tanh.")
    if data.get("output") != ["setir", "gas_rem"] or "bobot_cuaca" in data:
        raise ValueError("Pilih otak setir dan gas/rem dari Lab Evolusi.")
    bobot = data.get("bobot")
    if not isinstance(bobot, list) or len(bobot) != E.N_W or any(type(v) not in (float, int) for v in bobot):
        raise ValueError(f"Harus ada {E.N_W} bobot numerik.")
    w = np.array([bobot], dtype=np.float64)
    if not np.all(np.isfinite(w)) or np.max(np.abs(w)) > np.finfo(np.float32).max:
        raise ValueError("Bobot tidak terbaca sebagai float Unity.")
    _, st, _ = E.simulate(w, fisika={"cek_segmen": True})
    if not st["finished"][0] or st["hits"][0]:
        raise ValueError("Mobil tidak finis bersih saat disimulasikan ulang.")
    lap = float(st["lap_time"][0])
    if type(data.get("waktu_lap")) not in (float, int) or not np.isclose(lap, data["waktu_lap"], rtol=0, atol=1e-7):
        raise ValueError("Waktu lap pada JSON berbeda dari hasil simulasi.")
    return lap


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("file", type=Path)
    args = parser.parse_args()
    try:
        t = verifikasi(json.loads(args.file.read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError, OverflowError) as err:
        parser.error(str(err))
    print(f"Finis bersih {t:.1f} s di Python. Fisika Unity tetap perlu diuji.")
