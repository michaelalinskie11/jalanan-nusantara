"""Ekspor rekaman dua klon untuk docs/motor.html, bisa dibuka lewat file://."""
import argparse
import json
from pathlib import Path

import numpy as np

from jalur_aman import D, E, M, HASIL, ruang
from penjaga_motor import jaga
from uji_sensor import baca, ganggu, SIGMA, UJI
from uji_instrumen import pengendali
from filter_penjaga import FilterPenjaga, pilih

OUTPUT = HASIL.parents[2] / "docs" / "motor-data.js"
MODEL = HASIL / "klon_aman.json"
SEED_DEMO = 2026


def lap(klon, derau, kasus=None, penjaga=False, *, instrumen=None):
    policy = D.clone_policy(klon)
    koreksi = []

    def simpan(idx, asli, baru):
        if baru[0] < asli[0]:
            koreksi.append([len(aksi), float(asli[0]), float(baru[0])])

    if penjaga:
        policy = jaga(policy, simpan)
    aksi = []
    bacaan = []

    def catat(inp, idx, state):
        out = policy(inp, idx, state)
        bacaan.append(inp[0, :7].copy())
        aksi.append(out[0].copy())
        return out

    catat.sensor_miring = policy.sensor_miring
    if instrumen is not None:
        seed, peserta, profil, opsi = instrumen
        ukur = []

        def usulan(inp, out):
            bacaan.append(inp[0, :7].copy())
            ukur.append([inp[0, 7]*E.V_MAX, inp[0, 8]*60, out[0, 1]])

        semua = pengendali(klon, seed, profil, None if opsi else 2,
                           filter_penjaga=FilterPenjaga(*opsi) if opsi else None, catat=usulan)

        def driver(inp, idx, state):
            out = semua(inp, idx + peserta, state)
            simpan(idx, [ukur[-1][2]], out[:, 1])
            aksi.append(out[0].copy())
            return out

        driver.sensor_miring = semua.sensor_miring
    elif kasus is not None:
        # Gunakan kolom angka acak yang sama seperti pada uji batch, meski motor lain sudah gugur.
        semua = ganggu(catat, *UJI)

        def driver(inp, idx, state):
            return semua(inp, idx + kasus, state)

        driver.sensor_miring = catat.sensor_miring
    else:
        driver = ganggu(catat, SEED_DEMO, 1) if derau else catat
    _, st, frames = M.simulate(np.zeros((1, E.N_W)), record=True, policy=driver)
    awal = [E.START_X - 0.5, -E.HALF_Z, 0, 0, 0]
    posisi = np.array([awal] + [[f[i][0] for i in (0, 1, 4, 5, 6)] for f in frames])
    x, z, arah, v, miring = posisi.T
    margin = ruang(x, z)
    status = ("Jatuh" if st["hits"][0] else "Keluar jalan" if margin < 0 else
              "Finis" if st["finished"][0] else "Gugur")
    if not derau and status != "Finis":
        raise ValueError(f"Rekaman normal gagal: {status}")
    # Aksi t menggerakkan motor dari posisi t ke t+1. Frame terakhir hanya untuk tampilan finis.
    sensor = E.sense(x, z, arah, v)
    sinar = np.vstack([bacaan, sensor[-1, :7]]) * len(E.RAY_STEPS)
    baris = np.column_stack([posisi, np.vstack([aksi, [0, 0]]), sensor[:, 8] * 60, sinar])
    # Presisi tampilan saja. Bobot disimpan utuh agar browser bisa menghitung ulang keputusan.
    hasil = dict(frame=baris.round(6).tolist(), margin=float(margin), status=status,
                benturan=float(st["hit_speed"][0]) * 3.6)
    if instrumen is not None:
        hasil["ukur"] = np.round(ukur, 7).tolist()
    if penjaga or instrumen is not None:
        hasil["koreksi"] = koreksi
    return hasil


def rekam(klon, riwayat, uji):
    return dict(normal=lap(klon, False), derau=lap(klon, True), miring=klon["sensor_miring"],
                riwayat=riwayat, uji=uji,
                bobot=klon["bobot"], bias=klon["bias"])


def ekspor(model=MODEL, out=OUTPUT):
    aman = baca(model)
    lama = baca(HASIL / "klon_motor.json")
    arsip = baca(HASIL / "dagger_motor_riwayat.json")
    riwayat = next(hist for label, hist in arsip.items() if ("+ sensor" in label) == lama["sensor_miring"])
    data = dict(dt=E.DT, x=E.HALF_X, z=E.HALF_Z, lebar=E.ROAD_HALF, start=E.START_X,
                polisi=E.BUMPS_X.tolist(), batas=E.BUMP_LIMIT, vmax=E.V_MAX,
                sudut=E.RAY_ANGLES.tolist(), maks=M.LEAN_MAX, sigma=SIGMA, seed=SEED_DEMO,
                aman=rekam(aman["klon"], aman["riwayat"], aman["uji_sensor"]),
                lama=rekam(lama, riwayat, aman["uji_lama"]))
    kasus = aman["uji_sensor"]["jatuh_pertama"]
    if kasus is not None:
        data["kasus"] = lap(aman["klon"], True, kasus)
        data["dibantu"] = lap(aman["klon"], True, kasus, penjaga=True)
        if data["kasus"]["status"] != "Jatuh":
            raise ValueError("Rekaman tidak cocok dengan uji batch.")
    if Path(model).resolve() == MODEL.resolve():
        validasi = baca(HASIL / "filter_validasi.json")
        opsi = pilih(validasi)
        uji = baca(HASIL / "filter_uji.json")
        if uji["pilihan"] != [opsi]:
            raise ValueError("Pilihan filter berubah.")
        for contoh, arsip, tingkat, baris, peserta, nama in (
            ("pulih", validasi, 1, 0, 83, ["mentah", "tersaring"]),
            ("regresi", uji, 2, 3, 9, ["pembanding", "gagal"]),
        ):
            profil, rows = arsip["profil"][tingkat]
            seed = rows[baris][0]
            for key, konfigurasi in zip(nama, (None, opsi)):
                data[key] = lap(aman["klon"], True, instrumen=(seed, peserta, profil, konfigurasi))
            a, b = (data[key] for key in nama)
            urutan = ("Jatuh", "Finis") if contoh == "pulih" else ("Finis", "Jatuh")
            if (a["status"], b["status"]) != urutan:
                raise ValueError("Contoh filter berubah.")
            beda = next(i for i, (x, y) in enumerate(zip(a["frame"], b["frame"])) if x[6] != y[6])
            data[contoh] = dict(seed=seed, peserta=peserta, profil=profil, opsi=opsi, beda=beda, nama=nama)
    out.write_text("// Dibuat oleh tools/motor/replay.py\nwindow.REPLAY = " +
                   json.dumps(data, allow_nan=False, separators=(",", ":")) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", type=Path, default=MODEL)
    args = parser.parse_args()
    ekspor(args.model)
