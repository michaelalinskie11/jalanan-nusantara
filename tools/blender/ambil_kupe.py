"""Ambil geometri asli Garasi dari salinan WebGL tanpa mengubah aset game."""
import argparse
import json
from pathlib import Path
import shutil
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))
from uji_browser import DOCS, baca_dom, cari_browser, folder_uji


def ambil():
    sumber = (DOCS / "sirkuit.js").read_text(encoding="utf8")
    # Simpan warna asli sebelum shader mengalikan pencahayaan per sisi.
    for tanda, ganti in [
        ("function shade(c,k=1) {", "function shade(c,k=1) {return [c,0,0];"),
        ("item.count=verts.length/6;", "item.tri=verts.slice();item.count=verts.length/6;"),
        # Panel datar di bawah kaca dan kap tambahan hanya diperlukan saat balap.
        ("if(detail&&i>=6&&j===4)", "if(detail&&(i===4||i>=6)&&j===4)"),
        # Sisakan ruang di balik bahu pintu yang melengkung ke arah kaca.
        ("box(.06,.475,s*.82,1.77,.56,.095,kulit);",
         "box(.06,.45,s*.789,1.77,.47,.044,kulit);"),
        ("box(.86,.63,0,.57,.32,1.65,kulit);","box(.86,.61,0,.57,.32,1.49,kulit);"),
        ("box(.82,.786,0,.46,.056,1.61,trim);","box(.82,.774,0,.46,.055,1.35,trim);"),
        ("[.594,.791,-.795],[.594,.791,.795]", "[.594,.791,-.69],[.594,.791,.69]"),
        ("i<42;i++){\n        const z=.346", "i<32;i++){\n        const z=.346"),
        # Pertahankan lebar garis cat, sambungan kap, dan posisi kisi udara.
        ("""return [[0,.86],[.045,.86],[.235,.81],[.32,.77],[.37,1],[.41,.97],
              [.48,.08],[.79*w,0]]""",
         """return [[0,.86],[.045,.86],[.235,.81],[.295,.78],[.32,.80],
              [.344,.9],[.365,.98],[.387,1],[.402,.96],[.418,.84],
              [.44,.47],[.459,.21],[.48,.08],[.51,.018],[.79*w,0]]"""),
        ("[0,1,1,1.03,1.11,1.06,.88,1.02][j]", "1"),
        # Bibir sepatbor mengikuti busur ban dan turun lurus ke ambang.
        ("if(detail)tube(lama.luar,baru.luar,.018,gelap,.018,4);",
         """if(detail){
              const bibir=(p,r,d)=>{
                const dx=p[0]-poros,dy=Math.max(0,p[1]-.32);
                const k=r/Math.hypot(dx,dy);
                return [p[0]+k*dx,p[1]+k*dy,p[2]+s*d];
              };
              const profil=[[0,-.012],[0,.014],[.006,.022],[.014,.023],
                            [.023,.018],[.043,-.004]];
              for(let k=1;k<profil.length;k++){
                const u=profil[k-1],v=profil[k];
                face(bibir(lama.luar,...u),bibir(baru.luar,...u),
                     bibir(baru.luar,...v),bibir(lama.luar,...v),k===1?gelap:c,1);
              }
            }"""),
        (sumber[sumber.index("box(1.7,.714"):sumber.index("box(.86,.63,0,.57")],
         """box(-.8,.51,0,.07,.59,1.42,kulit);
            face(titikPanel(0,-.099),titikPanel(1,-.099),
                 titikPanel(1,.099),titikPanel(0,.099),0x0c1823,1);
            for(const z of [-.449,-.171]){
              tube([.518,.889,z],[.518,.905,z-.036],.0025,0xff7647,.001,6);
              tube([.514,.889,z],[.524,.889,z],.006,aluminium,.006,10);
            }
         """),
        ("const rim=a=>[2.156,.579+.046*cos(a),s*(v+.046*sin(a))];",
         """const rim=a=>[2.156,.579+.046*cos(a),s*(v+.046*sin(a))];
            // Kubah kaca di depan proyektor, reflektor di belakang bibir krom.
            const titik=(a,x,r)=>[x,.579+r*cos(a),s*(v+r*sin(a))];
            for(let k=0;k<2;k++){
              const a=(2*j+k)*tau/32,b=a+tau/32;
              const profil=[[2.158,.044],[2.17,.039],[2.177,.029],[2.181,.016],[2.182,0]];
              for(let n=1;n<profil.length;n++){
                const p=profil[n-1],q=profil[n];
                face(titik(a,...p),titik(b,...p),titik(b,...q),titik(a,...q),0xa7d9ef,1);
              }
              face(titik(a,2.155,.037),titik(b,2.155,.037),
                   titik(b,2.16,.044),titik(a,2.16,.044),k?nikel:0x586877,1);
            }"""),
        ("const kaliper=upload();", """const kaliper=upload();
          function jok(){
            const kulit=0x202934,kain=0x574238,jahit=0xc58050;
            // Penampang superelips dengan sisi rata dan sudut membulat.
            function bantal(x,y,z,w,h,d,c){
              const lengkung=t=>Math.sign(t)*Math.sqrt(Math.abs(t));
              const titik=(i,j)=>{
                const a=i*tau/16,b=j*PI/8,r=lengkung(cos(b));
                return [x+w*r*lengkung(cos(a)),y+h*lengkung(sin(b)),
                        z+d*r*lengkung(sin(a))];
              };
              for(let i=0;i<16;i++)for(let j=-4;j<4;j++)
                face(titik(i,j),titik(i,j+1),titik(i+1,j+1),titik(i+1,j),c,1);
            }
            bantal(0,.37,0,.298,.083,.256,kulit);
            bantal(-.274,.704,0,.091,.349,.258,kulit);
            for(let i=-2;i<=2;i++){
              bantal(.028,.449,i*.058,.243,.022,.031,kain);
              bantal(-.175,.731,i*.058,.023,.249,.031,kain);
            }
            for(const s of [-1,1]){
              bantal(.009,.435,s*.207,.26,.072,.059,kulit);
              bantal(-.198,.69,s*.205,.087,.295,.059,kulit);
              tube([-.263,.94,s*.074],[-.263,1.12,s*.074],.011,0x808d98,.011,8);
              const tepi=y=>[-.196+.087*(1-((y-.69)/.295)**4-(.04/.059)**4)**.25,y,s*.165];
              for(let j=0;j<20;j++){
                const y=.54+j*.019;
                tube(tepi(y),tepi(y+.012),.0018,jahit,.0018,4);
              }
              box(-.03,.27,s*.17,.49,.11,.039,gelap);
            }
            bantal(-.262,1.128,0,.085,.106,.164,kulit);
            return upload();
          }
          const detail=buatDetailBan();
          const decal=document.createElement("canvas");
          decal.width=512;decal.height=256;
          [6,9].forEach((baris,i)=>decal.getContext("2d").drawImage(
            atlas,0,baris*128,512,128,0,i*128,512,128));
          document.querySelector("output").textContent=JSON.stringify({
            atlas:decal.toDataURL("image/png").split(",")[1],
            Bodi:utama.tri, Lis:aksesoriKupe().tri, Roda:banMobil.tri,
            Dasbor:buatKabin().tri, Setir:rodaSetir().tri, Jok:jok().tri,
            Kaliper:kaliper.tri, Tapak:detail.putar.tri, Baut:detail.tetap.tri
          });
          return ()=>{};"""),
    ]:
        if sumber.count(tanda) != 1:
            raise ValueError(f"Periksa ulang struktur renderer pada {tanda}")
        sumber = sumber.replace(tanda, ganti)
    with folder_uji("jn-blend-") as folder:
        for nama in ("balap-data.js", "bahan-kota.js"):
            shutil.copyfile(DOCS / nama, folder / nama)
        (folder / "salinan.js").write_text(sumber, encoding="utf8")
        p = folder / "ambil.html"
        p.write_text("""<!doctype html><canvas></canvas><output></output>
          <script src="balap-data.js"></script><script src="bahan-kota.js"></script>
          <script src="salinan.js"></script>
          <script>buatSirkuit(document.querySelector('canvas'),ARENA)</script>""", encoding="utf8")
        dom = baca_dom([str(cari_browser()), "--headless=new", "--no-first-run",
                        "--disable-sync", "--disable-background-networking",
                        "--user-data-dir="+str(folder/"profil"), "--dump-dom", p.as_uri()])
        data = json.loads(dom.partition("<output>")[2].partition("</output>")[0])
        for nama, nilai in data.items():
            if nama == "atlas":
                continue
            if not nilai or len(nilai) % 18:
                raise ValueError(nama)
        return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tujuan", type=Path)
    tujuan = parser.parse_args().tujuan
    data = ambil()
    with tujuan.open("x", encoding="utf8") as f:
        json.dump(data, f, separators=(",", ":"))
    print({k: len(v)//18 for k, v in data.items() if k != "atlas"})
