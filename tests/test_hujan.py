"""Mode hujan: otak kering gugur di aspal basah, otak segala cuaca selamat; Unity memakai grip yang sama."""
import hujan as H
import numpy as np

import evolusi as E
from conftest import ROOT, TOOLS, baca_json

BASAH = {"grip": E.GRIP * 0.7, "rem": 10.0 * 0.7}


def racer(nama):
    return next(r for r in H.racers() if r[0] == nama)


def test_otak_kering_gugur_di_aspal_basah():
    _, w, ex, _ = racer("Gas/rem biasa")
    assert H.lap(w, BASAH, ex) is None


def test_otak_segala_cuaca_selamat_di_aspal_basah():
    for nama in ("Evolusi segala cuaca", "Gas/rem segala cuaca"):
        _, w, ex, _ = racer(nama)
        assert H.lap(w, BASAH, ex) is not None, nama


def test_pilihan_panel_rival_sesuai_mode_dan_bobot_python():
    import re
    root = ROOT / "Assets" / "_JalananNusantara"
    builder = (root / "Editor" / "Tahap1SceneBuilder.cs").read_text(encoding="utf-8")
    paths = dict(re.findall(r'const string (\w+) = Root \+ "/AI/(.*?)";', builder))
    for warna, dasar in (("Hijau", "otak_terbaik"), ("Kuning", "otak_gas_rem")):
        prefix = "otak" if warna == "Hijau" else dasar
        args = re.search(rf"panel.pilihan{warna} = PilihanOtak\((.*?)\);", builder)
        files = [paths[key.strip()] for key in args[1].split(",")]
        if warna == "Hijau":
            assert files.pop() == "otak_lab_contoh.json"
            assert paths["LabPath"] == "otak_lab.json" and "panel.pilihanHijau[3] = lab" in builder
        assert files == [prefix + "_adaptif_tangguh.json", prefix + "_tangguh.json", dasar + ".json"]
        for f in files:
            data = baca_json(root / "AI" / f)
            assert len(data["bobot"]) == E.N_W
            assert data["bobot"] == baca_json(TOOLS / "evolusi" / "hasil" / f)["bobot"]


def test_hujan_unity_sama_dengan_python():
    cs = (ROOT / "Assets" / "_JalananNusantara" / "Scripts" / "Cuaca.cs").read_text(encoding="utf-8")
    assert "gripHujan = 0.7f" in cs and 0.7 in H.GRIP
    assert "d.SetHujan(hujan)" in cs
    unity = ROOT / "Assets" / "_JalananNusantara" / "AI"
    for f in ("otak_segala_cuaca.json", "otak_gas_rem_segala_cuaca.json"):
        assert baca_json(unity / f)["bobot"] == baca_json(TOOLS / "evolusi" / "hasil" / f)["bobot"]


def test_hasil_hujan_tercatat_sesuai_simulasi_ulang():
    rec = {r["nama"]: r["lap"] for r in baca_json(TOOLS / "evolusi" / "hasil" / "hujan.json")["pembalap"]}
    for nama, w, ex, _ in H.racers():
        for g, lap in zip(H.GRIP, rec[nama]):
            now = H.lap(w, {"grip": E.GRIP * g, "rem": 10.0 * g}, ex)
            assert (now is None) == (lap is None) and (now is None or np.isclose(now, lap)), (nama, g)


def test_otak_adaptif_selamat_dari_kering_sampai_grip_60():
    for nama in ("Evolusi adaptif", "Gas/rem adaptif"):
        _, w, ex, _ = racer(nama)
        assert len(w) == E.N_W + E.N_HID
        for g in H.GRIP:
            assert H.lap(w, {"grip": E.GRIP * g, "rem": 10.0 * g}, ex) is not None, (nama, g)


def test_otak_adaptif_di_unity_sama_dengan_sumbernya():
    unity = ROOT / "Assets" / "_JalananNusantara" / "AI"
    for f in ("otak_adaptif.json", "otak_gas_rem_adaptif.json"):
        a, b = baca_json(unity / f), baca_json(TOOLS / "evolusi" / "hasil" / f)
        assert a["bobot"] == b["bobot"] and a["bobot_cuaca"] == b["bobot_cuaca"]
        assert len(a["bobot_cuaca"]) == E.N_HID


def test_gas_rem_adaptif_tangguh_lolos_semua_uji_ketahanan_dan_selamat_saat_basah():
    """Rival kuning di Unity: cepat saat kering, selamat saat basah, DAN lolos 40/40 fisika meleset."""
    import adaptif as A
    import ketahanan as K
    _, w, ex, _ = racer("Gas/rem adaptif tangguh")
    hasil = K.evaluate(lambda fz: (lambda v: (v is not None, v or 0.0, 0))(A.lap(w, fz, ex)), K.test_set())
    assert hasil["lolos"] == 40
    assert H.lap(w, BASAH, ex) is not None


def test_otak_adaptif_tangguh_di_unity_sama_dan_dipakai_scene_builder():
    unity = ROOT / "Assets" / "_JalananNusantara" / "AI"
    for f in ("otak_adaptif_tangguh.json", "otak_gas_rem_adaptif_tangguh.json"):
        a, b = baca_json(unity / f), baca_json(TOOLS / "evolusi" / "hasil" / f)
        assert a["bobot"] == b["bobot"] and a["bobot_cuaca"] == b["bobot_cuaca"]
        builder = (ROOT / "Assets" / "_JalananNusantara" / "Editor" / "Tahap1SceneBuilder.cs").read_text(encoding="utf-8")
        assert f'Root + "/AI/{f}"' in builder
