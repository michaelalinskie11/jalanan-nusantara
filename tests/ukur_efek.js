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
  const efek=[];
  for(const nama of ["rinciKota","tetes","volume","bloom","pbr","film","pantul","sebar","kontak","oklusi"]){
    const tombol=document.querySelector('[data-efek="'+nama+'"]');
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
  }
  get("efek").open=true;
  const lebar=[world.width],pantulan=[world.ukuranPantulan[0]];
  for(const [n,ms] of [[48,40],[500,16]]){
    for(let j=0;j<n;j++)window.ukur(ms);
    get("garageAngle").oninput();
    lebar.push(world.width);
    pantulan.push(world.ukuranPantulan[0]);
    if(!get("infoKualitas").textContent.includes(String(world.width)))throw Error("Ukuran layar kedaluwarsa");
  }
  get("light").click();
  if(world.ukuranPantulan!==null)throw Error("Pantulan masih aktif di mode ringan");
  get("light").click();
  if(world.ukuranPantulan[0]!==pantulan[0])throw Error("Pantulan tidak pulih");
  const out=document.createElement("output");
  out.id="uji-efek";
  out.textContent=JSON.stringify({efek,lebar,pantulan});
  document.body.prepend(out);
});
