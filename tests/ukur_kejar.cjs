"use strict";
// Jalankan dengan node tests/ukur_kejar.cjs. Memakai pengendali kamera asli.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const sumber=fs.readFileSync(path.join(__dirname,"../docs/sirkuit.js"),"utf8");
const buat=vm.runInNewContext(sumber+"\nbuatKameraKejar");
const kamera=()=>buat([40,0,-40],60,6);
function tikungan(fps){
  const k=kamera();
  let akhir;
  for(let i=0;i<=fps;i++){
    const waktu=i/fps;
    const sudut=3+waktu*.8;
    akhir=k.sampel(true,waktu,sudut>Math.PI?sudut-2*Math.PI:sudut,100,0,15);
  }
  const beda=akhir.arah+2*Math.PI-3.8;
  assert.ok(Math.abs(beda+.8*.105*(1-Math.exp(-1/.105)))<1e-9);
  assert.equal(k.sampel(true,1,3.8-2*Math.PI,100,0,15).arah,akhir.arah);
  assert.equal(k.sampel(true,.5,1,0,0,8).arah,1);
  k.sampel(true,.55,1.01,0,0,8);
  k.reset();
  assert.equal(k.sampel(true,.58,2,0,0,8).arah,2);
  return beda;
}
const hasil=[20,30,60,90,120].map(tikungan);
const k=kamera();
const lewat=(pusat,d,z=60,aktif=true)=>k.sampel(aktif,0,Math.PI,pusat-d,z,10);
for(const x of [40,0,-40]){
  assert.ok(lewat(x,-.95).bidik>1);
  assert.ok(lewat(x,1.75).bidik<1);
  assert.equal(lewat(x,-.95,-60).tinggi,3.05);
  assert.equal(lewat(x,-.95,60,false).tinggi,3.05);
}
assert.equal(k.sampel(true,0,0,0,0,0).skala,1.82);
assert.ok(k.sampel(true,0,0,0,0,33.33).skala<1.65);
assert.equal(k.sampel(false,0,0,0,0,33.33).skala,1.82);
// Di jelajah, kemudi memimpin arah pandang dan rem menurunkan titik bidik.
function jelajah(hz,setir){
  const c=kamera();
  let hasil;
  for(let j=0;j<=hz;j++)hasil=c.sampel(true,j/hz,0,0,0,10,setir);
  assert.deepEqual(c.sampel(true,1,0,0,0,10,setir),hasil);
  assert.ok(c.sampel(true,1.1,0,0,0,9,setir).bidik<1);
  assert.equal(c.sampel(false,1.2,0,0,0,9,setir).samping,0);
  c.reset();
  assert.equal(c.sampel(true,2,0,0,0,9,setir).bidik,1);
  return hasil.samping;
}
assert.ok(jelajah(60,.2)>0);
assert.ok(Math.abs(jelajah(30,.2)+jelajah(120,-.2))<1e-9);
console.log("Jeda sudut (radian) pada 20, 30, 60, 90 dan 120 FPS",hasil);
