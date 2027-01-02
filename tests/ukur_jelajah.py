"""Rekam kamera Kejar dari permainan lokal, termasuk belokan dengan input kemudi."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
from zipfile import ZipFile

from uji_browser import folder_uji
from uji_sentuh import chrome_lokal, kendali, tunggu


def rekam(paket, tujuan, kuning=False):
    tujuan.mkdir()
    with folder_uji("jn-jelajah-") as folder:
        with ZipFile(paket) as arsip:
            for berkas in arsip.namelist():
                if Path(berkas).name == berkas and berkas.endswith((".js", ".css", "index.html")):
                    (folder / berkas).write_bytes(arsip.read(berkas))
        js = folder / "kota.js"
        sumber = js.read_text(encoding="utf8")
        # Kendalikan jam hanya di salinan uji. Tetap gunakan frame, HUD dan WebGL game.
        assert sumber.count("requestAnimationFrame(frame);") == 2
        sumber = sumber.replace("requestAnimationFrame(frame);", "", 1)
        sumber = sumber.replace("requestAnimationFrame(frame);", """
        window.addEventListener("error",e=>{document.body.textContent=e.message+" "+e.error?.stack;});
        const hasil={};
        function foto(nama){
          frame(1000);
          const gl=c.getContext("webgl");
          if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL "+nama);
          hasil[nama]=c.toDataURL("image/png").split(",")[1];
        }
        window.addEventListener("unhandledrejection",e=>{document.body.textContent=String(e.reason)+e.reason?.stack;});
        // Kembalikan kendali ke Chrome selama rangkaian readback WebGL.
        // Waktu simulasi tetap ditentukan oleh frame() di bawah.
        const jedaUji=()=>new Promise(selesai=>setTimeout(selesai,0));
        async function jalankan(){
          // Jam virtual Chrome kadang melompati requestAnimationFrame saat tekstur belum siap.
          if(c.bahanSiap!==2||c.kampungSiap===false){
            document.title="Tekstur "+c.bahanSiap+" kampung "+c.kampungSiap+" model "+c.dataset.model;
            return setTimeout(jalankan,50);
          }
          if(c.dataset.model!=="g82")throw Error("Model Blender tidak dimuat");
          // Jam sintetis 100 ms tidak boleh memicu penurunan kualitas adaptif.
          c.dataset.otomatis="tidak";
          waktu=3;
          if(location.search==="?cat=kuning"){
            if(c.dataset.cat!=="#c6da36"||orbit!==2.53||basah||langit!==2)throw Error("Pratinjau M4 kuning");
            foto("kuning");
            orbit=Math.PI;foto("gril");
            orbit=-1.57;foto("roda");
            orbit=-.73;foto("buritan");
            tombol.add("KeyW");frame(1000);
            if(orbit!==null)throw Error("Orbit masih aktif");
            document.body.innerHTML="<output>"+JSON.stringify(hasil)+"</output>";
            return;
          }
          foto("malam");
          Object.assign(m,{x:-9,z:-28,a:Math.PI,v:6});foto("batik");
          m.gas=-1;foto("remm4");m.gas=0;
          Object.assign(m,{x:-41,z:30,a:0,v:6});foto("lampion");
          Object.assign(m,{x:-88,z:-28,a:0,v:6});foto("gang");
          $("hujan").click();langit=2;foto("gangsiang");
          await jedaUji();
          Object.assign(m,{x:-25,z:-28,a:0,v:0});
          for(const [nama,sudut] of [["belakang",.73],["depan",2.46],["samping",1.57]]){
            orbit=sudut;foto(nama);
            await jedaUji();
          }
          tombol.add("KeyW");frame(1000);tombol.clear();
          if(orbit!==null)throw Error("Kamera putar masih aktif saat gas");
          Object.assign(m,{x:-41,z:30,a:0,v:6});foto("lampionsiang");
          Object.assign(m,{x:-41,z:-28,a:0,v:6});foto("batiksiang");
          Object.assign(m,{x:-25,z:-27,a:Math.PI/2,v:0});foto("kawung");
          Object.assign(m,{x:-21.1,z:-26.9});foto("canting");
          waktu=4.4;foto("cantinggerak");waktu=3;
          Object.assign(m,{x:-25,z:-27});
          waktu=4.4;foto("kawungangin");waktu=3;
          Object.assign(m,{x:-37.8,z:31.6,a:Math.PI/2,v:0});foto("kusen");
          for(let i=1;i<5;i++){
            const s=i%2?-1:1;
            Object.assign(m,{x:-37.8+i*6.4,z:30+s*1.6,a:s*Math.PI/2,v:0});
            foto("kios"+i);
            await jedaUji();
          }
          d.awal();
          for(let i=0;i<550;i++)d.langkah(.01,{});
          if(d.becak.isyarat!==1)throw Error("Isyarat belum terlihat");
          Object.assign(m,{x:d.becak.x-3,z:-28.4,a:0,v:0});foto("isyarat");
          Object.assign(m,{x:10,z:30,a:0,v:0});foto("melati");
          Object.assign(m,{x:18.6,z:31,a:-Math.PI/2,v:0});foto("etalase");
          function ganti(nama){
            $("kamera").click();
            if($("kamera").textContent!==nama)throw Error("Kamera "+nama);
          }
          ganti("Kabin");foto("kabinmelati");
          await jedaUji();
          tujuan=kampung;foto("kabinnavigasi");
          if(c.instrumen.tujuan!==kampung[0]||c.instrumen.sisa!==Math.round(d.rute(m.x,m.z,kampung).jarak))throw Error("Rute kabin");
          tujuan=null;ganti("Drone");ganti("Kejar");
          Object.assign(m,{x:24.8,z:29,a:Math.PI/2,v:0});foto("jemuran");
          waktu=4.4;foto("hembusan");waktu=3;
          $("hujan").click();langit=0;
          Object.assign(m,{x:18.6,z:31,a:-Math.PI/2,v:0});foto("etalasemalam");
          ganti("Kabin");foto("kabinmalam");
          const efekKabin=label=>[...$("efek").children].find(b=>b.textContent.startsWith(label)).click();
          efekKabin("Air kaca");foto("tanpawiper");
          efekKabin("Cahaya kabin");foto("tanpalis");
          efekKabin("Cahaya kabin");efekKabin("Air kaca");
          waktu=3.64;foto("wiperbawah");
          waktu=4.55;$("hujan").click();foto("reda");
          waktu=5.49;foto("parkir");
          await jedaUji();
          if(!c.instrumen.wiper.diam||c.instrumen.wiper.fase!==0)throw Error("Wiper belum parkir");
          waktu=11;Object.assign(m,{x:20.43,z:28.7,a:-Math.PI/2});foto("kedai");
          waktu=12.08;foto("minum");
          function cobaPin(x=-55){
            $("peta").click();
            const r=$("besar").getBoundingClientRect();
            $("besar").onclick({clientX:r.left+u(x)*r.width/240,clientY:r.top+v(-27)*r.height/156});
            if($("kePin").hidden||pratinjau?.[0]!=="Gang Pisang")throw Error("Pin gang");
          }
          cobaPin();$("kePin").click();
          if(panel||tujuan?.[2]!==-28)throw Error("Rute pin");
          $("peta").click();$("hapus").click();
          if(tujuan)throw Error("Hapus pin");
          $("peta").click();
          const petaKopi=$("besar").getBoundingClientRect();
          const [kx,kz]=penanda(kedai);
          $("besar").onclick({clientX:petaKopi.left+u(kx)*petaKopi.width/240,
            clientY:petaKopi.top+v(kz)*petaKopi.height/156});
          if(tujuan!==kedai)throw Error("Penanda kedai gagal");
          frame(1000);
          if(tujuan||$("antar").hidden)throw Error("Belum tiba di kedai");
          m.v=2;$("antar").click();m.v=0;
          if(panel)throw Error("Bisa pesan saat bergerak");
          $("antar").click();$("batalKopi").click();frame(1000);
          if(panel||pesanan)throw Error("Pembatalan menu gagal");
          titipan=true;tujuan=kampung;
          for(const b of $("kopi").querySelectorAll("[data-minum]")){
            $("antar").click();b.click();
            waktu+=3;
            if(b.dataset.minum==="Kopi susu")foto("serah");
            waktu+=.8;frame(1000);$("antar").click();
            if(!pesanan||d.minuman)throw Error("Minuman diambil terlalu awal");
            waktu+=.3;frame(1000);
            if(d.minuman!==b.dataset.minum||$("antar").hidden)throw Error("Minuman belum siap");
            if(d.minuman==="Kopi susu")foto("pesanan");
            $("antar").click();frame(1000);
            if(pesanan||d.minuman||!titipan||tujuan!==kampung)throw Error("Pesanan mengubah titipan");
            waktu+=2.1;frame(1000);
            if(c.instrumen.bawaan?.nama!==b.dataset.minum)throw Error("Gelas salah");
            if(b.dataset.minum==="Kopi susu"){
              ganti("Drone");ganti("Kejar");ganti("Kabin");foto("gelas");
              if(c.instrumen.bawaan?.nama!=="Kopi susu")throw Error("Gelas hilang");
            }
          }
          $("pulih").click();frame(1000);
          if(bawaan||c.instrumen.bawaan)throw Error("Gelas masih ada setelah reset");
          $("hujan").click();waktu=3;
          ganti("Drone");ganti("Kejar");
          Object.assign(m,{x:40,z:30,a:Math.PI,v:0});foto("melatimalam");
          Object.assign(m,{x:21,z:28.4,a:0,v:0});foto("drainase");
          efekKabin("Aliran selokan");foto("tanpaarus");efekKabin("Aliran selokan");
          basah=false;langit=2;
          d.awal();foto("siang");
          await jedaUji();
          Object.assign(m,{x:-73,z:-28,a:-1.57,v:0});foto("rumah");
          basah=true;langit=0;
          Object.assign(m,{x:-52,z:-55,a:.84,v:8});foto("belok");
          Object.assign(m,{x:102,z:8,a:1.57,v:9});foto("pasar");
          Object.assign(m,{x:97,z:24,a:2.88,v:0});foto("los");
          Object.assign(m,{x:102,z:-47,a:1.97,v:7});foto("angkutan");
          d.awal();waktu=0;lalu=0;frame(1000);
          for(let i=1;i<=65;i++){
            if(m.v<10)tombol.add("KeyW");else tombol.delete("KeyW");
            if(m.x>-59&&m.a<1.46)tombol.add("KeyA");else tombol.delete("KeyA");
            frame(1000+100*i);
            if(i%8===0)await jedaUji();
            if(m.a>.72&&!hasil.kemudi)hasil.kemudi=c.toDataURL("image/png").split(",")[1];
          }
          if(m.z<=-47||m.a<1.1)throw Error("Belokan gagal");
          tombol.clear();d.awal();tujuan=null;
          Object.assign(m,{x:-97.5,z:-19,a:-Math.PI/2});
          frame(7600);
          if($("antar").hidden)throw Error("Pedagang tidak ditemukan");
          $("antar").click();
          if(!titipan||tujuan!==kampung)throw Error("Titipan belum diambil");
          cobaPin();$("kembali").click();
          if(!titipan||tujuan!==kampung||pratinjau)throw Error("Pratinjau mengubah titipan");
          cobaPin(-89);$("singgah").click();
          if(!singgah||tujuan!==kampung||!titipan)throw Error("Singgah mengubah titipan");
          const posisi=d.rekam();
          buka("opsi");$("simpan").click();$("pulih").click();
          buka("opsi");$("muat").click();
          if(panel||!singgah||tujuan!==kampung||!titipan||m.v!==0||
             JSON.stringify(d.rekam())!==JSON.stringify(posisi))throw Error("Muat titipan dan posisi");
          $("peta").click();$("lewati").click();
          if(singgah||tujuan!==kampung||!titipan)throw Error("Lewati mengubah titipan");
          cobaPin(-89);$("singgah").click();
          for(let i=1;i<=94;i++){
            tombol.clear();
            if(m.x>=-76.5)tombol.add("Space");else if(m.v<5)tombol.add("KeyW");
            if(m.z< -22&&m.a<-.12)tombol.add("KeyA");
            frame(7600+100*i);
            if(i%8===0)await jedaUji();
            if(m.v>.25&&!$("antar").hidden)throw Error("Penyerahan saat melaju");
          }
          if(singgah)throw Error("Titik singgah tidak dilewati");
          if($("antar").hidden)throw Error("Rumah tidak ditemukan");
          $("antar").click();
          if(titipan||tujuan)throw Error("Titipan belum sampai");
          document.body.innerHTML="<output>"+JSON.stringify(hasil)+"</output>";
        }
        jalankan();
        """)
        sumber = sumber.replace("console.error(e);", "document.body.textContent=String(e)+e.stack;")
        js.write_text(sumber, encoding="utf8")
        url = (folder/"index.html").as_uri() + ("?cat=kuning#m4" if kuning else "")
        with chrome_lokal(folder, timeout=420) as ws:
            kirim, js = kendali(ws)
            kirim("Emulation.setDeviceMetricsOverride", width=880, height=540,
                  deviceScaleFactor=1, mobile=False)
            kirim("Page.navigate", url=url)

            def siap():
                status = js("""document.querySelector('output') ? 'selesai' :
                            location.protocol==='file:' && document.readyState==='complete' &&
                            !document.querySelector('#world') ? 'gagal' : 'tunggu'""")
                if status == "selesai":
                    return True
                if status == "gagal":
                    raise RuntimeError(js("document.body.innerText.slice(0,800)"))

            tunggu(siap, 420)
            nama_foto = js("Object.keys(window.fotoUji=JSON.parse(document.querySelector('output').textContent))")
            data = {nama: js(f"window.fotoUji[{json.dumps(nama)}]") for nama in nama_foto}
        harapan = {"kuning", "gril", "roda", "buritan"} if kuning else {"belakang", "depan", "samping", "remm4", "canting", "cantinggerak", "batik", "batiksiang", "kawung", "kawungangin", "kios1", "kios2", "kios3", "kios4", "kusen", "lampion", "lampionsiang", "malam", "siang", "belok", "pasar", "kemudi", "los", "angkutan", "gang", "gangsiang", "rumah", "isyarat", "melati", "melatimalam", "etalase", "etalasemalam", "jemuran", "hembusan", "kabinmelati", "kabinmalam", "kabinnavigasi", "tanpawiper", "tanpalis", "wiperbawah", "reda", "parkir", "kedai", "minum", "pesanan", "serah", "gelas", "drainase", "tanpaarus"}
        assert set(data) == harapan
        for nama, gambar in data.items():
            (tujuan / (nama+".png")).write_bytes(b64decode(gambar))
        assert len(set(data.values())) == len(data), [
            (a,b) for a in data for b in data if a<b and data[a]==data[b]]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paket", type=Path)
    parser.add_argument("tujuan", type=Path)
    parser.add_argument("--kuning", action="store_true", help="Periksa tautan M4 kuning dan empat sudut orbit")
    args = parser.parse_args()
    rekam(args.paket, args.tujuan, args.kuning)
