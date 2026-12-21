"use strict";

// Bandingkan semua kebijakan dengan urutan kendaraan identik. Simpan ringkasan per blok.
const fs=require("node:fs");
const {skenario,uji}=require("./arus.cjs");
const {setirAwal}=require("../../docs/lalu-lintas.js");
const SEED=952011;
const MODES=["dry","wet","storm"];

function blok(kasus,atur){
  const nilai={};
  for(const mode of MODES){
    nilai[mode]=Object.fromEntries(["jaringan","awal","terlatih","prediksi"].map(nama=>[
      nama,{jumlah:0,lolos:0,kontak:0,rem:0,pertama:null}
    ]));
    nilai[mode].pasangan={keduanya:0,deltaTick:0,tertolong:0,regresi:0};
  }
  for(const [mode,seed] of kasus){
    const hasil=nilai[mode],runs={};
    for(const [nama,w] of [["jaringan",null],["awal",setirAwal],["terlatih",atur],["prediksi",atur]]){
      const r=uji(w,mode,seed,true,nama==="prediksi");
      runs[nama]=r;
      const row=hasil[nama];
      row.jumlah++;
      row.lolos+=Number(r.status==="Finis");
      row.kontak+=Number(r.status==="Kontak");
      row.rem+=Number(r.rem>0);
      if(r.status!=="Finis"&&!row.pertama)row.pertama=r;
    }
    const a=runs.terlatih,b=runs.prediksi,p=hasil.pasangan;
    if(a.status==="Finis"&&b.status==="Finis"){
      p.keduanya++;p.deltaTick+=b.tick-a.tick;
    }else if(b.status==="Finis")p.tertolong++;
    else if(a.status==="Finis")p.regresi++;
  }
  return nilai;
}

function gabung(blocks){
  const total={};
  for(const b of blocks)for(const [mode,isi] of Object.entries(b)){
    total[mode]??={};
    for(const [key,row] of Object.entries(isi)){
      const t=total[mode][key]??={};
      for(const [k,v] of Object.entries(row)){
        if(k==="pertama")t[k]??=v;
        else t[k]=(t[k]||0)+v;
      }
    }
  }
  return total;
}

if(require.main===module){
  const out=process.argv[2],n=Number(process.argv[3]||100);
  if(!out||!Number.isInteger(n)||n<1)throw Error("Masukkan lokasi dan jumlah blok.");
  const finalis=require("./hasil/arus.json");
  const atur=finalis.slice().sort((a,b)=>b.skor-a.skor)[0].atur;
  const arsip=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,"utf8")):{seed:SEED,atur,blok:[]};
  if(arsip.seed!==SEED||JSON.stringify(arsip.atur)!==JSON.stringify(atur))throw Error("Data berbeda.");
  const daftar=skenario(SEED,n*100);
  for(let i=arsip.blok.length;i<n;i++){
    arsip.blok.push(blok(daftar.slice(i*300,(i+1)*300),atur));
    arsip.ringkasan=gabung(arsip.blok);
    fs.writeFileSync(out+".tmp",JSON.stringify(arsip)+"\n");
    fs.renameSync(out+".tmp",out);
    if(i%5===0)console.log("Blok",i+1,MODES.map(m=>arsip.ringkasan[m].prediksi.lolos));
  }
  console.log(JSON.stringify(arsip.ringkasan));
}
module.exports={blok,gabung,SEED};
