"use strict";
const assert=require("node:assert/strict");
const {duniaKota,pengaturWiper}=require("../docs/kota.js");
{
  const kota=duniaKota();
  for(let i=0;i<80;i++)kota.langkah(.02,{back:true});
  const simpan=JSON.parse(JSON.stringify(kota.rekam()));
  const baru=duniaKota();
  assert.ok(baru.lanjutkan(simpan));
  assert.deepEqual(baru.rekam(),simpan);
  assert.equal(baru.mobil.v,0);
  assert.deepEqual(baru.arus.map(n=>n.f.slice(0,3)),kota.arus.map(n=>n.f.slice(0,3)));
  for(const rusak of [{a:null},{x:25,z:15},{arus:[]},{becak:-1}]){
    assert.equal(baru.lanjutkan({...simpan,...rusak}),false);
    assert.deepEqual(baru.rekam(),simpan);
  }
}
{
  const kota=duniaKota();
  assert.deepEqual(kota.pinJalan(-66,-26),["Gang Pisang",-66,-28]);
  assert.deepEqual(kota.pinJalan(11,31),["Gang Melati",11,30]);
  assert.deepEqual(kota.pinJalan(-114,17),["Jl. Melati",-100,17]);
  assert.deepEqual(kota.pinJalan(80,-73),["Jl. Merdeka",80,-60]);
  for(let x=-120;x<=120;x+=7)for(let z=-78;z<=78;z+=7){
    const pin=kota.pinJalan(x,z);
    const {jarak,titik}=kota.rute(-75,-28,pin);
    assert.ok(Number.isFinite(jarak));
    assert.equal(Math.hypot(titik.at(-1)[0]-pin[1],titik.at(-1)[1]-pin[2]),0);
  }
}
for(const f of [.08,.5,.86]){
  const w=pengaturWiper(),p=w.baca(0).periode;
  w.ubah(false,f*p);
  assert.ok(Math.abs(w.baca(f*p).fase-f)<1e-9);
  assert.ok(!w.baca(.97*p).diam);
  w.ubah(true,.97*p);
  assert.ok(Math.abs(w.baca(.97*p).fase-.97)<1e-9);
  w.ubah(false,.98*p);
  assert.ok(w.baca(p).diam);
  assert.equal(w.baca(7).fase,0);
  w.ubah(true,7);
  assert.ok(!w.baca(7).diam&&w.baca(7).fase===0);
}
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
    assert.ok(u===a&&d.timur.includes(u)||v===b&&(d.utara.includes(v)||
      d.ruasGang.some(g=>v===g.z&&Math.min(u,a)>=g.barat&&Math.max(u,a)<=g.timur)));
  }
}
assert.equal(d.rute(0,30,["Cendana",50,30]).jarak,50);
assert.equal(d.rute(-50,30,["Cendana",50,30]).jarak,100);
assert.equal(d.rute(-41,30,["Kedai Melati",20,30]).jarak,61);
assert.equal(d.rute(20,30,["Gang Lampion",-41,30]).jarak,61);
assert.equal(d.rute(-50,26,["Cendana",50,34]).jarak,108);
assert.equal(d.pinJalan(-25,31)[0],"Gang Lampion");
assert.equal(d.pinJalan(-25,-29)[0],"Gang Batik");
assert.equal(d.rute(-9,-28,["Kampung Pisang",-75,-28]).jarak,66);
assert.equal(d.rute(-75,-28,["Pahlawan",0,-28]).jarak,75);
for(const a of [0,Math.PI]){
  const k=duniaKota();
  Object.assign(k.mobil,{x:a?0:-50,z:-28,a});
  for(let i=0;i<750&&k.mobil.jarak<51;i++)assert.equal(k.langkah(.01,{forward:k.mobil.v<10}),"");
  assert.ok(a?k.mobil.x< -50:k.mobil.x>0);
}
for(const a of [0,Math.PI]){
  const k=duniaKota();
  Object.assign(k.mobil,{x:a?41:-41,z:30,a});
  for(let i=0;i<1200&&k.mobil.jarak<82;i++)assert.equal(k.langkah(.01,{forward:k.mobil.v<10}),"");
  assert.ok(a?k.mobil.x< -40:k.mobil.x>40);
}
assert.equal(d.rute(-75,-28,["Melati",25,30]).jarak,158);
assert.equal(d.rute(30,30,["Pisang",-75,-28]).jarak,163);
assert.equal(d.rute(13,30,["Melati",25,30]).jarak,12);
assert.ok(!d.muat(25,34,0));
for(const a of [0,Math.PI]){
  const k=duniaKota();
  Object.assign(k.mobil,{x:a?50:0,z:30,a});
  for(let i=0;i<700&&k.mobil.jarak<49;i++)assert.equal(k.langkah(.01,{forward:k.mobil.v<10}),"");
  assert.ok(a?k.mobil.x<5:k.mobil.x>45);
}
const parkir=duniaKota();
assert.equal(d.rute(-100,-19,["Kampung Pisang",-75,-28]).jarak,34);
assert.equal(d.rute(-100,-28,["Kenanga",-50,-28]).jarak,50);
for(const arah of [0,Math.PI]){
  const k=duniaKota();
  Object.assign(k.mobil,{x:arah?-50:-100,z:-28,a:arah});
  for(let i=0;i<700&&k.mobil.jarak<49;i++)assert.equal(k.langkah(.01,{forward:k.mobil.v<10}),"");
  assert.ok(arah?k.mobil.x< -95:k.mobil.x> -55);
}
assert.ok(!d.muat(-75,-32,0));
// Satu putaran mencakup dua busur. Roda dan kayuhan memakai jarak yang sama.
const gang=duniaKota(),b=gang.becak;
let arahBarat=false;
const tandaBelok=new Set();
for(let i=0;i<3200;i++){
  const x=b.x,z=b.z,tanda=b.isyarat;
  gang.langkah(.01,{});
  assert.ok(b.isyarat>=0&&b.isyarat<=1&&Math.abs(b.isyarat-tanda)<=.034001);
  if(b.isyarat===1)tandaBelok.add(Math.sign(Math.cos(b.a)));
  if(b.x> -62||b.x< -83)assert.equal(b.isyarat,0,"Tangan kembali sebelum berputar");
  assert.ok(b.x>=-85.36&&b.x<=-59.64&&Math.abs(b.z+28)<=2.351);
  assert.ok(Math.hypot(b.x-x,b.z-z)<.027,"Becak tidak meloncat di ujung gang");
  if(Math.cos(b.a)<-.99)arahBarat=true;
}
assert.ok(arahBarat&&b.jarak>57);
assert.deepEqual([...tandaBelok],[1,-1]);
gang.awal();
assert.equal(b.isyarat,0);
Object.assign(gang.mobil,{x:-72,z:-25.65,a:0});
for(let i=0;i<500;i++)gang.langkah(.01,{});
assert.equal(b.v,0);
assert.equal(b.isyarat,0);
assert.ok(b.x< -75,"Becak berhenti sebelum mobil");
const berhenti=b.jarak;
for(let i=0;i<150;i++)gang.langkah(.01,{});
assert.equal(b.jarak,berhenti);
gang.mobil.z=-28;
for(let i=0;i<350;i++)gang.langkah(.01,{});
assert.ok(b.jarak>berhenti+4,"Becak melanjutkan perjalanan saat lajur kosong");
gang.awal();
Object.assign(gang.mobil,{x:-87,z:-25.65,a:0});
let tertahan=false;
for(let i=0;i<300;i++){
  if(gang.langkah(.01,{forward:true})==="Beri jalan untuk becak"){tertahan=true;break;}
}
assert.ok(tertahan&&gang.mobil.v===0,"Mobil tidak menembus becak");
for(let i=0;i<18000;i++){
  parkir.langkah(.01,{});
  for(const a of parkir.arus)for(const b of parkir.arus){
    if(a!==b)assert.ok(Math.hypot(a.f[0]-b.f[0],a.f[1]-b.f[1])>4.5,"Antrean di dekat simpang");
  }
}
console.log("OK belok, menyeberang, mundur, batas, navigasi dan antrean");
