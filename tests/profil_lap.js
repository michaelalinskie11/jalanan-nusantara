// Disisipkan ke dalam arena() hanya oleh tests/ukur_lap.py --profil.
// Interval rAF berakhir pada panggilan berikutnya. Kaitkan dengan kerja sebelumnya.
const rekamProfil=[];
let aktifProfil=null,sebelumProfil=null;
function ukurBagian(nama,fn){
  return function(...args){
    if(!aktifProfil)return fn(...args);
    const awal=performance.now();
    const hasilBagian=fn(...args);
    aktifProfil[nama]+=performance.now()-awal;
    return hasilBagian;
  };
}
langkah=ukurBagian("simulasi",langkah);
peta=ukurBagian("peta",peta);
if(render)render=ukurBagian("webgl",render);
const hujanProfil=ukurBagian("hujan",gambarHujan);
function frame(now){
  const jalan=fase==="jalan"&&jam>=0;
  if(jalan&&awalFrame!==null&&sebelumProfil&&now>awalFrame){
    sebelumProfil.interval=now-awalFrame;
    rekamProfil.push(sebelumProfil);
  }
  aktifProfil=jalan?{detik:Math.floor(jam*10)/10,simulasi:0,webgl:0,hujan:0,peta:0}:null;
  const awal=performance.now();
  try{frameAsli(now);}
  finally{
    if(aktifProfil)aktifProfil.callback=performance.now()-awal;
    sebelumProfil=aktifProfil;
    aktifProfil=null;
  }
}
window.ringkasanProfil=()=>{
  if(!rekamProfil.length||rekamProfil.length!==intervalFrame.length)
    throw Error("Jumlah interval profil tidak cocok");
  const bulat=n=>Math.round(n*100)/100;
  const p95={};
  for(const nama of ["simulasi","webgl","hujan","peta","callback","interval"]){
    const urut=rekamProfil.map(r=>r[nama]).sort((a,b)=>a-b);
    p95[nama]=bulat(urut[Math.ceil(.95*urut.length)-1]);
  }
  const lambat=rekamProfil.filter(r=>r.interval>50);
  const terlama=rekamProfil.reduce((a,b)=>a.interval>=b.interval?a:b);
  return {jumlah:rekamProfil.length,p95,lambat:lambat.length,
    callbackDiAtas50:lambat.filter(r=>r.callback>50).length,
    terlama:Object.fromEntries(Object.entries(terlama).map(([k,v])=>[k,bulat(v)]))};
};
