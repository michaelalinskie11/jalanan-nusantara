// Ulangi latihan bawaan browser tanpa membuka jendela. Argumen pertama = file JSON tujuan.
const fs=require("node:fs");
const mesinEvolusi=require("../../docs/lab-ai.js");
global.window=global;
require("../../docs/evolusi-data.js");

function contoh() {
  const lab=mesinEvolusi(global.EVOLUSI);
  const sumber={mode:"lokal",seed:1,mutasi:.15,cek_segmen:true};
  const maju=lab.pelatih(sumber.seed,sumber.mutasi,sumber.cek_segmen);
  let juara;
  for(let i=0;i<150;i++){
    const {gen,pop,hasil}=maju();
    const m=hasil.urut.find(a=>a.selesai&&!a.hits&&!a.rumput);
    if(m && (!juara || m.waktu<juara.waktu_lap))
      juara=lab.ekspor(pop[m.id],gen,m.id,sumber);
  }
  if(!juara)throw Error("Belum ada mobil yang finis bersih.");
  return juara;
}

if(require.main===module){
  const file=process.argv[2];
  if(!file)throw Error("Berikan nama file keluaran, misalnya otak_lab.json");
  const data=contoh();
  fs.writeFileSync(file,JSON.stringify(data),{flag:"wx"});
  console.log("Generasi",data.generasi,"mobil",data.lab.mobil,"lap",data.waktu_lap);
}
module.exports=contoh;
