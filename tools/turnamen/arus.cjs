"use strict";
// Optimasi pengendali tambahan, bobot jaringan saraf dan fisika tidak disentuh.
const fs=require("node:fs");
global.window=global;
require("../../docs/balap-data.js");
const c=global.ARENA;
const sim=require("../../docs/lab-ai.js")(c);
const {pengawas,laluLintas,setirArus,setirAwal,acakArus,bersentuhan}=require("../../docs/lalu-lintas.js");
const {dayaCengkeram}=require("../../docs/balap.js");

function skenario(seed,n){
  const rng=acakArus(seed),hasil=[];
  for(let i=0;i<n;i++){
    const kode=1+Math.floor(rng()*1e9);
    for(const mode of ["dry","wet","storm"])hasil.push([mode,kode]);
  }
  return hasil;
}

function uji(atur,mode,seed=0,periksa=false,prediksi=false,cuaca=dayaCengkeram,sensor=null,campur=false){
  const w=mode==="dry"?c.pemain:c.adaptif;
  const arus=laluLintas(c,0,atur,seed,campur),run=sim.sesi(w);
  const jaga=pengawas(arus,sim,w,prediksi==="lintasan"||prediksi==="tren",prediksi==="tren");
  let rem=0,koreksi=0,dekat=100,hasil=run.hasil();
  for(;;){
    const grip=cuaca(mode,hasil.langkah*c.dt);
    const baca=sensor?sensor(grip,hasil.langkah):grip;
    const f=hasil.frames.at(-1),aksi=prediksi?jaga(f,baca,hasil.langkah):setirArus(arus,sim,w,f,baca);
    if(aksi.rem)rem++;
    koreksi+=Number(aksi.koreksi);
    const on=run.maju(aksi.arah,aksi.pedal,grip);
    hasil=run.hasil();
    const baru=hasil.frames.at(-1);
    const tabrak=arus.maju(f,baru,grip);
    for(const [i,a] of arus.agen.entries()){
      const p=a.frames.at(-1);
      dekat=Math.min(dekat,Math.hypot(p[0]-baru[0],p[1]-baru[1]));
      if(periksa){
        const b=arus.agen[(i+1)%arus.agen.length];
        if(bersentuhan(p,b.frames.at(-1)))throw Error("Kontak antar kendaraan umum "+seed);
        const lama=a.frames.at(-2);
        if(p[1]>c.z-c.lebar&&p[3]>c.batas&&c.polisi.some(x=>(p[0]-x)*(lama[0]-x)<=0))
          throw Error("Polisi tidur "+seed);
      }
    }
    if(tabrak||!on){
      const status=tabrak?"Kontak":hasil.hits?"Benturan":hasil.status;
      return {mode,seed,status,tick:hasil.langkah,koreksi,rem,dekat:+dekat.toFixed(4)};
    }
  }
}

function nilai(atur,semua){
  let skor=0,lolos=0;
  for(const [mode,seed] of semua){
    const r=uji(atur,mode,seed);
    if(r.status==="Finis"){
      lolos++;
      skor+=100+Math.min(3,r.dekat)-.002*r.tick-.002*r.koreksi;
    }
  }
  return {atur,lolos,skor};
}

function latih(seed,generasi=32,n=24){
  const rng=acakArus(seed);
  const standar=["dry","wet","storm"].map(mode=>[mode,0]);
  const validasi=standar.concat(skenario(77109,24));
  const batas=[[4,24],[.2,2],[2.45,3.5],[.07,.6],[.03,.28]];
  let elit=[setirAwal],terbaik=null;
  for(let g=0;g<generasi;g++){
    const soal=standar.concat(skenario(10000+g,12));
    const pop=elit.slice();
    while(pop.length<n){
      const induk=elit[Math.floor(rng()*elit.length)];
      const baru=pop.length%5===0||g===0;
      pop.push(induk.map((v,i)=>{
        const [a,b]=batas[i];
        const x=baru?a+(b-a)*rng():v+(rng()+rng()-1)*(b-a)*(.3-.22*g/generasi);
        return Math.min(b,Math.max(a,x));
      }));
    }
    const urut=pop.map(w=>nilai(w,soal)).sort((a,b)=>b.skor-a.skor);
    elit=urut.slice(0,4).map(r=>r.atur);
    for(const w of elit.slice(0,2)){
      const cek=nilai(w,validasi);
      if(!standar.every(([m])=>uji(w,m).status==="Finis"))continue;
      if(!terbaik||cek.skor>terbaik.skor)terbaik={...cek,g};
    }
    if(g%5===0)console.log(seed,g,terbaik?.lolos);
  }
  if(!terbaik)throw Error("Tidak ada finalis");
  return {seed,generasi,n,validasi:validasi.length,...terbaik};
}

if(require.main===module){
  const out=process.argv[2];
  if(!out||fs.existsSync(out))throw Error("Gunakan jalur JSON baru.");
  const finalis=[31,47,73].map(seed=>latih(seed));
  fs.writeFileSync(out,JSON.stringify(finalis,null,2)+"\n",{flag:"wx"});
  console.log(finalis);
}
module.exports={skenario,uji,nilai,latih};
