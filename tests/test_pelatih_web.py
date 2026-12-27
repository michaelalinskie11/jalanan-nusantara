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
    assert b'id="askCoach">' in conn.getresponse().read()
    conn.request("POST", "/pelatih", json.dumps("Lap selesai"),
                 {"Origin": "http://"+host, "Content-Type": "application/json"})
    assert json.load(conn.getresponse()) == {"saran": "Lap selesai"}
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
