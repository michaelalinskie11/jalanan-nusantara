"use strict";

// Dijalankan oleh uji_browser.py sesudah halaman selesai memuat skrip lokal.
(async()=>{
  const $=id=>document.getElementById(id);
  const pesan=document.createElement("output");
  pesan.id="hasil-uji";
  document.body.prepend(pesan);
  if(window.parent!==window){
    new MutationObserver(()=>window.parent.postMessage(pesan.textContent,"*")).observe(pesan,{childList:true});
  }
  const cek=(syarat,nama)=>{if(!syarat)throw Error(nama);};
  const klik=id=>$(id).click();
  function pilih(id,value){
    $(id).value=value;
    $(id).dispatchEvent(new Event("change"));
  }
  const langkah=[];
  try{
    const gl=$("world").getContext("webgl");
    if(location.hash==="#tanpa-webgl"){
      cek(!gl&&!$("fallback").hidden,"Pesan cadangan");
      const map=$("map"),area=$("world").getBoundingClientRect();
      cek(map.getBoundingClientRect().width>area.width*.8,"Peta diperbesar");
      if($("traffic")){
        cek($("garageOpen").hidden,"Garasi memerlukan WebGL");
        klik("demo");klik("start");
        cek(!$("pause").disabled,"Start tanpa WebGL");
        klik("pause");
      }else if($("guard")){
        cek($("photo").hidden,"Foto motor memerlukan WebGL");
        klik("guard");$("events").lastElementChild.click();
        cek($("sector").textContent==="Finis","Replay tanpa WebGL");
      }else{
        $("generasi").value=37;
        $("generasi").dispatchEvent(new Event("input"));
      }
      const ctx=map.getContext("2d");
      cek(ctx.getImageData(0,0,map.width,map.height).data.some(v=>v>0),"Isi peta");
      pesan.textContent="OK Peta tanpa WebGL";
      return;
    }
    cek(gl&&gl.getParameter(gl.CURRENT_PROGRAM),"Inisialisasi WebGL");
    if(document.readyState!=="complete")
      await new Promise(selesai=>window.addEventListener("load",selesai,{once:true}));
    cek($("world").bahanSiap===2,"Tekstur aspal dan beton");
    if($("traffic")){
      const cat=new URLSearchParams(location.search).get("cat");
      cek($("world").dataset.cat===(!cat||cat==="giok"?"#138974":cat==="lasem"?"#cc2033":"#ff762e"),"Pilihan cat");
      // Kendalikan waktu tanpa menunggu satu putaran penuh di setiap percobaan.
      let waktu=performance.now(),frame;
      window.requestAnimationFrame=f=>{frame=f;return 1;};
      window.cancelAnimationFrame=()=>{frame=null;};
      function maju(n=250){
        waktu=Math.max(waktu,performance.now());
        for(let i=0;i<n&&frame;i++)frame(waktu+=201);
      }
      if(["#garasi-malam","#kabin-malam"].includes(location.hash)){
        const kabin=location.hash==="#kabin-malam";
        cek(!$("garagePanel").hidden&&$("garageLight").textContent==="Malam","Tautan malam");
        cek($("garageCabin").getAttribute("aria-pressed")===String(kabin)&&
          !!$("world").kacaDepan===kabin,"Kamera Garasi malam");
        cek($("garageRain").getAttribute("aria-pressed")==="true"&&
          $("dry").getAttribute("aria-pressed")==="true","Hujan pratinjau saja");
        klik("garageClose");
        cek(!$("world").kacaDepan&&!$("banner").hidden&&gl.getError()===gl.NO_ERROR,"Kembali dari Garasi malam");
        langkah.push("malam",kabin?"kabin":"eksterior","pratinjau");
      }else if(location.hash==="#konsisten"){
        for(let k=0;k<3;k++)klik("camera");
        cek($("world").instrumen?.putaran===3&&$("world").instrumen.siap,"Rute tiga putaran");
        cek($("headline").textContent==="Jaga ritme"&&!$("paceHelp").hidden,"Mulai konsistensi");
        klik("start");maju(800);
        cek($("headline").textContent==="Finis bersih"&&$("paceResult").textContent.includes("0 dari 4"),"Tanpa poin AI");
        const langkahTur=$("tourSteps").children;
        langkahTur[2].click();cek($("paceHud").textContent.startsWith("Ruas 1 / Sisa"),"Acuan ruas pertama");
        langkahTur[1].click();cek($("paceHud").textContent==="Catat ruas 1","Lap acuan");
        langkahTur[0].click();cek($("paceHud").textContent==="Pemanasan","Awal");
        cek($("paceCompare").hidden,"Tidak membandingkan lap AI");
        function satuRuas(){
          for(const judul of ["Catat ruas 1","Ruas 1 / Sisa"]){
            for(let i=0;i<400&&frame&&!$("paceHud").textContent.startsWith(judul);i++)maju(1);
            window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW"}));maju(1);
            window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW"}));maju(1);
          }
          maju(800);
        }
        klik("start");satuRuas();
        cek($("paceResult").textContent.includes("pada 1 ruas"),"Kendali pemain "+$("paceResult").textContent);
        cek(!$("paceCompare").hidden&&$("paceRows").textContent.includes("Acuan baru"),"Ritme pertama");
        klik("paceRetry");satuRuas();
        cek($("paceRows").textContent.includes("Sama dengan sebelumnya"),"Ritme berulang");
        $("paceRows").querySelector("button").click();
        cek($("paceHud").textContent.startsWith("Ruas 1 / Sisa"),"Ulas ruas pemain");
        klik("wet");cek($("paceCompare").hidden,"Reset perbandingan saat cuaca berubah");
        klik("tour");cek($("paceHud").hidden&&$("paceHelp").hidden,"Keluar dari konsistensi");
        langkah.push("ritme","empat ruas");
      }else if(location.hash==="#sehari"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("tourDay")&&aktif("dawn"),"Mulai saat fajar");
        klik("start");maju(800);
        const momen=$("tourMoments").children;
        cek(aktif("night")&&momen.length===4&&$("headline").textContent==="Finis bersih","Empat waktu");
        let akhir=Infinity;
        for(const i of [3,2,1,0]){
          momen[i].click();
          cek(+$("timeline").value<akhir&&$("tourClock").textContent.endsWith(["Fajar","Siang","Senja","Malam"][i]),"Momen "+i);
          akhir=+$("timeline").value;
        }
        klik("night");$("tourSteps").children[1].click();
        cek(aktif("night")&&!aktif("tourLight"),"Ganti manual");
        klik("tourLight");cek(!aktif("night")&&!aktif("sunset")&&!aktif("dawn"),"Siang putaran dua");
        klik("tourDay");cek(aktif("sunset"),"Kembali ke jadwal biasa");
        klik("tour");cek($("tourDay").hidden&&!aktif("tourDay"),"Keluar jelajah");
        langkah.push("sehari","empat waktu");
      }else if(location.hash==="#jelajah"){
        cek($("headline").textContent==="Jelajah Cakrawala"&&$("rules").hidden,"Siap jelajah");
        klik("brakeGuide");klik("start");maju(800);
        const tahap=$("tourSteps").children;
        cek($("headline").textContent==="Finis bersih"&&tahap.length===3,"Finis jelajah "+$("headline").textContent);
        cek($("brakeResult").textContent==="9 dari 9 tanpa benturan","Sembilan polisi tidur");
        tahap[2].click();
        cek(+$("timeline").value>70&&$("banner").hidden,"Tinjau putaran ketiga");
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("night")&&aktif("tourLight"),"Malam di putaran ketiga");
        cek($("tourClock").textContent==="Putaran 3/3 · 0,0 s"&&!$("tourClock").hidden,"Jam putaran ketiga");
        tahap[1].click();
        cek($("tourClock").textContent==="Putaran 2/3 · 0,0 s","Jam putaran kedua");
        cek(aktif("sunset")&&!aktif("night"),"Senja di putaran kedua");
        klik("night");tahap[0].click();
        cek(aktif("night")&&!aktif("tourLight"),"Pilihan manual bertahan");
        klik("tourLight");
        cek(!aktif("night")&&!aktif("sunset"),"Siang di awal perjalanan");
        tahap[0].click();
        cek(+$("timeline").value===0&&$("record").textContent==="—","Kembali ke awal");
        const ruas=$("tourRows").querySelectorAll("button");
        cek(ruas.length===8&&!$("tourCompare").hidden,"Perbandingan empat ruas");
        ruas[4].click();
        const awalRuas=+$("timeline").value;
        cek(aktif("sunset")&&awalRuas>45,"Ruas ketiga saat senja");
        ruas[5].click();
        cek(aktif("night")&&+$("timeline").value>awalRuas,"Ruas ketiga saat malam");
        $("tourSteer").querySelector("button").click();
        cek(aktif("photoDash")&&$("photoStatus").textContent.includes("Koreksi setir AI")&&
          $("sector").textContent.includes("Hindari")&&+$("photoTime").value>0,"Koreksi di kabin");
        klik("photoMode");
        klik("tour");klik("start");maju();
        cek($("clock").textContent==="40,8 s"&&$("tourRecap").hidden&&$("tourClock").hidden,"Kembali ke satu putaran");
        langkah.push("jelajah","catatan","satu lap");
      }else if(location.hash==="#latihan-rem"){
        cek(!$("brakeHelp").hidden&&$("mode").textContent==="Kopilot","Kopilot latihan");
        klik("start");
        const arahJalan=new Set();
        let peringatan=false;
        for(let n=0;n<250&&frame;n++){
          maju(1);
          if(!$("cornerHud").hidden)arahJalan.add($("cornerHud").textContent.split(" / ")[0]);
          if(!peringatan&&$("message").textContent.includes("Rem sekarang")){
            peringatan=true;
            const jam=$("clock").textContent;
            klik("brakeGuide");klik("brakeGuide");
            cek($("clock").textContent===jam&&!!frame,"Panduan tanpa reset");
          }
        }
        cek(arahJalan.size===4&&$("cornerHud").hidden,"Empat penanda tugu");
        cek(peringatan&&$("headline").textContent==="Finis bersih"&&$("clock").textContent==="40,8 s","Panduan tidak mengubah lap");
        cek(!$("brakeReport").hidden&&$("brakeResult").textContent==="3 dari 3 tanpa benturan","Ringkasan polisi tidur");
        $("cornerReport").open=true;
        cek($("cornerCamera").options.length===5,"Empat kamera tepi");
        for(const id of ["0","1","2","3"]){
          pilih("cornerCamera",id);
          cek(!$("cornerPlay").hidden&&$("photoRange").parentElement.hidden&&
            $("photoReadout").textContent.includes($("cornerCamera").selectedOptions[0].textContent),"Foto tepi "+id);
        }
        const tengah=+$("timeline").value;
        klik("cornerPlay");cek(+$("timeline").value<tengah,"Sebelum tikungan");
        maju(30);cek(+$("timeline").value>tengah,"Selepas tikungan");
        klik("photoDash");
        const t=+$("photoTime").value;
        $("photoTime").value=t-1.5;$("photoTime").dispatchEvent(new Event("input"));
        cek($("world").instrumen?.belok?.nama==="Cakrawala"&&$("world").instrumen.putaran===1,"Navigasi ke tugu terakhir");
        pilih("cornerCamera","2");
        klik("photoFocus");cek($("cornerPlay").hidden&&!$("photoRange").parentElement.hidden,"Tinggalkan kamera tepi");
        pilih("cornerCamera","0");
        klik("photoMode");cek($("cornerPlay").hidden&&$("cornerCamera").value==="","Tutup tepi");
        klik("cornerReel");maju(35);
        cek($("cornerCamera").value==="1"&&$("cornerReel").textContent.endsWith("2/4"),"Sorotan kedua");
        klik("cornerReel");cek(!frame&&$("cornerCamera").value==="1","Stop sorotan");
        klik("cornerReel");maju(160);
        cek($("cornerCamera").value==="3"&&$("cornerReel").getAttribute("aria-pressed")==="false","Selesai sorotan");
        klik("photoMode");
        const sudut=$("cornerSteps").children;
        cek(sudut.length===4,"Empat tikungan");
        let waktuRem=-1;
        for(const b of sudut){
          b.click();
          cek(!b.disabled&&b.textContent.includes("km/j")&&+$("timeline").value>waktuRem,"Tinjau titik rem");
          waktuRem=+$("timeline").value;
        }
        let lalu=0;
        for(const tombol of $("brakeSteps").children){
          tombol.click();
          cek(+$("timeline").value>lalu&&tombol.textContent.includes("AI")&&$("brakeDetail").textContent.includes("saat melintas"),"Tinjau tiap polisi tidur");
          lalu=+$("timeline").value;
        }
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar latihan");
        klik("start");
        let jejak=false;
        for(let n=0;n<250&&frame;n++){
          maju(1);
          if($("message").textContent.includes("Titik rem lap lalu"))jejak=true;
        }
        cek(jejak&&$("cornerSteps").textContent.includes("Titik sama")&&$("clock").textContent==="40,8 s","Acuan rem percobaan kedua");
        klik("wet");klik("start");maju();
        cek(!$("cornerSteps").textContent.includes("Titik sama"),"Acuan terhapus setelah cuaca berubah");
        langkah.push("latihan rem");
      }else if(location.hash==="#ruko"){
        cek(!$("shopView").hidden&&$("shopFocus").value==="-4"&&$("garageMetal").hidden,"Ruko awal");
        const pasang=window.setInterval,lepas=window.clearInterval;
        let ganti=null;
        try{
          window.setInterval=(fn,ms)=>{cek(ms===4000,"Durasi tur");ganti=fn;return 77;};
          window.clearInterval=id=>{cek(id===77,"Pengatur tur");ganti=null;};
          klik("shopRead");
          cek($("world").isiPapan[0]==="LAUK HARI INI","Menu warung");
          cek($("shopView").scrollWidth<=$("shopView").clientWidth+1,"Lebar pilihan ruko");
          klik("shopTour");
          const daftar=["TERSEDIA","SEDUHAN","SOTO","MENU","SERVIS","LAUK HARI INI"];
          for(const x of ["9","22","35","48","61","-4"]){
            ganti();cek($("shopFocus").value===x,"Tur "+x);
            cek($("world").isiPapan[0]===daftar.shift(),"Papan toko "+x);
          }
          klik("shopTour");cek(!ganti,"Jeda tur");
          klik("shopRead");cek(!$("world").isiPapan,"Kembali ke etalase");
          klik("shopTour");$("garageZoom").dispatchEvent(new Event("input",{bubbles:true}));
          cek(!ganti,"Zoom manual menghentikan tur");
          klik("shopTour");pilih("shopFocus","9");cek(!ganti,"Pilih toko menghentikan tur");
        }finally{window.setInterval=pasang;window.clearInterval=lepas;}
        for(const x of ["9","22","35","48","61","-4"]){
          pilih("shopFocus",x);
          cek($("garageAngle").max==="45"&&$("garageAngle").value===(x==="22"?"-22":x==="35"?"-16":"0"),"Sudut ruko "+x);
        }
        klik("garageRain");
        const asli=HTMLAnchorElement.prototype.click;
        try{
          let nama;
          HTMLAnchorElement.prototype.click=function(){nama=this.download;};
          klik("garageSave");cek(nama.endsWith("ruko-4-hujan.png"),"PNG warung nasi");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        klik("garageCabin");cek($("shopView").hidden,"Kabin tanpa daftar etalase");
        klik("garageOutside");
        cek($("shopFocus").value===""&&$("garageAngle").max==="180","Parkir kembali");
        klik("garageGo");maju();
        cek($("headline").textContent==="Finis bersih","Finis dari ruko");
        langkah.push("enam etalase","garasi");
      }else if(location.hash==="#etalase"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("garageShop")&&aktif("garageRain")&&$("garageLight").textContent==="Malam","Etalase malam hujan");
        klik("garageDash");
        cek($("world").instrumen.x===18.8&&$("world").instrumen.z===-63.6,"Peta etalase");
        klik("garageHall");
        cek(!aktif("garageShop")&&aktif("garageHall"),"Dari etalase ke pendopo");
        klik("garageShop");
        cek(!aktif("garageHall")&&!aktif("garageSpot")&&$("garageAngle").value==="-60","Kembali ke etalase");
        const asli=HTMLAnchorElement.prototype.click;
        try{
          let png=false;
          HTMLAnchorElement.prototype.click=function(){png=this.download.includes("etalase-")&&this.href.startsWith("data:image/png");};
          klik("garageSave");
          cek(png,"Ekspor etalase");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        klik("garageShop");klik("garageDash");
        cek($("world").instrumen.x===ARENA.start-.5&&$("world").instrumen.z===-ARENA.z,"Keluar dari etalase");
        klik("garageShop");klik("garageGo");maju();
        cek($("headline").textContent==="Finis bersih"&&$("garagePanel").hidden,"Balap dari etalase");
        cek(gl.getError()===0&&document.documentElement.scrollWidth<=innerWidth+1,"Tampilan etalase");
        langkah.push("etalase","PNG","finis");
      }else if(location.hash==="#pendopo"||location.hash==="#pendopo-malam"){
        const basah=location.hash==="#pendopo-malam";
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("garageHall")&&!aktif("garageSpot")&&$("garageLight").textContent===(basah?"Malam":"Senja")&&
          aktif("garageRain")===basah,"Pendopo sesuai tautan");
        cek($("garageAngle").value==="104"&&$("garageZoom").value==="80","Pembingkaian pendopo");
        klik("garageDash");
        cek($("world").instrumen.x===78&&$("world").instrumen.z===-47.5,"Peta pelataran");
        klik("garageSpot");
        cek(aktif("garageSpot")&&!aktif("garageHall"),"Pindah ke warung");
        klik("garageHall");
        cek(aktif("garageHall")&&!aktif("garageSpot")&&$("garageAngle").value==="104","Kembali ke pendopo");
        if(!basah){klik("garageLight");klik("garageRain");}
        const asli=HTMLAnchorElement.prototype.click;
        let nama;
        try{
          HTMLAnchorElement.prototype.click=function(){nama=this.download;};
          klik("garageSave");
          cek(nama.includes("pendopo-"),"Nama PNG pendopo");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        klik("garageHall");klik("garageDash");
        cek($("world").instrumen.x===ARENA.start-.5&&$("world").instrumen.z===-ARENA.z,"Kembali ke start");
        klik("garageHall");klik("garageGo");maju();
        cek($("headline").textContent==="Finis bersih"&&$("garagePanel").hidden,"Balap dari pendopo");
        cek(gl.getError()===0&&document.documentElement.scrollWidth<=innerWidth+1,"Tampilan pendopo");
        langkah.push("pendopo","peta","PNG","finis");
      }else if(location.hash==="#angkringan"){
        const sudut=innerWidth<540?"-76":"-62";
        cek($("garageAngle").value===sudut&&$("garageLight").textContent==="Malam","Sudut angkringan");
        cek($("garageRain").getAttribute("aria-pressed")==="false","Malam kering");
        klik("garageDash");
        cek($("world").instrumen.x===73.5,"Peta parkir");
        klik("garageSpot");klik("garageDash");
        cek($("world").instrumen.x===ARENA.start-.5&&$("world").instrumen.z===-ARENA.z,"Peta posisi awal");
        klik("garageSpot");
        cek($("garageAngle").value===sudut,"Pulihkan sudut parkir");
        const asli=HTMLAnchorElement.prototype.click;
        let nama;
        try{
          HTMLAnchorElement.prototype.click=function(){nama=this.download;};
          klik("garageSave");
          cek(nama.includes("warung-"),"Nama foto warung");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        klik("garageGo");maju();
        cek($("headline").textContent==="Finis bersih"&&$("garagePanel").hidden,"Balap sesudah parkir");
        cek(gl.getError()===0&&document.documentElement.scrollWidth<=innerWidth+1,"Tampilan warung");
        langkah.push("angkringan","peta","PNG","finis");
      }else if(location.hash==="#metalik"){
        cek(!$("garagePanel").hidden&&$("garageAngle").value==="-158"&&$("garageZoom").value==="150","Sorot kap kupe");
        cek($("garageLight").textContent==="Senja"&&$("garageMetal").getAttribute("aria-pressed")==="true","Cat senja");
        cek($("garageMetal").hidden===!$("world").catTersedia,"Cat setelah tekstur siap");
        langkah.push("metalik");
      }else if(location.hash==="#garasi"){
        cek(!$("garagePanel").hidden&&$("banner").hidden&&$("clock").textContent==="0,0 s","Garasi sebelum start");
        const program=gl.getParameter(gl.CURRENT_PROGRAM);
        const basah=()=>gl.getUniform(program,gl.getUniformLocation(program,"cuaca"))[0];
        const rinci=gl.getUniformLocation(program,"rinci");
        const pantulan=gl.getUniformLocation(program,"pantulanKota");
        cek($("garageMetal").hidden===!$("world").catTersedia,"Tombol cat saat pertama masuk");
        const salin=gl.copyTexSubImage2D,arah=[],air=[];
        gl.copyTexSubImage2D=function(...args){
          if(args[0]===gl.TEXTURE_2D)air.push(args.slice(-2));
          else arah.push(args[0]-gl.TEXTURE_CUBE_MAP_POSITIVE_X);
          return salin.apply(this,args);
        };
        cek(basah()===0,"Garasi mulai kering");
        if(rinci){
          const cat=()=>$("world").toDataURL();
          const sudut=$("garageAngle").value;
          klik("garageMetal");const standar=cat();
          klik("garageMetal");const metalik=cat();
          klik("garageMetal");
          cek(!$("garageMetal").hidden&&standar!==metalik&&cat()===standar,"Perbandingan cat pada kamera tetap");
          klik("garageMetal");
          cek(arah.length===0&&$("garageAngle").value===sudut&&basah()===0,"Cat memakai ulang pantulan kota");
        }
        klik("garageRain");
        cek(air.length===1&&Math.max(...air[0])<=512,"Cermin jalan basah beresolusi terbatas");
        const area=gl.getParameter(gl.VIEWPORT);
        cek(area[2]===gl.drawingBufferWidth&&area[3]===gl.drawingBufferHeight&&
          !gl.getUniform(program,gl.getUniformLocation(program,"aspalBasah")),"Pulihkan viewport sesudah genangan");
        cek(basah()>.99&&$("dry").getAttribute("aria-pressed")==="true","Hujan hanya pratinjau");
        if(rinci){
          cek(gl.getUniform(program,rinci),"Detail tetes air");
          cek(gl.getUniform(program,pantulan)&&arah.join()==="0,1,2,3,4,5","Enam sisi kota saat hujan");
          cek(gl.getError()===gl.NO_ERROR&&gl.getParameter(gl.ACTIVE_TEXTURE)===gl.TEXTURE0,"Pulihkan tekstur");
          klik("light");
          cek(air.length===1,"Mode ringan melewati cermin jalan");
          cek($("garageMetal").hidden,"Grafis ringan tanpa cat metalik");
          cek(!gl.getUniform(program,pantulan),"Lewati pantulan kota di mode ringan");
          cek(!gl.getUniform(program,rinci)&&basah()>.99,"Mode ringan melewati tetes air");
          klik("light");
        }
        klik("garageSide");cek($("garageReadout").textContent==="90°","Sudut samping");
        $("garageAngle").value=-42;
        $("garageAngle").dispatchEvent(new Event("input"));
        cek($("garageReadout").textContent==="-42°","Penggeser garasi");
        cek(arah.length===(rinci?6:0),"Pakai ulang lingkungan ketika kamera berputar");
        for(const nama of ["Malam","Siang","Senja"]){
          klik("garageLight");cek($("garageLight").textContent===nama,"Cahaya "+nama);
        }
        gl.copyTexSubImage2D=salin;
        cek(arah.length===(rinci?24:0),"Perbarui lingkungan setiap perubahan cahaya");
        let foto;
        const asli=HTMLAnchorElement.prototype.click;
        try{
          HTMLAnchorElement.prototype.click=function(){foto=[this.download,this.href.slice(0,22)];};
          klik("garageWheel");
          cek($("garageAngle").value==="28"&&!$("world").kacaDepan,"Kamera roda depan");
          klik("garageSave");
          cek(foto[0].includes("garasi-roda-28deg-100pct"),"PNG roda depan");
          klik("light");
          cek($("garageWheel").getAttribute("aria-pressed")==="true"&&gl.getError()===0,"Roda grafis ringan");
          klik("light");
          klik("garageSide");
          cek($("garageAngle").value==="0","Roda lurus");
          klik("garageOutside");
          cek($("garageAngle").value==="-42"&&gl.getError()===0,"Pulihkan eksterior dari roda");
          klik("garageSave");
          cek(foto[0].includes("garasi-318deg")&&foto[1]==="data:image/png;base64,","PNG garasi");
          klik("garageCabin");
          if(rinci)cek(!gl.getUniform(program,rinci)&&!gl.getUniform(program,pantulan),"Tanpa lapisan cat pada interior");
          if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
            const hujan=()=>$("rain").toDataURL();
            const awal=hujan();
            maju(2);
            cek(awal!==hujan()&&$("clock").textContent==="0,0 s","Gerak hujan terpisah dari lap");
          }
          cek($("garageAngle").value==="0"&&$("garageSide").textContent==="Lurus","Kabin menghadap depan");
          if($("world").clientWidth>=560)cek($("world").spion,"Spion kabin");
          $("garageZoom").value=125;
          $("garageZoom").dispatchEvent(new Event("input"));
          $("garageAngle").value=73;
          $("garageAngle").dispatchEvent(new Event("input"));
          cek($("garageAngle").value==="55"&&basah()>.99,"Batas pandangan kabin saat hujan");
          cek(!$("world").spion,"Spion tengah keluar dari pandangan");
          klik("garageSave");
          cek(foto[0].includes("garasi-kabin-55deg-125pct-hujan"),"PNG kabin");
          klik("garageOutside");
          cek(!$("world").spion&&$("garageAngle").value==="-42"&&$("garageZoom").value==="100","Pulihkan eksterior");
          klik("garageCabin");
          cek($("garageAngle").value==="55"&&$("garageZoom").value==="125","Pulihkan kabin");
          klik("garageDash");
          cek($("world").instrumen?.siap&&$("garageAngle").value==="37"&&$("garageZoom").value==="155","Peta garasi");
          klik("garageSide");
          cek($("garageAngle").value==="0","Luruskan pandangan");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar garasi");
        $("garageAngle").dispatchEvent(new KeyboardEvent("keydown",{code:"Escape",bubbles:true}));
        cek(!$("banner").hidden&&$("garagePanel").hidden,"Kembali ke start");
        cek(!frame,"Animasi pratinjau berhenti");
        cek(basah()===0&&$("clock").textContent==="0,0 s","Pulihkan cuaca dan jam balapan");
        klik("garageOpen");klik("garageGo");maju();
        cek($("headline").textContent==="Finis bersih"&&$("garagePanel").hidden&&
          !document.querySelector(".console").classList.contains("garasi"),"Balap dari garasi");
        langkah.push("garasi","PNG","finis",innerWidth+"px");
      }else if(location.hash==="#jarak"){
        cek($("headline").textContent==="Jaga jarak"&&!$("gapHelp").hidden,"Pintasan jarak");
        klik("start");maju(23);
        cek(!$("gapHud").hidden&&$("gapDistance").textContent.includes(" m"),"Jarak saat balap");
        klik("pause");cek($("gapHud").hidden,"Jarak saat jeda");
        klik("pause");maju(500);
        cek(!$("gapReport").hidden&&!$("gapWatch").hidden,"Tidak ada rekaman jarak");
        klik("gapWatch");
        cek($("gapHud").classList.contains("onTarget")&&+$("gapProgress").value>0,"Jarak saat tinjau");
        cek($("gapLine").getAttribute("d").includes("L")&&$("gapReadout").textContent.includes("Dalam rentang"),"Grafik jarak");
        const penanda=$("gapCursor").getAttribute("d");
        $("gapTick").value=0;$("gapTick").dispatchEvent(new Event("input"));
        cek(+$("timeline").value===0&&$("gapCursor").getAttribute("d")!==penanda&&
          $("gapReadout").textContent.includes("Terlalu jauh"),"Sinkronisasi jarak di start");
        klik("watchCoach");
        const fokus=$("focusLap").textContent;
        cek(fokus.includes("Jaga jarak · ")&&fokus.includes("Pedal sebelumnya · AI")&&
          fokus.startsWith("Detik "+$("when").textContent.slice(0,-2)+" · "),"Fokus pelatih jarak "+fokus);
        const penuh=$("gapTick").max,detik=$("timeline").value;
        klik("gapZoom");
        cek(+$("gapTick").max<+penuh&&$("timeline").value===detik&&
          $("gapZoom").textContent==="Seluruh lap","Perbesar rentang pelatih");
        klik("gapZoom");
        cek($("gapTick").max===penuh&&$("timeline").value===detik,"Pulihkan grafik");
        klik("gapZoom");
        $("timeline").value=0;$("timeline").dispatchEvent(new Event("input"));
        cek(+$("gapTick").value===0&&$("gapTick").max===penuh,"Keluar rentang grafik");
        const asli=window.fetch;
        let konteks;
        window.fetch=async(_,opsi)=>{
          konteks=JSON.parse(opsi.body);
          return {ok:true,json:async()=>({model:"uji",saran:"Tinjau jarak"})};
        };
        await $("askCoach").onclick();
        window.fetch=asli;
        cek($("askCoach").hidden&&konteks.startsWith("Jaga jarak · ")&&konteks.includes(fokus)&&
          $("coachAnswer").textContent.includes("Tinjau jarak"),"Saran jarak dari pelatih");
        cek($("gapCompare").hidden&&!$("gapOldLine").getAttribute("d"),"Pertama tanpa pembanding");
        const garisAwal=$("gapLine").getAttribute("d");
        klik("again");maju(41);
        window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyS"}));maju(7);
        window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyS"}));maju(500);
        // Panjang lap berbeda. Koordinat X mengikuti rentang waktu lap baru.
        const garisLama=$("gapOldLine").getAttribute("d");
        const tinggi=d=>d.split(/[LM]/).slice(1).map(p=>p.split(" ")[1]).join(",");
        cek(!$("gapCompare").hidden&&$("gapCompare").textContent.includes("lebih lama")&&
          tinggi(garisLama)===tinggi(garisAwal)&&tinggi($("gapLine").getAttribute("d"))!==tinggi(garisAwal),
          "Dua percobaan jarak "+$("gapCompare").textContent);
        cek($("gapOldValue").textContent.includes("sudah berakhir"),"Akhir lap lama");
        cek($("gapReadout").textContent.includes("Akhir lap")&&!$("pedalDiff").hidden,"Batas interval pedal");
        const pedalLama=$("pedalOldLine").getAttribute("d");
        cek(pedalLama.includes("H")&&pedalLama!==$("pedalLine").getAttribute("d"),"Dua jejak pedal");
        klik("gapZoom");
        cek($("pedalOldLine").getAttribute("d")!==pedalLama,"Skala pedal lama");
        cek($("gapOldLine").getAttribute("d")!==garisLama,"Skala pembanding ikut berubah");
        $("gapTick").value=$("gapTick").min;$("gapTick").dispatchEvent(new Event("input"));
        cek($("gapOldValue").textContent.includes(" m"),"Baca jarak sebelumnya");
        klik("pedalDiff");
        cek($("gapReadout").textContent.includes("Pemain · Rem 100%")&&$("gapOldValue").textContent.includes("AI ·")&&
          $("pedalCursor").getAttribute("d").split(" ")[0]===$("gapCursor").getAttribute("d").split(" ")[0],
          "Ambil alih pedal "+$("gapReadout").textContent+" / "+$("gapOldValue").textContent);
        $("scenario").value="halte";
        $("scenario").dispatchEvent(new Event("change"));
        cek($("gapHud").hidden&&$("gapHelp").hidden&&$("report").hidden,"Keluar dari latihan");
        langkah.push("jarak","jeda","tinjau");
      }else if(location.hash==="#menyalip"){
        cek($("headline").textContent==="Latihan menyalip"&&$("camera").textContent.endsWith("Kabin"),"Pintasan latihan");
        cek($("night").getAttribute("aria-pressed")==="true"&&$("wet").getAttribute("aria-pressed")==="true","Malam basah");
        klik("start");maju();
        cek(!$("passReport").hidden,"Tidak ada momen menyalip "+$("headline").textContent);
        cek($("passGas").getAttribute("d")&&$("passManual").getAttribute("d")==="","Jejak pedal AI");
        cek($("askPass").hidden&&$("passSummary").textContent.includes("sepenuhnya oleh AI"),"Ringkasan manuver offline");
        const kirimAsli=window.fetch;
        let terima,fakta;
        window.fetch=(_,opsi)=>new Promise(resolve=>{terima=resolve;fakta=JSON.parse(opsi.body);});
        const lama=$("askPass").onclick();
        cek($("askCoach").disabled&&fakta.startsWith("Manuver menyalip · ")&&
          fakta.includes($("passSummary").textContent),"Konteks manuver lokal");
        $("passList").dispatchEvent(new Event("change"));
        terima({ok:true,json:async()=>({model:"uji",saran:"Kedaluwarsa"})});
        await lama;
        cek(!$("askCoach").disabled&&!$("passAnswer").textContent,"Abaikan manuver lama");
        window.fetch=async()=>({ok:true,json:async()=>({model:"uji",saran:"Tinjau pedal"})});
        await $("askPass").onclick();
        cek($("passAnswer").textContent.includes("Tinjau pedal"),"Pelatih manuver");
        window.fetch=kirimAsli;
        const titik=$("passTick").value;
        $("passTick").value=$("passTick").min;
        $("passTick").dispatchEvent(new Event("input"));
        cek(+$("passTick").value<+titik&&Math.abs(+$("timeline").value-+$("passTick").value/10)<1e-6,
          "Sinkron waktu grafik pedal");
        cek($("passReadout").textContent.includes("AI")&&$("passCursor").getAttribute("d")!==$("passMark").getAttribute("d"),"Pembacaan pedal");
        klik("passSlow");const t0=+$("timeline").value;
        maju(4);
        cek($("passSlow").textContent==="Hentikan"&&+$("timeline").value>t0,"Gerak lambat menyalip");
        klik("passAt");
        cek($("passSlow").textContent==="Putar ½×"&&(!$("sideRight").hidden||!$("sideLeft").hidden),"Pindah ke titik sejajar");
        cek($("passTick").value===titik&&$("passCursor").getAttribute("d")===$("passMark").getAttribute("d"),
          "Kursor sejajar");
        klik("passSlow");maju(3);
        cek(!$("pause").disabled&&$("pause").textContent==="Stop ½×","Kontrol dari Kabin");
        klik("pause");
        const t1=$("timeline").value;maju(6);
        cek($("timeline").value===t1&&$("pause").disabled,"Hentikan tinjauan");
        klik("passSlow");maju(150);
        cek($("passSlow").textContent==="Putar ½×","Akhir tinjauan");
        klik("tour");klik("passPractice");
        cek($("tour").getAttribute("aria-pressed")==="false"&&$("scenario").value==="halte"&&$("report").hidden,"Ulang dari jelajah");
        langkah.push("menyalip","Kabin","putar");
      }else if(location.hash==="#lampu"){
        cek($("scenario").value==="lampu"&&!$("signalHelp").hidden,"Latihan lampu");
        klik("start");maju(62);
        cek($("speed").textContent==="0"&&$("message").textContent.includes("Tunggu"),"Menunggu hijau");
        klik("pause");const tetap=$("clock").textContent;maju(5);
        cek($("clock").textContent===tetap,"Jeda lampu");
        klik("pause");maju();
        cek($("headline").textContent==="Finis bersih","Melanjutkan saat hijau");
        cek($("focusLap").textContent.includes("Lampu berubah hijau"),"Pelatih membaca waktu pergantian lampu");
        const momen=[...$("moments").children];
        momen.find(b=>b.textContent.startsWith("Berhenti di garis")).click();
        cek($("message").textContent.includes("Tunggu"),"Rekaman merah");
        momen.find(b=>b.textContent.startsWith("Lampu hijau")).click();
        cek($("message").textContent.includes("Hijau"),"Rekaman hijau");
        klik("manual");klik("start");
        window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW"}));maju();
        window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW"}));
        cek($("headline").textContent==="Menerobos lampu merah","Pelanggaran "+$("headline").textContent);
        cek($("focusLap").textContent.includes("garis putih"),"Pelatih membahas garis berhenti");
        langkah.push("lampu","jeda","rekaman","pelanggaran");
      }else if(location.hash==="#angkot"){
        const naik=()=>$("rideBus").getAttribute("aria-pressed")==="true";
        cek(naik()&&$("headline").textContent==="Naik angkot","Naik angkot");
        klik("start");maju();
        cek($("headline").textContent==="Finis bersih","Kupe AI finis");
        const ke=t=>{$("timeline").value=t;$("timeline").dispatchEvent(new Event("input"));};
        ke(7);
        cek($("sector").textContent.endsWith("Di halte")&&$("speed").textContent==="0"&&
          $("message").textContent==="Halte Cakrawala","Angkot berhenti");
        klik("map");cek($("map").getAttribute("aria-label").includes("Angkot 1, 0 km/j"),"Peta angkot");
        klik("map");
        cek(!$("busChoice").hidden&&$("busNumber").options.length===3,"Pilihan angkot");
        const simpan=HTMLAnchorElement.prototype.click;
        let tiket;
        try{
          HTMLAnchorElement.prototype.click=function(){tiket=this;};
          cek(!$("busTicket").hidden,"Tiket tersedia");
          klik("busTicket");
          cek(tiket.download==="cakrawala-angkot-1-7.0s.png"&&tiket.href.startsWith("data:image/png")&&
            +$("timeline").value===7,"Tiket halte selatan");
        }finally{HTMLAnchorElement.prototype.click=simpan;}
        pilih("busNumber","3");
        cek($("camera").textContent.endsWith("Angkot 2")&&+$("timeline").value===7,"Pindah tanpa mengubah waktu");
        const berhenti=[...$("moments").children].filter(b=>b.textContent.startsWith("Halte "));
        cek(berhenti.length===3,"Tiga halte");
        for(const b of berhenti){
          b.click();
          cek($("speed").textContent==="0"&&$("sector").textContent.endsWith("Di halte")&&
            b.textContent.includes($("busNumber").selectedOptions[0].textContent),"Pilih kendaraan yang berhenti");
        }
        pilih("busNumber","0");
        klik("night");klik("light");ke(12);
        cek(+$("speed").textContent>0&&naik(),"Berangkat dari halte");
        klik("camera");cek(!naik()&&$("busTicket").hidden&&$("camera").textContent.endsWith("Kejar"),"Kembali ke kupe");
        klik("rideBus");ke(7);
        cek(naik()&&$("speed").textContent==="0","Naik dari rekaman");
        klik("assist");
        cek($("rideBus").hidden&&!naik()&&$("camera").textContent.endsWith("Kejar"),"Kopilot kembali ke kupe");
        klik("demo");klik("wet");klik("rideBus");klik("start");maju();
        ke(7);
        const lapisan=$("rain").getContext("2d");
        const alfa=(x,y)=>lapisan.getImageData(x,y,1,1).data[3];
        cek($("world").kacaAngkot?.length===3&&alfa(480,270)>0&&!alfa(480,3)&&!alfa(480,535),"Air hanya di kaca angkot");
        const semula=$("world").kacaAngkot[1][0][0];
        for(const arah of ["3.6","-3.6","1.22"]){
          pilih("busView",arah);
          const x=$("world").kacaAngkot[1][0][0];
          cek(Number.isFinite(x)&&Math.sign(x-semula)===Math.sign(+arah-1.22)&&
            +$("timeline").value===7&&$("speed").textContent==="0","Menoleh "+arah);
        }
        klik("camera");cek(!$("world").kacaAngkot&&alfa(480,3)>0,"Pulihkan hujan Kejar");
        langkah.push("penumpang","halte","kupe");
      }else if(location.hash==="#halte"){
        cek($("scenario").value==="halte"&&!$("stopHelp").hidden,"Tautan halte");
        klik("start");maju();
        cek($("headline").textContent==="Finis bersih","Kopilot halte");
        cek($("focusLap").textContent.includes("Angkot berhenti di halte"),"Fokus halte "+$("focusLap").textContent);
        const halte=[...$("moments").children].filter(b=>b.textContent.startsWith("Halte "));
        cek(halte.length===3,"Tiga pemberhentian");
        halte[0].click();
        cek($("stopStatus").textContent==="Angkot di halte · 1","Rekaman penumpang");
        for(let i=0;i<3;i++)klik("camera");
        const geser=t=>{
          $("timeline").value=t;
          $("timeline").dispatchEvent(new Event("input"));
        };
        geser(7.4);
        klik("map");
        cek($("map").getAttribute("aria-label").includes("Jl. Kelapa")&&+$("timeline").value===7.4,"Peta belokan");
        $("map").dispatchEvent(new KeyboardEvent("keydown",{code:"Space",bubbles:true}));
        cek($("map").getAttribute("aria-pressed")==="false","Matikan arah dengan spasi");
        geser(7.4);
        cek(!$("sideRight").hidden&&$("sideLeft").hidden,"Angkot di sisi kanan Kabin");
        const kecil=$("world").clientWidth<560;
        cek($("raceHud").classList.contains("compactDash")===kecil&&$("dashPedal").hidden===!kecil,
          "Ukuran panel Kabin");
        if(kecil){
          const bacaPedal=()=>{
            const info=$("world").instrumen;
            cek($("dashPedal").textContent.includes(Math.abs(info.pedal)+"%"),"Pedal panel ringkas");
            cek($("dashPedal").classList.contains("braking")===(info.pedal<0),"Warna pedal");
            cek($("raceHud").getBoundingClientRect().right<$("map").getBoundingClientRect().left,
              "Panel Kabin menutup peta");
          };
          bacaPedal();
          for(let i=1;i<=40;i++){
            geser(i);
            if($("world").instrumen.pedal<0)break;
          }
          cek($("world").instrumen.pedal<0,"Temukan saat mengerem");
          bacaPedal();geser(7.4);
        }
        klik("light");cek(!$("sideRight").hidden,"Indikator tetap ada saat grafis ringan");klik("light");
        geser(0);cek($("sideRight").hidden&&$("sideLeft").hidden,"Bersihkan saat mundur");
        geser(7.4);klik("camera");
        cek($("dashPedal").hidden&&!$("raceHud").classList.contains("compactDash"),"Pulihkan HUD Drone");
        cek($("sideRight").hidden&&$("sideLeft").hidden,"Sembunyikan di Drone");
        const kanan=[...$("sideSteps").children].find(b=>b.textContent.startsWith("Kanan"));
        cek(!$("sideReview").hidden&&kanan,"Rentang indikator kanan");
        kanan.click();
        cek($("camera").textContent.endsWith("Kabin")&&!$("sideRight").hidden,"Tinjau sisi kanan di Kabin");
        cek(!$("passReport").hidden&&$("passList").length>0,"Ada rekaman menyalip");
        cek($("passDetail").textContent.includes("angkot di kanan"),"Angkot pertama di kanan");
        klik("passBefore");const awalSusul=+$("timeline").value;
        klik("passAt");const tengahSusul=+$("timeline").value;
        cek(!$("sideRight").hidden&&$("camera").textContent.endsWith("Kabin"),"Sejajar dengan angkot");
        klik("passAfter");
        cek(awalSusul<tengahSusul&&tengahSusul<+$("timeline").value,"Urutan saat menyalip");
        pilih("scenario","0");
        cek($("stopHelp").hidden&&!$("trafficHelp").hidden,"Kembali ke lalu lintas biasa");
        langkah.push("halte","rekaman");
      }else if(location.hash==="#tiang"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        if(innerWidth<=680&&innerWidth<=innerHeight){
          const atas=document.querySelector(".garageHead").getBoundingClientRect();
          const bawah=document.querySelector(".garageFoot").getBoundingClientRect();
          const gambar=$("world").getBoundingClientRect();
          cek(atas.bottom<=gambar.top+1&&bawah.top>=gambar.bottom-1,"Kontrol tidak menutup Garasi");
          cek(atas.height<=86,"Dua baris tombol atas");
        }
        cek(aktif("garageLamp")&&aktif("night")&&aktif("garageRain"),"Parkir malam basah");
        cek(!$("lampView").hidden&&$("lampDistance").textContent==="-6 m","Posisi awal");
        cek($("lampView").scrollWidth<=$("lampView").clientWidth+1,"Lebar kontrol parkir");
        for(const posisi of [0,6,-6]){
          $("lampOffset").value=posisi;
          $("lampOffset").dispatchEvent(new Event("input"));
          cek($("lampDistance").textContent===(posisi>0?"+":"")+posisi+" m","Jarak tiang");
        }
        klik("garageHall");cek(!aktif("garageLamp")&&$("lampView").hidden,"Kembali pendopo");
        klik("garageLamp");cek(!aktif("garageHall")&&aktif("garageLamp"),"Kembali tiang");
        cek(gl.getError()===0,"Parkir WebGL");
        langkah.push("tiang","bayangan");
      }else if(location.hash==="#fajar"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        const pagi=()=>aktif("dawn")&&aktif("garageDawn")&&!aktif("night")&&!aktif("sunset");
        cek(pagi()&&!$("garagePanel").hidden&&$("garageAngle").value==="-38"&&$("garageZoom").value==="80","Garasi fajar");
        const baris=$("garageLight").parentElement.children;
        cek(Array.from(baris).every(b=>b.clientHeight===baris[0].clientHeight&&b.scrollWidth<=b.clientWidth+1),"Tombol Garasi sejajar");
        const panel=$("efek"),efek=panel.querySelectorAll("button[data-efek]");
        panel.open=true;
        cek(efek.length>=15,"Pilihan grafis");
        const ada=new Set();
        for(const nama of ["hujan","lampu","kota"]){
          pilih("grupEfek",nama);
          for(const b of efek)if(!b.hidden){
            ada.add(b.dataset.efek);
            cek(b.clientHeight>=40&&b.scrollWidth<=b.clientWidth+1,"Ukuran "+b.dataset.efek);
          }
          cek(panel.scrollWidth<=panel.clientWidth+1,"Lebar panel "+nama);
        }
        cek(ada.size===efek.length,"Setiap efek bisa ditemukan");
        const film=panel.querySelector('[data-efek="film"]');
        klik("efekB");film.click();
        cek($("world").dataset.film==="tidak"&&$("bedaEfek").textContent.includes("Warna film"),"Simpan B");
        klik("lihatEfek");
        cek(!$("bandingGarasi").hidden&&aktif("bandingB"),"Panel perbandingan");
        klik("bandingA");cek(aktif("efekA"),"Sinkron A");
        klik("bandingB");cek(aktif("efekB"),"Sinkron B");
        klik("aturEfek");cek(panel.open&&$("bandingGarasi").hidden,"Kembali ke efek");
        klik("lihatEfek");klik("akhirBanding");
        cek(!document.querySelector(".garageHead").hidden,"Pulihkan kontrol Garasi");
        klik("efekA");
        cek($("world").dataset.film==="ya"&&pagi(),"Pulihkan A tanpa mengganti waktu");
        klik("efekB");
        cek($("world").dataset.film==="tidak","Pulihkan B");
        klik("efekA");klik("salinEfek");klik("efekB");
        cek($("world").dataset.film==="ya"&&$("bedaEfek").textContent.includes("sama"),"Salin A");
        klik("efekA");pilih("grupEfek","hujan");
        for(const tombol of efek){
          const awal=tombol.getAttribute("aria-pressed");
          tombol.click();
          cek(tombol.getAttribute("aria-pressed")!==awal,"Sakelar "+tombol.dataset.efek);
          tombol.click();
          cek(tombol.getAttribute("aria-pressed")===awal,"Pulihkan "+tombol.dataset.efek);
        }
        panel.open=false;
        if($("world").dataset.salinan){
          const {salinan,salinanHemat}=$("world").dataset;
          cek(+salinan>1000&&+salinanHemat>0&&+salinanHemat<+salinan,"Instansi kota");
        }
        klik("garageLight");cek(!aktif("dawn")&&$("garageLight").textContent==="Siang","Fajar ke siang");
        klik("garageDawn");klik("garageRain");
        const asli=HTMLAnchorElement.prototype.click;
        let nama;
        try{
          HTMLAnchorElement.prototype.click=function(){nama=this.download;};
          klik("garageSave");
          cek(nama.startsWith("cakrawala-fajar-"),"PNG fajar");
          klik("garageSheet");
          cek(nama==="cakrawala-empat-waktu.png"&&pagi()&&aktif("garageRain")&&
            $("garageAngle").value==="-38"&&$("garageStatus").textContent.startsWith("Empat waktu"),"Pulihkan foto empat waktu");
        }finally{HTMLAnchorElement.prototype.click=asli;}
        klik("garageGo");maju();
        cek(pagi()&&$("headline").textContent==="Finis bersih","Balap dari fajar");
        klik("night");cek(!aktif("garageDawn")&&aktif("night"),"Fajar ke malam");
        klik("dawn");cek(pagi(),"Kembali ke fajar");
        langkah.push("fajar","foto","balap");
      }else if(location.hash==="#kuliner"){
        cek($("headline").textContent==="Berburu gerobak","Tur kuliner");
        klik("start");maju();
        cek(!$("foodOpen").hidden,"Album tersedia");
        klik("foodOpen");
        const kios=$("foodStops").children;
        cek(kios.length===3,"Tiga jenis gerobak");
        klik("foodManual");kios[0].click();
        cek(+$("photoTime").value===0&&$("foodCapture").disabled,"Cari sendiri dari garis start");
        klik("foodGuide");
        cek(+$("photoTime").value>0&&!$("foodCapture").disabled,"Bantu bidik satu gerobak");
        const cari=+$("photoTime").value;
        kios[2].click();
        cek(+$("photoTime").value===cari&&$("foodCapture").disabled,"Pencarian manual tidak melompat");
        klik("foodManual");
        const asliUkur=$("world").ukurPapan;
        try{
          $("world").ukurPapan=()=>0;
          klik("foodCapture");
          cek(!$("foodShots").childElementCount&&$("foodHint").textContent.includes("tertutup"),"Tolak papan tertutup");
        }finally{$("world").ukurPapan=asliUkur;}
        for(const b of kios){
          b.click();
          cek(!$("foodCapture").disabled&&$("world").sasaranFoto?.nama===b.textContent,"Posisi "+b.textContent);
          klik("foodCapture");
          const total=$("foodShots").childElementCount;
          klik("foodCapture");
          cek($("foodShots").childElementCount===total,"Ganti foto gerobak");
          $("photoAngle").value=+$("photoAngle").value<0?90:-90;
          $("photoAngle").dispatchEvent(new Event("input"));
          cek($("foodCapture").disabled,"Gerobak di belakang kamera");
        }
        cek($("foodShots").childElementCount===3&&$("foodCount").textContent.includes("lengkap")&&
          [...$("foodShots").children].every(a=>a.href.startsWith("data:image/png")&&a.download.endsWith(".png")&&
            +a.dataset.terlihat>=40&&+a.dataset.terlihat<=100),"Tiga foto PNG");
        const unduhAsli=HTMLAnchorElement.prototype.click;
        let kartu;
        try{
          HTMLAnchorElement.prototype.click=function(){kartu=this;};
          klik("foodPrint");
          cek(kartu.download==="cakrawala-kuliner.png","Nama kartu pos");
          const kepala=new DataView(Uint8Array.from(atob(kartu.href.split(",")[1].slice(0,40)),c=>c.charCodeAt(0)).buffer);
          cek(kepala.getUint32(16)===1080&&kepala.getUint32(20)===1536,"Ukuran kartu pos");
        }finally{HTMLAnchorElement.prototype.click=unduhAsli;}
        klik("photoDash");cek($("foodCapture").disabled,"Kabin tanpa jepret");
        klik("photoMode");cek($("foodAlbum").hidden,"Tutup album");
        cek(gl.getError()===0&&document.documentElement.scrollWidth<=innerWidth+1,"Lebar album");
        langkah.push("kuliner","album","kanopi");
      }else if(location.hash==="#main"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("night")&&aktif("wet")&&aktif("assist")&&aktif("traffic"),"Kopilot malam hujan");
        const area=document.querySelector(".console");
        cek(area.classList.contains("panorama")&&!$("start").hidden,"Panorama awal");
        klik("dataLap");cek(aktif("dataLap")&&!area.classList.contains("panorama"),"Data lap");
        klik("dataLap");klik("efekCepat");
        const daftar=$("panelCepat").querySelectorAll("button[aria-pressed]");
        cek(!$("panelCepat").hidden&&daftar.length===15,"Jumlah efek di lintasan");
        const pijar=[...daftar].find(b=>b.textContent==="Pijar emisi");
        pijar.click();cek($("world").dataset.bloom==="tidak","Pijar dimatikan");
        pijar.click();cek($("world").dataset.bloom==="ya","Pijar diaktifkan");
        klik("tutupCepat");cek($("panelCepat").hidden,"Tutup efek");
        klik("start");maju();
        cek(!$("report").hidden&&$("headline").textContent==="Finis bersih","Finis #main "+$("headline").textContent);
        langkah.push("panorama","efek cepat","Kopilot");
      }else if(location.hash==="#lintas-hujan"){
        const aktif=id=>$(id).getAttribute("aria-pressed")==="true";
        cek(aktif("night")&&aktif("wet")&&aktif("demo")&&$("scenario").value==="campur","Mulai lintas hujan");
        klik("start");maju();
        cek($("headline").textContent==="Finis bersih"&&!$("photoSpray").hidden,"Lap lintas hujan "+$("headline").textContent);
        const catatan=$("clock").textContent;
        klik("photoSpray");
        const t=+$("timeline").value;
        cek(t>0&&t<+$("timeline").max&&aktif("photoMode")&&!aktif("photoDash")&&
          $("photoStatus").textContent.includes("Rem ")&&+$("photoTime").value===t,"Foto rem basah");
        klik("photoDash");klik("photoSpray");
        cek(!aktif("photoDash")&&+$("timeline").value===t,"Kembali ke percikan");
        klik("light");klik("photoSpray");
        cek($("photoStatus").textContent.includes("grafis ringan"),"Petunjuk grafis ringan");
        klik("light");
        cek(!$("rainChallenge").hidden,"Tantang lap AI yang bersih");
        klik("rainChallenge");
        cek(aktif("assist")&&aktif("wet")&&$("scenario").value==="campur"&&!$("rainTarget").hidden&&
          $("rainTarget").textContent.includes(catatan),"Kopilot melawan "+catatan+" / "+$("rainTarget").textContent);
        cek(!$("rainGhost").hidden&&$("rainGap").textContent.includes("Sejajar"),"Jejak di garis start");
        const petaAI=$("map").toDataURL();
        klik("rainGhost");
        cek($("rainGap").hidden&&$("map").toDataURL()!==petaAI,"Sembunyikan jejak AI");
        klik("rainGhost");
        cek($("map").toDataURL()===petaAI,"Pulihkan jejak AI");
        klik("start");maju();
        cek(!$("rainResult").hidden&&$("rainVerdict").textContent.includes("seluruh kendali")&&
          $("rainPlayer").textContent==="—"&&$("rainAI").textContent===catatan&&$("rainSectors").hidden,"Lap tanpa input pemain");
        klik("again");maju(41);
        window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyS"}));maju(2);
        window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyS"}));maju();
        cek(!$("rainResult").hidden&&$("rainResult").textContent.includes(catatan)&&
          !$("rainResult").textContent.includes("seluruh kendali"),"Ulangi dengan rem pemain");
        cek($("rainPlayer").textContent===($("headline").textContent==="Finis bersih"?$("clock").textContent:"—")&&
          $("rainResult").scrollWidth<=$("rainResult").clientWidth+1,"Perbandingan waktu pemain");
        const baris=[...$("rainRows").rows];
        cek(!$("rainSectors").hidden&&baris.length===4,"Empat sektor "+$("headline").textContent);
        const tick=teks=>Math.round(parseFloat(teks.replace(",","."))*10);
        const jumlah=n=>baris.reduce((sum,r)=>sum+tick(r.cells[n].textContent),0);
        cek(jumlah(1)===tick(catatan)&&jumlah(2)===tick($("rainPlayer").textContent)&&
          jumlah(3)===jumlah(2)-jumlah(1),"Total waktu sektor");
        baris[1].querySelector("button").click();
        cek(Math.round(+$("timeline").value*10)===tick(baris[0].cells[2].textContent),"Tinjau sektor kedua");
        cek(!$("rainSplit").hidden&&$("rainSplit").textContent.includes("160 m")&&
          $("rainSplit").textContent.includes(baris[0].cells[3].textContent),"Selisih di batas pertama");
        baris[0].querySelector("button").click();
        cek($("rainSplit").hidden&&$("rainGap").textContent.includes("Sejajar"),"Mundur ke start tanpa bocoran waktu");
        klik("dry");
        cek($("rainTarget").hidden&&$("rainResult").hidden&&$("rainGhost").hidden&&$("rainGap").hidden,"Hapus target saat cuaca berubah");
        klik("start");maju();
        cek($("photoSpray").hidden,"Lap kering tanpa tombol percikan");
        klik("rainRun");
        cek(aktif("wet")&&$("report").hidden&&gl.getError()===0,"Ulang lintas hujan");
        langkah.push("lintas hujan","percikan","kering");
      }else if(location.hash==="#tiga-gaya"){
        cek($("scenario").value==="campur"&&!$("styleHelp").hidden,"Tautan tiga gaya");
        const awal=$("nearStyle").textContent;
        cek(awal.includes("Santai"),"Profil angkot pertama");
        klik("start");maju(60);
        klik("efekB");
        const film=document.querySelector('[data-efek="film"]');
        film.click();
        frame(waktu+=450);
        film.click();maju(2);klik("efekA");
        maju();
        cek($("headline").textContent==="Finis bersih","Lap tiga gaya "+$("headline").textContent);
        $("frameReport").open=true;
        cek(!$("frameJump").hidden&&+$("frameJump").dataset.ms===450,"Jeda terpanjang");
        const simpan=HTMLAnchorElement.prototype.click;
        const buat=window.Blob;
        let data,unduhan;
        try{
          window.Blob=class extends buat{
            constructor(isi,opsi){
              super(isi,opsi);
              if(opsi.type==="application/json")data=JSON.parse(isi[0]);
            }
          };
          HTMLAnchorElement.prototype.click=function(){unduhan=this.download;};
          klik("frameDownload");
          cek(unduhan==="jalanan-nusantara-fps.json","Nama laporan FPS");
          cek(data.bagian.some(b=>b.set==="B"&&!b.pilihan.includes("film"))&&
              data.bagian.some(b=>b.set==="B"&&b.pilihan.includes("film"))&&
              data.bagian.at(-1).set==="A","Perubahan efek saat lap");
          cek(data.jedaMs===450&&data.bagian.length>0,"Isi laporan FPS");
          cek(data.bagian.reduce((n,b)=>n+b.interval,0)===data.interval,"Jumlah interval per bagian");
          cek(data.bagian.every(b=>b.lebar>0&&b.tinggi>0&&b.kamera&&b.fps>0),"Resolusi per bagian");
        }finally{HTMLAnchorElement.prototype.click=simpan;window.Blob=buat;}
        klik("frameJump");
        cek(+$("timeline").value===+$("frameJump").dataset.detik&&
            +$("timeline").value>8&&+$("timeline").value<13,"Tinjau posisi sebelum jeda");
        pilih("timeline","0");
        $("timeline").dispatchEvent(new Event("input"));
        cek($("nearStyle").textContent===awal,"Profil replay");
        const panel=new MutationObserver(()=>{});
        panel.observe($("leaders"),{childList:true,attributes:true,characterData:true,subtree:true});
        $("timeline").dispatchEvent(new Event("input"));
        cek(panel.takeRecords().length===0,"Panel identik tidak ditulis ulang");
        panel.disconnect();
        pilih("scenario","0");
        cek($("frameJump").hidden,"Hapus jeda lama");
        cek($("styleHelp").hidden,"Kembali ke skenario dasar");
        langkah.push("tiga-gaya","replay");
      }else if(location.hash==="#cakrawala"){
        cek($("sunset").getAttribute("aria-pressed")==="true","Tautan senja");
        cek($("traffic").getAttribute("aria-pressed")==="true","Tautan lalu lintas");
        klik("start");maju(45);
        klik("pause");waktu+=60000;klik("pause");
        klik("sunset");klik("night");klik("sunset");
        cek($("night").getAttribute("aria-pressed")==="false","Malam ke senja");
        maju();
        const waktuLap=$("clock").textContent;
        cek($("headline").textContent==="Finis bersih","Lap senja");
        cek(!$("frameReport").hidden&&$("frameStats").textContent.includes("201")&&
            $("frameSummary").textContent.includes("5,0 FPS"),"Jeda 60 detik dikecualikan dari interval frame");
        cek(!$("photoTools").hidden,"Panel foto");
        klik("photoMode");
        klik("photoFocus");
        cek($("photoStatus").textContent===$("focusLap").textContent,"Momen pelatih");
        for(const [id,n] of [["photoAngle",42],["photoRange",5],["photoTime",7.2]]){
          $(id).value=n;$(id).dispatchEvent(new Event("input"));
        }
        cek(+$("timeline").value===7.2&&$("banner").hidden,"Waktu foto");
        const konteks=$("world").getContext("webgl");
        const program=konteks.getParameter(konteks.CURRENT_PROGRAM);
        const jamAwan=konteks.getUniformLocation(program,"waktuLangit");
        const bacaAwan=()=>konteks.getUniform(program,jamAwan);
        cek(Math.abs(bacaAwan()-7.2)<.001,"Awan mengikuti waktu foto");
        for(const detik of [12,7.2]){
          $("photoTime").value=detik;
          $("photoTime").dispatchEvent(new Event("input"));
          cek(Math.abs(bacaAwan()-detik)<.001,"Waktu awan saat replay mundur");
        }
        cek($("photoReadout").textContent.includes("42°")&&$("photoStatus").textContent==="","Sudut kamera");
        let tautan;
        const klikAsli=HTMLAnchorElement.prototype.click;
        try{
          HTMLAnchorElement.prototype.click=function(){tautan=this;};
          klik("photoSave");
        }finally{HTMLAnchorElement.prototype.click=klikAsli;}
        cek(tautan.download==="cakrawala-senja-7.2s.png"&&
            tautan.href.startsWith("data:image/png;base64,")&&tautan.href.length>50000,
            "Ekspor PNG "+tautan.download+" panjang "+tautan.href.length);
        klik("sunset");klik("start");
        cek($("frameReport").hidden,"Pengukuran direset saat lap baru");
        maju();
        cek($("photoControls").hidden&&!document.querySelector(".console").classList.contains("foto"),"Keluar foto");
        cek($("clock").textContent===waktuLap,"Waktu siang dan senja");
        langkah.push("tekstur","senja","siang","foto");
      }else if(location.hash==="#sensor-grip"){
        cek(!$("sensorHelp").hidden,"Sensor aktif");
        klik("start");maju();
        cek($("clock").textContent==="10,8 s"&&$("headline").textContent.includes("Kontak"),"Sensor mentah");
        cek($("start").textContent==="Uji dengan filter","Bandingkan filter");
        klik("start");maju();
        cek(!$("sensorComparison").hidden&&$("rawResult").textContent.includes("10,8"),"Dua hasil sensor");
        cek($("clock").textContent==="41,2 s"&&$("headline").textContent==="Finis bersih","Filter");
        cek(!$("lapSensor").hidden&&$("lapGrip").textContent==="Grip 70%","Grip jalan");
        cek(!$("noiseStats").hidden&&$("filteredOnly").textContent==="559","Statistik basah");
        klik("badFilter");klik("start");maju();
        cek($("clock").textContent==="10,2 s"&&$("headline").textContent==="Potong rumput","Batas filter");
        cek($("sensorComparison").hidden,"Bersihkan perbandingan sebelumnya");
        klik("start");maju();
        cek($("filteredResult").textContent.includes("10,2")&&$("rawResult").textContent.includes("39,0"),"Perbandingan terbalik");
        cek(!$("firstChange").hidden,"Temukan kendali berbeda");
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar statistik sensor");
        cek($("rawOnly").textContent==="73"&&$("bothFail").textContent==="4","Statistik reda");
        klik("firstChange");
        cek(+$("timeline").value<10.2&&$("headline").textContent==="Finis bersih","Tanpa filter");
        klik("goodFilter");cek($("avoid").value==="noisy"&&$("scenario").value==="706434862","Preset sensor");
        langkah.push("sensor","filter","regresi");
      }else if(location.hash==="#hujan-reda"){
        cek(innerWidth===390,"Lebar ponsel");
        cek($("clearing").getAttribute("aria-pressed")==="true","Jadwal hujan reda");
        cek($("scenario").value==="118321552"&&$("avoid").value==="trend","Preset Tikungan licin");
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar halaman "+innerWidth+" / "+document.documentElement.scrollWidth);
        for(let i=0;i<3;i++)klik("camera");
        cek($("camera").textContent.endsWith("Kabin")&&!$("world").spion,"Kabin layar sempit");
        klik("start");maju();
        cek($("clock").textContent==="39,9 s"&&$("headline").textContent==="Finis bersih","Lap dari tautan");
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar hasil");
        langkah.push("tautan","kabin","hujan-reda",innerWidth+"px");
      }else if(["#dua-keputusan","#dua-pengereman"].includes(location.hash)){
        const basah=location.hash==="#dua-keputusan";
        const waktuRisiko=basah?[9.5,10]:[15.5,29.5];
        klik("start");maju();
        cek($("headline").textContent==="Finis bersih","Hasil demonstrasi");
        $("moments").lastElementChild.click();klik("decisionDash");
        cek($("camera").textContent==="Foto · Kabin"&&!document.querySelector(".transport").offsetHeight,"Kontrol foto kabin");
        cek($("photoTime").getBoundingClientRect().top-$("world").getBoundingClientRect().bottom<110,"Waktu dekat gambar");
        cek(!$("riskPicker").hidden&&$("riskTime").length===2,"Dua prediksi");
        const beda=$("riskDelta").textContent;
        cek(!$("riskDelta").hidden&&beda.includes(basah?"(0,5 s)":"(14,0 s)"),"Selisih waktu prediksi");
        for(const [i,tombol] of [[0,"riskNext"],[1,"riskPrev"],[0,null]]){
          cek(+$("timeline").value===waktuRisiko[i]&&$("riskTime").selectedIndex===i,"Urutan risiko");
          cek($("world").instrumen.remAI===(!basah||i===1),"Sumber pedal");
          cek(beda.includes($("decisionActual").textContent),"Pedal aktual dalam ringkasan");
          cek($("riskPrev").disabled===(i===0)&&$("riskNext").disabled===(i===1),"Batas pilihan risiko");
          if(tombol)klik(tombol);
        }
        langkah.push("dua prediksi",basah?"basah":"hujan");
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar daftar risiko");
        klik("photoMode");
        cek($("camera").textContent==="Kamera · Kejar"&&document.querySelector(".transport").offsetHeight,"Kembali ke kendali balap");
      }else if(location.hash==="#lalu-lintas"){
        cek($("traffic").getAttribute("aria-pressed")==="true","Tautan langsung");
        const normal=$("world").width;
        klik("light");cek($("world").width<normal,"Grafis ringan");
        klik("light");cek($("world").width===normal,"Grafis standar");
        klik("sunset");cek($("sunset").getAttribute("aria-pressed")==="true","Senja");
        klik("night");cek($("sunset").getAttribute("aria-pressed")==="false","Ganti senja ke malam");
        klik("rays");klik("start");maju();
        cek($("clock").textContent==="17,3 s"&&$("headline").textContent.includes("Kontak"),"Tanpa bantuan");
        klik("start");maju();
        cek($("clock").textContent==="40,3 s"&&!$("comparison").hidden,"Perbandingan lap");
        $("moments").children[1].click();
        cek($("message").textContent.includes("2,5"),"Tinjau risiko");
        const saat=+$("timeline").value;
        const jalur=$("routeRisk").getAttribute("d"),posisi=$("routeCar").getAttribute("transform");
        cek(jalur.split("L").length===26&&!jalur.includes("NaN")&&
          jalur!==$("routeActual").getAttribute("d")&&$("routeGap").textContent.includes(" m "),
          "Bandingkan prediksi awal 25 langkah dengan rekaman");
        cek(posisi===$("routeStart").getAttribute("transform"),"Titik keputusan pada peta");
        cek(!$("decision").hidden&&$("decisionRisk").textContent.includes("2,5 s")&&
          $("decisionActual").textContent.includes("Rem")&&
          $("decisionProposed").textContent!==$("decisionActual").textContent,"Bedah pedal AI");
        klik("decisionBefore");
        cek(Math.abs(+$("timeline").value-saat+1)<.001,"Sebelum keputusan");
        klik("decisionAfter");
        cek($("routeCar").getAttribute("transform")!==posisi&&
          $("routeCar").getAttribute("visibility")==="visible","Penanda mengikuti rekaman");
        cek(Math.abs(+$("timeline").value-saat-2.5)<.001,"Hasil prediksi");
        $("moments").firstElementChild.click();
        cek($("decision").hidden,"Tutup bedah keputusan");
        $("moments").lastElementChild.click();
        cek(+$("timeline").value===saat&&!$("decision").hidden,"Kembali ke keputusan");
        cek(document.documentElement.scrollWidth<=innerWidth+1,"Lebar bedah keputusan");
        klik("decisionBefore");klik("decisionAt");
        cek(+$("timeline").value===saat&&$("decisionReadout").textContent.includes("km/j"),"Laju saat keputusan");
        klik("decisionDash");
        const panel=$("world").instrumen;
        cek(panel?.remAI&&$("decisionActual").textContent.includes(Math.abs(panel.pedal)+"%"),"Rem prediksi di kabin");
        const risiko=$("riskTime");
        cek(risiko.length>0&&$("riskPicker").hidden===(risiko.length===1),"Daftar prediksi lap");
        cek($("riskDelta").hidden===(risiko.length===1),"Ringkasan hanya untuk beberapa prediksi");
        for(const opsi of risiko.options){
          pilih("riskTime",opsi.value);
          cek(Math.abs(+$("timeline").value-Number(opsi.value)/10)<1e-6,"Waktu prediksi terpilih");
          cek($("world").instrumen.remAI===opsi.text.includes("rem prediksi"),"Pedal prediksi terpilih");
        }
        pilih("riskTime",risiko.options[0].value);
        klik("decisionBefore");
        cek($("world").instrumen.x!==panel.x||$("world").instrumen.z!==panel.z,"Gerakan peta rekaman");
        klik("riskNext");
        cek(+$("timeline").value===saat&&$("riskPrev").disabled,"Kembali ke risiko pertama");
        klik("photoSlow");maju(4);
        cek(+$("timeline").value<saat&&$("decisionSlow").textContent==="Hentikan","Putar sebelum keputusan");
        klik("decisionAt");
        cek(!frame&&+$("timeline").value===saat,"Pilih langkah membatalkan putar");
        klik("decisionSlow");maju(50);
        const selesai=+$("timeline").value;
        cek(!frame&&selesai>saat&&$("photoSlow").textContent==="Putar ½×","Putar selesai");
        klik("decisionAfter");
        cek(+$("timeline").value===selesai,"Akhir putar tepat di hasil");
        klik("decisionAfter");klik("riskPrev");
        cek(+$("timeline").value<saat+3&&$("photoStatus").textContent.includes(" s"),"Risiko sebelumnya di foto");
        pilih("riskTime",risiko.options[0].value);
        klik("decisionAt");
        cek($("world").instrumen.pedal===panel.pedal&&$("photoReadout").textContent.includes("155%"),"Kembali ke rem");
        klik("photoDash");
        cek(!$("world").instrumen&&!$("photoRange").parentElement.hidden,"Pulihkan kamera luar");
        klik("photoMode");
        for(const nama of ["Atas","Sirkuit","Kabin","Drone","Kejar"]){
          klik("camera");
          if(nama==="Kabin"){
            cek(!!$("world").spion===($("world").clientWidth>=560)&&!gl.isEnabled(gl.SCISSOR_TEST),"Spion dan pemulihan viewport");
            klik("light");cek(!$("world").spion,"Kabin ringan");klik("light");
          }else cek(!$("world").spion,"Kamera luar tanpa spion");
          cek($("camera").textContent.endsWith(nama)&&gl.getError()===0,"Kamera "+nama);
        }
        klik("dry");pilih("scenario","429600531");pilih("avoid","contact");klik("start");maju();
        cek($("headline").textContent==="Potong rumput","Gagal di sudut rumput");
        pilih("avoid","plan");klik("start");maju();
        cek($("headline").textContent==="Finis bersih"&&$("clock").textContent==="41,6 s","Batas lintasan");
        pilih("scenario","118321552");klik("clearing");klik("start");maju();
        cek($("headline").textContent==="Potong rumput","Grip tetap saat prediksi");
        pilih("avoid","trend");klik("start");maju();
        cek($("headline").textContent==="Finis bersih"&&$("clock").textContent==="39,9 s","Hujan reda");
        cek($("speedPlot").getAttribute("d").split("L").length===400,"Sampel telemetri");
        const ujung=$("lapCursor").getAttribute("d");
        $("timeline").value=14;
        $("timeline").dispatchEvent(new Event("input"));
        cek($("lapGrip").textContent==="Grip 70%"&&$("lapCursor").getAttribute("d")!==ujung,"Kursor telemetri");
        $("timeline").value=18;
        $("timeline").dispatchEvent(new Event("input"));
        cek($("lapGrip").textContent==="Grip 100%","Grip setelah hujan");
        langkah.push("telemetri");
        const asli=window.fetch;
        window.fetch=async()=>({status:429});
        await $("askCoach").onclick();
        cek($("coachAnswer").textContent.includes("sebelumnya"),"Antrean pelatih");
        let jawab;
        window.fetch=()=>new Promise(resolve=>{jawab=resolve;});
        const lama=$("askCoach").onclick();
        cek($("askCoach").textContent==="Berhenti menunggu","Tunggu pelatih");
        await $("askCoach").onclick();
        window.fetch=async()=>({ok:true,json:async()=>({model:"uji",saran:"Baru"})});
        await $("askCoach").onclick();
        jawab({ok:true,json:async()=>({model:"uji",saran:"Lama"})});
        await lama;
        cek($("coachAnswer").textContent.endsWith("Baru"),"Abaikan respons lama");
        window.fetch=asli;
        langkah.push("pelatih");
        langkah.push("perbandingan","prediksi","kamera","batas");
      }else{
        klik("demo");klik("start");maju();
        cek($("clock").textContent==="40,8 s","Lap biasa");
        klik("traffic");
        for(const id of ["dry","wet","storm"]){
          klik(id);klik("start");maju();
          cek($("headline").textContent==="Finis bersih",id);
          $("timeline").value=11;
          $("timeline").dispatchEvent(new Event("input"));
          if(id==="storm")cek($("traction").textContent.includes("85%"),"Grip replay");
        }
        klik("assist");klik("start");maju(18);
        document.body.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyA",bubbles:true}));
        maju(2);
        cek($("driver").textContent.includes("Kamu")&&$("pedal").textContent.includes("AI"),"Kopilot");
        klik("pause");cek(!frame,"Jeda");
        langkah.push("lap","cuaca","kopilot","jeda");
      }
    }else if($("guard")){
      for(const nama of ["Drone","Samping","Detail","Kejar"]){
        klik("camera");
        cek($("camera").textContent.endsWith(nama),"Kamera motor "+nama);
      }
      if(location.hash==="#filter"){
        cek(!$("trace").hidden && $("filteredGuard").getAttribute("aria-pressed")==="true","Tautan filter");
        cek(document.documentElement.scrollWidth<=innerWidth,"Lebar panel motor");
      }
      klik("rawGuard");klik("compareMoment");
      cek($("decision").textContent==="Penjaga rem","Intervensi awal");
      klik("lastBrake");
      const sebelum=$("elapsed").textContent;
      klik("filteredGuard");
      cek($("elapsed").textContent===sebelum && $("decision").textContent==="Penjaga rem","Waktu dan pedal filter");
      klik("photo");
      cek(!$("studio").hidden && $("caption").textContent.includes("Validasi dengan filter") &&
        $("caption").textContent.includes("AI Rem 7% → Rem 13%"),"Foto filter");
      const ukuranAwal=[$("world").width,$("world").height];
      cek(document.documentElement.scrollWidth<=innerWidth,"Lebar mode foto");
      const simpanAsli=HTMLAnchorElement.prototype.click;
      const simpan=[];
      try{
        HTMLAnchorElement.prototype.click=function(){simpan.push([this.download,this.href]);};
        for(const [id,n] of [["height",95],["zoom",280],["orbit",321]]){
          $(id).value=n;$(id).dispatchEvent(new Event("input"));
        }
        klik("saveShot");klik("stamp");klik("saveShot");
        cek(simpan[0][0]==="motor-aman-33.4s-321deg.png" &&
          simpan.every(([,url])=>url.startsWith("data:image/png;base64,")&&url.length>10000) &&
          simpan[0][1]!==simpan[1][1],"PNG motor dengan dan tanpa telemetri");
        // Baca dimensi IHDR sebelum Chrome --dump-dom mengambil halaman.
        const png=new DataView(Uint8Array.from(atob(simpan[0][1].slice(22,54)),c=>c.charCodeAt(0)).buffer);
        cek(Math.max(png.getUint32(16),png.getUint32(20))===1600 && $("world").width===ukuranAwal[0] &&
          $("world").height===ukuranAwal[1],"Resolusi PNG dan pemulihan pemutar");
        klik("stamp");
      }finally{HTMLAnchorElement.prototype.click=simpanAsli;}
      window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      cek($("studio").hidden && $("elapsed").textContent===sebelum &&
        $("camera").textContent.endsWith("Kejar"),"Pulihkan kamera motor");
      langkah.push("foto motor");
      cek($("speedLine").getAttribute("d").includes("L") && $("pedalChange").textContent.includes("Rem"),"Grafik sensor");
      $("events").lastElementChild.click();
      cek($("sector").textContent==="Finis","Filter finis");
      klik("rawGuard");
      cek($("sector").textContent==="Jatuh" && $("speed").textContent==="40,02","Benturan tanpa filter");
      $("scenario").value="regresi";
      $("scenario").dispatchEvent(new Event("change"));
      cek($("sample").textContent.includes("892003"),"Contoh regresi");
      $("events").lastElementChild.click();
      cek($("sector").textContent==="Jatuh" && $("speed").textContent==="40,19","Benturan filter");
      klik("rawGuard");$("events").lastElementChild.click();
      cek($("sector").textContent==="Finis","Pembanding finis");
      langkah.push("filter","regresi");
      klik("review");$("events").lastElementChild.click();
      cek($("trace").hidden,"Keluar dari filter");
      cek($("sector").textContent==="Jatuh","Kegagalan asli");
      klik("guard");
      [...$("events").children].find(el=>el.textContent.includes("dikoreksi")).click();
      cek($("decision").textContent==="Penjaga rem","Koreksi pedal");
      $("events").lastElementChild.click();
      cek($("sector").textContent==="Finis","Lap dengan bantuan");
      langkah.push("jatuh","koreksi","finis");
    }else if($("generasi")){
      $("generasi").value=37;
      $("generasi").dispatchEvent(new Event("input"));
      klik("incident");
      cek($("audit").open&&$("why").textContent.includes("di luar batas aman"),"Audit segmen");
      klik("local");cek(!$("training").hidden,"Latihan lokal");
      klik("archive");cek($("training").hidden,"Kembali ke arsip");
      langkah.push("audit","latihan","arsip");
    }else throw Error("Halaman tidak dikenali");
    gl.finish();
    cek(!gl.isContextLost()&&gl.getError()===0,"WebGL");
    pesan.textContent=["OK","WebGL",...langkah].join(" ");
  }catch(e){
    pesan.textContent="GAGAL "+e.message;
  }
})();
