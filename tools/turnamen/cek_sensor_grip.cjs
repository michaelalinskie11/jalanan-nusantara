"use strict";
// Cocokkan setiap blok dengan kegagalan dan sampel setiap 20 blok dari sisanya.
const assert=require("node:assert/strict");
const {percobaan}=require("./uji_tren.cjs");
const {total}=require("./uji_sensor_grip.cjs");
const {setirTerpilih}=require("../../docs/lalu-lintas.js");
const kumpulan=percobaan(123000);

function cek(nama,mulai,jumlah,metode){
  const data=require("./hasil/"+nama+".json");
  const {evaluasi}=require("./"+nama+".cjs");
  assert.equal(data.mulaiBlok,mulai);
  assert.equal(data.blok.length,jumlah);
  assert.deepEqual(data.atur,setirTerpilih);
  assert.deepEqual(total(data.blok),data.ringkasan);
  let diuji=0;
  data.blok.forEach((blok,i)=>{
    const gagal=Object.values(blok).some(r=>metode.some(k=>r[k]!==100));
    if(!gagal&&i%20!==0)return;
    const awal=(mulai+i)*100;
    assert.deepEqual(evaluasi(kumpulan.slice(awal,awal+100)),blok,nama+" blok "+(i+1));
    diuji++;
  });
  console.log(nama,diuji,"blok cocok");
}

const mode=process.argv[2]||"semua";
if(!["semua","sensor","filter"].includes(mode))throw Error("Gunakan sensor, filter atau semua");
if(mode!=="filter")cek("uji_sensor_grip",580,250,["ideal","tetap","tren"]);
if(mode!=="sensor")cek("uji_filter_grip",830,400,["tetap","mentah","filter"]);
