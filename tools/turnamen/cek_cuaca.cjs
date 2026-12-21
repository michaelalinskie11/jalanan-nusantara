"use strict";
// Simulasi ulang setiap blok dengan kegagalan dan satu dari lima blok lainnya.
const assert=require("node:assert/strict");
const {daftar,evaluasi,rangkum}=require("./uji_cuaca.cjs");
const {percobaan,banding,total}=require("./uji_tren.cjs");
const {setirTerpilih}=require("../../docs/lalu-lintas.js");

function periksa(nama,n,buat,jalankan,jumlah,gagal,offset=0){
  const arsip=require("./hasil/"+nama+".json");
  assert.deepEqual(arsip.atur,setirTerpilih);
  assert.equal(arsip.blok.length,n);
  assert.deepEqual(jumlah(arsip.blok),arsip.ringkasan);
  assert.equal(arsip.mulaiBlok??0,offset);
  const data=buat((offset+n)*100).slice(offset*100);
  let ulang=0;
  arsip.blok.forEach((blok,i)=>{
    if(i%5!==0&&!Object.values(blok).some(gagal))return;
    const hasil=jalankan(data.slice(100*i,100*i+100));
    assert.deepEqual(hasil,blok,nama+" blok "+(i+1));
    ulang++;
  });
  console.log(nama,ulang,"blok sesuai");
}

periksa("uji_cuaca",800,daftar,evaluasi,rangkum,r=>r.Finis?.jumlah!==100);
periksa("uji_tren",400,percobaan,banding,total,r=>r.lama!==100||r.baru!==100);
periksa("tren_tambahan",180,percobaan,banding,total,r=>r.lama!==100||r.baru!==100,400);
