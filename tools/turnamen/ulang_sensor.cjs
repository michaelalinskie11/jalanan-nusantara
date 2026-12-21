"use strict";
// Dua jalan tetap. Ulangi tiap jalan dengan urutan gangguan sensor berbeda.
// Angka ini mengukur sensitivitas dua contoh, bukan generalisasi ke jalan lain.
const fs=require("node:fs");
const {uji}=require("./arus.cjs");
const {setirTerpilih,sensorGrip,filterGrip}=require("../../docs/lalu-lintas.js");

function ulang(id,mode,awal,n){
  const hasil={keduanya:0,hanyaFilter:0,hanyaMentah:0,gagal:0};
  for(let k=awal;k<awal+n;k++){
    const lap=baca=>uji(setirTerpilih,mode,id,true,"tren",undefined,baca).status==="Finis";
    const a=lap(sensorGrip(k)),b=lap(filterGrip(sensorGrip(k)));
    hasil[a?(b?"keduanya":"hanyaMentah"):(b?"hanyaFilter":"gagal")]++;
  }
  return hasil;
}

function ringkas(data){
  const tabel={};
  for(const [nama,kunci] of [["basah","706434862-wet"],["reda","910049339-slowClear"]]){
    const r=tabel[kunci]={keduanya:0,hanyaFilter:0,hanyaMentah:0,gagal:0};
    for(const b of data.blok){
      let n=0;
      for(const k of Object.keys(r)){
        const v=b[nama][k];
        if(!Number.isInteger(v)||v<0)throw Error("Isi blok tidak valid");
        n+=v;r[k]+=v;
      }
      if(n!==data.ukuran)throw Error("Blok tidak lengkap");
    }
  }
  return tabel;
}

if(require.main===module&&process.argv[2]==="--web"){
  const data=require("./hasil/ulang_sensor.json");
  const js="// Dihasilkan oleh node tools/turnamen/ulang_sensor.cjs --web\n"+
    "globalThis.ULANG_SENSOR="+JSON.stringify(ringkas(data))+";\n";
  fs.writeFileSync(require("node:path").join(__dirname,"../../docs/sensor-data.js"),js);
}else if(require.main===module){
  const out=process.argv[2];
  if(!out||fs.existsSync(out))throw Error("Pilih nama berkas baru");
  const data={awal:19261000,ukuran:100,blok:[]};
  for(let i=0;i<200;i++){
    const awal=data.awal+i*data.ukuran;
    data.blok.push({basah:ulang(706434862,"wet",awal,data.ukuran),
      reda:ulang(910049339,"slowClear",awal,data.ukuran)});
    fs.writeFileSync(out+".tmp",JSON.stringify(data)+"\n");
    fs.renameSync(out+".tmp",out);
  }
  console.log(data.blok.length,"blok selesai");
}
module.exports={ulang,ringkas};
