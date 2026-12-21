"""Ekspor bahan Tantang AI. Mobil dikendalikan langsung di browser, motor dari simulasi Python."""
import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
for sub in ("evolusi", "motor"):
    sys.path.insert(0, str(ROOT / "tools" / sub))
import evolusi as E  # noqa: E402
import lab  # noqa: E402
import motor as M  # noqa: E402

AI = ROOT / "Assets/_JalananNusantara/AI"
OUTPUT = ROOT / "docs/balap-data.js"


def bobot(file):
    return json.loads(file.read_text(encoding="utf-8"))["bobot"]


def rekam_motor():
    w = np.array(bobot(ROOT / "tools/motor/hasil/otak_motor.json"))
    _, st, fr = M.simulate(w[None, :], record=True)
    if not st["finished"][0] or st["hits"][0]:
        raise ValueError("Motor tidak finis bersih.")
    x, z, arah, v, miring = [np.r_[awal, [f[k][0] for f in fr]]
                              for k, awal in zip((0, 1, 4, 5, 6), (E.START_X - .5, -E.HALF_Z, 0., 0., 0.))]
    if E.potong_dalam(x[:-1], z[:-1], x[1:], z[1:], M.MOTOR_HALF_WIDTH).any():
        raise ValueError("Motor melintasi sudut dalam.")
    s = E.track_s(x, z)
    ds = (np.diff(s) + E.PERIM/2) % E.PERIM - E.PERIM/2
    progres = np.r_[0, np.cumsum(ds)]
    jarak = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
    # Format pose sama dengan mobil di lab-ai.js. Slot setir memuat miring motor (radian).
    return np.column_stack([x, z, arah, v, miring, np.zeros(len(x)), jarak, progres]).round(8).tolist()


def ekspor(out=OUTPUT):
    model = json.loads((AI/"otak_adaptif_tangguh.json").read_text(encoding="utf-8"))
    data = dict(lab.konfigurasi(), adaptif=model["bobot"] + model["bobot_cuaca"], pemain=bobot(AI/"otak_lab_contoh.json"),
                lawan=bobot(AI/"otak_terbaik.json"), motor=rekam_motor())
    out.write_text("// Dibuat oleh tools/turnamen/arena.py\nwindow.ARENA = " +
                   json.dumps(data, separators=(",", ":"), allow_nan=False) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    ekspor()
