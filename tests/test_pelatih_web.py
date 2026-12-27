"""Uji server lokal tanpa menghubungi model atau membuka browser."""
import http.client
import json
import threading

import pytest

import pelatih_web as web


@pytest.fixture
def lokal(monkeypatch):
    with web.ServerLokal(("127.0.0.1", 0), web.PelatihWeb) as server:
        alamat = server.server_address
        host = "%s:%d" % alamat
        monkeypatch.setattr(web, "ALAMAT", alamat)
        monkeypatch.setattr(web, "HOST_LOKAL", {host})
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            yield alamat, host
        finally:
            server.shutdown()
            thread.join()


def test_peluncur_memakai_server_aktif(lokal, monkeypatch):
    assert web.sudah_aktif()
    urls = []
    monkeypatch.setattr(web.webbrowser, "open", urls.append)
    web.mulai(True)
    assert urls == [f"http://localhost:{lokal[0][1]}/balap.html"]


def test_halaman_dan_layanan_pelatih(lokal, monkeypatch):
    alamat, host = lokal
    monkeypatch.setattr(web, "saran", lambda fakta: {"saran": fakta})
    conn = http.client.HTTPConnection(*alamat, timeout=3)
    conn.request("GET", "/balap.html")
    halaman = conn.getresponse().read()
    assert b'id="askCoach">' in halaman and b'id="askPass">' in halaman
    conn.request("POST", "/pelatih", json.dumps("Lap selesai"),
                 {"Origin": "http://"+host, "Content-Type": "application/json"})
    assert json.load(conn.getresponse()) == {"saran": "Lap selesai"}
    def baca():
        conn.request("POST", "/pelatih", json.dumps("Manuver menyalip · Kopilot"),
                     {"Origin": "http://"+host, "Content-Type": "application/json"})
        with conn.getresponse() as respons:
            respons.read()
            return respons.status

    def putus(fakta):
        raise http.client.IncompleteRead(b"")

    with web.SIBUK:
        assert baca() == 429
    monkeypatch.setattr(web, "saran", putus)
    assert baca() == 503
    monkeypatch.setattr(web, "saran", lambda fakta: {"saran": fakta})
    assert baca() == 200
    conn.close()


def test_port_terpakai_tidak_dibuka(lokal, monkeypatch):
    monkeypatch.setattr(web, "sudah_aktif", lambda: False)
    with pytest.raises(SystemExit, match="8765"):
        web.mulai()


def test_ollama_tidak_tersedia(monkeypatch):
    monkeypatch.setattr(web.pelatih, "ollama_models", lambda: None)
    with pytest.raises(ValueError, match="Model lokal"):
        web.saran("Uji")


def test_latihan_lampu_sesuai_rekaman(monkeypatch):
    monkeypatch.setattr(web.pelatih, "ollama_models", lambda: ["qwen3.5:4b"])
    pilihan = iter(["1.", "1", "2", "3", "5", "1", "2"])
    monkeypatch.setattr(web.pelatih, "chat", lambda model, pesan: next(pilihan))
    merah = "Manual. Menerobos lampu merah."
    hijau = "Kopilot. Berhenti di garis. Lampu berubah hijau 2,6 detik kemudian."
    assert "garis putih" in web.saran(merah)["saran"]
    assert "Lampu hijau" in web.saran(hijau)["saran"]
    assert "Kopilot" in web.saran(merah)["saran"]
    with pytest.raises(ValueError, match="Pilihan tidak valid"):
        web.saran(merah)
    assert "start" in web.saran("Berhenti saat start.")["saran"]
    assert "sein" in web.saran("Angkot berhenti di halte.")["saran"]
    assert "Halte" in web.saran("Angkot mengerem menuju halte.")["saran"]

    def terakhir(model, pesan):
        instruksi = pesan[0]["content"]
        fakta = pesan[1]["content"]
        assert ("batang oranye" in instruksi) == ("Rem aktif selama " in fakta)
        assert ("pita kuning" in instruksi) == ("Kamu memegang pedal" in fakta)
        return "2"

    monkeypatch.setattr(web.pelatih, "chat", terakhir)
    for data in ("Pedal sepenuhnya oleh AI.", "Rem aktif selama 0,2 s.",
                 "Kamu memegang pedal sepanjang manuver. Rem aktif selama 0,1 s."):
        assert "Sejajar" in web.saran("Manuver menyalip · "+data)["saran"]

    def pilih_jarak(model, pesan):
        pilihan, fakta = (m["content"] for m in pesan)
        assert ("Tinjau durasi terlama" in pilihan) == ("Terlama " in fakta)
        assert ("tekan Rem" in pilihan) == ("Terlalu dekat pada " in fakta)
        assert ("melewati 25 m" in pilihan) == ("Terlalu jauh pada " in fakta)
        assert ("kamera Atas" in pilihan) == ("Angkot keluar dari pantauan." in fakta)
        assert ("tanpa menyentuh pedal" in pilihan) == ("Pedal sebelumnya · Pemain" in fakta)
        assert ("saat hujan" in pilihan) == ("Target tercapai." in fakta)
        return "1"

    monkeypatch.setattr(web.pelatih, "chat", pilih_jarak)
    for data in ("Belum masuk rentang.", "Terlama 1,2 s. Terlalu jauh pada 25,6 m.",
                 "Terlama 2,0 s. Terlalu dekat pada 11,7 m. Pedal sebelumnya · Pemain · gas 80%.",
                 "Target tercapai. Terlama 3,7 s. Angkot keluar dari pantauan."):
        assert "angkot pertama" in web.saran("Jaga jarak · "+data)["saran"]
