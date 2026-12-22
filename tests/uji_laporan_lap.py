"""Periksa navigasi laporan kelancaran tanpa menjalankan lap tambahan."""
import json
from laporan_lap import TAHAP, laporan
from uji_browser import baca_dom, cari_browser, folder_uji


def simpan(folder, skenario, kamera="Kabin", ukuran=(700, 460), lambat=1):
    (folder/"seri.json").write_text(json.dumps(dict(profil=True, versi="a"*64)), encoding="utf8")
    waktu = dict.fromkeys(TAHAP, .1)
    profil = dict(jumlah=100, lambat=lambat, callbackDiAtas50=0, p95=dict(waktu, interval=16.7),
                  terlama=dict(waktu, interval=55 if lambat else 20, detik=17.1))
    lap = dict(kamera="Kamera · "+kamera, kondisi="malam", ringan=False, skenario=skenario,
               hasil="Finis bersih", ukuran=ukuran, ringkasan="59,8 FPS", profil=profil,
               waktu="42,0 s", spion=kamera=="Kabin")
    berkas = folder/f"{kamera}-malam-0-{skenario}.json"
    berkas.write_text(json.dumps(lap), encoding="utf8")
    return berkas


UJI = """<script>
function cek(ok){if(!ok)throw Error("Pemeriksaan laporan gagal");}
function ganti(id,v){
  const el=document.getElementById(id);
  el.value=v;el.dispatchEvent(new Event("change"));
}
cek(document.querySelectorAll("details").length===2);
cek(document.querySelector("#ringkas article:nth-child(3) strong").textContent==="1");
ganti("jeda","lama");
cek(document.querySelectorAll("details").length===1);
ganti("kamera","Kejar");
cek(!document.querySelector("details")&&document.getElementById("status").textContent.includes("Tidak ada"));
ganti("kamera","Kabin");
cek(document.querySelectorAll("details").length===1);
ganti("metrik","fps");
cek(document.querySelector(".meter strong").textContent==="59,8 FPS");
document.querySelector("summary").click();
cek(document.querySelector("details").open);
cek(document.querySelectorAll("details table").length===2);
cek(document.documentElement.scrollWidth<=innerWidth+1);
document.getElementById("reset").click();
cek(document.querySelectorAll("details").length===2);
document.title="LAPORAN LAP OK";
</script>"""


if __name__ == "__main__":
    with folder_uji("jn-kelancaran-") as folder:
        for kamera in ("Kabin", "Kejar"):
            simpan(folder, "cakrawala", kamera, lambat=int(kamera=="Kabin"))
            simpan(folder, "tiga-gaya", kamera, lambat=0)
        target = folder/"uji.html"
        target.write_text(laporan(folder).replace("</body>", UJI+"</body>"), encoding="utf8")
        for ukuran in ("1100,850", "510,850"):
            dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run", "--disable-sync",
                            "--disable-background-networking", "--user-data-dir="+str(folder/"profil"),
                            "--window-size="+ukuran, "--dump-dom", target.as_uri()])
            if "<title>LAPORAN LAP OK</title>" not in dom:
                raise RuntimeError("Periksa laporan pada " + ukuran)
            print("OK", ukuran)
