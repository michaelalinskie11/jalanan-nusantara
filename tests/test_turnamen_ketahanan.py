"""Turnamen ketahanan: juara segala medan = otak yang dipakai rival kuning di Unity."""
import pytest
import turnamen_ketahanan as T

from conftest import TOOLS, baca_json

HASIL = TOOLS / "evolusi" / "hasil" / "turnamen_ketahanan.json"


def test_juara_segala_medan_adalah_otak_rival_kuning_unity():
    p = baca_json(HASIL)["peringkat"]
    assert p[0]["nama"] == "Gas/rem adaptif tangguh"
    assert p[0]["lolos"] >= 95


def test_kondisi_turnamen_deterministik_dan_terpisah_dari_latihan():
    a, b = T.kondisi(), T.kondisi()
    assert a == b and len(a) == T.N_KONDISI
    assert T.SEED not in (7, 11, 21, 999, 12345)


@pytest.mark.lambat
def test_papan_peringkat_tercatat_sesuai_simulasi_ulang():
    rows, _ = T.tanding()
    rec = baca_json(HASIL)["peringkat"]
    assert [(r["nama"], r["lolos"]) for r in rows] == [(r["nama"], r["lolos"]) for r in rec]
