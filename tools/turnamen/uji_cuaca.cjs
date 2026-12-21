"use strict";
// Uji stres sintetis. Pelatihan dan dua audit sebelumnya tidak dipakai kembali.
const fs=require("node:fs");
const {uji,skenario}=require("./arus.cjs");
const {susunan}=require("./uji_lintasan.cjs");
const {acakArus,setirTerpilih}=require("../../docs/lalu-lintas.js");
const seed=191226;
function daftar(jumlah){
  const lama=new Set([0,...susunan(40000)]);
  for(const [k,n] of [[952011,10000],[77109,24],...Array.from({length:32},(_,i)=>[10000+i,12])]){
    for(const [,id] of skenario(k,n))lama.add(id);
  }
  const hasil=[],rng=acakArus(seed);
  while(hasil.length<jumlah){
    const id=1+Math.floor(rng()*1e9);
    if(lama.has(id))continue;
    lama.add(id);
    hasil.push([id,Math.floor(rng()*360)/10,2+Math.floor(rng()*101)/10]);
  }
  return hasil;
}
function kondisi(t,mulai,durasi,pola){
  const faktor=Math.max(0,Math.min(1,(t-mulai)/durasi));
  if(pola==="reda")return .7+.3*faktor;
  if(pola==="lokal")return 1-.3*Math.min(faktor,Math.max(0,2-(t-mulai)/durasi));
  return 1-.3*faktor;
}
function evaluasi(kasus){
  const hasil={};
  for(const pola of ["turun","reda","lokal"]){
    const data=hasil[pola]={};
    for(const [id,mulai,durasi] of kasus){
      const r=uji(setirTerpilih,"storm",id,true,"lintasan",(_,t)=>kondisi(t,mulai,durasi,pola));
      const baris=data[r.status]??={jumlah:0,contoh:[id,mulai,durasi,r.tick]};
      baris.jumlah++;
    }
  }
  return hasil;
}
function rangkum(blok){
  const total={};
  for(const b of blok)for(const [pola,r] of Object.entries(b)){
    const t=total[pola]??={};
    for(const [status,v] of Object.entries(r))t[status]=(t[status]||0)+v.jumlah;
  }
  return total;
}
if(require.main===module){
  const out=process.argv[2],n=Number(process.argv[3]||800),akhir=Date.now()+Number(process.argv[4]||105)*60000;
  if(!out||!Number.isInteger(n)||n<1)throw Error("Berikan tujuan dan jumlah blok.");
  const arsip=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,"utf8")):{seed,atur:setirTerpilih,blok:[]};
  if(arsip.seed!==seed||JSON.stringify(arsip.atur)!==JSON.stringify(setirTerpilih))throw Error("Arsip berbeda");
  const data=daftar(n*100);
  while(arsip.blok.length<n&&Date.now()<akhir){
    const i=arsip.blok.length;
    arsip.blok.push(evaluasi(data.slice(i*100,(i+1)*100)));
    if((i+1)%10===0||i+1===n||Date.now()>=akhir){
      arsip.ringkasan=rangkum(arsip.blok);
      fs.writeFileSync(out+".tmp",JSON.stringify(arsip)+"\n");
      fs.renameSync(out+".tmp",out);
      if((i+1)%100===0)console.log(i+1);
    }
  }
  console.log(arsip.ringkasan);
}
module.exports={daftar,kondisi,evaluasi,rangkum};
