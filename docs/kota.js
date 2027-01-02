"use strict";

// Jam simulasi ikut berhenti ketika menu dibuka. Ganti kamera tidak mengubah fase.
function pengaturWiper(){
  const periode=1.82;
  let mulai=0,reda=null,parkir=0;
  function ubah(hujan,t){
    if(hujan){
      if(reda!==null&&t>=parkir)mulai=t;
      reda=null;
    }else if(reda===null){
      reda=t;
      parkir=mulai+Math.ceil((t-mulai)/periode-1e-9)*periode;
    }
  }
  function baca(t){
    const diam=reda!==null&&t>=parkir;
    return {fase:diam?0:((t-mulai)/periode)%1,diam,
      kering:reda===null?0:Math.max(0,t-reda),periode};
  }
  return {ubah,baca};
}

// Jalur ini khusus jelajah. Arena AI tetap memakai simulator lap sendiri.
function duniaKota(){
  const timur=[-100,-50,0,50,100],utara=[-60,0,60];
  const tujuan=[
    ["Pasar Timur",100,18],["Pendopo",75,-60],
    ["Halte Utara",-40,60],["Kopi Merdeka",-4,-60],
    ["Simpang Kota",0,0],["Pasar Barat",-100,-22],["Kampung Pisang",-75,-28],["Gang Melati",25,30],
    ["Kedai Melati",20,30],["Gang Lampion",-25,30],["Gang Batik",-25,-28]
  ];
  const {cos,sin,abs,hypot}=Math;
  const batas=(v,min,max)=>Math.max(min,Math.min(max,v));
  const ruasGang=[
    {nama:"Gang Pisang",barat:-100,timur:-50,z:-28},
    {nama:"Gang Melati",barat:0,timur:50,z:30},
    {nama:"Gang Lampion",barat:-50,timur:0,z:30},
    {nama:"Gang Batik",barat:-50,timur:0,z:-28}
  ];
  const lokasiGang=(x,z)=>ruasGang.find(g=>abs(z-g.z)<Math.min(x-g.barat,g.timur-x,4));
  const gang=(x,z)=>!!lokasiGang(x,z);
  const vertikal=["Jl. Melati","Jl. Kenanga","Jl. Pahlawan","Jl. Cendana","Jl. Pasar"];
  const horizontal=["Jl. Merdeka","Jl. Sudirman","Jl. Anggrek"];
  function pinJalan(x,z){
    // Cari titik terdekat pada ruas yang benar-benar bisa dilalui.
    let pin,jarak=Infinity;
    function coba(nama,a,b){
      const d=hypot(a-x,b-z);
      if(d<jarak){jarak=d;pin=[nama,a,b];}
    }
    for(const g of ruasGang)coba(g.nama,batas(x,g.barat,g.timur),g.z);
    utara.forEach((b,i)=>coba(horizontal[i],batas(x,-100,100),b));
    timur.forEach((a,i)=>coba(vertikal[i],a,batas(z,-60,60)));
    return pin;
  }
  // Hitung sekali jalur terpendek antarsimpang, termasuk gang yang bersambung.
  const simpul=timur.flatMap(x=>utara.map(z=>[x,z]));
  for(const g of ruasGang)for(const x of [g.barat,g.timur]){
    if(!simpul.some(([a,b])=>x===a&&g.z===b))simpul.push([x,g.z]);
  }
  function langsung([x,z],[a,b]){
    if(x===a&&timur.includes(x))return abs(b-z);
    if(z===b&&(utara.includes(z)||ruasGang.some(g=>z===g.z&&Math.min(x,a)>=g.barat&&Math.max(x,a)<=g.timur)))return abs(a-x);
    return Infinity;
  }
  const biaya=simpul.map(p=>simpul.map(q=>langsung(p,q)));
  const lewat=simpul.map(()=>simpul.map((_,i)=>i));
  for(let k=0;k<simpul.length;k++)for(let i=0;i<simpul.length;i++)for(let j=0;j<simpul.length;j++){
    const d=biaya[i][k]+biaya[k][j];
    if(d<biaya[i][j]){biaya[i][j]=d;lewat[i][j]=lewat[i][k];}
  }
  function rute(x,z,tujuan){
    const awal=pinJalan(x,z).slice(1),akhir=pinJalan(tujuan[1],tujuan[2]).slice(1);
    let jarak=langsung(awal,akhir),dari=-1,ke=-1;
    if(!Number.isFinite(jarak)){
      const akhirRuas=simpul.map(p=>langsung(p,akhir));
      for(let i=0;i<simpul.length;i++){
        const awalRuas=langsung(awal,simpul[i]);
        if(!Number.isFinite(awalRuas))continue;
        for(let j=0;j<simpul.length;j++){
          const d=awalRuas+biaya[i][j]+akhirRuas[j];
          if(d<jarak){jarak=d;dari=i;ke=j;}
        }
      }
    }
    const titik=[awal];
    function tambah(p){
      const q=titik.at(-1),r=titik.at(-2);
      if(q[0]===p[0]&&q[1]===p[1])return;
      if(r&&Number.isFinite(langsung(r,p)))titik.pop();
      titik.push(p);
    }
    if(dari>=0){
      while(dari!==ke){tambah(simpul[dari]);dari=lewat[dari][ke];}
      tambah(simpul[ke]);
    }
    tambah(akhir);
    return {jarak,titik};
  }
  function diJalan(x,z){
    for(const g of ruasGang)if(x>=g.barat&&x<=g.timur&&abs(z-g.z)<=2.84)return true;
    return abs(x)<=104.9&&abs(z)<=64.9&&
      (abs(x-50*Math.round(x/50))<=4.9||abs(z-60*Math.round(z/60))<=4.9);
  }
  function muat(x,z,a){
    for(const l of [-1.45,0,1.45])if(!diJalan(x+l*cos(a),z+l*sin(a)))return false;
    return true;
  }
  const mobil={},becak={};
  // Dua lajur pendek di dalam gang. Kedua busur berakhir sebelum simpang.
  const radius=2.35,lurus=21,busur=Math.PI*radius,putaran=2*(lurus+busur);
  function posisiBecak(s){
    const balik=s>=lurus+busur;
    const t=balik?s-lurus-busur:s,k=balik?-1:1;
    const belok=Math.max(0,t-lurus)/radius;
    return {x:(balik?-62:-83)+k*(Math.min(lurus,t)+radius*sin(belok)),
      z:-28+k*radius*cos(belok),a:(balik?Math.PI:0)-belok};
  }
  // Selubung kendaraan mengikuti arah badan, termasuk ketika melintang.
  function sela(x,z,a,b){
    let jarak=Infinity;
    for(const u of [-1.36,0,1.36])for(const v of [-.7,0,.57]){
      jarak=Math.min(jarak,hypot(x+u*cos(a)-b.x-v*cos(b.a),z+u*sin(a)-b.z-v*sin(b.a)));
    }
    return jarak;
  }
  function kayuh(dt,m){
    const dekat=abs(m.x-becak.x)<12&&abs(m.z-becak.z)<12;
    const s=becak.s;
    const jarak=dekat?sela(m.x,m.z,m.a,becak):Infinity;
    let target=s%(lurus+busur)>lurus-1.7?1.32:2.65;
    if(dekat){
      for(let i=1;i<=8;i++){
        const p=posisiBecak((s+i*.55)%putaran);
        const d=sela(m.x,m.z,m.a,p);
        if(d<2.1&&d<jarak){target=Math.min(target,(i-1)*.55);break;}
      }
    }
    let v=becak.v+batas(target-becak.v,-3.6*dt,1.25*dt);
    const maju=(s+v*dt)%putaran,p=posisiBecak(maju);
    const sisa=dekat?sela(m.x,m.z,m.a,p):Infinity;
    if(sisa<1.94&&sisa<jarak)v=0;
    if(v>0)Object.assign(becak,p,{s:maju,jarak:becak.jarak+v*dt});
    becak.v=v;
    // Busur selalu ke kanan. Pengayuh memberi tanda sebelum masuk busur,
    // lalu memegang setang lagi, termasuk bila jalurnya terhalang.
    const sisaLurus=lurus-becak.s%(lurus+busur);
    const tanda=sisaLurus<5.8&&sisaLurus>1.25&&v>.35?1:0;
    becak.isyarat+=batas(tanda-becak.isyarat,-dt*3.4,dt*2.6);
  }
  let tahan=0;
  function awal(){
    Object.assign(becak,posisiBecak(5),{s:5,v:0,jarak:0,isyarat:0});
    Object.assign(mobil,{x:-75,z:-57.5,a:0,v:0,setir:0,gas:0,jarak:0});
    tahan=0;
  }
  awal();
  // Busur di ujung ruas menghubungkan lajur tanpa perubahan arah mendadak.
  function lintasan(t,n){
    const {d,cx,cz}=n;
    const a=(cx?25:100)-d,b=(cx?30:60)-d,r=6,u=2*(a-r),v=2*(b-r),q=r*Math.PI/2;
    const posisi=(x,z,k)=>d>0?[x+cx,z+cz,k]:[cx-x,z+cz,Math.PI-k];
    t%=2*(u+v)+4*q;
    for(let i=0;i<4;i++){
      const k=i*Math.PI/2,l=i%2?v:u;
      const x=[-a+r,a,a-r,-a][i],z=[-b,-b+r,b,b-r][i];
      if(t<l)return posisi(x+t*cos(k),z+t*sin(k),k);
      t-=l;
      if(t<q){
        const h=k+t/r;
        return posisi(x+l*cos(k)+r*(sin(h)-sin(k)),z+l*sin(k)+r*(cos(k)-cos(h)),h);
      }
      t-=q;
    }
    return posisi(-a+r,-b,0);
  }
  const arus=[52,204,365,531,120,422,65,144].map((t,i)=>{
    const n={t,d:i===4||i===5?-2.5:2.5,cx:i===6?-25:i===7?25:0,cz:i===6?30:i===7?-30:0};
    return {...n,f:[...lintasan(t,n),0,0,0,0],jenis:i%2?"sedan":"angkot"};
  });
  function langkah(dt,input){
    const m=mobil;
    kayuh(dt,m);
    for(const n of arus){
      const f=n.f,dx=m.x-f[0],dz=m.z-f[1];
      const maju=dx*cos(f[2])+dz*sin(f[2]),sisi=abs(dz*cos(f[2])-dx*sin(f[2]));
      let target=n.cx?5:n.d>0?7:9;
      if(maju>0&&sisi<2.7)target=Math.min(target,Math.max(0,(maju-5)*1.5));
      for(const lain of arus)if(n!==lain){
        if(n.cx===lain.cx&&n.d===lain.d){
          const panjang=4*(160-2*n.d-12)+12*Math.PI;
          const depan=((lain.t-n.t)%panjang+panjang)%panjang;
          target=Math.min(target,Math.max(0,depan-6.4));
          continue;
        }
        const x=lain.f[0]-f[0],z=lain.f[1]-f[1];
        const depan=x*cos(f[2])+z*sin(f[2]);
        if(depan>0&&abs(z*cos(f[2])-x*sin(f[2]))<3)
          target=Math.min(target,Math.max(0,hypot(x,z)-6));
        // Beri ruang sebelum kendaraan dari cabang selesai berbelok.
        if(n.cx===0&&lain.cx!==0&&depan>0&&depan<16){
          const q=lintasan(lain.t+lain.f[3],lain);
          const jarak=(q[0]-f[0])*cos(f[2])+(q[1]-f[1])*sin(f[2]);
          if(abs((q[1]-f[1])*cos(f[2])-(q[0]-f[0])*sin(f[2]))<2.6)
            target=Math.min(target,Math.max(0,jarak-6.5));
        }
      }
      const v=f[3]+batas(target-f[3],-10*dt,3*dt);
      const p=lintasan(n.t+v*dt,n);
      const stop=hypot(p[0]-m.x,p[1]-m.z)<4.5&&hypot(dx,dz)>hypot(p[0]-m.x,p[1]-m.z);
      if(!stop)n.t+=v*dt;
      n.f=[...(stop?lintasan(n.t,n):p),stop?0:v,0,stop||v<f[3]?-1:0,0];
    }
    const s=Number(!!input.left)-Number(!!input.right);
    m.setir+=batas(s*.524/(1+.004*m.v*m.v)-m.setir,-dt*2.3,dt*2.3);
    tahan=input.back&&!input.forward&&m.v<=.01?tahan+dt:0;
    const target=input.brake?0:input.forward?33.33:input.back&&tahan>.32?-6:0;
    const rem=input.brake||input.back&&m.v>0||input.forward&&m.v<0;
    const a=rem?10:target===0?1.6:target>0?5:3.2;
    m.v+=batas(target-m.v,-a*dt,a*dt);
    m.gas=rem?-1:target!==0?1:0;
    const ds=m.v*dt,angle=m.a+ds*Math.tan(m.setir)/2.7;
    const x=m.x+cos(angle)*ds,z=m.z+sin(angle)*ds;
    const dekat=arus.some(({f})=>{
      const dx=x-f[0],dz=z-f[1];
      return abs(dx*cos(f[2])+dz*sin(f[2]))<4.5&&abs(dx*sin(f[2])-dz*cos(f[2]))<2.1&&
        hypot(dx,dz)<hypot(m.x-f[0],m.z-f[1]);
    });
    if(abs(x-becak.x)<6&&abs(z-becak.z)<6){
      const d=sela(x,z,angle,becak);
      if(d<1.94&&d<sela(m.x,m.z,m.a,becak)){
        m.v=0;m.gas=-1;
        return "Beri jalan untuk becak";
      }
    }
    if(!muat(x,z,angle)||dekat){
      m.v=0;m.gas=-1;
      return dekat?"Kendaraan di dekatmu":"Tepi jalan";
    }
    m.x=x;m.z=z;m.a=angle;m.jarak+=ds;
    return "";
  }
  function rekam(){
    const {x,z,a,jarak}=mobil;
    return {x,z,a,jarak,arus:arus.map(n=>n.t),becak:becak.s};
  }
  function lanjutkan(p){
    if(!p||!Array.isArray(p.arus)||p.arus.length!==arus.length||
       ![p.x,p.z,p.a,p.jarak,p.becak,...p.arus].every(v=>Number.isFinite(v)&&abs(v)<1e9)||
       p.becak<0||p.becak>=putaran||p.arus.some(t=>t<0)||!muat(p.x,p.z,p.a))return false;
    awal();
    Object.assign(mobil,{x:p.x,z:p.z,a:p.a,jarak:p.jarak});
    Object.assign(becak,posisiBecak(p.becak),{s:p.becak});
    arus.forEach((n,i)=>{
      n.t=p.arus[i];
      n.f=[...lintasan(n.t,n),0,0,0,0];
    });
    return true;
  }
  return {timur,utara,tujuan,mobil,arus,becak,langkah,awal,muat,rute,gang,ruasGang,lokasiGang,pinJalan,rekam,lanjutkan};
}

function jelajahKota(){
  const $=id=>document.getElementById(id),c=$("world"),d=duniaKota(),m=d.mobil;
  const tombol=new Set(),jari=new Map();
  const namaEfek={otomatis:"Kualitas otomatis",rinciKota:"Detail kota",pbr:"Material",bloom:"Pijar",volume:"Sorot udara",
    pantul:"Pantulan",sebar:"Sebaran cahaya",hujan:"Garis hujan",kaca:"Air kaca & wiper",suasana:"Cahaya kabin",tetes:"Tetes aspal",ciprat:"Percikan ban",
    drainase:"Aliran selokan",film:"Warna film",bayangLampu:"Bayangan lampu",kontak:"Bayangan kontak",oklusi:"Oklusi",dinamis:"Kamera dinamis"};
  let panel=null,tujuan=null,waktu=0,langit=0,basah=true,kamera=1,putus=false,render;
  const wiper=pengaturWiper();
  let titipan=false;
  const kampung=d.tujuan.find(t=>t[0]==="Kampung Pisang");
  const kedai=d.tujuan.find(t=>t[0]==="Kedai Melati");
  const diKedai=()=>Math.abs(m.x-kedai[1])<3.8&&Math.abs(m.z-kedai[2])<3;
  let pesanan=null,bawaan=null;
  let jedaKedai=0;
  const siap=()=>pesanan&&waktu>=pesanan.selesai;
  for(const b of $("kopi").querySelectorAll("[data-minum]")){
    b.onclick=()=>{
      if(panel!=="kopi"||pesanan||!diKedai())return;
      pesanan={nama:b.dataset.minum,selesai:waktu+4};
      buka(null);pesan(pesanan.nama+" sedang diseduh.",4);
    };
  }
  $("batalKopi").onclick=()=>buka(null);
  const diLos=()=>Math.abs(m.x+100)<5&&Math.abs(m.z+19)<5;
  const diRumah=()=>Math.abs(m.x+75)<5&&Math.abs(m.z+28)<3;
  function aksi(){
    if(panel||Math.abs(m.v)>.25)return "";
    if(diKedai()){
      if(waktu<jedaKedai)return "";
      if(!pesanan)return "Pesan di Kedai Melati · E";
      return siap()?"Ambil "+pesanan.nama.toLowerCase()+" · E":"";
    }
    if(titipan)return !singgah&&diRumah()?"Serahkan buah · E":"";
    return diLos()&&!tujuan?"Antar buah ke Kampung Pisang · E":"";
  }
  $("antar").onclick=()=>{
    if(!aksi())return;
    if(diKedai()){
      if(!pesanan)buka("kopi");
      else{
        pesan(pesanan.nama+" sudah diambil. Selamat menikmati!",4);
        bawaan={nama:pesanan.nama,diambil:waktu};
        pesanan=null;
        jedaKedai=waktu+2;
      }
      $("antar").hidden=true;
      return;
    }
    singgah=null;
    titipan=!titipan;
    tujuan=titipan?kampung:null;
    pesan(titipan?"Buah sudah diambil. Berhenti di depan rumah dekat becak.":"Terima kasih! Titipan buah sudah sampai.",5);
    $("antar").hidden=true;
  };
  let bingkai=0,ukur=0,lalu=0,pesanHabis=5,gerak=false;
  const kondisi=["Malam","Fajar","Siang","Senja"];
  function pesan(teks,durasi=3){$("info").textContent=teks;pesanHabis=waktu+durasi;}
  function kosong(){tombol.clear();jari.clear();for(const b of document.querySelectorAll("[data-key]"))b.classList.remove("aktif");}
  let pratinjau=null,singgah=null;
  const slot="jn.jelajah.1";
  const minuman=[...$("kopi").querySelectorAll("[data-minum]")].map(b=>b.dataset.minum);
  function bacaSlot(){
    const data=JSON.parse(localStorage.getItem(slot));
    if(!data)return null;
    const pin=t=>{
      if(t===null)return null;
      if(!Array.isArray(t)||!Number.isFinite(t[1])||!Number.isFinite(t[2]))throw Error();
      const jalan=d.pinJalan(t[1],t[2]);
      if(jalan[1]!==t[1]||jalan[2]!==t[2])throw Error();
      return d.tujuan.find(a=>a[0]===t[0]&&a[1]===t[1]&&a[2]===t[2])||jalan;
    };
    data.tujuan=pin(data.tujuan);
    data.singgah=pin(data.singgah);
    if(![0,1,2,3].includes(data.langit)||![0,1,4].includes(data.kamera)||
       typeof data.basah!=="boolean"||typeof data.titipan!=="boolean"||
       (data.titipan&&data.tujuan!==kampung)||(data.singgah&&!data.tujuan)||
       ![null,...minuman].includes(data.kopi)||![null,...minuman].includes(data.seduh)||
       !Number.isFinite(data.sisa)||data.sisa<0||data.sisa>4||
       !Number.isFinite(data.tanggal)||!data.dunia)throw Error();
    return data;
  }
  function ringkas(){
    try{
      const p=bacaSlot();
      $("muat").disabled=!p;
      if(p)$("catatan").textContent=new Date(p.tanggal).toLocaleString("id-ID")+" · "+
        d.pinJalan(p.dunia.x,p.dunia.z)[0]+" · "+(p.tujuan?"Ke "+p.tujuan[0]:"Jelajah bebas");
    }catch{
      $("muat").disabled=true;
      $("catatan").textContent="Simpanan tidak bisa dibaca di browser ini.";
    }
  }
  ringkas();
  $("simpan").onclick=()=>{
    try{
      localStorage.setItem(slot,JSON.stringify({tanggal:Date.now(),dunia:d.rekam(),tujuan,singgah,
        titipan,langit,basah,kamera,kopi:bawaan?.nama??null,seduh:pesanan?.nama??null,
        sisa:pesanan?Math.min(4,Math.max(0,pesanan.selesai-waktu)):0}));
      ringkas();
    }catch{$("catatan").textContent="Gagal menyimpan. Periksa izin penyimpanan browser.";}
  };
  $("muat").onclick=()=>{
    try{
      const p=bacaSlot();
      if(!p||!d.lanjutkan(p.dunia))throw Error();
      tutupOrbit();
      ({tujuan,singgah,titipan,langit,basah,kamera}=p);
      bawaan=p.kopi?{nama:p.kopi,diambil:waktu}:null;
      pesanan=p.seduh?{nama:p.seduh,selesai:waktu+p.sisa}:null;
      jedaKedai=0;
      wiper.ubah(basah,waktu);
      $("kamera").textContent=kamera===4?"Kabin":kamera===1?"Kejar":"Drone";
      $("waktu").textContent="Waktu · "+kondisi[langit];
      $("hujan").setAttribute("aria-pressed",basah);
      $("hujan").textContent="Hujan · "+(basah?"Nyala":"Mati");
      buka(null);pesan("Perjalanan dimuat · Mobil berhenti");
    }catch{$("catatan").textContent="Perjalanan tidak bisa dimuat. Periksa simpanan.";}
  };
  function buka(id){
    kosong();panel=id;
    $("antar").hidden=true;
    $("opsi").hidden=id!=="opsi";$("atlas").hidden=id!=="atlas";$("kopi").hidden=id!=="kopi";
    $("menu").setAttribute("aria-expanded",id==="opsi");
    pratinjau=null;
    if(id==="atlas"){
      $("kePin").hidden=$("singgah").hidden=true;
      $("lewati").hidden=!singgah;
      $("jarakPin").textContent=singgah?"Singgah di "+singgah[0]+" lalu ke "+tujuan[0]:"Ketuk jalan untuk melihat rute, atau pilih nomor tujuan.";
      peta($("besar"));
    }
    if(id)$(id).querySelector("button:not([hidden])").focus({preventScroll:true});
    lalu=0;
  }
  let orbit=null,seret=null;
  function tutupOrbit(){
    orbit=null;seret=null;
  }
  c.onpointerdown=e=>{
    if(panel||kamera!==1||Math.abs(m.v)>.1||e.button!==0||seret)return;
    c.setPointerCapture(e.pointerId);
    seret={id:e.pointerId,x:e.clientX,awal:orbit??0};
  };
  c.onpointermove=e=>{
    if(seret?.id!==e.pointerId)return;
    orbit=seret.awal+(e.clientX-seret.x)*Math.PI*2/c.clientWidth;
  };
  c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>{
    if(seret?.id===e.pointerId)seret=null;
  };
  c.ondblclick=tutupOrbit;
  function gambar(){
    if(!render||putus)return;
    d.minuman=siap()?pesanan.nama:null;
    d.sajian=pesanan&&pesanan.selesai-waktu<=1.6?
      {nama:pesanan.nama,t:waktu-pesanan.selesai+1.6}:null;
    const aktif=singgah||tujuan;
    const panelKota=kamera===4?{
      x:m.x,z:m.z,yaw:m.a,peta:$("mini"),jalan:$("jalan").textContent,
      tujuan:aktif?.[0],sisa:aktif?Math.round(d.rute(m.x,m.z,aktif).jarak):null,
      gigi:m.v<0?"R":m.v>0?"D":"N",laju:Math.round(Math.abs(m.v)*3.6),
      detik:Math.floor(waktu*8),wiper:wiper.baca(waktu),bawaan
    }:null;
    let foto=null;
    if(orbit!==null){
      const gang=d.lokasiGang(m.x,m.z),s=Math.sin(m.a+orbit);
      const ruang=gang?3.85+Math.sign(s)*(m.z-gang.z):6;
      const jarak=Math.max(2.65,Math.min(5.4,ruang/Math.max(.01,Math.abs(s))));
      const zoom=Math.min(1.25*jarak/5.4,.69*c.clientWidth/c.clientHeight*jarak/5.4);
      foto={sudut:orbit,jarak,zoom};
    }
    render([m.x,m.z,m.a,m.v,m.setir,m.gas,m.jarak],
      d.arus.map(({f,jenis},i)=>[i+1,f,jenis]),kamera,[],null,orbit??0,langit===0,basah?.9:0,null,langit===3,foto,waktu,panelKota,null,langit===1);
  }
  for(const [id,label] of Object.entries(namaEfek)){
    const b=document.createElement("button");
    const ubah=aktif=>{
      c.dataset[id]=aktif?"ya":"tidak";
      b.setAttribute("aria-pressed",aktif);
      b.textContent=label+(aktif?" ✓":"");
      if(id==="otomatis"&&!aktif)c.dataset.hemat=c.dataset.irit="tidak";
    };
    ubah(id!=="dinamis"||!matchMedia("(prefers-reduced-motion: reduce)").matches);
    b.onclick=()=>{ubah(c.dataset[id]!=="ya");gambar();};
    $("efek").append(b);
  }
  const u=x=>120+x,v=z=>78-z;
  // Pisahkan nomor 8 dan 9 tanpa menggeser titik akhir rute.
  function penanda(t){
    if(t===kedai)return [t[1]-9,t[2]-13];
    if(t[0]==="Gang Melati")return [t[1]+8,t[2]+13];
    return [t[1],t[2]];
  }
  function peta(canvas){
    const ctx=canvas.getContext("2d"),besar=canvas===$("besar"),r=canvas.width/240;
    const sasaran=besar&&pratinjau?pratinjau:singgah||tujuan;
    ctx.setTransform(r,0,0,r,0,0);
    ctx.clearRect(0,0,240,156);
    ctx.strokeStyle="#547186";ctx.lineWidth=7;ctx.lineCap="round";
    function garis(x,z,x2,z2){
      ctx.beginPath();ctx.moveTo(u(x),v(z));ctx.lineTo(u(x2),v(z2));ctx.stroke();
    }
    for(const x of d.timur)garis(x,-60,x,60);
    for(const z of d.utara)garis(-100,z,100,z);
    ctx.lineWidth=4;for(const g of d.ruasGang)garis(g.barat,g.z,g.timur,g.z);
    if(singgah&&sasaran===singgah){
      const {titik}=d.rute(singgah[1],singgah[2],tujuan);
      ctx.save();ctx.strokeStyle="#ffcb78";ctx.setLineDash([4,4]);
      for(let i=1;i<titik.length;i++)garis(...titik[i-1],...titik[i]);
      ctx.restore();
    }
    if(sasaran){
      const {titik}=d.rute(m.x,m.z,sasaran);
      ctx.strokeStyle="#88ffdc";ctx.lineWidth=4;
      for(let i=1;i<titik.length;i++)garis(...titik[i-1],...titik[i]);
    }
    function titik(x,z,r,k){
      ctx.fillStyle=k;ctx.beginPath();ctx.arc(u(x),v(z),r,0,2*Math.PI);ctx.fill();
    }
    for(const {f} of d.arus)titik(f[0],f[1],2.5,"#fec181");
    titik(d.becak.x,d.becak.z,2.3,"#b9ef7e");
    for(const [i,t] of d.tujuan.entries()){
      if(!besar&&t!==tujuan)continue;
      const [a,b]=besar?penanda(t):[t[1],t[2]];
      if(a!==t[1]){
        ctx.strokeStyle="#ffc788";ctx.lineWidth=1.4;garis(t[1],t[2],a,b);
        titik(t[1],t[2],2,"#ffc788");
      }
      titik(a,b,besar?7:6,t===sasaran?"#ff9f55":t===kedai?"#ffdaaa":"#eff5ff");
      if(besar){
        ctx.fillStyle="#0b1725";ctx.font="bold 10px Arial";ctx.textAlign="center";
        ctx.fillText(i+1,u(a),v(b)+3.5);
      }
    }
    if(singgah&&sasaran===singgah&&!d.tujuan.includes(tujuan))titik(tujuan[1],tujuan[2],5,"#ffcb78");
    if(sasaran&&!d.tujuan.includes(sasaran)){
      const [,a,b]=sasaran;
      titik(a,b,6.5,"#07131f");titik(a,b,5,"#ffae64");titik(a,b,2,"#07131f");
    }
    ctx.save();ctx.translate(u(m.x),v(m.z));ctx.rotate(-m.a);
    ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-7,-6);ctx.lineTo(-4,0);ctx.lineTo(-7,6);ctx.closePath();
    ctx.strokeStyle="#07131f";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#72ffdb";ctx.fill();ctx.restore();
  }
  function pilih(t){
    singgah=null;
    if(titipan&&t!==kampung){
      titipan=false;tujuan=t;buka(null);pesan("Titipan dibatalkan. Buah kembali ke pasar.");return;
    }
    tujuan=t;buka(null);pesan(t?"Tujuan · "+t[0]:"Jelajah bebas");
  }
  for(const [i,t] of d.tujuan.entries()){
    const b=document.createElement("button");b.textContent=(i+1)+" · "+t[0];
    b.onclick=()=>pilih(t);$("tempat").append(b);
  }
  $("besar").onclick=e=>{
    const r=$("besar").getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width*240,z=(e.clientY-r.top)/r.height*156;
    const t=d.tujuan.find(t=>{
      const [a,b]=penanda(t);
      return Math.hypot(x-u(a),z-v(b))<10;
    });
    if(t&&!e.shiftKey){pilih(t);return;}
    pratinjau=d.pinJalan(Math.round(x-120),Math.round(78-z));
    const jarak=Math.round(d.rute(m.x,m.z,pratinjau).jarak);
    $("jarakPin").textContent=pratinjau[0]+" · "+jarak+" m"+(titipan?" · Ganti membatalkan titipan.":"");
    $("lewati").hidden=true;
    $("singgah").hidden=!tujuan||Math.hypot(tujuan[1]-pratinjau[1],tujuan[2]-pratinjau[2])<7;
    $("kePin").textContent=tujuan?"Ganti":"Mulai rute";
    $("kePin").hidden=false;
    peta($("besar"));
  };
  $("lewati").onclick=()=>{singgah=null;buka(null);};
  $("singgah").onclick=()=>{
    if(!tujuan||!pratinjau)return;
    singgah=pratinjau;buka(null);pesan("Singgah di "+singgah[0]+" lalu ke "+tujuan[0]);
  };
  $("kePin").onclick=()=>{if(pratinjau)pilih(pratinjau);};
  $("hapus").onclick=()=>pilih(null);
  $("peta").onclick=()=>buka("atlas");$("menu").onclick=()=>buka(panel?null:"opsi");
  $("lanjut").onclick=$("kembali").onclick=()=>buka(null);
  $("kamera").onclick=()=>{
    tutupOrbit();
    kamera=kamera===1?4:kamera===4?0:1;
    $("kamera").textContent=kamera===4?"Kabin":kamera===1?"Kejar":"Drone";
    gambar();
  };
  $("waktu").onclick=()=>{langit=(langit+1)%4;$("waktu").textContent="Waktu · "+kondisi[langit];gambar();};
  $("hujan").onclick=()=>{
    basah=!basah;wiper.ubah(basah,waktu);$("hujan").setAttribute("aria-pressed",basah);
    $("hujan").textContent="Hujan · "+(basah?"Nyala":"Mati");gambar();
  };
  $("pulih").onclick=()=>{tutupOrbit();d.awal();titipan=false;singgah=null;tujuan=null;pesanan=null;bawaan=null;jedaKedai=0;buka(null);pesan("Kembali ke Jl. Merdeka");};
  const kemudi=["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"];
  addEventListener("keydown",e=>{
    if(e.code==="Escape"&&!panel&&orbit!==null){tutupOrbit();return;}
    if(e.code==="Escape"){buka(panel?null:"opsi");return;}
    if(e.code==="KeyM"&&!e.repeat){buka(panel==="atlas"?null:"atlas");return;}
    if(panel||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==="KeyE"&&!e.repeat)$("antar").click();
    if(e.code==="KeyV"&&!e.repeat)$("kamera").click();
    if(kemudi.includes(e.code)){e.preventDefault();tombol.add(e.code);}
  });
  addEventListener("keyup",e=>tombol.delete(e.code));
  for(const b of document.querySelectorAll("[data-key]")){
    b.onpointerdown=e=>{
      if(panel)return;
      b.setPointerCapture(e.pointerId);jari.set(e.pointerId,b.dataset.key);b.classList.add("aktif");
    };
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
      jari.delete(e.pointerId);
      if(![...jari.values()].includes(b.dataset.key))b.classList.remove("aktif");
    };
  }
  addEventListener("blur",()=>{kosong();if(gerak&&!panel)buka("opsi");});
  addEventListener("resize",gambar);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&!panel)buka("opsi");});
  function frame(now){
    requestAnimationFrame(frame);
    if(panel||putus||document.hidden){lalu=0;return;}
    const selang=lalu?(now-lalu)/1000:0; lalu=now;
    const dt=Math.min(.1,selang);
    const keys=new Set([...tombol,...jari.values()]);
    const input={left:keys.has("KeyA")||keys.has("ArrowLeft"),right:keys.has("KeyD")||keys.has("ArrowRight"),
      forward:keys.has("KeyW")||keys.has("ArrowUp"),back:keys.has("KeyS")||keys.has("ArrowDown"),brake:keys.has("Space")};
    waktu+=dt;
    if(input.forward||input.back||Math.abs(m.v)>.1)tutupOrbit();
    if(!gerak&&keys.size){gerak=true;pesan("");}
    const n=Math.ceil(dt*90);
    for(let k=0;k<n;k++){
      const hasil=d.langkah(dt/n,input);
      if(hasil&&(input.forward||input.back))pesan(hasil+" · Ubah arah atau mundur",1);
    }
    if(waktu>pesanHabis&&$("info").textContent)$("info").textContent="";
    const jalan=d.pinJalan(m.x,m.z)[0];
    if($("jalan").textContent!==jalan)$("jalan").textContent=jalan;
    $("angka").textContent=Math.round(Math.abs(m.v)*3.6);
    $("gigi").textContent=m.v<0?"R":m.v>0?"D":"N";
    if(tujuan){
      if(singgah&&Math.hypot(m.x-singgah[1],m.z-singgah[2])<5){
        singgah=null;pesan("Titik singgah tercapai \u00b7 Lanjut ke "+tujuan[0]);
      }
      const aktif=singgah||tujuan;
      const {jarak,titik}=d.rute(m.x,m.z,aktif);
      let petunjuk="";
      if(titik.length>1){
        const [a,b,c]=titik,dx=b[0]-a[0],dz=b[1]-a[1];
        if(dx*Math.cos(m.a)+dz*Math.sin(m.a)<-.6*Math.hypot(dx,dz))petunjuk="↶ ";
        else if(c){
          const belok=dx*(c[1]-b[1])-dz*(c[0]-b[0]);
          if(belok)petunjuk=belok>0?"↰ ":"↱ ";
        }
      }
      $("arah").textContent=petunjuk+(singgah?"Singgah \u00b7 ":"")+aktif[0]+" · "+Math.round(jarak)+" m";
      if(!singgah&&!titipan&&(tujuan===kedai?diKedai():Math.hypot(m.x-tujuan[1],m.z-tujuan[2])<7)){pesan("Tiba di "+tujuan[0]);tujuan=null;}
    }else $("arah").textContent="Peta kota ↗";
    if(siap()&&!pesanan.diberiTahu){
      pesanan.diberiTahu=true;
      pesan(pesanan.nama+" siap di Kedai Melati.",4);
    }
    const tawaran=aksi();
    $("antar").classList.toggle("minuman",diKedai());
    if($("antar").textContent!==tawaran)$("antar").textContent=tawaran;
    $("antar").hidden=!tawaran;
    peta($("mini"));gambar();
    if(selang>0){ukur+=selang;bingkai++;}
    if(ukur>=2){
      const fps=bingkai/ukur;
      $("fps").textContent=Math.round(fps)+" FPS";
      if(c.dataset.otomatis==="ya"){
        if(fps<24&&c.dataset.hemat==="ya")c.dataset.irit="ya";
        else if(fps<34)c.dataset.hemat="ya";
        else if(fps>50){
          if(c.dataset.irit==="ya")c.dataset.irit="tidak";
          else c.dataset.hemat="tidak";
        }
      }
      ukur=bingkai=0;
    }
  }
  try{
    const kuning=new URLSearchParams(location.search).get("cat")==="kuning";
    if(kuning)c.dataset.cat="#c6da36";
    render=buatSirkuit(c,{...ARENA,kotaBebas:d,polisi:[]},()=>{putus=true;kosong();});
    c.addEventListener("webglcontextrestored",()=>{putus=false;lalu=0;gambar();});
    pesan(matchMedia("(pointer:coarse)").matches?"Tahan Gas untuk mulai menjelajah":"WASD atau panah untuk jalan · M untuk peta",7);
    if(location.hash==="#m4"){
      Object.assign(m,{x:-25,z:-28,a:0});
      orbit=kuning?2.53:.73;langit=2;basah=false;wiper.ubah(false,waktu);
      $("waktu").textContent="Waktu · "+kondisi[langit];
      $("hujan").setAttribute("aria-pressed","false");$("hujan").textContent="Hujan · Mati";
      pesan("Geser layar untuk melihat M4 · Gas untuk berkendara",7);
    }else if(location.hash==="#kabin"||location.hash==="#kedai"){
      const depanKedai=location.hash==="#kedai";
      Object.assign(m,depanKedai?{x:20.43,z:28.7,a:-Math.PI/2}:{x:10,z:30,a:0});
      kamera=4;$("kamera").textContent="Kabin";
      pesan(depanKedai?"Kedai Melati · Gang Melati":"Gang Melati · Tekan V untuk ganti kamera");
    }else if(location.hash==="#kampung"){
      Object.assign(m,{x:-87,z:-28,a:0});
      pesan("Kampung Pisang · Jl. Kenanga di ujung gang");
    }else if(location.hash==="#batik"){
      Object.assign(m,{x:-9,z:-28,a:Math.PI});
      pesan("Gang Batik · Lurus ke Kampung Pisang");
    }else if(location.hash==="#lampion"){
      Object.assign(m,{x:-41,z:30,a:0});
      pesan("Gang Lampion - lurus ke Kedai Melati");
    }else if(location.hash==="#melati"){
      Object.assign(m,{x:10,z:30,a:0});
      pesan("Gang Melati · Jl. Cendana di ujung gang");
    }else if(location.hash==="#titipan"){
      Object.assign(m,{x:-97.5,z:-19,a:-Math.PI/2});
      pesan("Pasar Barat · Pedagang buah punya titipan");
    }
    requestAnimationFrame(frame);
  }catch(e){$("fallback").hidden=false;pesan("");console.error(e);}
}
if(typeof module!=="undefined")module.exports={duniaKota,pengaturWiper};
if(typeof document!=="undefined")jelajahKota();
