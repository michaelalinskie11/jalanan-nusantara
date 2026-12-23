"use strict";

// Dua persegi panjang berorientasi. Empat sumbu pemisah mengikuti kedua bodi.
function bersentuhan(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  if(Math.abs(dx)>5||Math.abs(dz)>5)return false;
  for(const [p,q] of [[a,b],[b,a]]){
    const c=Math.cos(p[2]),s=Math.sin(p[2]);
    const u=Math.abs(Math.cos(q[2]-p[2])),v=Math.abs(Math.sin(q[2]-p[2]));
    if(Math.abs(dx*c+dz*s)>2.2*(1+u)+.94*v ||
       Math.abs(dz*c-dx*s)>.94*(1+u)+2.2*v)return false;
  }
  return true;
}

// Periksa juga perpindahan di antara langkah simulator 0,1 detik.
function kontak(a,b,c,d){
  const n=Math.max(1,Math.ceil((Math.hypot(b[0]-a[0],b[1]-a[1])+
                                Math.hypot(d[0]-c[0],d[1]-c[1]))/.2));
  const antara=(p,q,t)=>[0,1,2].map(i=>p[i]+t*(q[i]-p[i]));
  for(let i=0;i<=n;i++)if(bersentuhan(antara(a,b,i/n),antara(c,d,i/n)))return true;
  return false;
}

// Kandidat terbaik di set validasi tools/turnamen/hasil/arus.json.
const setirTerpilih=[19.630554689126438, 0.4421877653919801, 3.5, 0.4536757353050097, 0.03];
const setirAwal=[12,.95,2.8,.25,.08];

// Angka nol memakai skenario tetap. Skenario lain tetap bisa diputar ulang persis.
function acakArus(seed){
  let n=seed>>>0;
  return ()=>{
    n=(Math.imul(1664525,n)+1013904223)>>>0;
    return n/4294967296;
  };
}

// Profil hanya dipakai pada skenario campuran. Semua tetap mematuhi batas tikungan.
const gayaArus=[
  {nama:"Santai",tempo:.93,jeda:1.45,gas:1.85},
  {nama:"Agresif",tempo:1.12,jeda:.95,gas:3.25},
  {nama:"Hati-hati",tempo:.88,jeda:1.85,gas:1.6}
];
function penyeberangan(c,t){
  return {x:22,z:-c.z,merah:t<11,sisa:Math.max(0,11-t)};
}

function laluLintas(c,offset=0,atur=setirTerpilih,seed=0,campur=false,halte=false,lampu=false,langkah=0){
  function sinyal(f){
    if(!lampu)return null;
    const l=penyeberangan(c,langkah*c.dt);
    if(!l.merah||Math.abs(f[1]-l.z)>c.lebar)return null;
    const jarak=l.x-f[0]-2.2;
    if(jarak<0)return null;
    // Kecepatan sasaran menyisakan satu meter sebelum garis untuk bumper.
    const target=Math.sqrt(10*Math.max(0,jarak-1));
    return {tunggu:jarak<5,batas:(target-f[3])/c.dt};
  }
  const acak=acakArus(seed);
  // Satu lajur melingkar, tikungan berupa seperempat lingkaran bersinggungan.
  const X=c.x-10,Z=c.z-10,r=13.65,busur=Math.PI*r/2;
  const putaran=4*(X+Z+busur),mod=s=>((s%putaran)+putaran)%putaran;
  const ruas=[[2*X,-X,-Z-r],[2*Z,X+r,-Z],[2*X,X,Z+r],[2*Z,-X-r,Z]];
  const tikungan=[],polisi=[];
  let awal=0;
  for(const [panjang] of ruas){
    if(tikungan.length===2)for(const x of c.polisi)polisi.push(awal+X-x);
    awal+=panjang;tikungan.push(awal);awal+=busur;
  }

  function pose(s){
    let d=mod(s);
    const yaw=Math.floor(s/putaran)*Math.PI*2;
    for(let i=0;i<4;i++){
      const [panjang,x,z]=ruas[i],a=i*Math.PI/2,u=Math.cos(a),v=Math.sin(a);
      if(d<panjang)return [x+d*u,z+d*v,yaw+a];
      d-=panjang;
      if(d<=busur||i===3){
        const b=a+d/r;
        return [x+panjang*u+r*(Math.sin(b)-v),z+panjang*v+r*(u-Math.cos(b)),yaw+b];
      }
      d-=busur;
    }
  }

  function proyeksi([x,z]){
    if(Math.abs(x)>X&&Math.abs(z)>Z){
      const i=x>0?(z>0?1:0):(z>0?2:3);
      const a=Math.atan2(z-Math.sign(z)*Z,x-Math.sign(x)*X);
      return tikungan[i]+r*((a+(1-i)*Math.PI/2+2*Math.PI)%(2*Math.PI));
    }
    if(Math.abs(x)-X>Math.abs(z)-Z)return x>0?tikungan[0]+busur+Z+z:tikungan[2]+busur+Z-z;
    return z>0?tikungan[1]+busur+X-x:X+x;
  }

  const awalMobil=c.start-.5+X;
  const agen=[36,97,136,231,342,410,459,563].map((jarak,i)=>{
    const s=awalMobil+jarak+offset+(seed?20*acak()-10:0),jenis=i%3===0?"angkot":"sedan";
    const v=seed?5+2*acak():7;
    const batas=[10,9,14,11,13,9,12,14][i]*(seed?.85+.3*acak():1);
    const gaya=campur?gayaArus[[0,1,2,2,0,1,1,0][i]]:null;
    const a={s,v,jenis,gaya,batas:gaya?batas*gaya.tempo:batas,frames:[[...pose(s),v,0,0]]};
    if(halte&&jenis==="angkot"){
      // Dua halte di x=40 pada sisi selatan dan x=-40 pada sisi utara.
      const pertama=X+40;
      a.tujuan=pertama+Math.ceil((s-pertama)/(putaran/2))*putaran/2;
      a.tunggu=0;
    }
    return a;
  });

  // Saat akan menyusul, batasi setir ke kanan jika laju menyamping mengarah ke lajur umum.
  // Arah positif ke kiri. Kebijakan ini terpisah dari keluaran jaringan saraf.
  function hindari(pemain,usulan){
    if(!atur)return usulan;
    const s=proyeksi(pemain),[x,z,arah]=pose(s);
    const ruang=(pemain[1]-z)*Math.cos(arah)-(pemain[0]-x)*Math.sin(arah);
    const mendekat=pemain[3]*Math.sin(arah-pemain[2]);
    const [jarak,waktu,target,kp,kd]=atur;
    const rawan=agen.some(a=>{
      const d=mod(a.s-s+7)-7;
      return d<jarak+waktu*Math.max(0,pemain[3]-a.v);
    });
    if(!rawan||ruang>4||ruang<0)return usulan;
    const koreksi=(target-ruang)*kp+kd*mendekat;
    return Math.max(usulan,Math.min(.5,Math.max(-.5,koreksi)));
  }

  function maju(pemain,baru,grip){
    const posisi=proyeksi(pemain),[x,z,arah]=pose(posisi);
    const satuLajur=Math.hypot(x-pemain[0],z-pemain[1])<2.7;
    const laju=Math.max(0,pemain[3]*Math.cos(arah-pemain[2]));
    // Keputusan serentak memakai satu snapshot. Kecepatan dibatasi jarak pengereman.
    const aksi=agen.map((a,i)=>{
      const rem=4*grip;
      const depan=agen[(i+1)%agen.length];
      let jarak=mod(depan.s-a.s),target=depan.v,alasan="Jaga jarak";
      if(satuLajur&&mod(posisi-a.s)<jarak){
        jarak=mod(posisi-a.s);target=laju;alasan="Beri jalan";
      }
      const jeda=a.gaya?a.gaya.jeda:1.2;
      let v=Math.max(0,target+(jarak-7-jeda*a.v)*.65);
      if(v>a.batas){v=a.batas;alasan="Melaju";}
      function batasi(d,limit,nama){
        const aman=Math.sqrt(limit*limit+2*rem*Math.max(0,d-2));
        if(aman<v){v=aman;alasan=nama;}
      }
      for(const t of tikungan){
        const d=mod(t-a.s);
        batasi(d>=putaran-busur?0:d,Math.sqrt(5*grip*r),"Tikungan");
      }
      for(const p of polisi)batasi(mod(p-a.s),c.batas-.7,"Polisi tidur");
      if(lampu){
        const l=penyeberangan(c,langkah*c.dt);
        if(l.merah)batasi(mod(X+l.x-2.2-a.s),0,"Lampu merah");
      }
      if(a.tujuan!==undefined){
        const d=a.tujuan-a.s;
        const batas=Math.sqrt(2*rem*Math.max(0,d-.25));
        if(a.tunggu){v=0;alasan="Di halte";}
        else if(batas<=v){v=batas;alasan="Ke halte";}
      }
      return [Math.max(-8*grip,Math.min(a.gaya?a.gaya.gas:2.7,(v-a.v)/c.dt)),alasan];
    });
    let tabrak=null;
    agen.forEach((a,i)=>{
      const [acc,alasan]=aksi[i],lama=a.frames.at(-1);
      a.v=Math.max(0,a.v+acc*c.dt);a.s+=a.v*c.dt;
      let status=alasan;
      if(a.tujuan!==undefined){
        if(a.tunggu===0&&a.tujuan-a.s<=.5&&a.v<1e-6)a.tunggu=Math.round(3/c.dt);
        if(a.tunggu>0){
          status="Di halte";
          if(--a.tunggu===0)a.tujuan+=putaran/2;
        }
      }
      const f=[...pose(a.s),a.v,0,acc,status];
      a.frames.push(f);
      if(Math.hypot(baru[0]-f[0],baru[1]-f[1])<11&&kontak(pemain,baru,lama,f))tabrak=a.jenis;
    });
    langkah++;
    return tabrak;
  }
  function salin(){
    const lain=laluLintas(c,offset,atur,seed,campur,halte,lampu,langkah);
    agen.forEach((a,i)=>{
      lain.agen[i]={...a,frames:[a.frames.at(-1).slice()]};
    });
    return lain;
  }
  return {agen,maju,pose,putaran,proyeksi,hindari,salin,sinyal};
}

// Fungsi yang sama digunakan untuk permainan langsung dan evaluasi tanpa WebGL.
function setirArus(arus,sim,otak,f,grip){
  const [x,z,yaw,v]=f;
  const inp=sim.indra(x,z,yaw,v,sim.posisi(x,z),new Float64Array(10));
  const [usulan,pedal]=sim.otak(otak,inp,new Float64Array(8),[0,0],grip);
  const arah=arus.hindari(f,usulan);
  const lampu=arus.sinyal(f);
  if(lampu){
    const batas=lampu.batas/(lampu.batas<0?10*grip:5);
    return {arah,koreksi:arah!==usulan,pedal:Math.max(-1,Math.min(pedal,batas)),remLampu:batas<pedal};
  }
  return {arah,koreksi:arah!==usulan,pedal};
}

// Uji beberapa pilihan rem dari snapshot yang sama. Hanya baca kondisi saat ini.
// Urutan dari intervensi ringan ke kuat. Hentikan rencana bila pemain mengambil alih.
function pengawas(arus,sim,otak,jagaLintasan=true,tren=false){
  let sisa=0,batas=0,gripLalu,perubahan=0;
  function ramal(f,grip,durasi,rem,horizon,jalur){
    jalur.push(f.slice(0,2));
    const jalan=arus.salin(),mobil=sim.sesi(otak,true,true,f);
    let pose=f;
    for(let i=0;i<horizon;i++){
      const estimasi=tren?Math.min(1,Math.max(.7,grip+i*perubahan)):grip;
      const ai=setirArus(jalan,sim,otak,pose,estimasi);
      const lanjut=mobil.maju(ai.arah,i<durasi?Math.min(rem,ai.pedal):ai.pedal,estimasi,jalan.sinyal(pose)?.tunggu);
      const hasil=mobil.hasil(),baru=hasil.frames.at(-1);
      jalur.push(baru.slice(0,2));
      if(jalan.maju(pose,baru,estimasi))return i+1;
      if(hasil.hits||!lanjut)return hasil.selesai&&!hasil.hits?0:-(i+1);
      pose=baru;
    }
    return 0;
  }
  return function jaga(f,grip,tick,bebas=true){
    // Hanya gunakan selisih dua pengamatan terakhir, tanpa membaca jadwal hujan.
    perubahan=grip-(gripLalu??grip);gripLalu=grip;
    if(!bebas){sisa=0;return {};}
    const ai=setirArus(arus,sim,otak,f,grip);
    if(!sisa&&tick%5===0&&arus.agen.some(a=>{
      const p=a.frames.at(-1);
      return Math.hypot(p[0]-f[0],p[1]-f[1])<45;
    })){
      ai.jalur=[];
      const bahaya=ramal(f,grip,0,0,25,ai.jalur);
      if(bahaya>0||(jagaLintasan&&bahaya<0)){
        // Simpan prediksi awal sebelum jalur diganti oleh rencana pengereman.
        ai.jalurRisiko=ai.jalur;
        ai.titik=ai.jalurRisiko.at(-1);
        ai.bahaya=Math.abs(bahaya);
        ai.lintasan=bahaya<0;
        for(const [n,rem] of [[3,-.25],[4,-.6],[6,-.75],[8,-1],[12,-1]]){
          const rencana=[];
          if(ramal(f,grip,n,rem,38,rencana)===0){
            batas=rem;sisa=n;ai.jalur=rencana.slice(0,26);
            break;
          }
        }
      }
    }
    if(sisa>0){
      ai.rem=ai.pedal>batas;ai.pedal=Math.min(batas,ai.pedal);sisa--;
    }
    return ai;
  };
}

function sensorGrip(id){
  const rng=acakArus(id);
  let lalu;
  return grip=>{
    const nilai=lalu??grip;
    lalu=grip;
    return Math.max(.7,Math.min(1,nilai+.01*(2*rng()-1)));
  };
}

// Estimasi regresi linier dari lima pembacaan terakhir. Evaluasi satu langkah
// setelah pembacaan terakhir untuk mengompensasi latensi sensor satu langkah.
function filterGrip(baca){
  const nilai=[];
  return grip=>{
    nilai.push(baca(grip));
    if(nilai.length>5)nilai.shift();
    const tengah=(nilai.length-1)/2;
    let jumlah=0,atas=0,bawah=0;
    for(let i=0;i<nilai.length;i++){
      const x=i-tengah;
      jumlah+=nilai[i];atas+=x*nilai[i];bawah+=x*x;
    }
    const rata=jumlah/nilai.length;
    if(Math.max(...nilai)-Math.min(...nilai)<=.020000001){
      if(rata<=.71)return .7;
      if(rata>=.99)return 1;
      return rata;
    }
    return Math.max(.7,Math.min(1,rata+(tengah+1)*atas/bawah));
  };
}

if(typeof module!=="undefined")module.exports={sensorGrip,filterGrip,pengawas,laluLintas,bersentuhan,kontak,setirArus,setirAwal,setirTerpilih,acakArus,penyeberangan};
