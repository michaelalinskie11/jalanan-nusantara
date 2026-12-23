"use strict";

// Pasangan tools/evolusi/evolusi.py. +X ke timur, +Z ke utara, setir positif ke kiri.
function mesinEvolusi(c,putaran=1) {
  const {abs,cos,sin,min,max,hypot,tan,tanh}=Math;
  const {x:a,z:b,dt}=c, keliling=4*(a+b), garis=c.start+a;
  const target=keliling*putaran,batasWaktu=c.tMax*putaran;
  const polisiS=c.polisi.map(x=>2*a+2*b+a-x-garis);
  const klip=(v,bawah,atas)=>max(bawah,min(atas,v));
  const aspal=(x,z,margin=0)=>abs(max(abs(x)-a,abs(z)-b))<=c.lebar-margin;

  // Pilih ruas terdekat dengan urutan pemutus seri yang sama seperti track_s.
  function posisi(x,z) {
    const u=klip(x,-a,a),v=klip(z,-b,b);
    let d=hypot(x-u,z+b),s=u+a;
    const timur=hypot(x-a,z-v),utara=hypot(x-u,z-b),barat=hypot(x+a,z-v);
    if(timur<d){d=timur;s=2*a+v+b;}
    if(utara<d){d=utara;s=2*a+2*b+a-u;}
    if(barat<d)s=4*a+2*b+b-v;
    return (s-garis+keliling)%keliling;
  }

  // Pemeriksaan tambahan, tidak mengubah fitness yang digunakan eksperimen asli.
  function lintasRumput(x,z,x1,z1,interval=null) {
    const l=a-c.lebar+c.margin, h=b-c.lebar+c.margin;
    if(min(abs(x),abs(x1))>=l && x*x1>0) return false;
    if(min(abs(z),abs(z1))>=h && z*z1>0) return false;
    let lo=0, hi=1;
    for (const [p,q,r] of [[x,x1,l],[z,z1,h]]){
      if(p===q){if(abs(p)>=r)return false;continue;}
      const m=(-r-p)/(q-p),n=(r-p)/(q-p);
      lo=max(lo,min(m,n));hi=min(hi,max(m,n));
    }
    if(lo<hi && interval)interval.push(lo,hi);
    return lo<hi;
  }

  function indra(x,z,arah,v,s,inp) {
    for(let i=0;i<7;i++) {
      const angle=arah+c.sudut[i],dx=cos(angle),dz=sin(angle);
      let d=1;
      while(d<=40 && aspal(x+dx*d,z+dz*d)) d++;
      inp[i]=(d-1)/40;
    }
    inp[7]=v/c.vmax;
    inp[8]=Math.min(1,...polisiS.map(p=>(p-s+keliling)%keliling/60));
    inp[9]=1;
    return inp;
  }

  function otak(w,inp,h,out,grip=1) {
    for(let j=0;j<8;j++){
      let val=0;
      for(let i=0;i<10;i++) val+=inp[i]*w[8*i+j];
      if(w.length===106) val+=w[98+j]*((grip-.85)/.25);
      h[j]=tanh(val);
    }
    for(let k=0;k<2;k++){
      let sum=0;
      for(let j=0;j<8;j++) sum+=h[j]*w[80+2*j+k];
      out[k]=tanh(sum+w[96+k]);
    }
    return out;
  }

  function sesi(w,rekam=true,ketat=true,awal=null) {
    let x=c.start-.5,z=-b,yaw=0,v=0,s=posisi(x,z);
    let t=0,p=0,hits=0,lambat=0,selesai=false,status="Waktu habis",langkah=0,rumput=false,jarak=0;
    // Prediksi lalu lintas memakai posisi sekarang sebagai awal simulasi pendek.
    if(awal){
      [x,z,yaw,v]=awal;
      s=posisi(x,z);p=awal[7];jarak=awal[6];
    }
    const inp=new Float64Array(10), h=new Float64Array(8), out=new Float64Array(2);
    const frames=[],kejadian=[];
    let aktif=true;
    if(rekam)frames.push([x,z,yaw,v,0,0,jarak,p,hits]);
    // undefined pada salah satu sumbu menyerahkan sumbu itu kepada AI.
    function maju(setir,pedal,grip=1,tungguLampu=false) {
      if(!aktif)return false;
      indra(x,z,yaw,v,s,inp);
      otak(w,inp,h,out,grip);
      if(Number.isFinite(setir))out[0]=klip(setir,-1,1);
      if(Number.isFinite(pedal))out[1]=klip(pedal,-1,1);
      if(rekam){frames[langkah][4]=out[0];frames[langkah][5]=out[1];}
      v=klip(v+(out[1]>=0?5:10*grip)*out[1]*dt,0,c.vmax);
      const batas=c.grip*grip/max(v*v,1);
      yaw+=v*klip(tan(out[0]*Math.PI/6)/c.poros,-batas,batas)*dt;
      const nx=x+cos(yaw)*v*dt,nz=z+sin(yaw)*v*dt;
      jarak+=v*dt;
      if(abs(nz-b)<=c.lebar)for(const bx of c.polisi){
        if((x-bx)*(nx-bx)<=0 && x!==nx && v>c.batas){
          if(rekam)kejadian.push({tick:langkah+1,jenis:"Benturan",kmj:v*3.6});
          v=15/3.6; hits++;
        }
      }
      const ns=posisi(nx,nz);
      let ds=ns-s;
      if(ds< -keliling/2) ds+=keliling;
      else if(ds>keliling/2) ds-=keliling;
      p+=ds;s=ns;
      const potong=aspal(nx,nz,c.margin) && lintasRumput(x,z,nx,nz);
      if(potong){
        rumput=true;
        if(rekam)kejadian.push({tick:langkah+1,jenis:"Potong rumput"});
      }
      x=nx;z=nz;t+=dt;langkah++;
      lambat=v<1&&!tungguLampu?lambat+dt:0;
      if(rekam)frames.push([x,z,yaw,v,0,0,jarak,p,hits]);
      const gugur=potong && ketat?"Potong rumput":!aspal(x,z,c.margin)?"Keluar jalan":
        lambat>2?"Berhenti":p< -5?"Mundur":null;
      selesai=p>=target && !(ketat && gugur);
      aktif=!selesai&&!gugur&&t<batasWaktu;
      status=selesai?"Finis":gugur || (aktif?"Melaju":"Waktu habis");
      return aktif;
    }
    function hasil(){
      const skor=(selesai?target+1000+20*(batasWaktu-t):klip(p,0,target))-c.penalti*hits;
      return {frames,kejadian,langkah,skor,selesai,hits,rumput,status,progres:klip(p/target,0,1),waktu:langkah*dt};
    }
    return {maju,hasil,inp};
  }

  function balap(w,rekam=true,ketat=false){
    const run=sesi(w,rekam,ketat);
    while(run.maju()) { /* sampai satu lap atau gugur */ }
    return run.hasil();
  }

  // Buka kembali salinan bobot per kolom. Hanya gen yang berubah membutuhkan float64 baru.
  const cache=[];
  function arsip(gen) {
    if(!Number.isInteger(gen)||gen<1||gen>c.genom.length)throw RangeError("Nomor generasi salah");
    while(cache.length<gen){
      const prev=cache.at(-1);
      const bytes=Uint8Array.from(atob(c.genom[cache.length]),ch=>ch.charCodeAt(0));
      const view=new DataView(bytes.buffer);
      const w=Array.from({length:c.populasi},()=>new Float64Array(c.n));
      let i=0;
      for(let k=0;k<c.n;k++)for(const row of w){
        const id=view.getUint8(i++);
        if(id===255){row[k]=view.getFloat64(i,true);i+=8;}
        else row[k]=prev[id][k];
      }
      if(i!==bytes.length) throw Error("Arsip genom rusak");
      cache.push(w);
    }
    return cache[gen-1];
  }

  function simulasi(pop,rekam=true,ketat=false) {
    const mobil=pop.map((w,id)=>({...balap(w,rekam,ketat),id}));
    const urut=mobil.slice().sort((u,v)=>v.skor-u.skor);
    const akhir=max(...mobil.map(m=>m.waktu));
    const rata=mobil.reduce((n,m)=>n+m.progres,0)/mobil.length;
    return {mobil,urut,akhir,rata,finis:mobil.filter(m=>m.selesai).length,
            bersih:mobil.filter(m=>m.selesai && !m.hits && !m.rumput).length};
  }
  // Eksperimen lokal. Populasi awal sama, urutan acak berbeda dari NumPy.
  function pelatih(seed,mutasi=.15,ketat=true) {
    if(!(mutasi>=0 && mutasi<=1))throw RangeError("Peluang mutasi harus 0–1");
    let state=seed>>>0;
    function acak(){
      state=(state+0x6d2b79f5)>>>0;
      let h=Math.imul(state^(state>>>15),1|state);
      h^=h+Math.imul(h^(h>>>7),61|h);
      return ((h^(h>>>14))>>>0)/4294967296;
    }
    const normal=()=>Math.sqrt(-2*Math.log(1-acak()))*cos(2*Math.PI*acak());
    let pop=arsip(1),gen=0;
    return function maju(){
      const hasil=simulasi(pop,false,ketat);
      const {mobil,urut}=hasil;
      function pilih(){
        let a=Math.floor(acak()*pop.length),b,d;
        do b=Math.floor(acak()*pop.length);while(b===a);
        do d=Math.floor(acak()*pop.length);while(d===a||d===b);
        if(mobil[b].skor>mobil[a].skor)a=b;
        return pop[mobil[d].skor>mobil[a].skor?d:a];
      }
      const baru=urut.slice(0,6).map(m=>pop[m.id]);
      while(baru.length<pop.length){
        const x=pilih(),y=pilih(),anak=new Float64Array(c.n);
        for(let i=0;i<c.n;i++){
          let w=acak()<.5?x[i]:y[i];
          const ubah=acak(),noise=normal();
          if(ubah<mutasi)w+=noise*.3;
          if(acak()<.01)w=normal();
          anak[i]=w;
        }
        baru.push(anak);
      }
      const hasilGen={gen:++gen,pop,hasil,ketat};
      pop=baru;
      return hasilGen;
    };
  }
  function ekspor(w,generasi,id,sumber) {
    if(w.length!==c.n||!w.every(Number.isFinite))throw Error("Bobot tidak valid.");
    const cek=balap(w,false,true);
    if(!cek.selesai||cek.hits||cek.rumput)throw Error("Mobil belum finis bersih.");
    return {
      arsitektur:{input:10,hidden:8,output:2,aktivasi:"tanh"},
      input:["sinar_-90","sinar_-45","sinar_-20","sinar_0","sinar_20","sinar_45","sinar_90",
             "kecepatan/33.3","jarak_polisi_tidur/60","bias"],
      output:["setir","gas_rem"],generasi,waktu_lap:cek.waktu,bobot:Array.from(w),
      lab:{mobil:id+1,...sumber}
    };
  }
  return {arsip,simulasi,balap,otak,indra,posisi,aspal,keliling,lintasRumput,pelatih,ekspor,sesi};
}
if(typeof module!=="undefined") module.exports=mesinEvolusi;
