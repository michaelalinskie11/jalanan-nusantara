import csv
import math

import pytest

import banding_fisika as B


def test_jejak_dua_rival_dan_sudut_melingkar(tmp_path):
    path = tmp_path / "jejak.csv"
    with path.open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow(B.KOLOM)
        for i, (x, v) in enumerate([(0, 0), (.05, .5), (.15, 1)]):
            out.writerow([B.RIVAL[0], .02 + i*.1, x, -60, 0, v, 0, 1, 1])
            out.writerow([B.RIVAL[1], .02 + i*.1, -x, 60, math.pi if not i else -math.pi, v, 0, 1, 1])
    for rows in B.baca(path).values():
        r = B.ringkas(rows)
        assert r["pasangan"] == 2
        for k in ("posisi_m", "arah_derajat", "laju_kmj"):
            assert r[k]["maks"] < 1e-10


def test_jejak_hujan_sampel_hilang_dan_polisi_tidur():
    r = B.ringkas([[0, 0, 0, 0, 10, 0, -1, .7],
                   [.1, .93, 0, 0, 9.3, 0, 0, .7],
                   [.2, 1, 0, 0, 9, 0, 0, 1],
                   [.5, 41, 60, math.pi, 20, 0, 0, 1],
                   [.6, 39, 60, math.pi, 15/3.6, 0, 0, 1]])
    assert r["pasangan"] == 2 and r["benturan_python"] == 1
    assert r["lewati_durasi"] == r["lewati_grip"] == 1
    assert r["laju_kmj"]["maks"] < 1e-10
    assert r["posisi_m"]["maks"] < 1e-10


def test_jejak_rusak_tidak_diringkas(tmp_path):
    path = tmp_path / "rusak.csv"
    head = ",".join(B.KOLOM) + "\n"
    row = B.RIVAL[0] + ",0,0,0,0,0,0,1,1\n"
    for isi in ("", row, row + row, row.replace(",1,1", ",nan,1"), row.replace(",1,1", ",2,1")):
        path.write_text(head + isi, encoding="utf8")
        with pytest.raises(ValueError):
            B.baca(path)
    with pytest.raises(ValueError):
        B.ringkas([[0]*8, [1]*8])
