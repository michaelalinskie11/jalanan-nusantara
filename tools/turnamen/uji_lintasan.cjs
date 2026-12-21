"use strict";
// Evaluasi pasangan baru setelah percobaan kontak pertama, tanpa mendaur ulang data.
const fs=require("node:fs");
const {skenario,uji}=require("./arus.cjs");
const {setirTerpilih}=require("../../docs/lalu-lintas.js");
const {gabung,SEED}=require("./uji_arus.cjs");

const SEED_BARU=972771;
function susunan(n){
  const dipakai=new Set([0]);
  const tandai=daftar=>daftar.forEach(([,id])=>dipakai.add(id));
  tandai(skenario(SEED,10000));
  tandai(skenario(77109,24));
  for(let i=0;i<32;i++)tandai(skenario(10000+i,12));
  const hasil=[];
  for(const [mode,id] of skenario(SEED_BARU,n+100)){
    if(mode!=="dry"||dipakai.has(id))continue;
    dipakai.add(id);
    hasil.push(id);
    if(hasil.length===n)return hasil;
  }
  throw Error("Skenario tidak cukup");
}

function blok(ids){
  const data={};
  for(const mode of ["dry","wet","storm"]){
    const r=data[mode]={jumlah:ids.length,lama:0,baru:0,regresi:0,tertolong:0,
      kontak:0,keluar:0,deltaTick:0,pertama:null};
    for(const id of ids){
      const a=uji(setirTerpilih,mode,id,true,true);
      const b=uji(setirTerpilih,mode,id,true,"lintasan");
      const ok=a.status==="Finis",bersih=b.status==="Finis";
      r.lama+=Number(ok);r.baru+=Number(bersih);
      if(!ok&&bersih)r.tertolong++;
      if(ok&&!bersih)r.regresi++;
      if(!bersih){
        if(b.status==="Kontak")r.kontak++;
        else r.keluar++;
        r.pertama??=b;
      }
      if(ok&&bersih)r.deltaTick+=b.tick-a.tick;
    }
  }
  return {lap:data};
}

if(require.main===module){
  const out=process.argv[2],n=Number(process.argv[3]||400);
  if(!out||!Number.isInteger(n)||n<1)throw Error("Masukkan lokasi dan jumlah blok.");
  const arsip=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,"utf8")):{seed:SEED_BARU,atur:setirTerpilih,blok:[]};
  if(arsip.seed!==SEED_BARU||JSON.stringify(arsip.atur)!==JSON.stringify(setirTerpilih))throw Error("Arsip tidak cocok.");
  const ids=susunan(n*100);
  for(let i=arsip.blok.length;i<n;i++){
    arsip.blok.push(blok(ids.slice(i*100,(i+1)*100)));
    arsip.ringkasan=gabung(arsip.blok).lap;
    fs.writeFileSync(out+".tmp",JSON.stringify(arsip)+"\n");
    fs.renameSync(out+".tmp",out);
    if(i%25===0)console.log(i+1,Object.values(arsip.ringkasan).map(m=>m.baru));
  }
  console.log(arsip.ringkasan);
}
module.exports={SEED_BARU,susunan,blok};
