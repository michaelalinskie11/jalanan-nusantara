"use strict";
(async()=>{
  const get=id=>document.getElementById(id),klik=id=>get(id).click();
  const opsi=new URLSearchParams(location.search);
  const out=document.createElement("output");
  out.id="hasilUkur";
  try{
    const world=get("world");
    const mulai=performance.now();
    function siap(){
      if(performance.now()-mulai>170000)throw Error("Batas waktu lap terlewati");
      if(document.hidden)throw Error("Halaman tidak aktif");
    }
    while(world.bahanSiap!==2){
      siap();
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(opsi.get("kondisi")==="malam"){klik("wet");klik("night");}
    if(opsi.get("kondisi")==="siang")klik("sunset");
    if(opsi.get("ringan")==="1")klik("light");
    if(typeof window.ujiGenangan==="boolean"){
      const tombol=document.querySelector('[data-efek="pantul"]');
      document.querySelector('[data-efek="otomatis"][aria-pressed="true"]')?.click();
      if((tombol.getAttribute("aria-pressed")==="true")!==window.ujiGenangan)tombol.click();
      if((world.dataset.pantul==="ya")!==window.ujiGenangan)throw Error("Tombol pantulan tidak sinkron");
    }
    for(let i=0;i<5&&!get("camera").textContent.endsWith(opsi.get("kamera"));i++)klik("camera");
    const campur=location.hash==="#tiga-gaya";
    const kondisi=opsi.get("kondisi"),aktif=id=>get(id).getAttribute("aria-pressed")==="true";
    if(get("scenario").value!==(campur?"campur":"0")||
        aktif("night")!==(kondisi==="malam")||aktif("sunset")!==(kondisi==="senja")||
        !aktif(kondisi==="malam"?"wet":"dry")||
        !get("camera").textContent.endsWith(opsi.get("kamera"))||
        (world.dataset.ringan==="ya")!==(opsi.get("ringan")==="1")||
        get("demo").getAttribute("aria-pressed")!=="true"||
        get("traffic").getAttribute("aria-pressed")!=="true")
      throw Error("Konfigurasi awal tidak sesuai dengan permintaan pengukuran");
    klik("start");
    let spion=false;
    while(get("report").hidden){
      siap();
      if(world.spion)spion=true;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    if(get("frameReport").hidden||world.getContext("webgl").isContextLost())
      throw Error("Sampel atau konteks WebGL tidak tersedia");
    out.textContent=JSON.stringify({skenario:location.hash.slice(1),kondisi:opsi.get("kondisi"),kamera:get("camera").textContent,
      ringan:world.dataset.ringan==="ya",ukuran:[world.width,world.height],spion,genangan:world.ujiAir,
      hasil:get("headline").textContent,waktu:get("clock").textContent,
      jeda:get("frameJump").hidden?null:{ms:+get("frameJump").dataset.ms,detik:+get("frameJump").dataset.detik},
      profil:window.ringkasanProfil?.(),
      ringkasan:get("frameSummary").textContent,statistik:get("frameStats").textContent});
  }catch(e){out.textContent=JSON.stringify({galat:e.message});}
  document.body.prepend(out);
  await fetch("/selesai");
})();
