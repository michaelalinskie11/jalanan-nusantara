"use strict";
window.addEventListener("load",()=>{
  const get=id=>document.getElementById(id);
  const world=get("world"),c=document.createElement("canvas");
  c.width=480;c.height=300;
  const ctx=c.getContext("2d",{willReadFrequently:true});
  const baca=()=>{
    ctx.drawImage(world,0,0,c.width,c.height);
    return ctx.getImageData(0,0,c.width,c.height).data;
  };
  get("garageRain").click();
  for(let i=0;i<3;i++)get("garageLight").click();
  if(get("night").getAttribute("aria-pressed")!=="true")throw Error("Garasi belum malam");
  const sorot=world.ujiSorot();
  if(sorot.some(x=>x===0||x===255))throw Error("Sorot hilang atau jenuh "+sorot);
  const emisi=world.ujiPijar();
  get("garageAngle").oninput();
  const efek=[];
  for(const nama of ["rinciKota","tetes","volume","bloom","pbr","film","pantul","sebar","kontak","bayangLampu","oklusi"]){
    const tombol=document.querySelector('[data-efek="'+nama+'"]');
    if(nama==="bayangLampu"){
      get("garageLamp").click();
      document.querySelector('[data-efek="kontak"]').click();
    }
    const awal=baca();
    tombol.click();
    const mati=baca();
    tombol.click();
    const akhir=baca();
    let beda=0,sisa=0;
    for(let i=0;i<awal.length;i++){
      if(awal[i]!==mati[i])beda++;
      if(awal[i]!==akhir[i])sisa++;
    }
    efek.push([nama,beda,sisa]);
    if(nama==="bayangLampu"){
      get("garageLamp").click();
      document.querySelector('[data-efek="kontak"]').click();
    }
  }
  // Malam ke siang. Uji bahwa baur permukaan juga mengubah warna nonemisi.
  get("garageLight").click();
  const sebar=document.querySelector('[data-efek="sebar"]');
  const semula=baca();
  sebar.click();const tajam=baca();
  sebar.click();const pulih=baca();
  let efekSiang=0,sisaSiang=0;
  for(let i=0;i<semula.length;i++){
    if(semula[i]!==tajam[i])efekSiang++;
    if(semula[i]!==pulih[i])sisaSiang++;
  }
  efek.push(["sebarSiang",efekSiang,sisaSiang]);
  for(let i=0;i<2;i++)get("garageLight").click();
  get("efek").open=true;
  const lebar=[world.width],pantulan=[world.ukuranPantulan[0]];
  for(const [n,ms] of [[48,40],[500,16]]){
    const lama=world.targetPijar;
    for(let j=0;j<n;j++)window.ukur(ms);
    get("garageAngle").oninput();
    lebar.push(world.width);
    pantulan.push(world.ukuranPantulan[0]);
    if(lama&&world.masihAda(lama))throw Error("Target pijar lama belum dilepas");
    if(!!world.targetPijar!==(ms===16))throw Error("Target pijar tidak sesuai mode");
    if(world.pijarSelektif!==(ms===16))throw Error("Pergantian kualitas pijar gagal");
    if(!get("infoKualitas").textContent.includes(String(world.width)))throw Error("Ukuran layar kedaluwarsa");
  }
  get("light").click();
  if(world.ukuranPantulan!==null)throw Error("Pantulan masih aktif di mode ringan");
  get("light").click();
  if(world.ukuranPantulan[0]!==pantulan[0])throw Error("Pantulan tidak pulih");
  const out=document.createElement("output");
  out.id="uji-efek";
  out.textContent=JSON.stringify({efek,lebar,pantulan,emisi,sorot});
  document.body.prepend(out);
});
