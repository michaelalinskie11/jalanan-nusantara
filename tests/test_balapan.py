"""Hasil-hasil yang ditulis di README harus tetap benar."""
import numpy as np
import pytest

import evolusi as E
import garis_balap as G
from conftest import TOOLS, baca_json

HASIL_GB = TOOLS / "garis_balap" / "hasil"


def jalankan(policy=None, W=None):
    Wm = W if W is not None else np.zeros((1, E.N_W))
    _, st, _ = E.simulate(Wm, policy=policy)
    return bool(st["finished"][0]), float(st["lap_time"][0]), int(st["hits"][0])


def ghost_path(nama):
    d = baca_json(HASIL_GB / nama)
    p = np.array([[f["pos"]["x"], f["pos"]["z"]] for f in d["frames"]])
    return d, p


# ------------------------------------------------------------------ Garis balap optimal

def test_garis_optimal_lebih_cepat_dari_garis_tengah():
    t_tengah = G.lap_time(np.zeros(G.N_CTRL))
    d, _ = ghost_path("ghost_sempurna_sirkuit_tahap1.json")
    assert d["lapTime"] == pytest.approx(35.10, abs=0.05)
    assert d["lapTime"] < t_tengah - 2.0


def test_garis_optimal_tidak_keluar_jalan():
    _, p = ghost_path("ghost_sempurna_sirkuit_tahap1.json")
    assert G.outside_road(p).max() < 0.02          # < 2 cm


def test_batas_teoretis_konsisten():
    b = baca_json(HASIL_GB / "batas_teoretis.json")
    d, _ = ghost_path("ghost_sempurna_start_diam.json")
    assert d["lapTime"] == pytest.approx(b["dari_start_diam_s"], abs=0.05)


# ------------------------------------------------------------------ Evolusi

@pytest.fixture(scope="module")
def otak():
    return np.array(baca_json(TOOLS / "evolusi" / "hasil" / "otak_terbaik.json")["bobot"])[None, :]


def test_otak_evolusi_finish_bersih(otak):
    fin, lap, hits = jalankan(W=otak)
    assert fin and hits == 0
    assert 37.0 < lap < 39.0


def test_evolusi_150_generasi_konsisten_dengan_optimizer(otak):
    # Otak resmi (150 generasi) seharusnya tidak jauh lebih cepat dari hasil optimizer; selisih besar
    # pernah berarti aturan kedua alat berbeda. Catatan: ini BUKAN batas mutlak; evolusi 300 generasi
    # mencapai 36,6 s secara sah (optimizer terbatas cara menggambarkan jalur, lihat README).
    _, lap, _ = jalankan(W=otak)
    batas = baca_json(HASIL_GB / "batas_teoretis.json")["dari_start_diam_s"]
    assert lap >= batas - 0.15                      # toleransi langkah simulasi 0.1 s


@pytest.mark.lambat
def test_evolusi_bisa_diulang_dari_nol():
    """150 generasi dari seed 1 harus kembali menemukan pembalap ~38 s tanpa BRAK (~30-60 s)."""
    hist, wb, rb, _ = E.evolve(generasi=150, populasi=60, seed=1, verbose=False)
    akhir = hist[-1]
    assert akhir["best_progress_pct"] == 100 and akhir["best_hits"] == 0
    assert 37.5 < akhir["best_lap"] < 39.0
    assert hist[0]["finished"] == 0                 # generasi 1 memang belum bisa menyetir


# ------------------------------------------------------------------ Klon & DAgger

def test_klon_dagger_finish_tanpa_brak():
    from dagger import policy_from_json
    pol = policy_from_json(baca_json(TOOLS / "turnamen" / "hasil" / "klon_dagger.json"))
    fin, lap, hits = jalankan(policy=pol)
    assert fin and hits == 0
    assert lap < 45.0


def test_ahli_pure_pursuit_finish_tanpa_brak():
    from dagger import Expert
    ahli = Expert(HASIL_GB / "ghost_sempurna_sirkuit_tahap1.json")
    fin, _, hits = jalankan(policy=lambda inp, idx, s: ahli.act(*s))
    assert fin and hits == 0


# ------------------------------------------------------------------ Garis hibrida (evolusi + L-BFGS)

def test_garis_hibrida_sah_dan_lebih_cepat():
    b = baca_json(HASIL_GB / "batas_hibrida.json")
    d, p = ghost_path("ghost_hibrida_start_diam.json")
    assert G.outside_road(p).max() < 0.02                       # tetap di aspal
    assert d["lapTime"] == pytest.approx(b["dari_start_diam_s"], abs=0.05)
    assert b["dari_start_diam_s"] < b["optimizer_lama_dari_start_diam_s"] - 2.0
    assert b["dari_start_diam_s"] < b["evolusi_acuan_s"]        # penyempurnaan memang menyempurnakan


def test_jalur_hibrida_dinilai_ulang_dengan_model_fisika():
    # Hitung ulang dari jalur persis, jangan percaya angka tersimpan.
    import hibrida as H
    q = np.array(baca_json(HASIL_GB / "jalur_hibrida_terbuka.json"))
    assert G.outside_road(q).max() < 0.02
    t = H.open_profile(q)[1].sum()
    assert t == pytest.approx(baca_json(HASIL_GB / "batas_hibrida.json")["dari_start_diam_s"], abs=0.01)


def test_ghost_hibrida_cocok_dengan_jalur():
    # Ghost hanya mencatat posisi tiap 0,05 s; menghitung ulang dari cuplikan itu menambah sudut-sudut
    # kecil (lengkungan semu) -> sedikit lebih lambat. Toleransi 0,6 s untuk galat pencuplikan itu.
    import hibrida as H
    _, p = ghost_path("ghost_hibrida_start_diam.json")
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    ss = np.append(np.arange(0, s[-1], 1.0), s[-1])
    q = np.column_stack([np.interp(ss, s, p[:, 0]), np.interp(ss, s, p[:, 1])])
    t = H.open_profile(q)[1].sum()
    assert t == pytest.approx(baca_json(HASIL_GB / "batas_hibrida.json")["dari_start_diam_s"], abs=0.6)


def test_jalur_terbuka_benar_benar_sampai_garis_finish():
    # Bug yang pernah terjadi: jalur berhenti 2 m SEBELUM garis finish -> waktu lap palsu lebih cepat.
    _, p = ghost_path("ghost_hibrida_start_diam.json")
    assert p[0, 0] == pytest.approx(E.START_X - 0.5, abs=0.05)
    assert p[-1, 0] >= E.START_X - 0.5 - 0.05 and p[-1, 1] < 0     # di lintasan selatan, di/lewat garis


def test_gas_rem_evolusi_konsisten_dengan_batas():
    sys_path_evolusi = TOOLS / "evolusi"
    import gas_rem as R
    from dagger import Expert
    w = np.array(baca_json(sys_path_evolusi / "hasil" / "otak_gas_rem.json")["bobot"])
    _, st, _ = R.make_sim(Expert(R.GHOST))(w[None, :])
    batas = baca_json(HASIL_GB / "batas_hibrida.json")["dari_start_diam_s"]
    assert st["finished"][0] and st["hits"][0] == 0
    assert batas - 0.15 <= st["lap_time"][0] < batas + 1.5       # tidak boleh "mengalahkan" batas
