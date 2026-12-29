"use strict";
const assert=require("node:assert/strict");
const {duniaKota}=require("../docs/kota.js");
const d=duniaKota(),m=d.mobil;
for(let i=0;i<1100;i++){
  const hasil=d.langkah(.01,{forward:m.v<10,left:m.x>-59&&m.a<1.46});
  assert.equal(hasil,"");
}
assert.ok(Math.abs(m.x+50)<4&&m.z>20,"Belok kiri dan lewati simpang tengah");
d.awal();
for(let i=0;i<200;i++)d.langkah(.01,{back:true});
assert.ok(m.v<0&&m.x< -78,"Mundur dari posisi diam");
d.awal();
for(let i=0;i<2200;i++)d.langkah(.01,{forward:true});
assert.ok(m.x<=105&&d.muat(m.x,m.z,m.a),"Batas trotoar");
for(const x of d.timur)for(const z of d.utara)for(const tujuan of d.tujuan){
  const {jarak,titik}=d.rute(x,z,tujuan);
  assert.equal(jarak,Math.abs(x-tujuan[1])+Math.abs(z-tujuan[2]));
  for(let i=1;i<titik.length;i++){
    const [u,v]=titik[i-1],[a,b]=titik[i];
    assert.ok(u===a&&d.timur.includes(u)||v===b&&d.utara.includes(v));
  }
}
const parkir=duniaKota();
for(let i=0;i<18000;i++){
  parkir.langkah(.01,{});
  for(const a of parkir.arus)for(const b of parkir.arus){
    if(a!==b)assert.ok(Math.hypot(a.f[0]-b.f[0],a.f[1]-b.f[1])>4.5,"Antrean di dekat simpang");
  }
}
console.log("OK belok, menyeberang, mundur, batas, navigasi dan antrean");
