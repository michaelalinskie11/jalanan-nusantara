"use strict";

// Sumbu yang tidak diambil alih tetap dikendalikan jaringan saraf di mode kopilot.
function kontrol(mode, tombol, sebelumnya) {
  if (mode==="demo") return {};
  const arah=Number(tombol.has("left"))-Number(tombol.has("right"));
  const gas=tombol.has("gas"), rem=tombol.has("brake");
  const setir=arah ? Math.max(-1, Math.min(1,sebelumnya+.32*arah)) : mode==="manual"?0:undefined;
  return {setir,pedal:rem?-1:gas?1:mode==="manual"?0:undefined};
}

// Jarak yang ditempuh selama laju masih di atas batas. Simulator mengubah
// kecepatan sebelum memindahkan mobil. Asumsi jalan lurus dan grip tetap.
function panduanRem(v,jarak,grip,c){
  if(jarak>=60)return null;
  const turun=10*grip*c.dt;
  const n=Math.max(0,Math.ceil((v-c.batas)/turun)-1);
  const rem=c.dt*n*(v-turun*(n+1)/2);
  const aksi=v<=c.batas?"Jaga laju":jarak<=rem+v*.5?"Rem sekarang":"Siap rem";
  return {aksi,rem};
}

// Satu catatan untuk lintasan pertama ke arah balap di setiap polisi tidur.
function rangkumSetir(aksi){
  let total=0,panjang=0,awal=0,rentang=0;
  aksi.forEach((a,i)=>{
    if(!a.koreksi){rentang=0;return;}
    total++;
    if(++rentang>panjang){panjang=rentang;awal=i+1-rentang;}
  });
  return {total,panjang,awal};
}

const namaTikungan=["Jl. Kelapa","Jl. Pasar","Jl. Merdeka","Cakrawala"];
const warnaTikungan=["#46e5af","#ffac64","#ff9387","#74dfff"];
function posisiTikungan(x0,c,lap=0){
  const mulai=c.x-x0+lap*4*(c.x+c.z);
  return [mulai,mulai+2*c.z,mulai+2*(c.z+c.x),mulai+4*c.z+2*c.x];
}
function arahTikungan(progres,daftar){
  const i=daftar.findIndex(ujung=>ujung>=progres&&ujung-progres<=60);
  return i<0?null:{i,meter:Math.ceil(daftar[i]-progres)};
}

// Progres lintasan dihitung dari posisi mobil setengah meter sebelum garis.
function remTikungan(frames,c,lap=0){
  return posisiTikungan(frames[0][0],c,lap).map(sudut=>{
    const lewat=frames.findIndex(f=>f[7]>=sudut);
    if(lewat<0)return null;
    let awal=lewat;
    while(awal>0&&frames[awal-1][7]>=sudut-60)awal--;
    let rem=awal;
    while(rem<lewat&&frames[rem][5]>=0)rem++;
    const tick=rem<lewat?rem:lewat;
    return {tick,lewat,progres:frames[tick][7],laju:frames[tick][3]*3.6,masuk:frames[lewat][3]*3.6,
      jarak:rem<lewat?sudut-frames[rem][7]:null,
      berlanjut:rem<lewat&&rem===awal&&awal>0&&frames[awal-1][5]<0};
  });
}

function sektorLap(frames,keliling,lap=0,awal=0,akhir=frames.length-1){
  let tick=awal;
  return Array.from({length:4},(_,i)=>{
    const mulai=tick;
    const batas=(lap+(i+1)/4)*keliling;
    while(tick<akhir&&frames[tick][7]<batas)tick++;
    return {mulai,durasi:tick-mulai};
  });
}
function sektorTur(frames,bagian,keliling){
  if(bagian.length!==3||!bagian.every(b=>b.lengkap))return [];
  const ruas=bagian.slice(1).map(({awal,akhir},lap)=>sektorLap(frames,keliling,lap+1,awal,akhir));
  return ruas[0].map((dua,i)=>({dua,tiga:ruas[1][i],selisih:ruas[1][i].durasi-dua.durasi}));
}

function nilaiRitme(sektor,saran,dt){
  return sektor.map(({dua,tiga,selisih})=>{
    const ambil=({mulai,durasi})=>saran.slice(mulai,mulai+durasi).some(a=>a.manualGas||a.manualSetir);
    const pemain=ambil(dua)&&ambil(tiga);
    const tepat=Math.abs(selisih)*dt<=.5;
    return {pemain,tepat,poin:pemain&&tepat};
  });
}

function bagianTur(frames,keliling){
  const bagian=[];
  let awal=0;
  for(let i=1;i<frames.length;i++){
    const lengkap=frames[i][7]>=(bagian.length+1)*keliling;
    if(lengkap||i===frames.length-1){
      bagian.push({awal,akhir:i,lengkap});
      awal=i;
    }
  }
  return bagian;
}

function catatanRem(hasil,saran,c,awal=0,akhir=hasil.frames.length-1){
  const benturan=new Map(hasil.kejadian.filter(e=>e.jenis==="Benturan").map(e=>[e.tick,e.kmj]));
  return c.polisi.map(x=>{
    const tick=hasil.frames.findIndex((f,i)=>i>awal&&i<=akhir&&Math.abs(f[1]-c.z)<=c.lebar&&
      hasil.frames[i-1][0]>x&&f[0]<=x);
    if(tick<0)return null;
    const kmj=benturan.get(tick)??hasil.frames[tick][3]*3.6;
    return {tick,kmj,bentur:benturan.has(tick),manual:!!saran[tick-1]?.manualGas};
  });
}

function bacaOtak(data,sim,n){
  const w=data?.bobot;
  if(!Array.isArray(w)||w.length!==n||!w.every(Number.isFinite)||data.bobot_cuaca ||
     data.output?.join?.(",")!=="setir,gas_rem"||data.arsitektur?.input!==10||
     data.arsitektur.hidden!==8||data.arsitektur.output!==2||data.arsitektur.aktivasi!=="tanh")
    throw Error("Gunakan JSON otak setir dan gas dari Lab Evolusi.");
  const lap=sim.balap(w,false,true);
  if(!lap.selesai||lap.hits||lap.rumput) throw Error("Mobil gagal menyelesaikan uji lap bersih.");
  return {w,lap};
}

function interpolasi(frames,tick){
  const k=Math.min(frames.length-1,Math.floor(tick));
  const a=frames[k],b=frames[k+1]||a;
  return a.map((v,i)=>i===5||i===8||typeof v!=="number"?v:v+(b[i]-v)*(tick-k));
}

// Cuaca ditentukan oleh waktu simulasi agar jeda dan tinjauan lap tetap konsisten.
function dayaCengkeram(cuaca,t) {
  if(cuaca==="slowClear")return .7+.3*Math.max(0,Math.min(1,(t-4)/9.4));
  if(cuaca==="clearing")return .7+.3*Math.max(0,Math.min(1,(t-14.9)/2.9));
  const hujan=cuaca==="storm"?Math.min(1,Math.max(0,(t-8)/6)):cuaca==="wet"?1:0;
  return 1-.3*hujan;
}

// s dan h dalam meter di bidang kaca, sejajar tepi bawah dan sepanjang pilar.
function proyeksiKaca({arah,kemiringan,skala,aspek}){
  const c=Math.cos(arah),s=Math.sin(arah),panjang=Math.hypot(1,kemiringan);
  return (sisi,h)=>{
    const x=.96-.76*h+.14,y=.82+.65*h-1.205,z=sisi+.31;
    const maju=x*c+z*s;
    const d=Math.max(.02,maju-y*kemiringan);
    return [480*(1+skala*aspek*panjang*(x*s-z*c)/d),270*(1-skala*(y+maju*kemiringan)/d)];
  };
}

// Hitung waktu sapuan terakhir dari fase, tanpa menyimpan riwayat frame.
const engselPenyeka=[-.56,.064];
function sisaTetes(sisi,h,fase){
  let sisa=1;
  for(const poros of engselPenyeka){
    const x=sisi-poros,y=h-.11;
    const r=Math.hypot(x,y),a=Math.atan2(y,x);
    if(r<.13||r>.68||a<.07||a>1.75)continue;
    const lewat=Math.acos(Math.max(-1,Math.min(1,1-(a-.07)/.84)));
    for(const sudut of [lewat,-lewat]){
      const umur=(fase-sudut+Math.PI*2)%(Math.PI*2);
      sisa=Math.min(sisa,Math.max(0,(umur-.42)/3));
    }
  }
  return sisa;
}

// Sumbu kanan kamera Kabin adalah [sin(yaw), -cos(yaw)] di bidang x,z.
function sisiKabin([x,z,yaw],kendaraan){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  let kiri=false,kanan=false;
  for(const [,p] of kendaraan){
    const dx=p[0]-x,dz=p[1]-z,maju=dx*c+dz*s,sisi=dx*s-dz*c;
    if(maju < -7||maju>4.5||Math.abs(sisi)<1.5||Math.abs(sisi)>6)continue;
    if(sisi<0)kiri=true;
    else kanan=true;
  }
  return {kiri,kanan};
}

// Sasaran latihan game. Ikuti angkot yang sama meski sedan lain mendekat.
function bacaJarak([x,z,yaw,v],[u,w,arah,laju]){
  const dx=u-x,dz=w-z,c=Math.cos(yaw),s=Math.sin(yaw);
  const maju=dx*c+dz*s,sisi=dz*c-dx*s,jarak=Math.hypot(dx,dz);
  if(maju<=0||jarak>60||Math.abs(sisi)>5||Math.cos(arah-yaw)<.8)return null;
  // Proyeksikan selisih kecepatan pada garis penghubung kedua pusat.
  const perubahan=((laju*Math.cos(arah)-v*c)*dx+(laju*Math.sin(arah)-v*s)*dz)/jarak;
  return {jarak,perubahan,sesuai:jarak>=12&&jarak<=25};
}

function latihanJarak(frames,angkot,hasil={rekaman:[],terlama:0,awal:null}){
  const {rekaman}=hasil;
  for(let i=rekaman.length;i<frames.length;i++){
    const data=bacaJarak(frames[i],angkot[i]);
    // Satu interval penuh memerlukan dua sampel berurutan di dalam rentang.
    const lalu=rekaman[i-1];
    const durasi=data?.sesuai&&lalu?.data?.sesuai?lalu.durasi+1:0;
    if(durasi>hasil.terlama){hasil.terlama=durasi;hasil.awal=i-durasi;}
    rekaman.push({data,durasi});
  }
  return hasil;
}

function meterJarak(m){
  const angka=m.toFixed(1).replace(".",",");
  if(m>25&&angka==="25,0")return ">25 m";
  if(m<12&&angka==="12,0")return "<12 m";
  return angka+" m";
}

// Saat keluar rentang, pedal pada awal interval terakhir menghasilkan sampel
// berikutnya. Jangan menganggap frame penutup lap memiliki input baru.
function fokusJarak({rekaman,awal,terlama},frames,saran,dt){
  const angka=n=>n.toFixed(1).replace(".",",");
  if(awal===null){
    const satu=rekaman.findIndex(r=>r.data?.sesuai);
    if(satu>=0)return [satu,"Jaga jarak · Hanya satu sampel dalam rentang pada momen ini. Belum ada interval utuh."];
    let terbaik=-1,beda=Infinity;
    rekaman.forEach(({data},i)=>{
      if(!data)return;
      const selisih=Math.max(12-data.jarak,data.jarak-25);
      if(selisih<beda){terbaik=i;beda=selisih;}
    });
    return terbaik<0?[0,"Jaga jarak · Angkot tidak terpantau sepanjang lap."]:
      [terbaik,"Jaga jarak · Belum masuk rentang. Paling mendekati target pada "+meterJarak(rekaman[terbaik].data.jarak)+"."];
  }
  const akhir=awal+terlama,keluar=rekaman[akhir+1];
  const tick=keluar?akhir+1:akhir;
  const nilai=terlama*dt>=3?"Target tercapai.":"Target belum tercapai.";
  const batas=!keluar?"Lap berakhir dalam rentang.":!keluar.data?"Angkot keluar dari pantauan.":
    (keluar.data.jarak<12?"Terlalu dekat":"Terlalu jauh")+" pada "+meterJarak(keluar.data.jarak)+".";
  const pedal=frames[tick-1][5],siapa=saran[tick-1].manualGas?"Pemain":"AI";
  const aksi=pedal===0?"tanpa gas atau rem":(pedal<0?"rem ":"gas ")+Math.round(Math.abs(pedal)*100)+"%";
  return [tick,"Jaga jarak · "+nilai+" Terlama "+angka(terlama*dt)+" s. "+batas+
    " Pedal sebelumnya · "+siapa+" · "+aksi+"."];
}

// Ukur berapa langkah indikator menyala, termasuk bila ada pergantian kendaraan.
function tinjauanSisi(frames,agen){
  const panjang={kiri:0,kanan:0},terbaik={kiri:null,kanan:null};
  for(let i=0;i<frames.length;i++){
    const sisi=sisiKabin(frames[i],agen.map(a=>[0,a.frames[i]]));
    for(const arah of ["kiri","kanan"]){
      panjang[arah]=sisi[arah]?panjang[arah]+1:0;
      if(panjang[arah]>(terbaik[arah]?.jumlah||0))
        terbaik[arah]={arah,awal:i+1-panjang[arah],jumlah:panjang[arah]};
    }
  }
  return Object.values(terbaik).filter(Boolean);
}

// Temukan satu lintasan lengkap dari depan ke belakang pada kendaraan yang sama.
// Proyeksi memakai arah kendaraan yang dilewati agar putaran setir kupe
// tidak sendirian mengubah urutan kedua kendaraan.
function catatanSusul(frames,agen){
  const daftar=[];
  for(const [id,a] of agen.entries()){
    let awal=null,tengah=null;
    for(let i=0;i<frames.length;i++){
      const [x,z,yaw]=frames[i],[u,v,arah]=a.frames[i];
      const c=Math.cos(arah),s=Math.sin(arah);
      const maju=(u-x)*c+(v-z)*s;
      const sisi=(u-x)*s-(v-z)*c;
      if(Math.cos(yaw-arah)<.8||Math.abs(sisi)>7||maju>18){
        awal=tengah=null;
        continue;
      }
      if(maju>=6){
        awal=i;tengah=null;
      }else if(awal!==null){
        if(!tengah||Math.abs(maju)<Math.abs(tengah.maju))tengah={tick:i,maju,sisi};
        if(maju<=-6){
          if(Math.abs(tengah.maju)<2&&Math.abs(tengah.sisi)>=1.5&&Math.abs(tengah.sisi)<=6){
            daftar.push({id,jenis:a.jenis,awal,sejajar:tengah.tick,akhir:i,
              sisi:tengah.sisi>0?"kanan":"kiri",jarak:Math.abs(tengah.sisi)});
          }
          awal=tengah=null;
        }
      }
    }
  }
  return daftar.sort((a,b)=>a.sejajar-b.sejajar);
}

function jejakPedal(frames,saran,p,dt){
  const jeda=Math.round(1/dt),awal=Math.max(0,p.awal-jeda);
  // Bingkai terakhir hanya memuat posisi. Pedal tersimpan pada awal langkah.
  const akhir=Math.min(saran.length-1,p.akhir+jeda);
  const x=i=>600*(i-awal)/(akhir-awal+1);
  const jalur={gas:"",rem:"",manual:""};
  for(let i=awal;i<=akhir;i++){
    const pedal=frames[i][5];
    const ruas=(y,h)=>"M"+x(i)+" "+y+"H"+x(i+1)+"v"+h+"H"+x(i)+"Z";
    if(pedal!==0)jalur[pedal>0?"gas":"rem"]+=ruas(46,-42*pedal);
    if(saran[i].manualGas)jalur.manual+=ruas(93,6);
  }
  return {awal,akhir,jalur,posisi:i=>x(i+.5)};
}

function instrumenKabin(frame,ai,siap){
  const [x,z,yaw,,,pedal]=frame;
  return {x,z,yaw,siap,pedal:siap?0:Math.sign(pedal)*Math.round(Math.abs(pedal)*100),
    manual:!siap&&!!ai.manualGas,remAI:!siap&&!ai.manualGas&&!!ai.rem&&pedal<0};
}

function gambarHujan(canvas,grip,t,kaca=null,spion=null,jendela=null,laju=0){
  if(document.getElementById("world")?.dataset.hujan==="tidak")grip=1;
  const ctx=canvas.getContext("2d"), intensitas=(1-grip)/.3;
  ctx.clearRect(0,0,960,540);
  if(!intensitas)return;
  ctx.save();
  if(jendela){
    ctx.beginPath();
    for(const bidang of jendela){
      ctx.moveTo(...bidang[0]);
      for(let j=1;j<bidang.length;j++)ctx.lineTo(...bidang[j]);
      ctx.closePath();
    }
    ctx.clip();
  }
  const titik=kaca&&proyeksiKaca(kaca);
  if(kaca){
    // Batas kaca di sebelah dalam pilar. Jangan lukis air di atas dasbor.
    ctx.beginPath();
    for(const [s,h] of [[-.744,.052],[-.586,.052],[-.586,.244],[-.034,.244],[-.034,.052],
                         [.744,.052],[.64,.98],[-.64,.98]])
      ctx.lineTo(...titik(s,h));
    ctx.closePath();ctx.clip();
  }
  ctx.fillStyle="rgba(13,34,61,"+.25*intensitas+")";
  ctx.fillRect(0,0,960,540);
  ctx.strokeStyle="#c0e2ff88";
  ctx.beginPath();
  const angin=Math.max(0,Math.min(1,laju/33.33));
  const jumlah=document.getElementById("world")?.hujanRuang?58:320;
  for(let i=0;i<jumlah*intensitas;i++){
    const y=(i*139+t*(460+i%7*58))%580-30;
    const x=(i*307+1000-y*(.18+.33*angin))%1000;
    ctx.moveTo(x,y);ctx.lineTo(x-2-i%3-9*angin,y+10+i%11+6*angin);
  }
  ctx.stroke();
  if(jendela){
    // Tetes menurun pelan pada kaca samping tanpa sapuan wiper depan.
    for(let i=0;i<260*intensitas;i++){
      const r=.74+i%5*.32;
      const y=(i*173+t*(2.1+r*r*4.5))%580-20;
      const x=(i*379+22*Math.sin(i*.83)+960)%960+1.7*Math.sin(y*.09+i);
      ctx.fillStyle="#102a3e77";ctx.beginPath();
      ctx.ellipse(x,y,r,r*1.6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#f0faffb0";ctx.fillRect(x-.55*r,y-r,r,.86);
      if(i%5===4){
        ctx.fillStyle="#aacdea44";ctx.fillRect(x-.6,y-13,1.1,10);
      }
    }
  }
  if(kaca){
    const fase=t*4.6,sudut=.07+.84*(1-Math.cos(fase));
    for(let i=0;i<190*intensitas;i++){
      const sisi=(i*137%191)/190*1.46-.73;
      const h=.98-((i*83%191)/191*.92+t*(.009+i%11*.002))%.92;
      const sisa=sisaTetes(sisi,h,fase);
      if(!sisa)continue;
      const [x,y]=titik(sisi,h);
      if(x<0||y<0||x>960||y>540)continue;
      const r=(1+i%4*.38)*sisa;
      ctx.fillStyle="#16344766";
      ctx.beginPath();ctx.ellipse(x,y,r,1.55*r,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#ffffff9c";ctx.fillRect(x-r*.5,y-r,r,.77);
    }
    for(const poros of engselPenyeka){
      const bilah=r=>titik(poros+r*Math.cos(sudut),.11+r*Math.sin(sudut));
      ctx.lineCap="round";
      for(const [a,b,lebar,warna] of [[0,.40,5,"#1d2731"],[.13,.68,8,"#0b141f"],[.14,.67,2,"#46566a"]]){
        ctx.strokeStyle=warna;ctx.lineWidth=lebar*kaca.skala/1.42;
        ctx.beginPath();ctx.moveTo(...bilah(a));ctx.lineTo(...bilah(b));ctx.stroke();
      }
    }
  }
  ctx.restore();
  if(spion){
    const [x,y,w,h]=spion;
    ctx.clearRect(x*960,y*540,w*960,h*540);
  }
}

function jaringan(canvas,w,inp,h,out,grip){
  const lebar=canvas.clientWidth,tinggi=canvas.clientHeight;
  if(!lebar)return;
  const ctx=canvas.getContext("2d"), kecil=lebar<500;
  if(canvas.width!==lebar*2||canvas.height!==tinggi*2){
    canvas.width=lebar*2;canvas.height=tinggi*2;
  }
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,lebar,tinggi);
  const a=Array.from(inp),nama=["S1","S2","S3","S4","S5","S6","S7","Laju","Polisi tidur","Bias"];
  if(w.length===106){a.push((grip-.85)/.25);nama.push("Cuaca");}
  const x=[kecil?83:lebar*.19,lebar*.5,lebar-(kecil?82:lebar*.19)];
  const y=(arr,i)=>tinggi*(i+.5)/arr.length;
  const warna=v=>v<0?"#ff915c":"#39e2be";
  function garis(k,dari,ke,bobot){
    dari.forEach((v,i)=>ke.forEach((_,j)=>{
      const efek=v*bobot(i,j);
      ctx.globalAlpha=.035+.64*Math.min(1,Math.abs(efek)/2);
      ctx.strokeStyle=warna(efek);ctx.beginPath();
      ctx.moveTo(x[k],y(dari,i));ctx.lineTo(x[k+1],y(ke,j));ctx.stroke();
    }));
    ctx.globalAlpha=1;
  }
  garis(0,a,h,(i,j)=>w[(i===10?98:i*8)+j]);
  garis(1,h,out,(i,j)=>w[80+i*2+j]);
  ctx.font="bold "+(kecil?10:12)+"px monospace";ctx.textBaseline="middle";
  [a,h,out].forEach((arr,k)=>arr.forEach((v,i)=>{
    const cy=y(arr,i);
    ctx.fillStyle="#263647";ctx.beginPath();ctx.arc(x[k],cy,k?9:6,0,2*Math.PI);ctx.fill();
    ctx.fillStyle=warna(v);ctx.beginPath();ctx.arc(x[k],cy,1+Math.abs(v)*(k?7:4),0,2*Math.PI);ctx.fill();
    if(k===1)return;
    ctx.fillStyle="#e4eff8";ctx.textAlign=k?"left":"right";
    const aksi=i?(v<0?"Rem":"Gas"):(v<0?"Kanan":"Kiri");
    ctx.fillText(k?aksi+" "+Math.round(Math.abs(v)*100)+"%":nama[i],x[k]+(k?13:-10),cy);
  }));
}

function fokusLap(hasil,saran,dt,agen=[]){
  if(hasil.status==="Menerobos lampu merah")
    return [hasil.langkah,"Menerobos lampu merah. Mulai mengerem lebih awal agar bumper berhenti sebelum garis putih."];
  const bentur=hasil.kejadian.find(e=>e.kmj);
  if(bentur)return [bentur.tick,"Polisi tidur dilewati pada "+(bentur.kmj).toFixed(1).replace(".",",")+" km/j. Mulai mengerem lebih awal agar laju maksimal 40 km/j."];
  if(!hasil.selesai){
    const tip=hasil.status.startsWith("Kontak")?"Jaga jarak sebelum menyusul. Coba bandingkan dengan prediksi rem.":
      hasil.status==="Berhenti"?"Tahan gas saat mulai melaju.":"Kurangi laju sebelum masuk tikungan dan jaga jarak dari tepi jalan.";
    return [hasil.langkah,hasil.status+". "+tip];
  }
  const berhenti=hasil.kejadian.find(e=>e.jenis==="Berhenti di garis");
  if(berhenti){
    const hijau=hasil.kejadian.find(e=>e.jenis==="Lampu hijau"&&e.tick>=berhenti.tick);
    if(hijau)return [berhenti.tick,"Berhenti di garis. Lampu berubah hijau "+((hijau.tick-berhenti.tick)*dt).toFixed(1).replace(".",",")+" detik kemudian. Tinjau kapan gas mulai ditekan lagi."];
  }
  // Cari pendekatan pertama di depan kupe, abaikan halte di sisi lain sirkuit.
  const angkot=agen.filter(a=>a.jenis==="angkot");
  for(let i=1;angkot.length&&i<hasil.frames.length;i++){
    const [u,v,yaw]=hasil.frames[i];
    for(const a of angkot){
      const [x,z,,,,acc,status]=a.frames[i];
      const diam=status==="Di halte";
      if(!diam&&(status!=="Ke halte"||acc>=0))continue;
      const maju=(x-u)*Math.cos(yaw)+(z-v)*Math.sin(yaw);
      const sisi=(z-v)*Math.cos(yaw)-(x-u)*Math.sin(yaw);
      if(maju>4&&maju<=35&&Math.abs(sisi)<Math.min(6,maju*.6))
        return [i,diam?"Angkot berhenti di halte. Perhatikan sein dan ruang di samping angkot sebelum menyusul.":
          "Angkot mengerem menuju halte. Bandingkan waktu pelepasan gas dengan saat angkot melambat."];
    }
  }
  const risiko=saran.findIndex(a=>a.bahaya);
  if(risiko>=0)return [risiko,"AI memperkirakan risiko "+(saran[risiko].lintasan?"di lintasan":"kontak")+". Bandingkan pedal dengan tanda putih saran jaringan."];
  const rem=hasil.frames.reduce((j,f,i)=>f[5]<hasil.frames[j][5]?i:j,0);
  return hasil.frames[rem][5]<0?[rem,"Pengereman terkuat terjadi pada laju "+Math.round(hasil.frames[rem][3]*3.6)+" km/j. Perhatikan kapan pedal mulai dilepas."]:[0,"Lap selesai tanpa pengereman. Tinjau cara mobil mulai berakselerasi."];
}

function arena(c) {
  const $=id=>document.getElementById(id);
  const teks=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
  function tampilkan(id,aktif){
    const elemen=$(id);
    if(elemen.hidden!==!aktif)elemen.hidden=!aktif;
  }
  const fmt=n=>n.toFixed(1).replace(".",",");
  const sim=mesinEvolusi(c),biru=sim.balap(c.lawan,true,true);
  const tur=mesinEvolusi(c,3);
  let jelajah=false,arusSebelumnya=false;
  const awalPutaran=[0],lintasTur=[0];
  let ritme=false,ritmeLalu=null;
  let cahayaTur=false,sehari=false;
  const waktuTur=["Fajar","Siang","Senja","Malam"];
  const faseTur=jarak=>Math.max(0,Math.min(3,Math.floor(jarak/(sim.keliling*3/4))));
  const modeNama={demo:"Tonton AI",assist:"Kopilot",manual:"Manual"};
  const panduan={
    demo:"Tonton BMW M4 G82 dan dua rival AI satu putaran. Ubah kamera atau nyalakan sensor untuk mengikuti keputusan kupe.",
    assist:"AI menyetir BMW M4 G82. Tekan kiri atau kanan untuk mengambil alih setir, gas atau rem untuk pedal. Lepaskan agar AI melanjutkan.",
    manual:"Kendalikan BMW M4 G82 sendiri. Tahan gas saat start, rem sebelum tikungan, dan lewati polisi tidur maksimal 40 km/j."
  };
  const pilihanCat=new URLSearchParams(location.search).get("cat")||"giok";
  const catKupe=pilihanCat==="lasem"?"#cc2033":pilihanCat==="giok"?"#138974":"#ff762e";
  $("world").dataset.cat=catKupe;
  const warna=[pilihanCat==="lasem"?"#ff6575":pilihanCat==="giok"?"#6de7be":"#ff8648","#4598f7","#4bdbb6"];
  const masukan=new Map(), keys=[...document.querySelectorAll("[data-key]")];
  let mode="assist",fase="siap",sebelumJeda,w=c.pemain,run,hasil,saran;
  let ikutAngkot=false;
  let ramai=false,halte=false,lampu=false,arus,prediksi,pembanding=null,bacaGrip=null;
  let targetHujan=null;
  let berburu=false,pilihanKios=null;
  const lintasSektor=[];
  let jagaJarak=false,targetJarak=null,riwayatJarak=null;
  let batasJarak=null,jarakLalu=null;
  let remLalu=null,remAcuan=null;
  const sudutLap=[0,1,2].flatMap(lap=>posisiTikungan(c.start-.5,c,lap));
  let latihan=location.hash==="#latihan-rem";
  let cuaca="dry",otak=w,malam=false,senja=false,fajar=false;
  let jam=0,lalu=0,raf=0,kamera=1,sinar=false,setir=0,render;
  let foto=null;
  let rafHujan=null,waktuHujan=0;
  let rafUlang=null;
  let putarSusul=false;
  let rentangPedal=null;
  const kurangiGerak=matchMedia("(prefers-reduced-motion: reduce)");
  function pratinjauBasah(){
    return foto?.garasi&&$("garageRain").getAttribute("aria-pressed")==="true";
  }
  function hentikanHujan(){
    if(rafHujan!==null)cancelAnimationFrame(rafHujan);
    rafHujan=null;
    waktuHujan=0;
  }
  function animasiHujan(ms){
    rafHujan=null;
    if(!pratinjauBasah()||kurangiGerak.matches)return;
    // Hanya kanvas transparan yang berubah. Jangan majukan simulasi atau gambar ulang kota.
    if(ms-waktuHujan>=1000/30){
      waktuHujan=ms;
      gambarHujan($("rain"),.7,ms/1000,$("world").kacaDepan,$("world").spion);
    }
    rafHujan=requestAnimationFrame(animasiHujan);
  }
  let audio,mesin,volume,suara=false;
  try{render=buatSirkuit($("world"),c,jeda);}
  catch(e){console.error(e);$("fallback").hidden=false;$("camera").disabled=$("rays").disabled=true;}

  function bunyi(v=0){
    if(!audio)return;
    mesin.frequency.setTargetAtTime(52+v*3.7,audio.currentTime,.055);
    volume.gain.setTargetAtTime(suara&&fase==="jalan"?.024:0,audio.currentTime,.035);
  }
  $("sound").onclick=async()=>{
    try{
      if(!audio){
        audio=new AudioContext();
        mesin=audio.createOscillator();mesin.type="triangle";
        volume=audio.createGain();volume.gain.value=0;
        mesin.connect(volume).connect(audio.destination);mesin.start();
      }
      await audio.resume();suara=!suara;
      $("sound").setAttribute("aria-pressed",suara);
      teks("sound",suara?"Suara aktif":"Suara mati");bunyi();
    }catch{teks("sound","Audio tidak tersedia");$("sound").disabled=true;}
  };

  let arahPeta=false;
  $("map").onclick=()=>{
    arahPeta=!arahPeta;
    $("map").setAttribute("aria-pressed",arahPeta);
    gambar();
  };
  $("map").onkeydown=e=>{
    if(e.code==="Space"&&fase==="jalan"&&mode!=="demo")return;
    if(e.code==="Space"||e.code==="Enter"){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)$("map").click();
    }
  };
  function peta(rows,kendaraan,tick,bus,belok){
    const ctx=$("map").getContext("2d");
    ctx.clearRect(0,0,384,248);ctx.save();ctx.translate(192,124);ctx.scale(1.58,-1.58);
    ctx.lineWidth=12;ctx.strokeStyle="#55667a";ctx.strokeRect(-c.x,-c.z,2*c.x,2*c.z);
    ctx.fillStyle="#ffd363";for(const x of c.polisi)ctx.fillRect(x-1,c.z-c.lebar,2,2*c.lebar);
    ctx.fillStyle="#fff";ctx.fillRect(c.start,-c.z-c.lebar,2,2*c.lebar);
    if(belok){
      const i=belok.i%4;
      ctx.strokeStyle=warnaTikungan[i];ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(i<2?c.x:-c.x,i===0||i===3?-c.z:c.z,10,0,Math.PI*2);ctx.stroke();
    }
    for(const [,pose,jenis] of kendaraan){
      ctx.fillStyle=jenis==="angkot"?"#ffd363":"#8ac9ff";
      ctx.fillRect(pose[0]-2.8,pose[1]-2.8,5.6,5.6);
    }
    for(const {id,f} of rows.slice().reverse()){
      ctx.fillStyle=warna[id];ctx.beginPath();ctx.arc(f[0],f[1],id===0?6:5,0,2*Math.PI);ctx.fill();
      if(!id){ctx.strokeStyle="#fff";ctx.lineWidth=1.4;ctx.stroke();}
    }
    if(bus){
      ctx.save();
      ctx.translate(bus[0],bus[1]);ctx.rotate(bus[2]);
      ctx.strokeStyle="#fff";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#ffd363";ctx.beginPath();
      ctx.moveTo(15,0);ctx.lineTo(9,-4);ctx.lineTo(9,4);ctx.fill();
      ctx.restore();
    }
    const aktif=targetHujan&&$("rainGhost").getAttribute("aria-pressed")==="true"&&!foto;
    tampilkan("rainGap",!!aktif);
    if(aktif){
      const ref=targetHujan.jejak;
      const [x,z,p]=interpolasi(ref,tick);
      const jarak=rows[0].f[7]-p;
      const status=tick>=ref.length-1?"AI sudah finis":Math.abs(jarak)<.05?"Sejajar dengan AI":
        (jarak>0?"Unggul ":"Tertinggal ")+fmt(Math.abs(jarak))+" m";
      teks("rainGap",status);
      ctx.strokeStyle="#62e6cc";ctx.lineWidth=2.8;ctx.beginPath();
      for(let i=Math.max(0,Math.floor(tick)-12);i<tick&&i<ref.length;i++)ctx.lineTo(ref[i][0],ref[i][1]);
      ctx.lineTo(x,z);ctx.stroke();
      ctx.beginPath();ctx.arc(x,z,9,0,2*Math.PI);ctx.stroke();
    }
    ctx.restore();
    const peta=$("map");
    if(arahPeta){
      const progres=rows[0].jarak;
      const jumlah=jelajah?12:4;
      const i=sudutLap.findIndex((s,n)=>n<jumlah&&s>=progres);
      const batas=i<0?sim.keliling*jumlah:sudutLap[i];
      const nama=bus?"Angkot "+($("busNumber").selectedIndex+1):i<0?"Finis":namaTikungan[i%4];
      const jarak=bus?Math.round(bus[3]*3.6)+" km/j":Math.max(0,Math.ceil(batas-progres))+" m";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle=bus?"#ffd363":i<0?"white":warnaTikungan[i%4];
      ctx.font="bold 45px Arial";ctx.fillText(nama,192,91,260);
      ctx.font="bold 54px Arial";ctx.fillStyle="#fff";
      ctx.fillText((bus||i<0?"":"\u21b0 ")+jarak,192,157,260);
      peta.setAttribute("aria-label","Peta lintasan, "+nama+", "+jarak+". Tekan untuk menutup arah.");
    }else if(peta.getAttribute("aria-label")!=="Peta lintasan dan petunjuk arah"){
      peta.setAttribute("aria-label","Peta lintasan dan petunjuk arah");
    }
  }
  $("rainGhost").onclick=()=>{
    const tombol=$("rainGhost");
    tombol.setAttribute("aria-pressed",tombol.getAttribute("aria-pressed")!=="true");
    gambar();
  };
  const papan=warna.map(()=>{
    const el=document.createElement("div");
    el.innerHTML="<strong></strong><i></i><span></span><b></b>";
    $("leaders").append(el);return el.children;
  });
  function barisPapan(n,urutan,cat,nama,nilai){
    const [rank,dot,label,value]=papan[n];
    if(rank.textContent!==urutan)rank.textContent=urutan;
    if(label.textContent!==nama)label.textContent=nama;
    if(value.textContent!==nilai)value.textContent=nilai;
    if(dot.dataset.cat!==cat){
      dot.style.background=cat;
      dot.dataset.cat=cat;
    }
  }
  function bar(id,mark,v,target,color){
    $(id).style.cssText="left:"+50*(1+Math.min(0,v))+"%;width:"+50*Math.abs(v)+"%;background:"+color;
    $(mark).style.left=50*(target+1)+"%";
  }
  function gambar(){
    if(foto?.garasi){
      const kanvas=$("world");
      foto.jarak=Math.max(4.8,5.3*kanvas.clientHeight/Math.max(1,kanvas.clientWidth));
      teks("garageReadout",$("garageAngle").value+"°");
      teks("garageScale",$("garageZoom").value+"%");
      teks("garageLight",fajar?"Siang":malam?"Malam":senja?"Senja":"Siang");
    }
    const t=Math.max(0,jam),tick=t/c.dt;
    const sinyal=lampu?penyeberangan(c,t):null;
    const rows=(ramai?[hasil.frames]:[hasil.frames,biru.frames,c.motor]).map((frames,id)=>{
      const f=interpolasi(frames,tick);
      const finish=(id!==0||hasil.selesai)&&tick>=frames.length-1-1e-7;
      return {id,f,finish,jarak:f[7],lap:(frames.length-1)*c.dt};
    });
    const f=rows[0].f;
    if(targetHujan){
      const n=lintasSektor.filter(batas=>batas<=tick+1e-7).length;
      tampilkan("rainSplit",jam>=0&&n>0&&!foto&&fase!=="siap");
      if(n){
        const acuan=targetHujan.ruas[n-1];
        const beda=lintasSektor[n-1]-acuan.mulai-acuan.durasi;
        $("rainSplit").classList.toggle("unggul",beda<0);
        teks("rainSplit",n*sim.keliling/4+" m · "+(beda>0?"+":"")+fmt(beda*c.dt)+" s");
      }
    }
    let putaran=1;
    if(jelajah){
      while(putaran<awalPutaran.length&&tick+1e-7>=awalPutaran[putaran])putaran++;
      const waktu=Math.max(0,t-awalPutaran[putaran-1]*c.dt);
      teks("tourClock","Putaran "+putaran+"/3 · "+fmt(waktu)+" s");
    }
    tampilkan("paceHud",ritme&&!foto&&jam>=0&&fase!=="siap");
    if(ritme){
      // Hitung hanya batas yang sudah dilewati pada waktu rekaman ini.
      let n=0;
      while(n<12&&lintasTur[n+1]<=tick+1e-7)n++;
      const ruas=Math.min(3,n%4);
      const sisa=n>=8&&n<12?lintasTur[n-3]-lintasTur[n-4]-(tick-lintasTur[n]):0;
      const info=n<4?"Pemanasan":n<8?"Catat ruas "+(ruas+1):
        n===12?"Empat ruas selesai":"Ruas "+(ruas+1)+" / "+(sisa<0?"Lewat ":"Sisa ")+fmt(Math.abs(sisa)*c.dt)+" s";
      teks("paceHud",info);
    }
    if(cahayaTur&&!foto?.garasi){
      const tahap=sehari?faseTur(hasil.frames[Math.min(Math.floor(tick+1e-7),hasil.langkah)][7]):putaran;
      if(fajar!==(tahap===0)||malam!==(tahap===3)||senja!==(tahap===2))
        aturCahaya(tahap===3,tahap===2,tahap===0);
      if(sehari)teks("tourClock",$("tourClock").textContent+" / "+waktuTur[tahap]);
    }
    const i=Math.min(Math.floor(tick+1e-7),Math.max(0,hasil.langkah-1));
    const frame=hasil.frames[i];
    const input=sim.indra(frame[0],frame[1],frame[2],frame[3],sim.posisi(frame[0],frame[1]),new Float64Array(10));
    const grip=dayaCengkeram(cuaca,i*c.dt);
    const terukur=saran[i]?.terukur??grip;
    const h=new Float64Array(8),out=sim.otak(otak,input,h,[0,0],terukur);
    const ai=saran[i]||{manualSetir:mode==="manual",manualGas:mode==="manual"};
    const kondisi=Math.round(grip*100)+"%";
    teks("traction",bacaGrip?"Jalan "+kondisi+" · AI "+fmt(100*terukur)+"%":"Grip dan rem · "+kondisi);
    teks("road",grip===1?"Kering":"Hujan · "+kondisi);
    if(!$("network").hidden){
      jaringan($("neurons"),otak,input,h,out,terukur);
    }
    const kendaraan=ramai?arus.agen.map((a,j)=>[j,interpolasi(a.frames,tick),a.jenis]):[];
    const nomor=$("busNumber").selectedIndex;
    const bus=ikutAngkot&&!foto&&halte&&mode==="demo"?kendaraan[+$("busNumber").value]?.[1]:null;
    $("busChoice").hidden=!bus;
    tampilkan("busTicket",!!bus&&fase==="akhir"&&$("fallback").hidden);
    if(bus&&fase==="akhir")teks("busTicket","Tiket angkot "+(nomor+1)+" / "+fmt(t)+" s");
    $("rideBus").setAttribute("aria-pressed",ikutAngkot);
    if(bus)teks("camera","Kamera / Angkot "+(nomor+1));
    const sisi=!bus&&render&&kamera===4&&!foto&&ramai&&jam>=0&&fase!=="siap"
      ?sisiKabin(f,kendaraan):null;
    tampilkan("sideLeft",sisi?.kiri);
    tampilkan("sideRight",sisi?.kanan);
    const ukurJarak=jagaJarak&&!foto&&jam>=0&&fase!=="siap"&&fase!=="jeda";
    tampilkan("gapHud",ukurJarak);
    if(ukurJarak){
      const indeks=Math.min(hasil.langkah,Math.floor(tick+1e-7));
      const {data,durasi}=riwayatJarak.rekaman[indeks];
      teks("gapDistance",data?"Angkot · "+meterJarak(data.jarak):"Angkot di luar pantauan");
      const tren=data&&(data.perubahan<-.25?"Mendekat":data.perubahan>.25?"Menjauh":"Stabil");
      teks("gapState",!data?"":tren+" · "+(data.sesuai?
        fmt(durasi*c.dt)+" s"+(durasi*c.dt>=3?" ✓":""):data.jarak<12?"Terlalu dekat":"Terlalu jauh"));
      $("gapProgress").value=durasi*c.dt;
      $("gapHud").classList.toggle("onTarget",!!data?.sesuai);
    }
    const grup=ramai?kendaraan:rows.slice(1).filter(r=>!r.finish).map(r=>[0,r.f,r.id===2?"motor":"mobil"]);
    let rencana=null;
    if(sinar&&prediksi&&saran.length){
      for(let j=i;j>=Math.max(0,i-4);j--){
        const a=saran[j];
        if(a.manualGas||a.manualSetir)break;
        if(a.jalur){
          rencana={jalur:a.jalur.slice(i-j),titik:a.titik};
          break;
        }
      }
    }
    const jejak=foto?[]:hasil.frames.slice(Math.max(0,i-22),i+1);
    const visual=foto?.garasi?(pratinjauBasah() ? .7 : 1):grip;
    const instrumen=!bus&&(foto?foto.kabin:kamera===4)?
      instrumenKabin(frame,ai,fase==="siap"||jam<0):null;
    const berikut=(latihan||instrumen)&&!bus&&jam>=0&&fase!=="siap"?arahTikungan(f[7],sudutLap):null;
    if(instrumen){
      instrumen.putaran=jelajah?3:1;
      instrumen.lap=putaran;
      if(berikut){
        const i=berikut.i%4;
        instrumen.belok={nama:namaTikungan[i],warna:warnaTikungan[i],meter:berikut.meter};
      }
    }
    const ringkas=!!(instrumen&&render&&!foto&&$("world").clientWidth<560);
    $("raceHud").classList.toggle("compactDash",ringkas);
    const tampilPedal=ringkas&&!instrumen.siap;
    tampilkan("dashPedal",tampilPedal);
    if(tampilPedal){
      const {pedal,manual}=instrumen;
      const aksi=pedal===0?"Bebas":(pedal<0?"Rem ":"Gas ")+Math.abs(pedal)+"%";
      teks("dashPedal",(manual?"Kamu ":"AI ")+aksi);
      $("dashPedal").classList.toggle("braking",pedal<0);
    }
    // Parkir hanya mengubah pose yang dikirim ke kamera Garasi.
    let pose=f;
    if(foto?.warung||foto?.pendopo||foto?.etalase||foto?.tiang!=null){
      pose=[...f];
      const parkir=foto.tiang!=null?[87+foto.tiang,-c.z-3.2]:foto.pendopo?[78,-47.5]:foto.etalase?[18.8,-c.z-3.6]:[73.5,-c.z-4.15];
      [pose[0],pose[1]]=parkir;
      pose[2]=0;
      if(instrumen)Object.assign(instrumen,{x:pose[0],z:pose[1],yaw:0});
    }
    if(render)render(pose,foto?.garasi?[]:grup,bus?5:kamera,bus?[]:jejak,sinar&&!foto&&!bus?input:null,foto?foto.sudut:0,
      malam,(1-visual)/.3,foto||bus?null:rencana,senja,foto,Math.max(0,t),instrumen,sinyal,fajar,bus,bus?+$("busView").value:1.22);
    if($("efek").open)laporKualitas();
    if(foto?.garasi)sinkronCat();
    const waktuEfek=foto?.garasi?waktuHujan/1000:Math.max(0,t);
    gambarHujan($("rain"),visual,waktuEfek,$("world").kacaDepan,$("world").spion,$("world").kacaAngkot,foto?.garasi?0:pose[3]);
    if(pratinjauBasah()&&!kurangiGerak.matches&&rafHujan===null)rafHujan=requestAnimationFrame(animasiHujan);
    const belok=latihan&&!foto?berikut:null;
    tampilkan("cornerHud",!!belok);
    if(belok){
      const i=belok.i%4;
      $("cornerHud").style.setProperty("--tugu",warnaTikungan[i]);
      teks("cornerHud","\u21b0 "+namaTikungan[i]+" / "+belok.meter+" m");
    }
    peta(rows,kendaraan,tick,bus,belok||(arahPeta&&!bus?arahTikungan(f[7],sudutLap):null));
    rows.sort((a,b)=>a.finish&&b.finish?a.lap-b.lap:a.finish?-1:b.finish?1:b.jarak-a.jarak);
    const nama=[mode==="demo"?(cuaca==="dry"?"AI lab":"Adaptif"):"Kamu","Evolusi","Motor"];
    rows.forEach((r,n)=>{
      const nilai=r.finish?fmt(r.lap)+" s":jelajah?
        "Putaran "+putaran+"/3":
        Math.max(0,Math.min(100,Math.floor(100*r.jarak/sim.keliling)))+"%";
      barisPapan(n,ramai?"":String(n+1),warna[r.id],nama[r.id],nilai);
    });
    teks("clock",fmt(t)+" s");teks("speed",String(Math.round(f[3]*3.6)));
    if(ramai){
      let terdekat,d=Infinity;
      for(const kendaraanLain of kendaraan){
        const posisi=kendaraanLain[1];
        const jarak=Math.hypot(posisi[0]-f[0],posisi[1]-f[1]);
        if(jarak<d){d=jarak;terdekat=kendaraanLain;}
      }
      const [id,p,jenis]=terdekat;
      const gaya=arus.agen[id].gaya;
      if(gaya)teks("nearStyle","Terdekat · "+jenis+" · "+gaya.nama+" · "+String(gaya.jeda).replace(".",",")+" s");
      const cat=jenis==="angkot"?"#ffd363":"#8ac9ff";
      barisPapan(1,"",cat,jenis==="angkot"?"Angkot":"Sedan",fmt(d)+" m");
      barisPapan(2,"",cat,p[6]||"Melaju",Math.round(p[3]*3.6)+" km/j");
      const dekatHalte=p[6]==="Di halte"||p[6]==="Ke halte";
      if(halte)teks("stopStatus","Angkot di halte · "+kendaraan.filter(([,f])=>f[6]==="Di halte").length);
      const info=dekatHalte?"Angkot · "+p[6]:gaya?(jenis==="angkot"?"Angkot":"Sedan")+" · "+gaya.nama:"Lalu lintas";
      teks("sector",ai.rem?"AI · Rem prediktif":ai.koreksi?"AI · Hindari":info);
    }else teks("sector","Posisi "+(1+rows.findIndex(r=>r.id===0))+" / 3");
    if(bus){
      teks("speed",String(Math.round(bus[3]*3.6)));
      teks("sector","Angkot "+(nomor+1)+" / "+(bus[6]||"Melaju"));
    }
    teks("driver",(ai.manualSetir?"Kamu":"AI")+" · "+fmt(Math.abs(frame[4])*30)+"° "+(frame[4]<0?"kanan":"kiri"));
    teks("pedal",(ai.manualGas?"Kamu":"AI")+" · "+(frame[5]<0?"Rem ":"Gas ")+Math.round(Math.abs(frame[5])*100)+"%");
    bar("steer","aiSteer",-frame[4],-out[0],"#257de0");
    bar("power","aiPower",frame[5],out[1],frame[5]<0?"#f47230":"#00b894");
    teks("bump",input[8]===1?"≥ 60 m":fmt(input[8]*60)+" m");
    const ev=hasil.kejadian.find(e=>e.kmj&&tick>=e.tick&&tick-e.tick<12);
    const petunjuk=latihan&&jam>=0&&fase!=="siap"?panduanRem(frame[3],input[8]*60,grip,c):null;
    let jejakRem="";
    if(latihan&&remAcuan&&jam>=0){
      const n=remAcuan.findIndex(p=>p&&p.jarak!==null&&!p.berlanjut&&p.progres>=frame[7]&&p.progres-frame[7]<=35);
      if(n>=0)jejakRem="T"+(n+1)+" / Titik rem lap lalu "+fmt(remAcuan[n].progres-frame[7])+" m";
    }
    const pesanRem=!petunjuk?jejakRem:petunjuk.aksi+" · "+fmt(input[8]*60)+" m · ≤ 40 km/j";
    const pesanLampu=sinyal&&t<13?(sinyal.merah?"Merah · "+Math.ceil(sinyal.sisa)+" s · "+
      (f[3]<.1&&f[0]>15?"Tunggu":Math.max(0,Math.round(sinyal.x-f[0]-2.2))+" m ke garis"):"Hijau · Jalan"):"";
    $("message").classList.toggle("perluRem",petunjuk?.aksi==="Rem sekarang"&&!ev&&!ai.bahaya&&!ai.rem);
    $("message").classList.toggle("count",jam<0);
    teks("message",fase==="jeda"?"":jam<0?String(Math.ceil(-jam)):ev?"Benturan · "+fmt(ev.kmj)+" km/j":
      ai.bahaya?(ai.lintasan?"Risiko di lintasan dalam ":"Risiko kontak dalam ")+fmt(ai.bahaya*c.dt)+" s":
      ai.rem?"AI mengerem untuk menjaga jarak":pesanLampu|| (latihan?pesanRem:input[8]<.38&&f[3]>c.batas?"Rem sebelum polisi tidur":""));
    if(bus&&jam>=0){
      $("message").classList.remove("perluRem");
      teks("message",fase==="jeda"||bus[6]!=="Di halte"?"":"Halte Cakrawala");
    }
    teks("when",fmt(t)+" s");
    if(foto){
      if(!$("foodAlbum").hidden){
        const terlihat=$("world").sasaranFoto;
        const cocok=terlihat&&terlihat.tipe===pilihanKios;
        $("foodCapture").disabled=!cocok;
        const petunjuk=pilihanKios===12?"Coba dekat belokan barat.":pilihanKios===13?"Cari di sisi barat jalan lurus.":"Cari di sisi timur jalan lurus.";
        teks("foodHint",foto.kabin?"Pilih Luar mobil untuk memotret.":cocok?
          "Kanopi masuk bingkai. Jepret untuk memeriksa papan nama.":
          petunjuk+" Geser waktu dan putar kamera ke arah trotoar.");
      }
      const ukuran=foto.kabin?Math.round(foto.zoom*100)+"%":fmt(foto.jarak)+" m";
      teks("photoReadout",fmt(t)+" s · "+pengaturSudut().value+"° · "+ukuran);
      if(foto.sudutKota!=null)teks("photoReadout",namaTikungan[foto.sudutKota]+" / "+fmt(t)+" s");
      if(!foto.garasi){
        const opsi=$("riskTime").options;
        $("riskPrev").disabled=!opsi.length||tick<=+opsi[0].value+1e-7;
        $("riskNext").disabled=!opsi.length||tick>=+opsi[opsi.length-1].value-1e-7;
      }
    }
    if(fase==="akhir"){
      if(rentangPedal){
        const langkah=Math.floor(tick+1e-7);
        if(langkah>=rentangPedal.awal&&langkah<=rentangPedal.akhir)bacaPedal(langkah);
      }
      if(!$("decision").hidden){
        penandaRute(f,tick);
        teks("decisionReadout","Rekaman · "+fmt(t)+" s · "+
          fmt(f[3]*3.6)+" km/j"+(t>=hasil.waktu?" · "+hasil.status:""));
      }
      teks("lapSpeed","Laju "+Math.round(f[3]*3.6)+" km/j");
      teks("lapGrip","Grip "+kondisi);
      $("lapSensor").hidden=!bacaGrip;
      if(bacaGrip)teks("lapSensor","AI membaca "+fmt(100*terukur)+"%");
      teks("lapBrake","Rem "+Math.round(Math.max(0,-f[5])*100)+"%");
      $("lapCursor").setAttribute("d","M"+Math.min(999,1+998*tick/Math.max(1,hasil.langkah))+" 0V160");
      if(jagaJarak){
        const indeks=Math.min(hasil.langkah,Math.floor(tick+1e-7));
        if(indeks<batasJarak.min||indeks>batasJarak.max)plotJarak(0,hasil.langkah);
        const {data,durasi}=riwayatJarak.rekaman[indeks];
        const label=fmt(indeks*c.dt)+" s · "+(data?
          meterJarak(data.jarak)+" · "+(data.sesuai?"Dalam rentang "+fmt(durasi*c.dt)+" s":
            data.jarak<12?"Terlalu dekat":"Terlalu jauh"):"Di luar pantauan");
        $("gapTick").value=indeks;
        $("gapTick").setAttribute("aria-valuetext",label);
        teks("gapReadout",label+labelPedal(riwayatJarak.pedal[indeks]));
        $("pedalCursor").setAttribute("d","M"+posisiJarak(indeks)+" 0V100");
        if(jarakLalu){
          const dulu=jarakLalu.rekaman[indeks];
          teks("gapOldValue","Sebelumnya · "+(!dulu?"Lap sudah berakhir":
            dulu.data?meterJarak(dulu.data.jarak):"Di luar pantauan"));
        }
        if(jarakLalu?.pedal[indeks])$("gapOldValue").textContent+=labelPedal(jarakLalu.pedal[indeks]);
        $("gapCursor").setAttribute("d","M"+posisiJarak(indeks)+" 0V120");
      }
    }
    bunyi(bus?bus[3]:f[3]);
  }

  function input(){
    const aktif=new Set(masukan.values());
    for(const b of keys)b.classList.toggle("pressed",aktif.has(b.dataset.key));
    return aktif;
  }
  function kosong(){masukan.clear();input();}
  function langkah(){
    const aksi=kontrol(mode,input(),setir);
    setir=aksi.setir??0;
    const grip=dayaCengkeram(cuaca,hasil.langkah*c.dt);
    const terukur=bacaGrip?bacaGrip(grip):grip;
    const sebelum=hasil.frames.at(-1);
    let arah=aksi.setir;
    let bantuan={};
    if(ramai){
      const bebas=arah===undefined&&aksi.pedal===undefined;
      if(prediksi)bantuan=prediksi(sebelum,terukur,hasil.langkah,bebas);
      if(arah===undefined){
        if(!prediksi||!bebas)bantuan=setirArus(arus,sim,otak,sebelum,terukur);
        arah=bantuan.arah;
      }
      if(bantuan.bahaya)hasil.kejadian.push({tick:hasil.langkah,jenis:bantuan.lintasan?"Risiko lintasan":"Prediksi kontak"});
    }
    const sinyal=lampu?arus.sinyal(sebelum):null;
    const on=run.maju(arah,aksi.pedal??bantuan.pedal,grip,sinyal?.tunggu);
    saran.push({...bantuan,terukur,manualSetir:aksi.setir!==undefined,manualGas:aksi.pedal!==undefined});
    hasil=run.hasil();
    if(targetHujan&&lintasSektor.length<4&&hasil.frames.at(-1)[7]>=(lintasSektor.length+1)*sim.keliling/4)
      lintasSektor.push(hasil.langkah);
    if(ritme&&lintasTur.length<=12&&hasil.frames.at(-1)[7]>=lintasTur.length*sim.keliling/4)
      lintasTur.push(hasil.langkah);
    if(jelajah&&awalPutaran.length<3&&hasil.frames.at(-1)[7]>=awalPutaran.length*sim.keliling){
      awalPutaran.push(hasil.langkah);
    }
    if(ramai){
      const tabrak=arus.maju(sebelum,hasil.frames.at(-1),grip);
      if(jagaJarak)latihanJarak(hasil.frames,targetJarak.frames,riwayatJarak);
      if(lampu){
        const l=penyeberangan(c,hasil.waktu),baru=hasil.frames.at(-1);
        if(sinyal&&baru[0]+2.2>l.x){
          hasil.selesai=false;
          hasil.status="Menerobos lampu merah";
          hasil.kejadian.push({tick:hasil.langkah,jenis:hasil.status});
          return false;
        }
        if(sinyal?.tunggu&&sebelum[3]>0&&baru[3]===0)
          hasil.kejadian.push({tick:hasil.langkah,jenis:"Berhenti di garis"});
        if(!l.merah&&penyeberangan(c,(hasil.langkah-1)*c.dt).merah)
          hasil.kejadian.push({tick:hasil.langkah,jenis:"Lampu hijau"});
      }
      if(halte){
        for(const a of arus.agen){
          const p=a.frames.at(-1);
          if(p[6]==="Di halte"&&a.frames.at(-2)[6]!==p[6]){
            hasil.kejadian.push({tick:hasil.langkah,angkot:arus.agen.indexOf(a),jenis:p[1]<0?"Halte selatan":"Halte utara"});
          }
        }
      }
      if(tabrak){
        hasil.selesai=false;
        hasil.status="Kontak dengan "+tabrak;
        hasil.kejadian.push({tick:hasil.langkah,jenis:hasil.status});
        return false;
      }
    }
    return on;
  }
  function catat(rekor=false){
    if(jelajah){teks("record","—");return;}
    const kunci="jn.arena.1."+mode+(ramai?".arus."+$("scenario").value+"."+$("avoid").value:"")+(cuaca==="dry"?"":"."+cuaca);
    try{
      let best=Number(localStorage.getItem(kunci));
      if(rekor&&(!(best>0)||hasil.waktu<best)){
        best=hasil.waktu;localStorage.setItem(kunci,String(best));
      }
      teks("record",best>0&&mode!=="demo"?fmt(best)+" s":"—");
    }catch{teks("record","—");}
  }
  function panel(judul,pesan,tombol){
    $("banner").classList.remove("malamKota");
    $("banner").hidden=false;
    $("garageOpen").hidden=fase!=="siap"||!render||!$("fallback").hidden;
    teks("label",modeNama[mode].toUpperCase()+(jelajah?" · 3 × 640 M":" · 640 M"));
    teks("headline",judul);teks("reason",pesan);teks("start",tombol);
  }
  let permintaan=null,lapSensor=null;
  function bandingSensor(judul,bersih){
    $("noiseStats").hidden=$("sensorComparison").hidden=$("firstChange").hidden=true;
    if(!bacaGrip||mode!=="demo")return;
    const cara=$("avoid").value;
    const rekaman={
      cara,bersih,teks:judul+" · "+fmt(jam)+" s",
      kendali:saran.map(a=>[a.arah,a.pedal])
    };
    if(lapSensor&&lapSensor.cara!==cara){
      for(const r of [lapSensor,rekaman]){
        const id=r.cara==="filtered"?"filteredResult":"rawResult";
        teks(id,r.teks);
        $(id).classList.toggle("gagal",!r.bersih);
      }
      $("sensorComparison").hidden=false;
      const data=globalThis.ULANG_SENSOR?.[$("scenario").value+"-"+cuaca];
      if(data){
        const angka=n=>n.toLocaleString("id-ID");
        teks("sampleCount",angka(Object.values(data).reduce((a,b)=>a+b))+" pasang lap");
        teks("bothFinish",angka(data.keduanya));
        teks("filteredOnly",angka(data.hanyaFilter));
        teks("rawOnly",angka(data.hanyaMentah));
        teks("bothFail",angka(data.gagal));
        $("noiseStats").hidden=false;
      }
      const beda=rekaman.kendali.findIndex(([arah,pedal],i)=>{
        const lain=lapSensor.kendali[i];
        return lain&&(Math.abs(arah-lain[0])>.01||Math.abs(pedal-lain[1])>.01);
      });
      if(beda>=0){
        $("firstChange").hidden=false;
        teks("firstChange","Tinjau selisih kendali > 0,01 · "+fmt(beda*c.dt)+" s");
        $("firstChange").onclick=()=>tinjau(beda*c.dt);
      }
    }
    lapSensor=rekaman;
  }
  function berhentiMenunggu(){
    if(!permintaan)return;
    const {kontrol,tombol,label,lain}=permintaan;
    kontrol.abort();
    permintaan=null;
    teks(tombol,label);
    $(lain).disabled=false;
  }
  async function mintaLatihan(fakta,manuver=false){
    const tombol=manuver?"askPass":"askCoach",lain=manuver?"askCoach":"askPass";
    const jawab=s=>teks(manuver?"passAnswer":"coachAnswer",s);
    if(permintaan){
      if(permintaan.tombol!==tombol)return;
      berhentiMenunggu();
      jawab("Kamu berhenti menunggu. Ollama mungkin masih memproses rekaman ini.");
      return;
    }
    const kontrol=new AbortController();
    const tugas=permintaan={kontrol,tombol,lain,label:$(tombol).textContent};
    $(lain).disabled=true;
    teks(tombol,"Berhenti menunggu");
    jawab(manuver?"Pelatih lokal sedang membaca manuver…":"Pelatih lokal sedang membaca lap…");
    const lambat=setTimeout(()=>{
      if(permintaan===tugas)jawab("Model lokal mungkin masih dimuat. Kamu bisa meninjau lap sambil menunggu.");
    },8000);
    const batas=setTimeout(()=>kontrol.abort(),150000);
    try{
      const r=await fetch("/pelatih",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(fakta),signal:kontrol.signal});
      if(permintaan!==tugas)return;
      if(r.status===429){
        jawab("Pelatih masih memproses rekaman sebelumnya. Coba lagi sebentar lagi.");
        return;
      }
      if(!r.ok)throw Error();
      const data=await r.json();
      if(permintaan===tugas)jawab("Latihan pilihan "+data.model+" · "+data.saran);
    }catch{
      if(permintaan===tugas)jawab(kontrol.signal.aborted?
        "Waktu tunggu habis. Rekaman tetap bisa ditinjau.":
        "Pelatih belum merespons. Periksa Ollama dan coba lagi.");
    }finally{
      clearTimeout(lambat);clearTimeout(batas);
      if(permintaan===tugas)berhentiMenunggu();
    }
  }
  // Gunakan stempel waktu browser sebelum batas 250 ms milik simulator.
  const intervalFrame=[];
  const ruasFrame=[];
  let laporanFrame=null;
  function rekamKualitas(){
    const layar=$("world"),air=layar.ukuranPantulan;
    const mode=!render?"peta":kualitas.ringan==="ya"?"ringan":kualitas.irit==="ya"?"minimum":kualitas.hemat==="ya"?"hemat":"penuh";
    const sudut=ikutAngkot?"Angkot":namaSudut[kamera];
    const w=render?layar.width:0,h=render?layar.height:0;
    const aw=air?.[0]||0,ah=air?.[1]||0;
    const terakhir=ruasFrame.at(-1);
    const pijar=!!layar.pijarSelektif;
    if(!terakhir||terakhir.set!==versi||terakhir.pilihan!==pilihanAktif||terakhir.pijarLayar!==pijar||
       terakhir.kamera!==sudut||terakhir.mode!==mode||
       terakhir.lebar!==w||terakhir.tinggi!==h||terakhir.pantulan[0]!==aw||terakhir.pantulan[1]!==ah){
      ruasFrame.push({awal:intervalFrame.length,detik:+jam.toFixed(2),kamera:sudut,
        mode,lebar:w,tinggi:h,pantulan:[aw,ah],set:versi,pilihan:pilihanAktif,pijarLayar:pijar});
    }
  }
  const namaSudut=["Drone","Kejar","Atas","Sirkuit","Kabin"];
  $("frameDownload").onclick=()=>{
    if(!laporanFrame)return;
    const isi=new Blob([JSON.stringify(laporanFrame,null,2)],{type:"application/json"});
    const a=document.createElement("a");
    a.download="jalanan-nusantara-fps.json";
    a.href=URL.createObjectURL(isi);
    try{a.click();}finally{setTimeout(()=>URL.revokeObjectURL(a.href),10000);}
  };
  let awalFrame=null,terlama=0,saatLambat=0;
  function rangkumFrame(){
    const n=intervalFrame.length;
    $("frameReport").hidden=n<30;
    if(n<30)return;
    const urut=intervalFrame.slice().sort((a,b)=>a-b);
    const total=urut.reduce((a,b)=>a+b,0);
    const fps=1000*n/total,p95=urut[Math.ceil(.95*n)-1];
    const lambat=urut.filter(ms=>ms>50).length;
    const bagian=ruasFrame.map((r,i)=>{
      const data=intervalFrame.slice(r.awal,ruasFrame[i+1]?.awal??n);
      const durasi=data.reduce((a,b)=>a+b,0);
      data.sort((a,b)=>a-b);
      return {...r,pilihan:r.pilihan?r.pilihan.split(","):[],interval:data.length,fps:+(data.length*1000/durasi).toFixed(2),
        p95Ms:+data[Math.ceil(.95*data.length)-1].toFixed(2)};
    });
    laporanFrame={versi:1,interval:n,fps:+fps.toFixed(2),p95Ms:+p95.toFixed(2),
      diAtas50Ms:lambat,jedaMs:+terlama.toFixed(2),detikJeda:saatLambat,bagian};
    const mode=[...new Set(bagian.map(r=>r.mode))];
    teks("frameQuality","Mode "+mode.join(", ")+" · "+bagian.length+" bagian menurut kamera, resolusi dan efek.");
    const lompat=$("frameJump");
    lompat.hidden=$("frameHint").hidden=!lambat;
    if(lambat){
      lompat.dataset.ms=terlama.toFixed(2);
      lompat.dataset.detik=saatLambat.toFixed(1);
      teks("frameJump","Tinjau jeda "+fmt(terlama)+" ms pada "+fmt(saatLambat)+" s");
    }
    teks("frameSummary","Kelancaran · "+fmt(fps)+" FPS rata-rata · "+(render?"3D":"Peta"));
    teks("frameStats",n+" interval · 95% paling lama "+fmt(p95)+" ms · "+lambat+" di atas 50 ms."+
      (render&&fps<30&&$("world").dataset.ringan!=="ya"?" Coba Grafis ringan pada lap berikutnya.":""));
  }

  let penandaRute=null;
  function petaKeputusan(sebelum,tick,sampai,ai){
    // Putar peta lokal agar arah mobil saat keputusan menghadap kanan.
    const [x,z,yaw]=hasil.frames[tick],cos=Math.cos(yaw),sin=Math.sin(yaw);
    const lokal=([u,v])=>[(u-x)*cos+(v-z)*sin,(u-x)*sin-(v-z)*cos];
    const awal=hasil.frames.slice(sebelum,tick+1),aktual=hasil.frames.slice(tick,sampai+1);
    const semua=[...awal,...aktual,...ai.jalurRisiko].map(lokal);
    const xs=semua.map(p=>p[0]),ys=semua.map(p=>p[1]);
    const kiri=Math.min(...xs),kanan=Math.max(...xs),atas=Math.min(...ys),bawah=Math.max(...ys);
    const skala=Math.min(400/Math.max(1,kanan-kiri),144/Math.max(12,bawah-atas));
    function titik(p){
      const [u,v]=lokal(p);
      return [220+skala*(u-(kiri+kanan)/2),92+skala*(v-(atas+bawah)/2)];
    }
    const garis=(id,rekaman)=>$(id).setAttribute("d","M"+rekaman.map(titik).join("L"));
    const letak=(id,p)=>$(id).setAttribute("transform","translate("+titik(p)+")");
    const jalan=[[-c.x,-c.z],[c.x,-c.z],[c.x,c.z],[-c.x,c.z],[-c.x,-c.z]];
    garis("routeRoad",jalan);
    $("routeRoad").setAttribute("stroke-width",2*c.lebar*skala);
    garis("routeCenter",jalan);
    garis("routeBefore",awal);
    garis("routeActual",aktual);
    garis("routeRisk",ai.jalurRisiko);
    letak("routeCross",ai.titik);
    letak("routeStart",aktual[0]);
    const akhir=aktual.at(-1);
    const beda=Math.hypot(akhir[0]-ai.titik[0],akhir[1]-ai.titik[1]);
    teks("routeGap",sampai===tick+ai.bahaya?
      "Pada "+fmt(sampai*c.dt)+" s, posisi mobil berbeda "+fmt(beda)+" m dari prediksi awal.":
      "Lap berakhir sebelum waktu prediksi.");
    penandaRute=(f,i)=>{
      const terlihat=i>=sebelum-1e-7&&i<=sampai+1e-7;
      $("routeCar").setAttribute("visibility",terlihat?"visible":"hidden");
      if(terlihat)letak("routeCar",f);
    };
  }
  function keputusan(tick){
    $("riskTime").value=String(tick);
    const ai=saran[tick],f=hasil.frames[tick];
    const inp=sim.indra(f[0],f[1],f[2],f[3],sim.posisi(f[0],f[1]),new Float64Array(10));
    const usul=sim.otak(otak,inp,new Float64Array(8),[0,0],ai.terukur)[1];
    const pedal=v=>v===0?"Netral":(v<0?"Rem ":"Gas ")+Math.round(Math.abs(v)*100)+"%";
    const opsi=$("riskTime"),urutan=opsi.selectedIndex;
    $("riskDelta").hidden=opsi.length<2||urutan<0;
    if(!$("riskDelta").hidden){
      const a=+opsi.options[Math.max(0,urutan-1)].value;
      const b=+opsi.options[Math.max(1,urutan)].value;
      const awal=hasil.frames[a],akhir=hasil.frames[b];
      const perubahan=(akhir[3]-awal[3])*3.6;
      const selisih=Math.abs(perubahan)<.05?"laju tetap":
        "laju "+(perubahan>0?"naik ":"turun ")+fmt(Math.abs(perubahan))+" km/j";
      teks("riskDelta","Dari "+fmt(a*c.dt)+" ke "+fmt(b*c.dt)+" s ("+fmt((b-a)*c.dt)+
        " s), "+selisih+". Pedal di kedua momen · "+pedal(awal[5])+" → "+pedal(akhir[5])+".");
    }
    const sampai=Math.min(hasil.langkah,tick+ai.bahaya);
    const sebelum=Math.max(0,tick-Math.round(1/c.dt));
    petaKeputusan(sebelum,tick,sampai,ai);
    teks("decisionTitle","Keputusan AI · "+fmt(tick*c.dt)+" s");
    teks("decisionRisk","Tanpa pembatasan pedal, AI memperkirakan risiko "+
      (ai.lintasan?"di lintasan":"kontak")+" dalam "+fmt(ai.bahaya*c.dt)+" s.");
    teks("decisionProposed",pedal(usul));
    teks("decisionActual",pedal(f[5]));
    teks("decisionReason",ai.rem?"Prediksi membatasi pedal pada langkah ini.":
      "Pada langkah ini pedal tetap mengikuti usulan jaringan.");
    const buka=i=>tinjau(i*c.dt);
    $("decisionBefore").disabled=sebelum===tick;
    $("decisionBefore").onclick=()=>buka(sebelum);
    $("decisionAt").onclick=()=>buka(tick);
    $("decisionDash").hidden=!render;
    $("decisionDash").onclick=()=>{
      $("photoTime").value=tick*c.dt;
      pilihPanel(true);
      layarFoto.scrollIntoView({block:"center"});
    };
    $("decisionAfter").onclick=()=>buka(sampai);
    $("photoSlow").hidden=false;
    $("decisionSlow").onclick=$("photoSlow").onclick=()=>{
      if(rafUlang!==null&&!putarSusul){hentikanUlang();return;}
      putarLambat(sebelum,sampai,false);
    };
    $("decision").hidden=false;
    buka(tick);
  }

  function tinjauTur(tick){
    $("photoSlow").hidden=$("decision").hidden=true;
    tinjau(tick*c.dt);
    document.querySelector(".console").scrollIntoView({block:"start"});
  }
  function bandingRitme(nilai,sektor,bersih){
    $("paceRows").replaceChildren();
    $("paceCompare").hidden=!ritme||!bersih||!nilai.some(n=>n.pemain);
    if($("paceCompare").hidden)return;
    const sekarang=nilai.map((n,i)=>n.pemain?Math.abs(sektor[i].selisih):null);
    let cocok=0,membaik=0;
    sekarang.forEach((selisih,i)=>{
      if(selisih===null)return;
      const dulu=ritmeLalu?.[i];
      const b=document.createElement("button");
      b.textContent="Ruas "+(i+1)+" / Selisih "+fmt(selisih*c.dt)+" s";
      if(dulu!=null){
        cocok++;
        if(selisih<dulu)membaik++;
        b.classList.toggle("lebihDekat",selisih<dulu);
        const beda=fmt(Math.abs(selisih-dulu)*c.dt);
        b.textContent+="\n"+(selisih===dulu?"Sama dengan sebelumnya":beda+" s lebih "+(selisih<dulu?"rapat":"jauh"));
      }else b.textContent+="\nAcuan baru";
      b.onclick=()=>tinjauTur(sektor[i].tiga.mulai);
      $("paceRows").append(b);
    });
    teks("paceNote",cocok?"Selisih mengecil di "+membaik+" dari "+cocok+" ruas yang bisa dibandingkan. Pilih ruas untuk meninjau putaran ketiga.":
      "Ulangi dengan setelan sama untuk membandingkan ruas yang kamu kendalikan. Pilih ruas untuk melihat rekaman.");
    ritmeLalu=sekarang;
  }
  $("paceRetry").onclick=()=>mulai(true);
  function bandingPutaran(bagian,bersih){
    const sektor=hasil.selesai?sektorTur(hasil.frames,bagian,sim.keliling):[];
    $("paceResult").hidden=!ritme;
    const nilai=nilaiRitme(sektor,saran,c.dt);
    bandingRitme(nilai,sektor,bersih);
    if(ritme){
      const poin=nilai.filter(n=>n.poin).length;
      const kendali=nilai.filter(n=>n.pemain).length;
      teks("paceResult",!bersih?"Skor batal. Selesaikan tiga putaran bersih.":
        "Konsisten "+poin+" dari 4 ruas. Kontrol pemain di kedua putaran pada "+kendali+" ruas.");
    }
    $("tourCompare").hidden=!sektor.length;
    $("tourRows").replaceChildren();
    if(!sektor.length)return;
    const beda=n=>n===0?"sama cepat":fmt(Math.abs(n)*c.dt)+" s lebih "+(n<0?"cepat":"lambat");
    const total=sektor.reduce((sum,s)=>sum+s.selisih,0);
    teks("tourDelta","Putaran 3 "+beda(total)+" dibanding putaran 2");
    const maks=Math.max(...sektor.map(s=>Math.abs(s.selisih)));
    sektor.forEach(({dua,tiga,selisih},i)=>{
      const tr=document.createElement("tr");
      const jarak=sim.keliling/4;
      const th=document.createElement("th");
      th.scope="row";th.textContent=i*jarak+"–"+(i+1)*jarak+" m";
      tr.append(th);
      [dua,tiga].forEach(({mulai,durasi},n)=>{
        const b=document.createElement("button");
        b.textContent=fmt(durasi*c.dt)+" s";
        b.setAttribute("aria-label","Tinjau putaran "+(n+2)+", "+th.textContent+", "+b.textContent);
        b.onclick=()=>tinjauTur(mulai);
        tr.insertCell().append(b);
      });
      tr.insertCell().textContent=beda(selisih)+(ritme&&bersih?
        " / "+(!nilai[i].pemain?"Tanpa poin pemain":nilai[i].tepat?"1 poin":"Di luar target"):"");
      if(maks&&Math.abs(selisih)===maks)tr.className="selisihBesar";
      $("tourRows").append(tr);
    });
  }

  function bacaPedal(i){
    const {pedal,manual,remAI}=instrumenKabin(hasil.frames[i],saran[i],false);
    const label=fmt(i*c.dt)+" s · "+(manual?"Kamu":"AI")+" · "+
      (pedal===0?"Bebas":(pedal<0?"Rem ":"Gas ")+Math.abs(pedal)+"%")+(remAI?" · Prediksi":"");
    $("passTick").value=i;
    $("passTick").setAttribute("aria-valuetext",label);
    teks("passReadout",label);
    $("passCursor").setAttribute("d","M"+rentangPedal.posisi(i)+" 0V100");
  }
  function posisiJarak(i){
    return 1+998*(i-batasJarak.min)/Math.max(1,batasJarak.max-batasJarak.min);
  }
  function labelPedal(p){
    if(!p)return " · Akhir lap";
    const aksi=p.nilai===0?"Bebas":(p.nilai<0?"Rem ":"Gas ")+Math.round(Math.abs(p.nilai)*100)+"%";
    return " · "+(p.manual?"Pemain":"AI")+" · "+aksi;
  }
  function plotJarak(min,max){
    batasJarak={min,max};
    $("gapTick").min=min;
    $("gapTick").max=max;
    teks("gapZoom",min===0&&max===hasil.langkah?"Perbesar momen":"Seluruh lap");
    // Tinggi grafik 120 unit untuk 0–60 m. Jangan sambungkan sampel yang hilang.
    const garis=riwayat=>riwayat.rekaman.slice(min,max+1).map(({data},i,r)=>data?
      (r[i-1]?.data?"L":"M")+posisiJarak(i+min)+" "+(120-2*data.jarak):"").join("");
    $("gapLine").setAttribute("d",garis(riwayatJarak));
    $("gapOldLine").setAttribute("d",jarakLalu?garis(jarakLalu):"");
    const pedal=r=>r.pedal.slice(min,max).map(({nilai},i)=>
      (i?"V":"M"+posisiJarak(min)+" ")+(50-47*nilai)+"H"+posisiJarak(min+i+1)).join("");
    $("pedalLine").setAttribute("d",pedal(riwayatJarak));
    $("pedalOldLine").setAttribute("d",jarakLalu?pedal(jarakLalu):"");
  }
  function selesai(){
    rangkumFrame();
    fase="akhir";kosong();jam=hasil.waktu;
    $("pause").disabled=true;
    const kontrolSendiri=saran.filter(a=>a.manualSetir||a.manualGas).length;
    const bersih=hasil.selesai&&!hasil.hits&&!hasil.rumput;
    remLalu=bersih&&latihan&&!ramai&&!jelajah?remTikungan(hasil.frames,c):null;
    catat(bersih&&kontrolSendiri>0);
    const judul=bersih?"Finis bersih":hasil.selesai?"Finis dengan benturan":hasil.status;
    const pesan=hasil.selesai?fmt(jam)+" s · "+hasil.hits+" benturan":
      hasil.status==="Menerobos lampu merah"?"Rem lebih awal agar bumper berhenti sebelum garis putih.":
      hasil.status.startsWith("Kontak")?"Jaga jarak dan susul dari kiri.":hasil.status==="Berhenti"?"Tahan gas untuk mulai melaju.":"Periksa lintasan sebelum keluar jalan.";
    const banding=bandingAktif();
    if(banding)pembanding=judul+" · "+fmt(jam)+" s";
    $("comparison").hidden=!(pembanding&&skenarioDemo()&&$("avoid").value==="plan");
    if(!$("comparison").hidden){
      teks("without",pembanding);
      teks("with",judul+" · "+fmt(jam)+" s");
    }
    bandingSensor(judul,bersih);
    if(bacaGrip&&mode==="demo"){
      panel(judul,fmt(jam)+" s · Ulangi kondisi yang sama dengan pembacaan berbeda.",
        $("avoid").value==="noisy"?"Uji dengan filter":"Uji tanpa filter");
    }else panel(judul,banding?"Coba kondisi yang sama dengan bantuan setir dan prediksi rem.":pesan,banding?"Uji dengan bantuan":"Balap lagi");
    $("report").hidden=false;
    teks("summary",judul+" · "+fmt(jam)+" s");
    const demoHujan=bersih&&mode==="demo"&&ramai&&!jelajah&&cuaca==="wet"&&
      $("scenario").value==="campur"&&$("avoid").value==="plan";
    $("rainChallenge").hidden=!demoHujan;
    $("rainResult").hidden=targetHujan===null;
    if(targetHujan!==null){
      const selisih=hasil.langkah-targetHujan.langkah;
      const beda=fmt(Math.abs(selisih)*c.dt)+" s";
      const nilai=!kontrolSendiri?"AI memegang seluruh kendali. Coba ambil alih gas, rem, atau setir.":
        !bersih?"Lap belum bersih. Ulangi tanpa benturan atau keluar jalur.":
        selisih===0?"Waktu kamu sama dengan AI.":selisih<0?"Kamu lebih cepat "+beda+".":"Kamu lebih lambat "+beda+".";
      teks("rainAI",fmt(targetHujan.langkah*c.dt)+" s");
      teks("rainPlayer",bersih&&kontrolSendiri?fmt(jam)+" s":"—");
      teks("rainVerdict",nilai);
      const tabel=$("rainSectors");
      tabel.hidden=!bersih||!kontrolSendiri;
      $("rainRows").replaceChildren();
      if(!tabel.hidden){
        const ruas=sektorLap(hasil.frames,sim.keliling);
        const panjang=sim.keliling/4;
        ruas.forEach(({mulai,durasi},i)=>{
          const tr=$("rainRows").insertRow();
          const ai=targetHujan.ruas[i].durasi;
          const delta=durasi-ai;
          const tombol=document.createElement("button");
          tombol.textContent=(i*panjang)+"–"+((i+1)*panjang)+" m";
          tombol.setAttribute("aria-label","Tinjau sektor "+tombol.textContent);
          tombol.onclick=()=>tinjauTur(mulai);
          tr.insertCell().append(tombol);
          tr.insertCell().textContent=fmt(ai*c.dt);
          tr.insertCell().textContent=fmt(durasi*c.dt);
          const sel=tr.insertCell();
          sel.textContent=(delta>0?"+":"")+fmt(delta*c.dt);
          if(delta)sel.className=delta>0?"lambat":"cepat";
        });
      }
    }
    teks("distance",fmt(hasil.progres*100)+"%");
    teks("lesson",kontrolSendiri?"Ada input pemain pada "+kontrolSendiri+" dari "+hasil.langkah+" langkah.":"AI memegang seluruh kendali. Lap ini tidak masuk rekor pribadi.");
    if(ramai)$("lesson").textContent+=" AI mengoreksi setir pada "+saran.filter(a=>a.koreksi).length+
      " langkah dan menambah rem pada "+saran.filter(a=>a.rem).length+" langkah.";
    const [tick,tip]=jagaJarak?fokusJarak(riwayatJarak,hasil.frames,saran,c.dt):
      fokusLap(hasil,saran,c.dt,halte?arus.agen:[]);
    const fokus="Detik "+fmt(tick*c.dt)+" · "+tip;
    teks("focusLap",fokus);teks("coachAnswer","");
    $("photoFocus").onclick=()=>{
      if(foto?.sudutKota!=null)aturPanel(false);
      $("photoTime").value=tick*c.dt;
      bidik();
      teks("photoStatus",fokus);
    };
    $("watchCoach").onclick=()=>{
      tinjau((jagaJarak?tick:Math.max(0,tick-15))*c.dt);
      document.querySelector(".console").scrollIntoView({block:"start"});
    };
    const fakta=[modeNama[mode],$(cuaca).textContent,
      jelajah?"Jelajah Cakrawala · "+modeNama[mode]:ramai?"Lalu lintas, "+(mode==="manual"?"manual":$("avoid").selectedOptions[0].textContent):"Balap biasa",
      $("summary").textContent,$("lesson").textContent,fokus].join(". ");
    $("askCoach").onclick=()=>mintaLatihan(jagaJarak?"Jaga jarak · "+fakta:fakta);
    $("photoTools").hidden=!render;
    const kameraTepi=$("cornerCamera");
    kameraTepi.replaceChildren(new Option("Kamera tikungan",""));
    sudutLap.slice(0,jelajah?12:4).forEach((jarak,n)=>{
      const waktu=hasil.frames.findIndex(f=>f[7]>=jarak);
      if(waktu<0)return;
      const nama=(jelajah?"P"+(Math.floor(n/4)+1)+" / ":"")+namaTikungan[n%4];
      const opsi=new Option(nama,String(n));
      opsi.dataset.tick=waktu;
      kameraTepi.add(opsi);
    });
    kameraTepi.hidden=kameraTepi.length<2;
    $("cornerReel").hidden=kameraTepi.length<3;
    $("foodOpen").hidden=!render||!hasil.selesai||!$("world").kuliner?.length;
    if(berburu&&hasil.selesai&&render)teks("photoStatus","Pilih Album kuliner untuk mencari tiga gerobak.");
    // Pilih awal interval rem saat mobil masih melaju di jalan basah.
    let percikan=-1,terbaik=0;
    for(let i=0;i<hasil.langkah;i++){
      const f=hasil.frames[i];
      if(f[3]<=3||f[5]>=-.08)continue;
      const air=(1-dayaCengkeram(cuaca,i*c.dt))/.3;
      const nilai=air*f[3]*(-f[5]);
      if(air>.01&&nilai>terbaik){terbaik=nilai;percikan=i;}
    }
    $("photoSpray").hidden=percikan<0;
    $("photoSpray").onclick=()=>{
      if(percikan<0)return;
      aturPanel(false);
      $("photoAngle").value=-24;
      $("photoRange").value=6.4;
      $("photoTime").value=percikan*c.dt;
      bidik();
      const f=hasil.frames[percikan];
      const pesan=$("world").dataset.ringan==="ya"?" · Matikan grafis ringan untuk melihat percikan.":"";
      teks("photoStatus",fmt(percikan*c.dt)+" s · "+Math.round(f[3]*3.6)+" km/j · Rem "+Math.round(-100*f[5])+"%"+pesan);
      konsol.scrollIntoView({block:"start"});
    };
    $("photoTime").max=jam;$("photoTime").value=jam;
    $("timeline").max=jam;$("timeline").value=jam;$("moments").replaceChildren();
    const bagian=jelajah?bagianTur(hasil.frames,sim.keliling):[{awal:0,akhir:hasil.langkah}];
    $("tourRecap").hidden=!jelajah;
    bandingPutaran(bagian,bersih);
    const momenTur=$("tourMoments");
    momenTur.replaceChildren();
    momenTur.hidden=!jelajah||!render;
    if(!momenTur.hidden)waktuTur.forEach((nama,fase)=>{
      const awal=fase===0?0:hasil.frames.findIndex(f=>faseTur(f[7])===fase);
      if(awal<0)return;
      const b=document.createElement("button");
      b.textContent=nama+" / "+fmt(awal*c.dt)+" s";
      b.onclick=()=>{aturHari(true);tinjauTur(awal);};
      momenTur.append(b);
    });
    $("tourSteps").replaceChildren();
    $("tourSteer").replaceChildren();
    let koreksiTerpanjang=null;
    if(jelajah)bagian.forEach(({awal,akhir,lengkap},i)=>{
      const aksi=saran.slice(awal,akhir);
      const setir=rangkumSetir(aksi);
      if(setir.panjang>(koreksiTerpanjang?.panjang??0)){
        koreksiTerpanjang={panjang:setir.panjang,tick:awal+setir.awal,putaran:i+1};
      }
      const pemain=aksi.filter(a=>a.manualGas||a.manualSetir).length;
      const rem=aksi.filter(a=>a.rem).length;
      const b=document.createElement("button");
      b.textContent="Putaran "+(i+1)+" · "+fmt((akhir-awal)*c.dt)+" s"+(lengkap?"":" · Terhenti")+
        "\nKendali kamu "+fmt(pemain*c.dt)+" s · Koreksi AI "+fmt(setir.total*c.dt)+" s"+
        "\nRem prediktif "+fmt(rem*c.dt)+" s";
      b.onclick=()=>tinjauTur(awal);
      $("tourSteps").append(b);
    });
    if(koreksiTerpanjang){
      const {tick,panjang,putaran}=koreksiTerpanjang;
      const b=document.createElement("button");
      b.textContent="Lihat koreksi setir terlama · Putaran "+putaran+" · "+fmt(panjang*c.dt)+" s";
      b.onclick=()=>{
        $("photoSlow").hidden=$("decision").hidden=true;
        const tengah=tick+Math.floor(panjang/2);
        if(render){
          $("photoTime").value=tengah*c.dt;
          aturPanel(true);
          $("dashAngle").value=0;$("dashZoom").value=100;
          bidik();
          teks("photoStatus","Koreksi setir AI · "+fmt(tick*c.dt)+"–"+fmt((tick+panjang)*c.dt)+" s");
        }else tinjau(tengah*c.dt);
        document.querySelector(".console").scrollIntoView({block:"start"});
      };
      $("tourSteer").append(b);
    }
    const catatan=bagian.flatMap(({awal,akhir})=>catatanRem(hasil,saran,c,awal,akhir));
    const jumlah=catatan.filter(p=>p&&!p.bentur).length;
    teks("brakeResult",jumlah+" dari "+catatan.length+" tanpa benturan");
    const tikungan=$("cornerSteps");
    tikungan.replaceChildren();
    bagian.forEach((_,lap)=>remTikungan(hasil.frames,c,lap).forEach((p,i)=>{
      const b=document.createElement("button");
      const nama=(jelajah?"P"+(lap+1)+" / ":"")+"T"+(i+1)+" "+namaTikungan[i];
      b.textContent=nama;
      b.disabled=!p;
      if(p){
        const pedal=saran[p.tick]?.manualGas?"Kamu":"AI";
        const aksi=p.jarak===null?"Tanpa rem":p.berlanjut?"Rem berlanjut":pedal+" rem "+fmt(p.jarak)+" m sebelumnya";
        b.textContent+="\n"+aksi+"\n"+(p.jarak===null?"":fmt(p.laju)+" ke ")+fmt(p.masuk)+" km/j";
        const lalu=remAcuan?.[i];
        if(lalu&&lalu.jarak!==null&&!lalu.berlanjut&&p.jarak!==null&&!p.berlanjut){
          const beda=p.jarak-lalu.jarak;
          b.textContent+="\n"+(Math.abs(beda)<.05?"Titik sama":fmt(Math.abs(beda))+" m lebih "+(beda>0?"awal":"dekat sudut"));
        }
        b.onclick=()=>tinjauTur(p.tick);
      }else b.textContent+="\nBelum dilalui";
      tikungan.append(b);
    }));
    $("brakeSteps").replaceChildren();
    catatan.forEach((p,i)=>{
      const b=document.createElement("button");
      b.disabled=!p;
      b.textContent=(i+1)+" · "+(p?fmt(p.kmj)+" km/j · "+(p.manual?"Kamu":"AI")+
        (p.bentur?" · Benturan":" · Lolos"):"Belum dilalui");
      if(p){
        b.classList.toggle("bentur",p.bentur);
        b.onclick=()=>{
          $("photoSlow").hidden=$("decision").hidden=true;
          tinjau(p.tick*c.dt);
          teks("brakeDetail","Polisi tidur "+(i+1)+" · "+fmt(p.tick*c.dt)+" s · "+
            fmt(p.kmj)+" km/j"+(p.bentur?" sebelum penalti":" saat melintas"));
        };
      }
      $("brakeSteps").append(b);
    });
    teks("brakeDetail","");
    // Laju 0–120 km/j, grip dan rem 0–100%. Gunakan rekaman untuk seluruh kurva.
    function garis(nilai){
      return hasil.frames.map((f,i)=>{
        const x=1000*i/Math.max(1,hasil.langkah);
        const y=150-140*Math.max(0,Math.min(1,nilai(f,i)));
        return (i?"L":"M")+x.toFixed(2)+" "+y.toFixed(2);
      }).join("");
    }
    $("speedPlot").setAttribute("d",garis(f=>f[3]*3.6/120));
    $("brakePlot").setAttribute("d",garis(f=>-f[5])+"L1000 150H0Z");
    $("gripPlot").setAttribute("d",garis((_,i)=>dayaCengkeram(cuaca,Math.min(i,hasil.langkah-1)*c.dt)));
    tampilkan("gapReport",jagaJarak);
    if(jagaJarak){
      const {awal,terlama}=riwayatJarak;
      // Tiap keputusan mengisi satu interval. Frame penutup tidak punya pedal baru.
      riwayatJarak.pedal=saran.map((aksi,i)=>({nilai:hasil.frames[i][5],manual:aksi.manualGas}));
      const bedaPedal=riwayatJarak.pedal.findIndex((p,i)=>{
        const lama=jarakLalu?.pedal[i];
        return lama&&(p.nilai!==lama.nilai||p.manual!==lama.manual);
      });
      tampilkan("pedalDiff",bedaPedal>=0);
      $("pedalDiff").onclick=()=>tinjau(bedaPedal*c.dt);
      tampilkan("gapCompare",!!jarakLalu);
      tampilkan("gapOldValue",!!jarakLalu);
      if(jarakLalu){
        const beda=terlama-jarakLalu.terlama;
        const selisih=beda===0?"Durasi sama":fmt(Math.abs(beda)*c.dt)+" s lebih "+(beda>0?"lama":"singkat");
        teks("gapCompare","Garis putus-putus · Sebelumnya "+fmt(jarakLalu.terlama*c.dt)+" s. "+selisih+" pada percobaan ini.");
      }
      plotJarak(0,hasil.langkah);
      const jeda=Math.round(2/c.dt);
      const min=Math.max(0,(awal??tick)-jeda),max=Math.min(hasil.langkah,tick+jeda);
      tampilkan("gapZoom",min>0||max<hasil.langkah);
      $("gapZoom").onclick=()=>{
        const penuh=batasJarak.min===0&&batasJarak.max===hasil.langkah;
        if(penuh)plotJarak(min,max);else plotJarak(0,hasil.langkah);
        tinjau(penuh?tick*c.dt:jam);
      };
      $("gapTick").oninput=()=>tinjau(+$("gapTick").value*c.dt);
      teks("gapResult",(terlama*c.dt>=3?"Target tercapai":"Target belum tercapai")+
        " · Terlama "+fmt(terlama*c.dt)+" dari 3,0 s");
      tampilkan("gapWatch",awal!==null);
      $("gapWatch").onclick=()=>{
        tutupFoto();
        tinjau((awal+terlama)*c.dt);
        konsol.scrollIntoView({block:"start"});
      };
    }
    const susul=ramai?catatanSusul(hasil.frames,arus.agen):[];
    tampilkan("passReport",susul.length);
    $("passList").replaceChildren();
    for(const [i,p] of susul.entries()){
      const opsi=document.createElement("option");
      opsi.textContent=(i+1)+". "+(p.jenis==="angkot"?"Angkot":"Sedan")+" · "+fmt(p.sejajar*c.dt)+" s";
      $("passList").append(opsi);
    }
    function pilihSusul(){
      hentikanUlang();
      if(permintaan?.tombol==="askPass")berhentiMenunggu();
      teks("passAnswer","");
      const p=susul[$("passList").selectedIndex];
      rentangPedal=jejakPedal(hasil.frames,saran,p,c.dt);
      const {awal,akhir,jalur,posisi}=rentangPedal;
      $("passTick").min=awal;$("passTick").max=akhir;
      $("passGas").setAttribute("d",jalur.gas);
      $("passBrake").setAttribute("d",jalur.rem);
      $("passManual").setAttribute("d",jalur.manual);
      $("passMark").setAttribute("d","M"+posisi(p.sejajar)+" 0V100");
      bacaPedal(p.sejajar);
      $("passTick").oninput=()=>tinjau(+$("passTick").value*c.dt);
      const v=hasil.frames[p.sejajar][3],lain=arus.agen[p.id].frames[p.sejajar][3];
      teks("passDetail","Saat sejajar, "+p.jenis+" di "+p.sisi+" kupe. Jarak menyamping antarpusat kendaraan "+
        fmt(p.jarak)+" m. Kupe "+Math.round(v*3.6)+" km/j, "+p.jenis+" "+Math.round(lain*3.6)+" km/j.");
      const langkah=saran.slice(p.awal,p.akhir);
      const pemain=langkah.filter(a=>a.manualGas).length;
      const rem=langkah.filter((_,j)=>hasil.frames[p.awal+j][5]<0).length;
      const sumber=pemain===0?"Pedal sepenuhnya oleh AI.":pemain===langkah.length?
        "Kamu memegang pedal sepanjang manuver.":"Kamu memegang pedal selama "+fmt(pemain*c.dt)+" s.";
      teks("passSummary","Dari mendekat hingga melewati · "+fmt(langkah.length*c.dt)+" s. "+
        sumber+" "+(rem?"Rem aktif selama "+fmt(rem*c.dt)+" s.":"Pedal rem tidak digunakan."));
      const ringkasan=["Manuver menyalip",modeNama[mode],$(cuaca).textContent,
        $("passDetail").textContent,$("passSummary").textContent].join(" · ");
      $("askPass").onclick=()=>mintaLatihan(ringkasan,true);
      function bukaSusul(){
        ikutAngkot=false;
        if(render)kamera=4;
        tutupFoto();
        $("photoSlow").hidden=$("decision").hidden=true;
        konsol.scrollIntoView({block:"start"});
      }
      $("passSlow").onclick=()=>{
        if(putarSusul){hentikanUlang();return;}
        bukaSusul();
        const jeda=Math.round(1/c.dt);
        putarLambat(Math.max(0,p.awal-jeda),Math.min(hasil.langkah,p.akhir+jeda),true);
      };
      for(const [id,nama,t] of [["passBefore","Mendekat",p.awal],["passAt","Sejajar",p.sejajar],["passAfter","Melewati",p.akhir]]){
        teks(id,nama+" · "+fmt(t*c.dt)+" s");
        $(id).onclick=()=>{
          bukaSusul();
          tinjau(t*c.dt);
        };
      }
    }
    $("passList").onchange=pilihSusul;
    if(susul.length)pilihSusul();
    const sisiLap=ramai&&render?tinjauanSisi(hasil.frames,arus.agen):[];
    $("sideReview").hidden=!sisiLap.length;
    $("sideSteps").replaceChildren();
    for(const {arah,awal,jumlah} of sisiLap){
      const tombol=document.createElement("button");
      const tengah=awal+Math.floor(jumlah/2);
      const rentang=fmt(awal*c.dt)+(jumlah>1?"–"+fmt((awal+jumlah-1)*c.dt):"");
      tombol.textContent=(arah==="kiri"?"Kiri":"Kanan")+" · "+rentang+" s";
      tombol.onclick=()=>{
        ikutAngkot=false;kamera=4;
        tutupFoto();
        $("photoSlow").hidden=$("decision").hidden=true;
        tinjau(tengah*c.dt);
        document.querySelector(".console").scrollIntoView({block:"start"});
      };
      $("sideSteps").append(tombol);
    }
    const momen=[{tick:0,jenis:"Start"},...hasil.kejadian,{tick:hasil.langkah,jenis:"Akhir"}];
    for(const e of momen){
      const b=document.createElement("button");
      const diHalte=Number.isInteger(e.angkot)&&mode==="demo"&&!!render;
      b.textContent=e.jenis+(diHalte?" / Angkot "+(1+Array.from($("busNumber").options).findIndex(o=>+o.value===e.angkot)):"")+" · "+fmt(e.tick*c.dt)+" s";
      b.onclick=()=>{
        if(diHalte&&ikutAngkot){
          $("busNumber").value=String(e.angkot);
          tinjauTur(e.tick);
        }else if(saran[e.tick]?.bahaya)keputusan(e.tick);
        else{$("photoSlow").hidden=$("decision").hidden=true;tinjau(e.tick*c.dt);}
      };
      $("moments").append(b);
    }
    const daftar=$("riskTime");
    daftar.replaceChildren();
    $("photoSlow").hidden=true;
    saran.forEach((a,i)=>{
      if(!a.bahaya)return;
      const jenis=a.lintasan?"Lintasan":"Kontak";
      const aksi=a.rem?"rem prediksi":"pedal jaringan";
      daftar.add(new Option(fmt(i*c.dt)+" s · "+jenis+" · "+aksi,String(i)));
    });
    daftar.onchange=()=>keputusan(+daftar.value);
    $("riskPrev").hidden=$("riskNext").hidden=!daftar.length;
    function loncat(arah){
      const urutan=Array.from(daftar.options,o=>Number(o.value));
      if(arah<0)urutan.reverse();
      const tujuan=urutan.find(i=>arah*(i*c.dt-jam)>1e-7);
      if(tujuan===undefined)return;
      keputusan(tujuan);
      teks("photoStatus",daftar.selectedOptions[0].text);
    }
    $("riskPrev").onclick=()=>loncat(-1);
    $("riskNext").onclick=()=>loncat(1);
    $("riskPicker").hidden=daftar.length<2;
    $("decision").hidden=true;
    if(daftar.length){
      const tombol=document.createElement("button");
      tombol.textContent="Bedah keputusan AI";
      tombol.onclick=()=>keputusan(+daftar.options[0].value);
      $("moments").append(tombol);
    }
  }
  function putarLambat(sebelum,sampai,susul,berikut=null){
    tinjau(sebelum*c.dt);
    putarSusul=susul;
    let mulai=null;
    function putar(now){
      mulai??=now;
      const t=Math.min(sampai*c.dt,sebelum*c.dt+(now-mulai)/2000);
      tinjau(t,true);
      if(t<sampai*c.dt)rafUlang=requestAnimationFrame(putar);
      else{hentikanUlang();if(berikut)berikut();}
    }
    if(susul){
      teks("passSlow","Hentikan");
      // Panel ringkasan berada di luar layar setelah kembali ke Kabin.
      $("pause").disabled=false;
      teks("pause","Stop ½×");
    }
    else{teks("decisionSlow","Hentikan");teks("photoSlow","Hentikan");}
    rafUlang=requestAnimationFrame(putar);
  }
  function hentikanUlang(){
    if(rafUlang===null)return;
    cancelAnimationFrame(rafUlang);
    rafUlang=null;
    $("cornerReel").setAttribute("aria-pressed",false);
    teks("cornerReel","Sorotan tikungan");
    teks("cornerPlay","Putar tikungan");
    if(putarSusul){
      $("pause").disabled=true;
      teks("pause","Jeda");
      putarSusul=false;
    }
    teks("passSlow","Putar ½×");
    teks("decisionSlow","Putar ½×");teks("photoSlow","Putar ½×");
  }
  function tinjau(t,putar=false){
    if(fase!=="akhir")return;
    teks("brakeDetail","");
    if(!putar)hentikanUlang();
    if(foto)teks("photoStatus","");
    jam=t;$("photoTime").value=t;$("timeline").value=t;$("banner").hidden=true;gambar();
  }
  function frame(now){
    raf=0;
    if(fase!=="jalan")return;
    if(jam>=0){
      if(awalFrame!==null&&now>awalFrame){
        const ms=now-awalFrame;
        rekamKualitas();
        ukurGrafis(ms);
        intervalFrame.push(ms);
        if(ms>terlama){
          terlama=ms;
          saatLambat=Math.floor(jam*10)/10;
        }
      }
      awalFrame=now;
    }
    jam+=Math.min(.25,Math.max(0,(now-lalu)/1000));lalu=now;
    while(jam>hasil.waktu) {
      if(!langkah()){selesai();break;}
    }
    gambar();
    if(fase==="jalan")raf=requestAnimationFrame(frame);
  }
  function siapkan(){
    ritmeLalu=null;
    $("paceCompare").hidden=true;
    remLalu=remAcuan=null;
    berburu=false;
    targetHujan=null;
    $("rainGhost").hidden=$("rainGap").hidden=true;
    $("rainTarget").hidden=$("rainResult").hidden=$("rainChallenge").hidden=true;
    lapSensor=null;
    jarakLalu=null;
    berhentiMenunggu();
    cancelAnimationFrame(raf);fase="siap";waktuNol();
    teks("pause","Jeda");$("pause").disabled=true;$("report").hidden=true;
    for(const id of Object.keys(modeNama))$(id).setAttribute("aria-pressed",id===mode);
    for(const b of keys)b.disabled=mode==="demo";
    teks("mode",modeNama[mode]);teks("guide",ramai&&mode==="demo"?"Amati kopilot menghindari kendaraan di depan.":panduan[mode]);
    catat();
    if(bandingAktif())panel("Uji lalu lintas","Tonton jaringan saja, lalu ulangi dengan bantuan AI di kondisi yang sama.","Mulai perbandingan");
    else if(bacaGrip&&mode==="demo")panel("Uji sensor grip",
      $("avoid").value==="filtered"?"Tonton AI dengan filter, lalu bandingkan dengan sensor mentah.":"Tonton AI tanpa filter, lalu uji filter di jalan yang sama.","Mulai perbandingan");
    else if(ritme)panel("Jaga ritme","Setelah pemanasan, kendalikan tiap ruas pada putaran 2 dan 3. Jaga selisih maksimal 0,5 detik per ruas.","Mulai tantangan");
    else if(jelajah)panel("Jelajah Cakrawala","Tiga putaran bersama angkot dan sedan. Hindari kontak. Rekor satu lap tetap terpisah.","Mulai jelajah");
    else if(jagaJarak)panel("Jaga jarak","Ikuti angkot pertama pada jarak 12–25 m selama 3 detik. Atur pedal dengan W dan S atau tombol Gas dan Rem.","Mulai latihan");
    else if(lampu)panel("Lampu merah","Berhenti sebelum zebra cross. Tunggu hijau untuk melanjutkan.","Mulai latihan");
    else if(ikutAngkot)panel("Naik angkot","Lihat Cakrawala dari jendela angkot pilihanmu. Waktu dan hasil akhir mengikuti kupe AI.","Mulai perjalanan");
    else if(halte)panel("Halte Cakrawala","Jaga jarak saat angkot berhenti. Perhatikan lampu sein dan kendaraan di depan.","Mulai perjalanan");
    else if(ramai)panel("Lalu lintas","Susul angkot dan sedan tanpa bersenggolan.","Mulai balap");
    else if(latihan)panel("Latihan rem","Lewati tiga polisi tidur dengan laju maksimal 40 km/j.","Mulai latihan");
    else panel("Sirkuit Kota","Lewati tiga polisi tidur dengan aman. Siapa paling cepat?","Mulai balap");
    gambar();
  }
  function waktuNol(){
    lintasSektor.length=0;
    $("rainSplit").hidden=true;
    rentangPedal=null;
    awalPutaran.length=1;lintasTur.length=1;
    $("tourClock").hidden=!jelajah;
    intervalFrame.length=0;
    ruasFrame.length=0;laporanFrame=null;
    terlama=saatLambat=0;
    penandaRute=null;
    $("frameJump").hidden=$("frameHint").hidden=true;
    $("frameReport").hidden=true;
    $("decision").hidden=true;
    tutupFoto();$("photoTools").hidden=true;
    kosong();jam=0;setir=0;saran=[];
    const mesin=jelajah?tur:sim;
    const bantuan=jelajah?"plan":$("avoid").value;
    const campur=!jelajah&&$("scenario").value==="campur";
    halte=ramai&&!jelajah&&$("scenario").value==="halte";
    lampu=ramai&&!jelajah&&$("scenario").value==="lampu";
    jagaJarak=ramai&&!jelajah&&$("scenario").value==="jarak";
    const seed=jelajah||campur||halte||lampu||jagaJarak?0:Number($("scenario").value);
    $("signalHelp").hidden=!lampu;
    $("stopHelp").hidden=!halte;
    $("rideBus").hidden=!halte||mode!=="demo"||!render;
    if($("rideBus").hidden)ikutAngkot=false;
    $("rideBus").setAttribute("aria-pressed",ikutAngkot);
    $("trafficHelp").hidden=halte||lampu||jagaJarak;
    $("gapHelp").hidden=!jagaJarak;
    $("styleHelp").hidden=!ramai||!campur;
    arus=ramai?laluLintas(c,halte?30:0,bantuan==="none"?null:undefined,seed,campur,halte,lampu):null;
    if(halte&&mode==="demo"){
      const daftar=$("busNumber"),pilihan=daftar.value;
      daftar.replaceChildren();
      arus.agen.forEach((a,i)=>{
        if(a.jenis==="angkot")daftar.add(new Option("Angkot "+(daftar.length+1),String(i)));
      });
      if(pilihan)daftar.value=pilihan;
      if(daftar.selectedIndex<0)daftar.selectedIndex=0;
    }
    targetJarak=jagaJarak?arus.agen.find(a=>a.jenis==="angkot"):null;
    $("avoid").disabled=mode==="manual";
    $("rules").hidden=!ramai||jelajah;$("dryRivals").hidden=ramai;
    $("world").setAttribute("aria-label",ramai?"Kupe di tengah lalu lintas":"Balapan tiga kendaraan di sirkuit kota");
    $("map").setAttribute("aria-label",ramai?"Posisi mobil dan lalu lintas":"Posisi tiga pembalap");
    otak=cuaca==="dry"?w:c.adaptif;
    const gangguan=ramai&&mode!=="manual"&&["noisy","filtered"].includes(bantuan);
    bacaGrip=gangguan?sensorGrip(seed):null;
    if(gangguan&&bantuan==="filtered")bacaGrip=filterGrip(bacaGrip);
    $("sensorHelp").hidden=!gangguan;
    const tren=gangguan||bantuan==="trend";
    prediksi=ramai&&(tren||["plan","contact"].includes(bantuan))&&mode!=="manual"?
      pengawas(arus,mesin,otak,bantuan!=="contact",tren):null;
    teks("model",cuaca==="dry"?"Lab · 10 → 8 → 2":"Adaptif · 11 → 8 → 2");
    $("forecast").hidden=cuaca==="dry";
    teks("schedule",cuaca==="slowClear"?"Jalan mengering dari detik 4 sampai 13,4.":cuaca==="clearing"?"Jalan mengering dari detik 14,9 sampai 17,8.":cuaca==="storm"?"Hujan mulai detik ke-8 dan mencapai puncaknya pada detik ke-14.":"Grip dan rem turun menjadi 70% sejak start.");
    $("upload").hidden=cuaca!=="dry";
    run=mesin.sesi(otak,true,true);hasil=run.hasil();
    riwayatJarak=jagaJarak?latihanJarak(hasil.frames,targetJarak.frames):null;
  }
  function mulai(ulang=false){
    berhentiMenunggu();
    // Hanya bandingkan lap selesai dengan setelan sama dalam satu sesi.
    if(fase==="akhir"&&jagaJarak)jarakLalu=riwayatJarak;
    if(fase!=="jeda"||ulang){
      remAcuan=latihan?remLalu:null;
      waktuNol();jam=-3;
    }
    $("banner").hidden=true;$("report").hidden=true;
    $("pause").disabled=false;teks("pause","Jeda");
    awalFrame=null;
    resetSampel();
    fase="jalan";lalu=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
    const area=document.querySelector(".console");
    if(area.getBoundingClientRect().bottom>innerHeight||area.getBoundingClientRect().top<0)
      area.scrollIntoView({block:"start"});
  }
  function jeda(){
    hentikanUlang();
    if(fase!=="jalan")return;
    fase="jeda";cancelAnimationFrame(raf);kosong();teks("pause","Lanjut");
    panel("Jeda","Waktu dan kendaraan berhenti sementara.","Lanjutkan");gambar();
  }

  function skenarioDemo(){
    return !jelajah&&ramai&&mode==="demo"&&cuaca==="storm"&&$("scenario").value==="688609782";
  }
  function bandingAktif(){
    return skenarioDemo()&&$("avoid").value==="none";
  }
  $("start").onclick=()=>{
    if(fase==="akhir"&&bandingAktif())$("avoid").value="plan";
    if(fase==="akhir"&&bacaGrip&&mode==="demo")
      $("avoid").value=$("avoid").value==="noisy"?"filtered":"noisy";
    mulai();
  };
  $("pause").onclick=()=>fase==="jeda"?mulai():jeda();
  $("again").onclick=()=>mulai(true);
  function pilihWaktu(e){
    const area=$("lapChart").getBoundingClientRect();
    const bagian=Math.max(0,Math.min(1,(e.clientX-area.left)/area.width));
    tinjau(Math.round(bagian*hasil.langkah)*c.dt);
  }
  $("lapChart").onpointerdown=e=>{
    if(e.button!==0)return;
    $("lapChart").setPointerCapture(e.pointerId);
    pilihWaktu(e);
  };
  $("lapChart").onpointermove=e=>{
    if($("lapChart").hasPointerCapture(e.pointerId))pilihWaktu(e);
  };
  $("timeline").oninput=e=>tinjau(+e.target.value);
  $("frameJump").onclick=()=>tinjau(saatLambat);
  for(const id of Object.keys(modeNama))$(id).onclick=()=>{
    if(mode!==id){mode=id;siapkan();}
  };
  for(const id of ["dry","wet","storm","clearing","slowClear"])$(id).onclick=()=>{
    if(cuaca===id)return;
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca=id;$(id).setAttribute("aria-pressed",true);siapkan();
  };
  $("scenario").onchange=$("avoid").onchange=siapkan;
  function tantangan(){
    pembanding=null;
    $("scenario").value="688609782";
    $("avoid").value="none";
    mode="demo";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca="storm";$("storm").setAttribute("aria-pressed",true);
    siapkan();
  }
  $("challenge").onclick=()=>{tantangan();mulai();};
  function aturHari(aktif){
    sehari=aktif;
    $("tourDay").setAttribute("aria-pressed",aktif);
    ikutiPutaran(jelajah&&!!render);
  }
  $("tourDay").onclick=()=>{aturHari(!sehari);gambar();};
  function aturTur(aktif,hari=false){
    if(aktif)arusSebelumnya=ramai;
    jelajah=aktif;
    if(!aktif)ritme=false;
    $("paceHelp").hidden=!ritme;
    $("tourDay").hidden=$("tourLight").hidden=!aktif||!render;
    aturHari(aktif&&hari&&!!render);
    ramai=aktif||arusSebelumnya;
    $("tour").setAttribute("aria-pressed",aktif);
    $("traffic").setAttribute("aria-pressed",ramai);
  }
  $("tour").onclick=()=>{aturTur(!jelajah);siapkan();};
  $("traffic").onclick=()=>{
    const baru=!ramai;
    if(jelajah)aturTur(false);
    ramai=baru;$("traffic").setAttribute("aria-pressed",ramai);siapkan();
  };
  const konsol=document.querySelector(".console");
  $("full").hidden=!document.fullscreenEnabled;
  $("full").onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await konsol.requestFullscreen();
    }catch{teks("full","Tidak tersedia");}
  };
  document.addEventListener("fullscreenchange",()=>{
    teks("full",document.fullscreenElement?"Keluar layar penuh":"Layar penuh");gambar();
  });
  const kualitas=$("world").dataset;
  let sampel=0,durasi=0,cepat=0,panjang=0,ukurMs=0;
  const angkaFps=document.createElement("output");
  angkaFps.id="fpsEfek";
  const infoKualitas=document.createElement("span");
  infoKualitas.id="infoKualitas";
  function resetSampel(){
    durasi=sampel=cepat=panjang=ukurMs=0;
    angkaFps.textContent="FPS diukur saat balapan";
    $("lajuGambar").textContent=angkaFps.textContent;
  }
  function laporKualitas(){
    const layar=$("world"),ringan=kualitas.ringan==="ya",hemat=kualitas.hemat==="ya";
    const mode=ringan?"Ringan":kualitas.irit==="ya"?"Minimum":hemat?"Hemat":"Penuh";
    const air=layar.ukuranPantulan;
    const teksMode=mode+" / "+layar.width+" × "+layar.height+" px"+
      (air?" / pantulan "+air[0]+" × "+air[1]+" px":"")+
      (ringan?" / efek berat disimpan untuk mode standar":"");
    if(infoKualitas.textContent!==teksMode)infoKualitas.textContent=teksMode;
  }
  $("efek").addEventListener("toggle",laporKualitas);
  function ukurGrafis(ms){
    if(!render||!Number.isFinite(ms)||ms<=0||document.hidden)return;
    // Ukur FPS asli. Batasi dampak satu jeda panjang pada keputusan kualitas.
    durasi+=ms;sampel++;
    ukurMs+=Math.min(ms,250);
    panjang=ms>250?panjang+1:0;
    if(ukurMs<1800&&panjang<4)return;
    const fps=1000*sampel/durasi;
    const laju=panjang>=4?1000/250:1000*sampel/ukurMs;
    cepat=laju>(kualitas.irit==="ya"?40:51)?cepat+1:0;
    if(kualitas.otomatis==="ya"&&kualitas.ringan!=="ya"){
      if(kualitas.irit==="ya"){
        if(cepat>=3){kualitas.irit="tidak";cepat=0;}
      }else if(kualitas.hemat==="ya"){
        if(laju<24)kualitas.irit="ya";
        else if(cepat>=4){kualitas.hemat="tidak";cepat=0;}
      }else if(laju<34)kualitas.hemat="ya";
    }
    angkaFps.textContent=Math.round(fps)+" FPS";
    $("lajuGambar").textContent=angkaFps.textContent+" · "+infoKualitas.textContent;
    durasi=sampel=panjang=ukurMs=0;
  }
  const grupEfek={
    hujan:["hujan","tetes","ciprat","pantul","sebar"],
    lampu:["volume","bloom","bayangLampu","kontak","oklusi"],
    kota:["rinciKota","pbr","film","dinamis","otomatis"]
  };
  const versiEfek={A:{},B:{}},sakelar=new Map();
  let versi="A",pilihanAktif="";
  function catatPilihan(){
    pilihanAktif=Object.keys(versiEfek[versi]).filter(id=>versiEfek[versi][id]).join(",");
  }
  function laporBeda(){
    catatPilihan();
    const beda=[],ringkas=[];
    for(const [id,{label}] of sakelar)if(versiEfek.A[id]!==versiEfek.B[id]){
      beda.push(label);
      ringkas.push(label+(versiEfek[versi][id]?" aktif":" mati"));
    }
    $("lihatEfek").disabled=!beda.length;
    $("statusBanding").textContent=ringkas.length>2?ringkas.length+" efek berbeda":ringkas.join(" / ");
    if(!beda.length&&!$("bandingGarasi").hidden)tutupBanding();
    $("bedaEfek").textContent=beda.length?"Berbeda pada "+beda.join(", "):"A dan B sama. Ubah efek di salah satu versi.";
  }
  function pilihVersi(nama){
    if(nama===versi)return;
    versi=nama;
    for(const [id,{ubah}] of sakelar)
      if(versiEfek.A[id]!==versiEfek.B[id])ubah(versiEfek[versi][id]);
    for(const n of ["A","B"]){
      $("efek"+n).setAttribute("aria-pressed",n===versi);
      $("banding"+n).setAttribute("aria-pressed",n===versi);
    }
    laporBeda();
    $("salinEfek").textContent=versi==="A"?"Salin A ke B":"Salin B ke A";
    gambar();laporKualitas();
  }
  for(const n of ["A","B"]){
    $("efek"+n).disabled=!render;
    $("efek"+n).onclick=$("banding"+n).onclick=()=>pilihVersi(n);
  }
  function tutupBanding(){
    $("bandingGarasi").hidden=true;
    document.querySelector(".garageHead").hidden=false;
  }
  $("lihatEfek").onclick=()=>{
    if(!foto?.garasi)return;
    hentikanTurRuko();
    document.querySelector(".garageHead").hidden=true;
    $("bandingGarasi").hidden=false;
    $("garagePanel").scrollIntoView({block:"center"});
    $("banding"+versi).focus({preventScroll:true});
  };
  $("akhirBanding").onclick=()=>{
    tutupBanding();
    $("garageAngle").focus({preventScroll:true});
  };
  $("aturEfek").onclick=()=>{
    tutupBanding();
    $("efek").open=true;
    $("efek").scrollIntoView({block:"start"});
    $("grupEfek").focus({preventScroll:true});
  };
  $("salinEfek").disabled=!render;
  $("salinEfek").onclick=()=>{
    Object.assign(versiEfek[versi==="A"?"B":"A"],versiEfek[versi]);
    laporBeda();
  };
  for(const [id,label] of Object.entries({rinciKota:"Detail kota",tetes:"Tetes aspal",volume:"Sorot udara",bloom:"Pijar emisi",bayangLampu:"Bayangan lampu",pbr:"Material PBR",oklusi:"Oklusi",otomatis:"Kualitas otomatis",hujan:"Garis hujan",film:"Warna film",pantul:"Pantulan basah",sebar:"Sebaran cahaya",dinamis:"Kamera Kejar",ciprat:"Percikan ban",kontak:"Bayangan kontak"})){
    const b=document.createElement("button");
    b.dataset.efek=id;b.disabled=!render;
    const cepat=location.hash==="#main"&&render?document.createElement("button"):null;
    if(cepat){
      cepat.textContent=label;
      cepat.onclick=()=>b.click();
      $("panelCepat").append(cepat);
    }
    const ubah=aktif=>{
      if(id==="otomatis"){
        if(!aktif)kualitas.irit=kualitas.hemat="tidak";
        resetSampel();
      }
      $("world").dataset[id]=aktif?"ya":"tidak";
      if(cepat)cepat.setAttribute("aria-pressed",aktif);
      b.setAttribute("aria-pressed",aktif);
      b.textContent=label+(aktif?" +":" -");
    };
    ubah(id!=="dinamis"||!kurangiGerak.matches);
    versiEfek.A[id]=versiEfek.B[id]=kualitas[id]==="ya";
    sakelar.set(id,{ubah,label,b});
    b.onclick=()=>{
      versiEfek[versi][id]=kualitas[id]!=="ya";
      ubah(versiEfek[versi][id]);laporBeda();gambar();laporKualitas();
    };
    $("pilihanEfek").appendChild(b);
  }
  $("grupEfek").onchange=()=>{
    const daftar=grupEfek[$("grupEfek").value];
    for(const [id,{b}] of sakelar)b.hidden=!daftar.includes(id);
  };
  $("grupEfek").onchange();laporBeda();
  $("efek").querySelector("div").append(angkaFps,infoKualitas);
  $("light").disabled=!render;
  $("light").onclick=()=>{
    const ringan=$("world").dataset.ringan!=="ya";
    $("world").dataset.ringan=ringan?"ya":"tidak";
    resetSampel();
    $("light").setAttribute("aria-pressed",ringan);gambar();laporKualitas();
  };
  $("night").disabled=$("dawn").disabled=$("sunset").disabled=!render;
  function ikutiPutaran(aktif){
    cahayaTur=aktif;
    teks("tourLight",sehari?"Cahaya per jarak":"Cahaya per putaran");
    $("tourLight").setAttribute("aria-pressed",aktif);
  }
  $("tourLight").onclick=()=>{ikutiPutaran(!cahayaTur);gambar();};
  function aturCahaya(gelap,sore,pagi=false){
    fajar=pagi;
    for(const id of ["dawn","garageDawn"])$(id).setAttribute("aria-pressed",fajar);
    malam=gelap;senja=sore;
    $("night").setAttribute("aria-pressed",malam);
    $("sunset").setAttribute("aria-pressed",senja);
  }
  function cahaya(gelap,sore,pagi=false){
    ikutiPutaran(false);
    aturCahaya(gelap,sore,pagi);
    gambar();
  }
  $("night").onclick=()=>cahaya(!malam,false);
  $("dawn").onclick=$("garageDawn").onclick=()=>cahaya(false,false,!fajar);
  $("sunset").onclick=()=>cahaya(false,!senja);
  $("neural").onclick=()=>{
    $("network").hidden=!$("network").hidden;
    $("neural").setAttribute("aria-pressed",!$("network").hidden);gambar();
    if(!$("network").hidden)$("network").scrollIntoView({block:"nearest"});
  };
  function tutupFoto(){
    $("foodAlbum").hidden=true;
    hentikanUlang();
    const konsol=document.querySelector(".console");
    if($("photoTools").parentElement===konsol)konsol.after($("photoTools"));
    teks("camera","Kamera · "+namaSudut[kamera]);
    if(foto?.garasi){
      hentikanTurRuko();
      hentikanHujan();
      tutupBanding();
      $("lihatEfek").hidden=true;
      $("garagePanel").hidden=true;
      $("banner").hidden=false;
      document.querySelector(".console").classList.remove("garasi");
    }
    foto=null;
    aturPanel(false);
    $("photoControls").hidden=$("photoReadout").hidden=true;
    teks("photoMode","Mode foto");
    $("photoMode").setAttribute("aria-pressed",false);
    document.querySelector(".console").classList.remove("foto");
    teks("photoStatus","");
  }
  function resetTepi(){
    $("cornerCamera").value="";
    $("cornerPlay").hidden=true;
    $("photoAngle").parentElement.hidden=false;
    $("photoRange").parentElement.hidden=false;
  }
  function aturPanel(kabin){
    resetTepi();
    $("photoDash").setAttribute("aria-pressed",kabin);
    teks("photoDash",kabin?"Luar mobil":"Panel kabin");
    for(const id of ["photoAngle","photoRange"])$(id).parentElement.hidden=kabin;
    for(const id of ["dashAngle","dashZoom"])$(id).parentElement.hidden=!kabin;
  }
  function pilihPanel(kabin){
    aturPanel(kabin);
    if(kabin){$("dashAngle").value=37;$("dashZoom").value=155;}
    bidik();
  }
  $("photoDash").onclick=()=>pilihPanel(!foto?.kabin);
  $("dashAngle").oninput=$("dashZoom").oninput=bidik;
  function pilihTepi(gulir=true){
    const opsi=$("cornerCamera").selectedOptions[0];
    aturPanel(false);
    $("foodAlbum").hidden=true;
    if(opsi?.value){
      $("cornerCamera").value=opsi.value;
      $("photoTime").value=Number(opsi.dataset.tick)*c.dt;
      $("photoAngle").parentElement.hidden=$("photoRange").parentElement.hidden=true;
      $("cornerPlay").hidden=false;
    }
    bidik();
    if(gulir)document.querySelector(".console").scrollIntoView({block:"start"});
  }
  $("cornerCamera").onchange=()=>pilihTepi();
  function putarTepi(lanjut=null){
    const pusat=Number($("cornerCamera").selectedOptions[0].dataset.tick);
    const sayap=Math.round(1.5/c.dt);
    putarLambat(Math.max(0,pusat-sayap),Math.min(hasil.langkah,pusat+sayap),false,lanjut);
    teks("cornerPlay","Hentikan");
  }
  $("cornerPlay").onclick=()=>{
    if(rafUlang!==null)hentikanUlang();
    else putarTepi();
  };
  $("cornerReel").onclick=()=>{
    const tombol=$("cornerReel"),daftar=$("cornerCamera");
    if(tombol.getAttribute("aria-pressed")==="true"){hentikanUlang();return;}
    function klip(i){
      if(i>=daftar.length||fase!=="akhir")return;
      daftar.selectedIndex=i;
      pilihTepi(i===1);
      putarTepi(()=>klip(i+1));
      tombol.setAttribute("aria-pressed",true);
      teks("cornerReel","Stop sorotan "+i+"/"+(daftar.length-1));
    }
    klip(1);
  };
  function bidik(){
    if(!render||fase!=="akhir")return;
    const pilihan=$("cornerCamera").selectedOptions[0];
    if(pilihan?.value&&Math.abs(+$("photoTime").value-Number(pilihan.dataset.tick)*c.dt)>3)
      resetTepi();
    foto=$("photoDash").getAttribute("aria-pressed")==="true"?
      {kabin:true,sudut:+$("dashAngle").value*Math.PI/180,zoom:+$("dashZoom").value/100}:
      {sudut:+$("photoAngle").value*Math.PI/180,jarak:+$("photoRange").value,kuliner:!$("foodAlbum").hidden};
    teks("camera",foto.kabin?"Foto · Kabin":"Foto · Luar");
    if($("cornerCamera").value){
      foto.sudutKota=Number($("cornerCamera").value)%4;
      foto.sudut=0;
      teks("camera","Foto / "+namaTikungan[foto.sudutKota]);
    }
    const konsol=document.querySelector(".console");
    if($("photoTools").parentElement!==konsol)konsol.append($("photoTools"));
    $("photoControls").hidden=$("photoReadout").hidden=false;
    teks("photoMode","Tutup foto");
    teks("photoStatus","");
    $("photoMode").setAttribute("aria-pressed",true);
    document.querySelector(".console").classList.add("foto");
    tinjau(+$("photoTime").value);
  }
  $("photoMode").onclick=()=>{
    if(foto){tutupFoto();gambar();}
    else bidik();
  };
  $("photoAngle").oninput=$("photoRange").oninput=$("photoTime").oninput=bidik;
  const layarFoto=$("world");
  function pilihGerobak(tipe,bantu=false){
    pilihanKios=tipe;
    for(const b of $("foodStops").children)b.setAttribute("aria-pressed",+b.dataset.tipe===tipe);
    if(!bantu&&$("foodManual").getAttribute("aria-pressed")==="true"){
      aturPanel(false);
      bidik();
      return;
    }
    const daftar=layarFoto.kuliner.filter(g=>g.tipe===tipe);
    let terbaik=Infinity,detik=0,sudut=0;
    hasil.frames.forEach(([x,z,yaw],i)=>{
      for(const g of daftar){
        const jarak=Math.hypot(g.x-x,g.z-z);
        if(jarak>=terbaik)continue;
        terbaik=jarak;
        detik=i*c.dt;
        const arah=Math.atan2(g.z-z,g.x-x)-yaw;
        sudut=Math.round(Math.atan2(Math.sin(arah),Math.cos(arah))*180/Math.PI);
      }
    });
    aturPanel(false);
    $("photoTime").value=detik;
    $("photoRange").value=6.8;
    $("photoAngle").value=sudut;
    bidik();
    konsol.scrollIntoView({block:"start"});
  }
  $("foodManual").onclick=()=>{
    const aktif=$("foodManual").getAttribute("aria-pressed")!=="true";
    $("foodManual").setAttribute("aria-pressed",aktif);
    if(aktif){
      $("photoTime").value=0;
      $("photoAngle").value=0;
    }
    pilihGerobak(pilihanKios);
  };
  $("foodGuide").onclick=()=>pilihGerobak(pilihanKios,true);
  function jumlahFoto(){
    const n=$("foodShots").childElementCount;
    $("foodPrint").hidden=n!==3;
    teks("foodCount",n===3?"Album lengkap · Pilih foto untuk menyimpan PNG":n+"/3 foto · Pilih gerobak yang ingin dipotret");
  }
  $("foodOpen").onclick=()=>{
    if(foto?.sudutKota!=null)aturPanel(false);
    if(!$("foodAlbum").hidden){$("foodAlbum").hidden=true;bidik();return;}
    $("foodStops").replaceChildren();
    for(const g of layarFoto.kuliner.filter(g=>g.s<0)){
      const b=document.createElement("button");
      b.dataset.tipe=g.tipe;
      b.textContent=g.nama;
      b.onclick=()=>pilihGerobak(g.tipe);
      $("foodStops").append(b);
    }
    $("foodAlbum").hidden=false;
    jumlahFoto();
    pilihGerobak(pilihanKios??13);
  };
  $("foodCapture").onclick=()=>{
    if(!foto||foto.kabin||foto.garasi||$("foodAlbum").hidden||!$("fallback").hidden)return;
    const gambarFoto=salinFoto();
    const g=layarFoto.sasaranFoto;
    if(!g||g.tipe!==pilihanKios)return;
    let visibilitas;
    try{visibilitas=Math.round(layarFoto.ukurPapan()*100);}
    finally{gambar();}
    if(visibilitas<40){
      teks("foodHint","Papan tertutup. Geser waktu sedikit atau ubah sudut lalu jepret lagi.");
      return;
    }
    const a=document.createElement("a"),img=new Image();
    a.kanvas=gambarFoto;
    a.catatan=[fmt(jam)+" s",pengaturSudut().value+"°",fmt(foto.jarak)+" m"];
    a.download="cakrawala-"+g.nama.toLowerCase().replaceAll(" ","-")+".png";
    a.href=img.src=gambarFoto.toDataURL("image/png");
    img.alt="Simpan "+g.nama;
    a.append(img,g.nama+" · "+visibilitas+"%");
    a.dataset.nama=g.nama;
    a.dataset.terlihat=visibilitas;
    a.dataset.tipe=g.tipe;
    const lama=$("foodShots").querySelector('[data-tipe="'+g.tipe+'"]');
    if(lama)lama.replaceWith(a);else $("foodShots").append(a);
    jumlahFoto();
    teks("foodHint",visibilitas+"% papan terlihat. "+(visibilitas>=90?"Foto jelas.":"Coba arah lain untuk memperjelas papan."));
  };
  $("foodPrint").onclick=()=>{
    const fotoKios=[...$("foodShots").children];
    if(fotoKios.length!==3)return;
    const kartu=document.createElement("canvas");
    kartu.width=1080;kartu.height=1536;
    const pena=kartu.getContext("2d");
    pena.fillStyle="#101c29";pena.fillRect(0,0,1080,1536);
    pena.fillStyle="#ff9857";pena.fillRect(48,51,11,70);
    pena.font="italic 900 57px Arial";pena.fillStyle="#fff";
    pena.fillText("Jalanan Nusantara",82,97);
    pena.font="600 22px Arial";pena.fillStyle="#ffcd87";
    pena.fillText("Tur kuliner   /   Distrik Cakrawala",84,129);
    fotoKios.forEach((a,i)=>{
      const gambar=a.kanvas,y=163+450*i;
      const s=Math.min(690/gambar.width,386/gambar.height);
      const w=gambar.width*s,h=gambar.height*s;
      pena.fillStyle="#08111d";pena.fillRect(48,y,984,386);
      pena.drawImage(gambar,48+(690-w)/2,y+(386-h)/2,w,h);
      pena.fillStyle="#ff9857";pena.fillRect(754,y+44,50,5);
      pena.font="700 31px Arial";pena.fillStyle="#ffcd87";
      pena.fillText(a.dataset.nama,754,y+98,256);
      ["Waktu","Sudut","Jarak"].forEach((nama,j)=>{
        pena.fillStyle="#9ab6c7";pena.font="21px Arial";
        pena.fillText(nama,754,y+171+j*61);
        pena.fillStyle="#fff";pena.font="700 23px Arial";pena.textAlign="right";
        pena.fillText(a.catatan[j],1003,y+171+j*61);
        pena.textAlign="left";
      });
    });
    const unduh=document.createElement("a");
    unduh.download="cakrawala-kuliner.png";
    unduh.href=kartu.toDataURL("image/png");unduh.click();
    teks("photoStatus","Kartu pos · 1080 × 1536 piksel");
  };
  function sinkronCat(){
    $("garageMetal").hidden=!$("world").catTersedia;
  }
  // Tekstur kota dapat selesai setelah gambar pertama Garasi. Renderer
  // menggambar ulang secara internal tanpa melewati gambar() di atas.
  window.addEventListener("load",sinkronCat,{once:true});
  const pandangan=[{sudut:-125,zoom:100},{sudut:0,zoom:100},{sudut:28,zoom:100},
    {sudut:innerWidth<540?-76:-62,zoom:85},{sudut:104,zoom:80},{sudut:-60,zoom:80},{sudut:0,zoom:100},{sudut:-38,zoom:80}];
  const diWarung=()=>$("garageSpot").getAttribute("aria-pressed")==="true";
  const diPendopo=()=>$("garageHall").getAttribute("aria-pressed")==="true";
  const diTiang=()=>$("garageLamp").getAttribute("aria-pressed")==="true";
  $("lampOffset").oninput=garasi;
  const diEtalase=()=>$("garageShop").getAttribute("aria-pressed")==="true";
  const dekatRuko=()=>diEtalase()&&$("shopFocus").value!=="";
  const slotGarasi=(kabin,roda)=>roda?2:kabin?1:diWarung()?3:diPendopo()?4:dekatRuko()?6:diEtalase()?5:diTiang()?7:0;
  function pilihPandangan(kabin,roda=false){
    const posisi=pandangan[slotGarasi(kabin,roda)];
    const batas=kabin||roda?55:dekatRuko()?45:180;
    $("garageAngle").min=-batas;
    $("garageAngle").max=batas;
    $("garageAngle").value=posisi.sudut;
    $("garageZoom").value=posisi.zoom;
    $("garageOutside").setAttribute("aria-pressed",!kabin&&!roda&&!dekatRuko());
    $("garageWheel").setAttribute("aria-pressed",roda);
    $("garageCabin").setAttribute("aria-pressed",kabin);
    teks("garageSide",kabin||roda||dekatRuko()?"Lurus":"Samping");
    garasi();
  }
  function garasi(){
    if(fase!=="siap"||!render||!$("fallback").hidden)return;
    if(!foto?.garasi)$("garageRain").setAttribute("aria-pressed",dayaCengkeram(cuaca,0)<1);
    const kabin=$("garageCabin").getAttribute("aria-pressed")==="true";
    const roda=$("garageWheel").getAttribute("aria-pressed")==="true";
    const sudut=+$("garageAngle").value,zoom=+$("garageZoom").value;
    pandangan[slotGarasi(kabin,roda)]={sudut,zoom};
    const metalik=$("garageMetal").getAttribute("aria-pressed")==="true";
    $("shopView").hidden=!diEtalase()||kabin||roda;
    const ruko=dekatRuko()&&!kabin&&!roda?Number($("shopFocus").value):null;
    $("shopRead").hidden=ruko===null;
    if(ruko===null)$("shopRead").setAttribute("aria-pressed","false");
    $("lampView").hidden=!diTiang();
    const tiang=diTiang()?+$("lampOffset").value:null;
    if(tiang!==null)teks("lampDistance",(tiang>0?"+":"")+tiang.toLocaleString("id-ID")+" m");
    foto={garasi:true,kabin,roda,metalik,ruko,tiang,warung:diWarung(),pendopo:diPendopo(),etalase:diEtalase(),
      bacaPapan:ruko!==null&&$("shopRead").getAttribute("aria-pressed")==="true",
      sudut:sudut*Math.PI/180,zoom:zoom/100};
    $("banner").hidden=true;
    $("garagePanel").hidden=false;
    $("lihatEfek").hidden=false;
    document.querySelector(".console").classList.add("foto","garasi");
    teks("garageStatus","");
    gambar();
    if(foto.bacaPapan&&$("world").isiPapan)
      teks("garageStatus",$("world").isiPapan.slice(1).join(" · "));
  }
  $("garageOpen").onclick=()=>{garasi();$("garageAngle").focus({preventScroll:true});};
  $("garageAngle").oninput=garasi;
  $("garageZoom").oninput=garasi;
  let turRuko=null;
  function hentikanTurRuko(){
    if(turRuko===null)return;
    clearInterval(turRuko);
    turRuko=null;
    $("shopTour").setAttribute("aria-pressed",false);
    teks("shopTour","Tur");
  }
  function rukoBerikut(){
    const pilih=$("shopFocus");
    pilih.selectedIndex=1+pilih.selectedIndex%(pilih.options.length-1);
    fokusRuko();
  }
  $("shopTour").onclick=()=>{
    if(turRuko!==null){hentikanTurRuko();return;}
    if(!dekatRuko())rukoBerikut();
    turRuko=setInterval(rukoBerikut,4000);
    $("shopTour").setAttribute("aria-pressed",true);
    teks("shopTour","Jeda");
  };
  $("garagePanel").addEventListener("click",e=>{
    if(e.target.id!=="shopTour")hentikanTurRuko();
  },true);
  $("garagePanel").addEventListener("input",hentikanTurRuko);
  $("shopFocus").onchange=()=>{hentikanTurRuko();fokusRuko();};
  $("shopRead").onclick=()=>{
    const tombol=$("shopRead");
    tombol.setAttribute("aria-pressed",tombol.getAttribute("aria-pressed")!=="true");
    garasi();
  };
  function fokusRuko(){
    const x=Number($("shopFocus").value);
    pandangan[6]={sudut:x===22?-22:x===35?-16:0,zoom:100};
    pilihPandangan(false);
  }
  $("garageOutside").onclick=()=>{$("shopFocus").value="";pilihPandangan(false);};
  const lokasiGarasi=["garageSpot","garageHall","garageShop","garageLamp"];
  for(const id of lokasiGarasi)$(id).onclick=()=>{
    $("shopFocus").value="";
    const aktif=$(id).getAttribute("aria-pressed")==="true";
    for(const lokasi of lokasiGarasi)$(lokasi).setAttribute("aria-pressed",!aktif&&id===lokasi);
    pilihPandangan(false);
    const tempat=diTiang()?"Lampu jalan":diWarung()?"Angkringan":diEtalase()?"Etalase ruko":"Pelataran pendopo";
    teks("garageStatus",aktif?"Kembali ke garis start":tempat+" · pratinjau parkir");
  };
  $("garageCabin").onclick=()=>pilihPandangan(true);
  $("garageWheel").onclick=()=>pilihPandangan(false,true);
  $("garageDash").onclick=()=>{
    pandangan[1]={sudut:37,zoom:155};
    pilihPandangan(true);
    teks("garageStatus","Jingga · mobil   /   Kuning · polisi tidur");
  };
  $("garageSide").onclick=()=>{
    if(foto.kabin){pandangan[1]={sudut:0,zoom:100};pilihPandangan(true);}
    else if(foto.roda){pandangan[2]={sudut:0,zoom:100};pilihPandangan(false,true);}
    else{$("garageAngle").value=dekatRuko()?0:90;garasi();}
  };
  $("garageClose").onclick=()=>{tutupFoto();gambar();$("garageOpen").focus({preventScroll:true});};
  $("garageLight").onclick=()=>cahaya(senja,!malam&&!senja&&!fajar);
  $("garageMetal").onclick=()=>{
    $("garageMetal").setAttribute("aria-pressed",!foto.metalik);
    garasi();
    teks("garageStatus",foto.metalik?"Cat metalik · pantulan kota":"Cat standar");
  };
  $("garageRain").onclick=()=>{
    $("garageRain").setAttribute("aria-pressed",$("garageRain").getAttribute("aria-pressed")!=="true");
    if(!pratinjauBasah())hentikanHujan();
    teks("garageStatus","Pratinjau saja · cuaca balap tetap");
    gambar();
  };
  kurangiGerak.addEventListener("change",()=>{
    if(!foto?.garasi)return;
    hentikanHujan();
    gambar();
  });
  $("garageGo").onclick=()=>$("start").click();
  $("garageSave").onclick=()=>{$("photoSave").click();teks("garageStatus",$("photoStatus").textContent);};
  layarFoto.addEventListener("webglcontextlost",()=>{
    hentikanUlang();
    if(foto?.garasi){tutupFoto();gambar();}
    $("garageOpen").hidden=true;
  });
  layarFoto.addEventListener("webglcontextrestored",()=>{
    $("garageOpen").hidden=fase!=="siap"||!$("fallback").hidden;
  });
  const pengaturSudut=()=>$(foto?.garasi?"garageAngle":foto?.kabin?"dashAngle":"photoAngle");
  let awalFoto=0;
  layarFoto.onpointerdown=e=>{
    if(!foto||foto.sudutKota!=null||e.button!==0||!e.isPrimary)return;
    hentikanTurRuko();
    layarFoto.setPointerCapture(e.pointerId);
    awalFoto=+pengaturSudut().value+2*pengaturSudut().max*e.clientX/layarFoto.clientWidth;
  };
  layarFoto.onpointermove=e=>{
    if(!foto||!layarFoto.hasPointerCapture(e.pointerId))return;
    const sudut=awalFoto-2*pengaturSudut().max*e.clientX/layarFoto.clientWidth;
    pengaturSudut().value=foto.kabin||foto.roda?sudut:((sudut+180)%360+360)%360-180;
    if(foto.garasi)garasi();else bidik();
  };
  function salinFoto(){
    const hasilFoto=document.createElement("canvas");
    hasilFoto.width=layarFoto.width;hasilFoto.height=layarFoto.height;
    const ctx=hasilFoto.getContext("2d");
    gambar();
    ctx.drawImage(layarFoto,0,0);
    ctx.drawImage($("rain"),0,0,hasilFoto.width,hasilFoto.height);
    return hasilFoto;
  }
  $("busTicket").onclick=()=>{
    if(!ikutAngkot||foto||fase!=="akhir"||!$("fallback").hidden)return;
    hentikanUlang();
    const nomor=$("busNumber").selectedIndex+1;
    const kendaraan=arus.agen[+$("busNumber").value];
    const f=interpolasi(kendaraan.frames,jam/c.dt);
    const bingkai=salinFoto(),kartu=document.createElement("canvas");
    const w=1080,h=Math.round(w*bingkai.height/bingkai.width);
    kartu.width=w+96;kartu.height=h+504;
    const p=kartu.getContext("2d");
    const tinta="#132e36",kertas="#ffefd2",hijau="#116054",kuning="#ffc246";
    p.fillStyle=kertas;p.fillRect(0,0,kartu.width,kartu.height);
    p.fillStyle=hijau;p.fillRect(0,0,kartu.width,172);
    p.fillStyle=kuning;p.fillRect(48,38,112,96);
    const tulis=(s,x,y,font,warna,batas=w)=>{
      p.font=font;p.fillStyle=warna;p.fillText(s,x,y,batas);
    };
    tulis("0"+nomor,63,111,"900 70px Arial",tinta);
    tulis("ANGKOT CAKRAWALA",189,87,"italic 900 56px Arial",kertas);
    tulis("JALANAN NUSANTARA    /    FOTO PERJALANAN",192,130,"bold 24px Arial",kuning);
    p.drawImage(bingkai,48,208,w,h);
    const y=244+h;
    p.strokeStyle=hijau;p.lineWidth=3;p.setLineDash([12,11]);
    p.beginPath();p.moveTo(30,y);p.lineTo(kartu.width-30,y);p.stroke();
    p.globalCompositeOperation="destination-out";
    for(const x of [0,kartu.width]){
      p.beginPath();p.arc(x,y,24,0,Math.PI*2);p.fill();
    }
    p.globalCompositeOperation="source-over";
    const status=f[6]==="Di halte"?"Halte "+(f[1]<0?"selatan":"utara"):f[6]||"Melaju";
    const waktu=malam?"Malam":fajar?"Fajar":senja?"Senja":"Siang";
    const data=[["PERJALANAN",status],["REKAMAN",fmt(jam)+" s"],["LAJU",Math.round(f[3]*3.6)+" km/j"],["CAHAYA",waktu]];
    data.forEach(([judul,nilai],i)=>{
      const x=[48,445,694,940][i];
      tulis(judul,x,y+70,"bold 22px Arial",hijau);
      tulis(nilai,x,y+125,"bold 43px Arial",tinta,[368,218,220,187][i]);
    });
    p.fillStyle=hijau;p.fillRect(48,y+167,w,4);
    tulis("C1    /    CAKRAWALA     -     ALUN-ALUN     -     STASIUN",48,y+222,"bold 25px Arial",tinta);
    const link=document.createElement("a");
    link.download="cakrawala-angkot-"+nomor+"-"+jam.toFixed(1)+"s.png";
    link.href=kartu.toDataURL("image/png");link.click();
    teks("photoStatus","Tiket angkot "+nomor+" / "+fmt(jam)+" s");
  };
  $("garageSheet").onclick=()=>{
    if(!foto?.garasi||!$("fallback").hidden||!layarFoto.width||!layarFoto.height){
      teks("garageStatus","Grafis 3D belum tersedia untuk disimpan.");
      return;
    }
    const semula=[malam,senja,fajar];
    const kartu=document.createElement("canvas"),pena=kartu.getContext("2d");
    const skala=Math.min(780/layarFoto.width,780/layarFoto.height);
    const w=Math.round(layarFoto.width*skala),h=Math.round(layarFoto.height*skala);
    kartu.width=w*2+60;kartu.height=h*2+206;
    pena.fillStyle="#101923";pena.fillRect(0,0,kartu.width,kartu.height);
    pena.fillStyle="#ffba65";pena.fillRect(20,20,8,40);
    pena.fillStyle="#fff";pena.font="italic 900 32px Arial";
    pena.fillText("Jalanan Nusantara",43,51,kartu.width*.53);
    pena.textAlign="right";pena.fillStyle="#ffcd87";pena.font="600 20px Arial";
    const lokasi=foto.ruko!=null?$("shopFocus").selectedOptions[0].textContent:foto.warung?"Angkringan":foto.pendopo?"Pendopo":foto.etalase?"Etalase":foto.tiang!=null?"Lampu jalan":"Garis start";
    const hujan=$("garageRain").getAttribute("aria-pressed")==="true";
    pena.fillText(lokasi+(hujan?" / Hujan":" / Kering"),kartu.width-20,49,kartu.width*.38);
    pena.textAlign="left";
    try{
      waktuTur.forEach((nama,i)=>{
        aturCahaya(i===3,i===2,i===0);
        const x=20+i%2*(w+20),y=80+Math.floor(i/2)*(h+60);
        const bingkai=salinFoto();
        pena.drawImage(bingkai,x,y,w,h);
        bingkai.width=1;
        pena.fillStyle=["#fcb9a4","#9addff","#ffaf57","#b9b6ff"][i];
        pena.fillRect(x,y+h+12,6,21);
        pena.font="700 22px Arial";pena.fillText(nama,x+16,y+h+30);
      });
    }finally{
      aturCahaya(...semula);
      gambar();
    }
    const link=document.createElement("a");
    link.download="cakrawala-empat-waktu.png";
    link.href=kartu.toDataURL("image/png");link.click();
    teks("garageStatus","Empat waktu / "+kartu.width+" x "+kartu.height+" piksel");
  };
  $("photoSave").onclick=()=>{
    if(!foto)return;
    if(!$("fallback").hidden||!layarFoto.width||!layarFoto.height){
      teks("photoStatus","Grafis 3D belum tersedia untuk disimpan.");
      return;
    }
    const hasilFoto=salinFoto();
    const link=document.createElement("a");
    let tanda=(foto.kabin?"kabin-":"")+jam.toFixed(1)+"s";
    if(foto.sudutKota!=null)tanda="tugu-"+(foto.sudutKota+1)+"-"+tanda;
    if(foto.garasi){
      const pandang=foto.kabin?"garasi-kabin":foto.roda?"garasi-roda":"garasi";
      const sudut=(+$("garageAngle").value+360)%360;
      const kondisi=$("garageRain").getAttribute("aria-pressed")==="true"?"hujan":"kering";
      const lapis=$("world").catTersedia&&foto.metalik?"metalik-":"";
      const lokasi=foto.ruko!=null?(foto.bacaPapan?"papan-":"")+"ruko"+foto.ruko+"-":foto.warung?"warung-":foto.pendopo?"pendopo-":foto.etalase?"etalase-":foto.tiang!=null?"tiang-"+foto.tiang+"-":"";
      tanda=`${pandang}-${sudut}deg-${$("garageZoom").value}pct-${lokasi}${lapis}${kondisi}`;
    }
    link.download="cakrawala-"+(fajar?"fajar":malam?"malam":senja?"senja":"siang")+"-"+tanda+".png";
    link.href=hasilFoto.toDataURL("image/png");
    link.click();
    teks("photoStatus","Foto "+hasilFoto.width+" × "+hasilFoto.height+" piksel");
  };
  $("busView").onchange=$("busNumber").onchange=()=>gambar();
  $("rideBus").onclick=()=>{
    tutupFoto();
    ikutAngkot=!ikutAngkot;
    $("rideBus").setAttribute("aria-pressed",ikutAngkot);
    if(fase==="siap")siapkan();else gambar();
  };
  $("camera").onclick=()=>{
    tutupFoto();
    if(ikutAngkot){
      ikutAngkot=false;
      $("rideBus").setAttribute("aria-pressed",false);
      if(fase==="siap")siapkan();else gambar();
      return;
    }
    kamera=(kamera+1)%5;
    teks("camera","Kamera · "+namaSudut[kamera]);
    gambar();
  };
  $("rays").onclick=()=>{
    tutupFoto();sinar=!sinar;$("rays").setAttribute("aria-pressed",sinar);gambar();
  };
  const petaKey={KeyA:"left",KeyD:"right",ArrowLeft:"left",ArrowRight:"right",
    KeyW:"gas",ArrowUp:"gas",KeyS:"brake",ArrowDown:"brake",Space:"brake"};
  window.addEventListener("keydown",e=>{
    if(e.code==="Escape"&&!$("panelCepat").hidden){$("tutupCepat").click();return;}
    if(e.code==="Escape"&&!$("bandingGarasi").hidden){$("akhirBanding").click();return;}
    if(foto?.garasi&&e.code==="Escape"){$("garageClose").click();return;}
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.("input,select"))return;
    if(!e.repeat){
      if(e.code==="KeyR")mulai(true);
      if(e.code==="KeyP")$("pause").click();
      if(e.code==="KeyF"&&!$("full").hidden)$("full").click();
      if(e.code==="KeyN")$("night").click();
      if(e.code==="KeyV")$("camera").click();
    }
    if(petaKey[e.code]&&fase==="jalan"&&mode!=="demo"){
      e.preventDefault();masukan.set(e.code,petaKey[e.code]);input();
    }
  });
  window.addEventListener("keyup",e=>{masukan.delete(e.code);input();});
  for(const b of keys){
    b.onpointerdown=e=>{
      e.preventDefault();
      if(fase!=="jalan")return;
      b.setPointerCapture(e.pointerId);masukan.set(e.pointerId,b.dataset.key);input();
    };
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{masukan.delete(e.pointerId);input();};
    b.oncontextmenu=e=>e.preventDefault();
  }
  window.addEventListener("blur",jeda);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){hentikanTurRuko();hentikanUlang();jeda();}});
  window.addEventListener("resize",gambar);
  $("brainFile").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    jeda();
    try{
      if(file.size>65536)throw Error("Ukuran berkas melebihi 64 KB.");
      const data=JSON.parse(await file.text());
      const cek=bacaOtak(data,sim,c.n);
      w=cek.w;teks("brainName","Kopilot pilihanmu");
      teks("verdict","Lolos uji · "+fmt(cek.lap.waktu)+" s");siapkan();
    }catch(err){teks("verdict",err instanceof SyntaxError?"Berkas bukan JSON valid.":err.message);}
    e.target.value="";
  };
  $("restore").onclick=()=>{
    w=c.pemain;teks("brainName","Mobil lab · G149");teks("verdict","");siapkan();
  };
  function ujiSensor(batas){
    ramai=true;mode="demo";$("traffic").setAttribute("aria-pressed",true);
    $("scenario").value=batas?"910049339":"706434862";
    $("avoid").value=batas?"filtered":"noisy";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca=batas?"slowClear":"wet";$(cuaca).setAttribute("aria-pressed",true);siapkan();
  }
  $("goodFilter").onclick=()=>ujiSensor(false);
  $("badFilter").onclick=()=>ujiSensor(true);
  function tampilLatihan(){
    $("brakeGuide").setAttribute("aria-pressed",latihan);
    $("brakeHelp").hidden=!latihan;
    $("brakeReport").hidden=!latihan;
  }
  $("brakeGuide").onclick=()=>{
    latihan=!latihan;tampilLatihan();
    if(fase==="siap"&&!foto)siapkan();else gambar();
  };
  tampilLatihan();
  function latihanSusul(){
    if(jelajah)aturTur(false);
    mode="assist";ramai=true;latihan=false;tampilLatihan();
    $("traffic").setAttribute("aria-pressed",true);
    $("scenario").value="halte";$("avoid").value="plan";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca="wet";$("wet").setAttribute("aria-pressed",true);
    if(render){kamera=4;aturCahaya(true,false);}
    siapkan();
    panel("Latihan menyalip",render?
      "Awasi angkot di halte. Tanda Kiri dan Kanan menunjukkan kendaraan di samping. Tinjau gerakanmu setelah lap.":
      "Ikuti angkot di peta dan tinjau tiga tahap menyalip setelah lap.","Mulai latihan");
    konsol.scrollIntoView({block:"start"});
  }
  $("passPractice").onclick=latihanSusul;
  function lintasHujan(main=false){
    if(jelajah)aturTur(false);
    mode=main===true?"assist":"demo";ramai=true;latihan=false;tampilLatihan();
    $("traffic").setAttribute("aria-pressed",true);
    $("scenario").value="campur";$("avoid").value="plan";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca="wet";$("wet").setAttribute("aria-pressed",true);
    if(render){kamera=1;aturCahaya(true,false);}
    siapkan();
    if(main===true){
      panel("Cakrawala","Ambil alih dengan WASD atau tombol arah. Lepas untuk kembali ke Kopilot.","Mulai balap");
      if(render)$("banner").classList.add("malamKota");
    }else panel("Lintas hujan",render?
      "Ikuti kupe melewati angkot dan sedan. Setelah finis, pilih Foto percikan untuk melihat momen pengereman.":
      "Ikuti perjalanan kupe di peta saat hujan.","Mulai perjalanan");
    konsol.scrollIntoView({block:"start"});
  }
  $("rainRun").onclick=()=>lintasHujan();
  function turKuliner(){
    lintasHujan();
    berburu=true;
    panel("Berburu gerobak","Setelah finis, buka Album kuliner. Potret gerobak pecel lele, es teh dan sate ayam dari rekaman lap.","Mulai tur");
  }
  $("foodRun").disabled=!render;
  $("foodRun").onclick=turKuliner;
  $("rainChallenge").onclick=()=>{
    if(fase!=="akhir"||$("rainChallenge").hidden)return;
    const langkahAI=hasil.langkah;
    const ruas=sektorLap(hasil.frames,sim.keliling);
    const jejak=hasil.frames.map(f=>[f[0],f[1],f[7]]);
    mode="assist";
    siapkan();
    targetHujan={langkah:langkahAI,ruas,jejak};
    $("rainGhost").hidden=false;
    $("rainGhost").setAttribute("aria-pressed",true);
    const target=fmt(langkahAI*c.dt)+" s";
    teks("rainTarget","Target AI · "+target);
    $("rainTarget").hidden=false;
    gambar();
    panel("Tantang waktu AI","Kalahkan "+target+" dengan lap bersih. Ambil alih gas, rem, atau setir. Lepaskan untuk kembali ke Kopilot.","Mulai tantangan");
    konsol.scrollIntoView({block:"start"});
  };
  const warung=location.hash==="#angkringan";
  const pendopo=["#pendopo","#pendopo-malam"].includes(location.hash);
  const garasiFajar=location.hash==="#fajar";
  const garasiMalam=warung||location.hash==="#tiang"||location.hash==="#ruko"||["#garasi-malam","#kabin-malam","#pendopo-malam","#etalase"].includes(location.hash);
  const detailRoda=location.hash==="#roda";
  const detailCat=location.hash==="#metalik";
  $("mulaiMalam").onclick=()=>{
    const target=new URL(location.href);
    target.searchParams.set("cat","giok");
    target.hash="main";
    if(target.search===location.search){
      location.hash="main";
      location.reload();
    }else location.assign(target.href);
  };
  if(location.hash==="#main"){
    if(render){
      konsol.classList.add("panorama");
      $("efekCepat").hidden=false;
      const panelCepat=buka=>{
        $("panelCepat").hidden=!buka;
        $("efekCepat").setAttribute("aria-expanded",buka);
        if(!buka)$("efekCepat").focus({preventScroll:true});
      };
      $("efekCepat").onclick=()=>panelCepat($("panelCepat").hidden);
      $("tutupCepat").onclick=()=>panelCepat(false);
      konsol.addEventListener("pointerdown",e=>{
        if(!$("panelCepat").hidden&&!e.target.closest("#panelCepat,#efekCepat"))panelCepat(false);
      });
      $("dataLap").hidden=false;
      $("dataLap").onclick=()=>{
        const lebar=konsol.classList.toggle("panorama");
        $("dataLap").setAttribute("aria-pressed",!lebar);
        gambar();
      };
    }
    lintasHujan(true);
  }else if(location.hash==="#kuliner"&&render){
    turKuliner();
  }else if(location.hash==="#lintas-hujan"){
    lintasHujan();
  }else if(location.hash==="#jarak"){
    ramai=true;$("traffic").setAttribute("aria-pressed",true);
    $("scenario").value="jarak";
    siapkan();
  }else if(location.hash==="#menyalip"){
    latihanSusul();
  }else if(location.hash==="#angkot"){
    ramai=true;mode="demo";ikutAngkot=!!render;
    $("traffic").setAttribute("aria-pressed",true);
    $("scenario").value="halte";
    aturCahaya(false,false,!!render);
    siapkan();
  }else if(location.hash==="#halte"||location.hash==="#lampu"){
    ramai=true;$("traffic").setAttribute("aria-pressed",true);
    $("scenario").value=location.hash.slice(1);
    senja=!!render;$("sunset").setAttribute("aria-pressed",senja);
    siapkan();
  }else if(location.hash==="#konsisten"){
    ritme=true;
    aturTur(true,true);
    siapkan();
  }else if(location.hash==="#jelajah"||location.hash==="#sehari"){
    aturTur(true,location.hash==="#sehari");
    siapkan();
  }else if(detailCat||detailRoda||garasiFajar||garasiMalam||pendopo||["#cakrawala","#tiga-gaya","#garasi"].includes(location.hash)){
    if(location.hash==="#tiga-gaya")$("scenario").value="campur";
    ramai=true;mode="demo";$("traffic").setAttribute("aria-pressed",true);
    aturCahaya(!!render&&garasiMalam,!!render&&!garasiMalam&&!garasiFajar,!!render&&garasiFajar);
    siapkan();
    if(detailCat||detailRoda||garasiFajar||pendopo||location.hash==="#garasi"||garasiMalam){
      if(garasiFajar)pandangan[0]={sudut:-38,zoom:80};
      if(detailCat)pandangan[0]={sudut:-158,zoom:innerWidth>=1000?150:100};
      if(location.hash==="#tiang")$("garageLamp").setAttribute("aria-pressed",true);
      if(warung)$("garageSpot").setAttribute("aria-pressed",true);
      if(pendopo)$("garageHall").setAttribute("aria-pressed",true);
      if(location.hash==="#ruko")$("shopFocus").value="-4";
      if(location.hash==="#etalase"||location.hash==="#ruko")$("garageShop").setAttribute("aria-pressed",true);
      pilihPandangan(location.hash==="#kabin-malam",detailRoda);
      if(foto&&garasiMalam&&!warung&&location.hash!=="#ruko")$("garageRain").click();
      if(foto)document.querySelector(".console").scrollIntoView({block:"center"});
    }
  }else if(location.hash==="#sensor-grip"||location.hash==="#batas-filter"){
    ujiSensor(location.hash==="#batas-filter");
  }else if(["#dua-keputusan","#dua-pengereman"].includes(location.hash)){
    const basah=location.hash==="#dua-keputusan";
    ramai=true;mode="demo";$("traffic").setAttribute("aria-pressed",true);
    $("scenario").value=basah?"3210900066":"3210900833";$("avoid").value="plan";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca=basah?"wet":"storm";$(cuaca).setAttribute("aria-pressed",true);
    siapkan();
  }else if(location.hash==="#hujan-reda"){
    ramai=true;mode="demo";$("traffic").setAttribute("aria-pressed",true);
    $("scenario").value="118321552";$("avoid").value="trend";
    $(cuaca).setAttribute("aria-pressed",false);
    cuaca="clearing";$(cuaca).setAttribute("aria-pressed",true);siapkan();
  }else if(location.hash==="#lalu-lintas"){
    ramai=true;$("traffic").setAttribute("aria-pressed",true);
    tantangan();
  }else siapkan();
}
if(typeof module!=="undefined")module.exports={fokusLap,kontrol,bacaOtak,interpolasi,dayaCengkeram,proyeksiKaca,sisaTetes,instrumenKabin,sisiKabin,tinjauanSisi,catatanSusul,jejakPedal,panduanRem,catatanRem,remTikungan,posisiTikungan,arahTikungan,bagianTur,nilaiRitme,rangkumSetir,sektorLap,sektorTur,bacaJarak,latihanJarak,fokusJarak};
if(typeof document!=="undefined")arena(window.ARENA);
