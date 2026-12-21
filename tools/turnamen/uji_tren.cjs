"use strict";
// Evaluasi prospektif setelah inspeksi kegagalan pada set uji_cuaca.
const fs=require("node:fs");
const {uji,skenario}=require("./arus.cjs");
const {susunan}=require("./uji_lintasan.cjs");
const {daftar,kondisi}=require("./uji_cuaca.cjs");
const {acakArus,setirTerpilih}=require("../../docs/lalu-lintas.js");
const seed=1931226;
function percobaan(n){
  const dipakai=new Set([0,...susunan(40000),...daftar(80000).map(x=>x[0])]);
  for(const [kode,jumlah] of [[952011,10000],[77109,24],...Array.from({length:32},(_,i)=>[10000+i,12])]){
    for(const [,id] of skenario(kode,jumlah))dipakai.add(id);
  }
  const acak=acakArus(seed),rows=[];
  while(rows.length<n){
    const id=1+Math.floor(acak()*1e9);
    if(dipakai.has(id))continue;
    dipakai.add(id);
    rows.push([id,Math.floor(acak()*360)/10,2+Math.floor(acak()*101)/10]);
  }
  return rows;
}

function banding(daftar){
  const hasil={};
  for(const pola of ["turun","reda","lokal"]){
    const h=hasil[pola]={n:daftar.length,lama:0,baru:0,tertolong:0,regresi:0,deltaTick:0,gagal:null};
    for(const [id,mulai,durasi] of daftar){
      const grip=(_,t)=>kondisi(t,mulai,durasi,pola);
      const a=uji(setirTerpilih,"storm",id,true,"lintasan",grip);
      const b=uji(setirTerpilih,"storm",id,true,"tren",grip);
      const ok=a.status==="Finis",bersih=b.status==="Finis";
      h.lama+=Number(ok);h.baru+=Number(bersih);
      h.tertolong+=Number(!ok&&bersih);h.regresi+=Number(ok&&!bersih);
      if(!bersih)h.gagal??=[id,mulai,durasi,b.status,b.tick];
      if(ok&&bersih)h.deltaTick+=b.tick-a.tick;
    }
  }
  return hasil;
}

function total(blok){
  const semua={};
  for(const b of blok)for(const [pola,data] of Object.entries(b)){
    const baris=semua[pola]??={};
    for(const [k,v] of Object.entries(data)){
      if(k==="gagal")baris[k]??=v;
      else baris[k]=(baris[k]||0)+v;
    }
  }
  return semua;
}

if(require.main===module){
  const out=process.argv[2],n=Number(process.argv[3]||400);
  if(!out||!Number.isInteger(n)||n<=0)throw Error("Tujuan dan jumlah blok wajib valid");
  const akhir=Date.now()+Number(process.argv[4]||100)*60000;
  const data=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,"utf8")):{seed,atur:setirTerpilih,blok:[]};
  if(data.seed!==seed||JSON.stringify(data.atur)!==JSON.stringify(setirTerpilih))throw Error("Arsip berbeda");
  const rows=percobaan(n*100);
  while(data.blok.length<n&&Date.now()<akhir){
    const i=data.blok.length;
    data.blok.push(banding(rows.slice(100*i,100*i+100)));
    data.ringkasan=total(data.blok);
    fs.writeFileSync(out+".tmp",JSON.stringify(data)+"\n");
    fs.renameSync(out+".tmp",out);
    if(i%50===0)console.log("Blok",i+1);
  }
  console.log(data.ringkasan);
}
module.exports={seed,percobaan,banding,total};
