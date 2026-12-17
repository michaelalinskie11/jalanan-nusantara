"""Parameter fisika opsional (uji sim-to-real gap) tidak boleh mengubah fisika normal."""
import numpy as np

import evolusi as E
from conftest import TOOLS, baca_json


def otak():
    return np.array(baca_json(TOOLS / "evolusi" / "hasil" / "otak_terbaik.json")["bobot"])


def test_fisika_default_sama_persis_dengan_tanpa_parameter():
    w = otak()[None, :]
    a = E.simulate(w)[1]
    b = E.simulate(w, fisika={"akselerasi": 5.0, "rem": 10.0, "grip": E.GRIP, "setir": 1.0})[1]
    for k in ("finished", "lap_time", "hits", "progress"):
        assert np.array_equal(a[k], b[k])


def test_grip_lebih_rendah_tidak_bisa_lebih_cepat_dengan_otak_yang_sama():
    w = otak()[None, :]
    normal = E.simulate(w)[1]
    licin = E.simulate(w, fisika={"grip": E.GRIP * 0.7})[1]
    assert not (licin["finished"][0] and licin["hits"][0] == 0
                and licin["lap_time"][0] < normal["lap_time"][0] - 1e-9)


def test_derau_sensor_deterministik_dengan_seed():
    w = otak()[None, :]
    a = E.simulate(w, fisika={"derau_sensor": 0.05, "seed": 3})[1]
    b = E.simulate(w, fisika={"derau_sensor": 0.05, "seed": 3})[1]
    assert np.array_equal(a["progress"], b["progress"])


def test_otak_tangguh_tercatat_lebih_tangguh_dari_evolusi_biasa():
    hasil = {r["nama"]: r for r in baca_json(TOOLS / "evolusi" / "hasil" / "ketahanan.json")}
    assert hasil["Evolusi + domain randomization"]["lolos"] > hasil["Evolusi biasa (rival hijau)"]["lolos"]


def test_gas_rem_tangguh_lebih_tangguh_dari_rival_kuning_lama():
    hasil = {r["nama"]: r for r in baca_json(TOOLS / "evolusi" / "hasil" / "ketahanan.json")}
    assert (hasil["Pure pursuit + gas/rem + domain rand."]["lolos"]
            > hasil["Pure pursuit + gas/rem (rival kuning)"]["lolos"])


def test_otak_tangguh_di_unity_sama_dengan_sumbernya():
    unity = TOOLS.parent / "Assets" / "_JalananNusantara" / "AI"
    for f in ("otak_tangguh.json", "otak_gas_rem_tangguh.json"):
        assert baca_json(unity / f)["bobot"] == baca_json(TOOLS / "evolusi" / "hasil" / f)["bobot"]
        assert len(baca_json(unity / f)["bobot"]) == E.N_W


def test_otak_tangguh_tetap_finish_bersih_di_fisika_normal():
    w = np.array(baca_json(TOOLS / "evolusi" / "hasil" / "otak_tangguh.json")["bobot"])[None, :]
    st = E.simulate(w)[1]
    assert st["finished"][0] and st["hits"][0] == 0
