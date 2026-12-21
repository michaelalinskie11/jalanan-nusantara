"use strict";
// Hanya sensor AI yang terganggu. Grip fisik dan kendaraan umum tetap memakai nilai sebenarnya.
const fs=require("node:fs");
const {uji}=require("./arus.cjs");
const {kondisi}=require("./uji_cuaca.cjs");
const {percobaan}=require("./uji_tren.cjs");
const {setirTerpilih}=require("../../docs/lalu-lintas.js");

const {sensorGrip:sensor}=require("../../docs/lalu-lintas.js");

function evaluasi(rows){
  const hasil={};
  for(const pola of ["turun","reda","lokal"]){
    const h=hasil[pola]={n:rows.length,ideal:0,tetap:0,tren:0,tertolong:0,regresi:0,contoh:null};
    for(const [id,mulai,durasi] of rows){
      const cuaca=(_,t)=>kondisi(t,mulai,durasi,pola);
      function lap(mode,indra){
        return uji(setirTerpilih,"storm",id,true,mode,cuaca,indra).status;
      }
      const ideal=lap("tren",null),a=lap("lintasan",sensor(id)),b=lap("tren",sensor(id));
      h.ideal+=Number(ideal==="Finis");
      h.tetap+=Number(a==="Finis");
      h.tren+=Number(b==="Finis");
      if(a!=="Finis"&&b==="Finis")h.tertolong++;
      if(a==="Finis"&&b!=="Finis"){
        h.regresi++;
        h.contoh??=[id,mulai,durasi,b];
      }
    }
  }
  return hasil;
}

function total(blok){
  const hasil={};
  for(const b of blok)for(const [pola,r] of Object.entries(b)){
    const h=hasil[pola]??={};
    for(const [k,v] of Object.entries(r)){
      if(k==="contoh")h[k]??=v;
      else h[k]=(h[k]||0)+v;
    }
  }
  return hasil;
}

if(require.main===module){
  const out=process.argv[2],n=Number(process.argv[3]||250);
  if(!out||!Number.isInteger(n)||n<1||fs.existsSync(out))throw Error("Gunakan nama arsip baru dan jumlah blok positif");
  const rows=percobaan(58000+n*100).slice(58000);
  const arsip={mulaiBlok:580,atur:setirTerpilih,blok:[]};
  for(let i=0;i<n;i++){
    arsip.blok.push(evaluasi(rows.slice(100*i,100*i+100)));
    arsip.ringkasan=total(arsip.blok);
    fs.writeFileSync(out+".tmp",JSON.stringify(arsip)+"\n");
    fs.renameSync(out+".tmp",out);
    if((i+1)%50===0)console.log(i+1);
  }
  console.log(arsip.ringkasan);
}
module.exports={sensor,evaluasi,total};
