"""Bersama untuk semua tes: path ke alat-alat Python & backend matplotlib tanpa layar."""
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("MPLBACKEND", "Agg")

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
for sub in ("evolusi", "garis_balap", "telemetri", "turnamen", "unity"):
    sys.path.insert(0, str(TOOLS / sub))


def baca_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))
