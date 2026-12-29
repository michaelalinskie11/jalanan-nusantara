"""Bandingkan efek pada pose tetap. Interval buatan hanya menguji pengendali kualitas."""
import json
import shutil
from pathlib import Path

from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ukur():
    with folder_uji("jn-efek-") as folder:
        for path in DOCS.iterdir():
            if path.suffix in (".js", ".css"):
                shutil.copyfile(path, folder / path.name)
        game = folder / "balap.js"
        sumber = game.read_text(encoding="utf8")
        awal = "function ukurGrafis(ms){"
        if sumber.count(awal) != 1:
            raise ValueError("Periksa pengendali kualitas di balap.js")
        # Parkir enam meter dari tiang untuk menguji proyeksi lampu secara terpisah.
        parkir = "let pose=f;"
        if sumber.count(parkir) != 1:
            raise ValueError("Periksa posisi Garasi")
        sumber = sumber.replace(parkir, parkir + "if(window.ujiTiang)pose=[81,-c.z-3.2,0,...f.slice(3)];")
        game.write_text(sumber.replace(awal, "window.ukur=ukurGrafis;" + awal), encoding="utf8")
        renderer = folder / "sirkuit.js"
        sumber = renderer.read_text(encoding="utf8")
        tanda = "canvas.pijarSelektif=pakaiPijar;"
        if sumber.count(tanda) != 1:
            raise ValueError("Periksa pemilihan pijar di renderer")
        # Pakai pass yang sama dengan game. Dua bidang putih identik hanya
        # berbeda pada kanal emisi, lalu tutup sumber dengan benda nonemisi.
        renderer.write_text(sumber.replace(tanda, tanda + """
          canvas.targetPijar=pijarLayar&&pijarLayar.fb;
          canvas.masihAda=fb=>gl.isFramebuffer(fb);
          canvas.ujiSorot=()=>{
            mataAktif=[0,0,0];
            gl.bindFramebuffer(gl.FRAMEBUFFER,null);
            gl.clearColor(0,0,0,0);
            gl.uniform2f(uniform.scale,1,1);
            gl.uniform3fv(uniform.eye,mataAktif);
            gl.uniform3fv(uniform.forward,[0,0,1]);
            gl.uniform3fv(uniform.right,[1,0,0]);
            gl.uniform3fv(uniform.up,[0,1,0]);
            const nilai=[];
            for(const a of [0,.25,Math.PI/2]){
              gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
              const arah=[Math.sin(a),0,-Math.cos(a)];
              kerucut(sub([0,0,10],mul(arah,3)),arah,8,.12,1,26,.15);
              gl.enable(gl.BLEND);
              gl.blendFunc(gl.ONE,gl.ONE);
              gl.depthMask(false);
              draw(upload(pijar));
              gl.depthMask(true);
              gl.disable(gl.BLEND);
              const px=new Uint8Array(4);
              gl.readPixels(width>>1,height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
              nilai.push(px[2]);
            }
            return nilai;
          };
          canvas.ujiPijar=()=>{
            if(!pakaiPijar)throw Error("Pijar layar tidak aktif");
            const hasil=[];
            for(const tutup of [false,true]){
              pijarLayar.mulai(width,height);
              gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
              gl.enable(gl.SCISSOR_TEST);
              for(const emisi of [0,1]){
                gl.scissor(width*(emisi?.75:.25)-18,height*.5-18,36,36);
                gl.clearColor(1,1,1,emisi);gl.clear(gl.COLOR_BUFFER_BIT);
              }
              if(tutup){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
              gl.disable(gl.SCISSOR_TEST);
              pijarLayar.gabung();
              for(const x of [.25,.75]){
                const p=new Uint8Array(4);
                gl.readPixels(Math.floor(width*x)+22,Math.floor(height*.5),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
                hasil.push(p[0]);
              }
            }
            return hasil;
          };
        """), encoding="utf8")
        halaman = (DOCS / "balap.html").read_text(encoding="utf8")
        skrip = Path(__file__).with_suffix(".js").read_text(encoding="utf8")
        target = folder / "efek.html"
        target.write_text(halaman.replace("</body>", "<script>" + skrip + "</script></body>"), encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--window-size=1100,870", "--user-data-dir=" + str(folder / "profil"),
                        "--dump-dom", target.as_uri() + "#fajar"], timeout=240)
        return json.loads(dom.partition('<output id="uji-efek">')[2].partition("</output>")[0])


if __name__ == "__main__":
    hasil = ukur()
    print(hasil)
    mati, nyala, belakang, tertutup = hasil["emisi"]
    if mati or belakang or tertutup or nyala < 4:
        raise SystemExit("Pijar bocor atau tidak terlihat di sekitar sumber")
    normal, hemat, kembali = hasil["lebar"]
    if not normal == kembali > hemat:
        raise SystemExit("Resolusi tidak turun atau pulih")
    biasa, kecil, pulih = hasil["pantulan"]
    if not biasa == pulih > kecil > 0 or kecil > 320:
        raise SystemExit("Resolusi pantulan tidak turun atau pulih")
    for nama, beda, sisa in hasil["efek"]:
        if beda <= sisa:
            raise SystemExit(f"Perubahan {nama} tidak terpisah dari variasi antargambar")
