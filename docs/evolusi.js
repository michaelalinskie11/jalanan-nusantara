"use strict";

function labEvolusi(c) {
  const $=id=>document.getElementById(id);
  const teks=(id,s)=>{if($(id).textContent!==String(s))$(id).textContent=s;};
  const aktif=(el,on)=>el.setAttribute("aria-pressed",on);
  const fmt=x=>x.toFixed(1).replace(".",",");
  const nomor=id=>String(id+1).padStart(2,"0");
  const langgar=m=>m.hits>0||m.rumput;
  const bersih=m=>m.selesai && !langgar(m);
  const sim=mesinEvolusi(c);
  let render;
  try{render=buatSirkuit($("world"),c,jeda);}
  catch(e){
    console.error(e);
    $("fallback").hidden=false;
    for(const id of ["camera","rays","crowd"])$(id).disabled=true;
  }

  // Awal dan akhir cuplikan dalam detik simulasi. Generasi 61 mengikuti mobil bersih pertama.
  const bab=[
    [1,"Awal",0,8.5,"Belum bisa berbelok","Mobil terbaik masih keluar jalan di tikungan pertama."],
    [16,"Tikungan",6,15,"Melewati tikungan pertama","Sebagian mobil mulai bisa mengikuti belokan."],
    [32,"Finis",19,30,"Finis pertama","Mobil ini menghantam ketiga polisi tidur. Waktu lap cepat tetap kena penalti."],
    [37,"Celah",50,56.2,"Lolos di titik sampel","Di tikungan terakhir, lintasan di antara dua posisi memotong rumput. Coba lihat audit di bawah."],
    [61,"Bersih",0,8,"Finis bersih pertama","Mobil #30 lolos tanpa benturan atau potong rumput. Skor tertinggi saat itu masih milik mobil lain."],
    [132,"Rekor",31,38.2,"Lap 38,2 detik","Dari bobot acak, evolusi menemukan mobil yang menyelesaikan lap bersih dalam 38,2 detik."],
    [150,"Akhir",3,12,"Generasi terakhir","Hanya sebagian populasi yang berhasil. Mutasi juga menghasilkan mobil yang lebih buruk."]
  ];
  let gen=1,populasi,hasil,fokus,waktu=0,kamera=0,sinar=false,ramai=true,rotasi=0;
  let lokal=false,riwayat=[],lanjutLatih=null,timer=0,live=false,juara=null;
  let raf=0,lalu=0,berjalan=false,tur=-1;
  const daftar=()=>lokal?riwayat:c.riwayat;
  function bar(id,v,color){
    $(id).style.cssText="left:"+50*(1+Math.min(0,v))+"%;width:"+50*Math.abs(v)+"%;background:"+color;
  }
  function pose(m) {
    const tick=Math.min(waktu/c.dt,m.langkah);
    const k=Math.floor(tick), f=m.frames[k], next=m.frames[k+1]||f;
    return f.map((x,i)=>[4,5,8].includes(i)?x:x+(next[i]-x)*(tick-k));
  }
  function peta(f,grup) {
    const ctx=$("map").getContext("2d");
    ctx.clearRect(0,0,384,248);
    ctx.save();ctx.translate(192,124);ctx.scale(1.6,-1.6);
    ctx.lineWidth=12;ctx.strokeStyle="#65768b";
    ctx.strokeRect(-c.x,-c.z,2*c.x,2*c.z);
    ctx.fillStyle="#ffc654";for(const x of c.polisi)ctx.fillRect(x-1,54,2,12);
    ctx.fillStyle="#fff";ctx.fillRect(c.start,-68,2,16);
    ctx.fillStyle="#83dbff";
    for(const [,v] of grup){ctx.beginPath();ctx.arc(v[0],v[1],2.6,0,Math.PI*2);ctx.fill();}
    ctx.beginPath();ctx.strokeStyle="#ff9d59";ctx.lineWidth=3;
    for(let i=0;i<=Math.min(fokus.langkah,Math.floor(waktu/c.dt));i++){
      const [x,z]=fokus.frames[i];ctx.lineTo(x,z);
    }
    ctx.stroke();ctx.translate(f[0],f[1]);ctx.rotate(f[2]);
    ctx.fillStyle="#ff7d37";ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,7);ctx.lineTo(-7,-7);
    ctx.closePath();ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
  }
  function gambar(){
    const f=pose(fokus);
    const grup=[];
    for(const m of hasil.mobil)if(m!==fokus && waktu<m.waktu)grup.push([m.id,pose(m)]);
    const habis=waktu>=fokus.waktu-1e-7;
    const k=Math.min(Math.floor(waktu/c.dt+1e-8),fokus.langkah);
    const frame=fokus.frames[Math.min(k,fokus.langkah-1)];
    const input=sim.indra(frame[0],frame[1],frame[2],frame[3],sim.posisi(frame[0],frame[1]),new Float64Array(10));
    const jejak=fokus.frames.slice(Math.max(0,k-34),k+1);
    jejak.push(f);
    if(render) render(f,ramai?grup:[],kamera,jejak,sinar?input:null,rotasi);
    peta(f,grup);
    teks("alive",grup.length+Number(!habis)+" / "+c.populasi);
    teks("speed",Math.round(f[3]*3.6));
    teks("sector","#"+nomor(fokus.id)+" · "+(habis?fokus.status:"Melaju"));
    teks("elapsed",fmt(waktu)+" s");
    $("scrub").value=waktu;
    teks("power",(frame[5]>=0?"Gas ":"Rem ")+Math.round(Math.abs(frame[5])*100)+"%");
    teks("steer",fmt(Math.abs(frame[4]*30))+"° "+(frame[4]>=0?"kiri":"kanan"));
    bar("pedal",frame[5],frame[5]>0?"#00b894":"#f47230");
    bar("wheel",-frame[4],"#4598f7");
    teks("progress",fmt(Math.min(100,Math.max(0,f[7]/sim.keliling*100)))+"%");
    const e=fokus.kejadian.find(ev=>k>=ev.tick && k<ev.tick+10);
    $("alert").hidden=!habis && !e;
    if(e) teks("alert",e.jenis+(e.kmj?" · "+fmt(e.kmj)+" km/j":" di antara dua frame"));
    else if(habis) teks("alert",bersih(fokus)?"Finis bersih":fokus.selesai?"Finis dengan pelanggaran":fokus.status);
    if($("audit").open) gambarAudit();
  }

  function grafik(){
    const el=$("graph"),ctx=el.getContext("2d");
    const list=daftar();
    const n=Math.max(2,list.length);
    el.width=Math.max(320,Math.round(el.clientWidth*1.5));el.height=Math.round(el.clientHeight*1.5);
    const width=el.width,height=el.height;
    const X=i=>i/(n-1)*(width-4)+2, Y=v=>height-6-(height-14)*v/100;
    ctx.strokeStyle="#364459";
    for(const v of [0,25,50,75,100]){ctx.beginPath();ctx.moveTo(0,Y(v));ctx.lineTo(width,Y(v));ctx.stroke();}
    for(const [key,color] of [["best_progress_pct","#257de0"],["mean_progress_pct","#f47230"]]){
      ctx.beginPath();ctx.lineWidth=3;ctx.strokeStyle=color;
      list.forEach((d,i)=>ctx.lineTo(X(i),Y(d[key])));
      ctx.stroke();
      ctx.beginPath();ctx.fillStyle=color;ctx.arc(X(gen-1),Y(list[gen-1][key]),6,0,2*Math.PI);ctx.fill();
    }
    ctx.strokeStyle="#f6f5ee";ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(X(gen-1),0);ctx.lineTo(X(gen-1),height);ctx.stroke();
    teks("chartInfo","G"+gen+" · rata-rata "+fmt(hasil.rata*100)+"%");
    $("generasi").max=list.length;$("generasi").value=gen;
    $("prev").disabled=gen<=1;$("next").disabled=gen>=list.length;
  }

  function panel(){
    const peringkat=hasil.urut.indexOf(fokus);
    teks("gen",gen);teks("total","/ "+c.riwayat.length);
    teks("source",lokal?"LOKAL":"ARSIP");
    teks("rank","PERINGKAT "+(peringkat+1));
    teks("finish",hasil.finis+" / "+c.populasi);
    teks("clean",hasil.bersih+" / "+c.populasi);
    teks("car","Mobil #"+nomor(fokus.id));
    teks("duration",fmt(fokus.waktu)+" s");
    $("scrub").max=fokus.waktu;
    const catatan=fokus.kejadian[0];
    $("save").disabled=!bersih(fokus);
    $("winner").disabled=lokal&&!juara;
    teks("exportHint",bersih(fokus)?"Mobil #"+nomor(fokus.id)+" siap untuk rival hijau.":
      "Pilih mobil yang finis tanpa benturan atau potong rumput.");
    teks("incident",catatan?"Lihat "+catatan.jenis.toLowerCase():"Lihat akhir lap");
    teks("analysis","Mobil #"+nomor(fokus.id)+" · skor "+fmt(fokus.skor)+" · "+
      (bersih(fokus)?"Finis bersih":fokus.status)+" dalam "+fmt(fokus.waktu)+" s · "+
      fokus.hits+" benturan · "+(fokus.rumput?"memotong rumput":"tidak memotong sudut antarlangkah")+".");
    const chapter=lokal?null:bab.find(b=>b[0]===gen);
    teks("storyTitle",chapter?chapter[4]:lokal?"Eksperimen lokal":"Generasi "+gen);
    teks("story",chapter?chapter[5]:"Rata-rata populasi menempuh "+fmt(hasil.rata*100)+"% lap. "+
      "Pilih mobil untuk melihat keputusannya.");
    for(const [i,b] of Array.from($("chapters").children).entries())aktif(b,bab[i][0]===gen);
    const cards=$("grid").children;
    hasil.urut.forEach((m,i)=>{
      const card=cards[i];
      const status=bersih(m)?"bersih":langgar(m)?"pelanggaran":"gugur";
      card.className=bersih(m)?"clean":langgar(m)?"hit":"";
      card.textContent=nomor(m.id);aktif(card,fokus===m);
      card.title="Mobil #"+nomor(m.id)+" · "+status+" · "+fmt(m.progres*100)+"%";
      card.setAttribute("aria-label",card.title);
    });
    grafik();gambar();
  }

  function pilih(g,id=null,awal=0){
    gen=Math.max(1,Math.min(daftar().length,g));
    const run=lokal?riwayat[gen-1]:null;
    populasi=lokal?run.pop:sim.arsip(gen);
    hasil=sim.simulasi(populasi,true,run?.ketat);
    fokus=id===null?hasil.urut[0]:hasil.mobil[id];
    waktu=Math.min(awal,fokus.waktu);rotasi=0;
    panel();
  }

  function mainkan(on){
    berjalan=on;
    if(on && waktu>=fokus.waktu)waktu=0;
    if(!on && raf){cancelAnimationFrame(raf);raf=0;}
    if(on && !raf){lalu=performance.now();raf=requestAnimationFrame(animasi);}
    teks("play",on?"Ⅱ":"▶");
    $("play").setAttribute("aria-label",on?"Jeda":"Putar");
  }
  function akhirTur(){
    tur=-1;
    teks("tour","▶ Putar sorotan");
  }
  function cuplikan(i){
    const [g,,start]=bab[i];
    pilih(g,g===61?29:null,start);
    mainkan(true);
  }
  function animasi(now){
    raf=0;
    if(!berjalan)return;
    const dt=Math.max(0,now-lalu)*.001;lalu=now;
    const batas=tur<0?fokus.waktu:Math.min(bab[tur][3],fokus.waktu);
    waktu=Math.min(waktu+dt*Number($("rate").value),batas);
    gambar();
    if(waktu>=batas){
      if(tur>=0 && tur<bab.length-1){cuplikan(++tur);return;}
      akhirTur();mainkan(false);return;
    }
    raf=requestAnimationFrame(animasi);
  }
  function jeda(){
    akhirTur();mainkan(false);
    if(live) latihan(false);
  }
  function lompat(t){
    jeda();waktu=Math.min(fokus.waktu,Math.max(0,t));gambar();
  }
  function generasi(n){
    jeda();pilih(n,null,Math.min(waktu,5));
  }
  function gantiMode(lokalBaru) {
    if(lokal===lokalBaru)return;
    jeda();lokal=lokalBaru;
    aktif($("local"),lokal);aktif($("archive"),!lokal);
    $("lesson").hidden=lokal;$("training").hidden=!lokal;
    if(lokal && !riwayat.length) mulai();
    else pilih(lokal?riwayat.length:1);
  }
  function langkahLatih(){
    const r=lanjutLatih();
    const terbaik=r.hasil.urut.find(bersih);
    if(terbaik && (!juara || terbaik.waktu<juara.waktu)){
      juara={gen:r.gen,id:terbaik.id,waktu:terbaik.waktu};
    }
    riwayat.push({pop:r.pop,ketat:r.ketat,best_progress_pct:r.hasil.urut[0].progres*100,
                   mean_progress_pct:r.hasil.rata*100});
  }
  function mulai(){
    jeda();
    if(!$("seed").reportValidity())return;
    lanjutLatih=sim.pelatih(Number($("seed").value),Number($("mutation").value),$("strict").checked);
    riwayat=[];juara=null;
    langkahLatih();pilih(1,null,2.6);
    latihan(false);
  }
  function latihan(on){
    if(on && !$("seed").reportValidity())return;
    live=on;
    clearTimeout(timer);
    const selesai=riwayat.length===c.riwayat.length;
    for(const id of ["mutation","seed","strict"])$(id).disabled=live||riwayat.length>1;
    $("train").disabled=selesai;
    teks("train",live?"Jeda latihan":selesai?"Latihan selesai":riwayat.length===1?"Mulai latihan":"Lanjutkan latihan");
    teks("trainHint",live?"Melatih di browser. Cuplikan tiap generasi diambil pada detik yang sama.":
      selesai?"Selesai. Pilih generasi atau mobil untuk memeriksa hasilnya. Mulai ulang untuk mengubah pengaturan.":
      "Gunakan mulai ulang untuk mengatur ulang eksperimen. Mutasi mengubah bobot anak, sedangkan enam mobil teratas dipertahankan.");
    if(!live)return;
    mainkan(false);
    function maju(){
      langkahLatih();
      pilih(riwayat.length,null,4);
      if(riwayat.length>=c.riwayat.length)latihan(false);
      else timer=setTimeout(maju,110);
    }
    timer=setTimeout(maju,100);
  }

  bab.forEach(([g,label],i)=>{
    const b=document.createElement("button");
    b.textContent="G"+g+" · "+label;
    b.onclick=()=>{jeda();cuplikan(i);};
    $("chapters").append(b);
  });
  for(let i=0;i<c.populasi;i++){
    const b=document.createElement("button");
    b.onclick=()=>{jeda();fokus=hasil.urut[i];waktu=Math.min(waktu,fokus.waktu);panel();};
    $("grid").append(b);
  }
  $("tour").onclick=()=>{
    if(tur>=0){jeda();return;}
    tur=0;teks("tour","■ Akhiri sorotan");cuplikan(tur);
  };
  $("local").onclick=()=>gantiMode(true);
  $("archive").onclick=()=>gantiMode(false);
  $("winner").onclick=()=>{
    jeda();
    if(lokal && juara)pilih(juara.gen,juara.id);
    else if(!lokal)pilih(132);
    document.querySelector(".console").scrollIntoView({block:"start"});
  };
  $("save").onclick=()=>{
    jeda();
    const sumber=lokal?{mode:"lokal",seed:Number($("seed").value),mutasi:Number($("mutation").value),
      cek_segmen:$("strict").checked}:{mode:"arsip",seed:c.seed,mutasi:.15,cek_segmen:false};
    const file=sim.ekspor(populasi[fokus.id],gen,fokus.id,sumber);
    const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:"application/json"}));
    const a=document.createElement("a");
    a.download="otak_lab.json";a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  $("train").onclick=()=>latihan(!live);
  $("reset").onclick=mulai;
  for(const id of ["seed","mutation","strict"])$(id).onchange=mulai;
  $("generasi").oninput=e=>generasi(Number(e.target.value));
  $("prev").onclick=()=>generasi(gen-1);
  $("next").onclick=()=>generasi(gen+1);
  $("graph").onclick=e=>{
    const r=e.target.getBoundingClientRect();
    generasi(1+Math.round((daftar().length-1)*(e.clientX-r.left)/r.width));
  };
  $("scrub").oninput=e=>lompat(Number(e.target.value));
  $("incident").onclick=()=>{
    const event=fokus.kejadian[0];
    lompat(event?event.tick*c.dt:fokus.waktu);
    $("audit").open=true;gambarAudit();
    $("audit").scrollIntoView({block:"nearest"});
  };
  $("play").onclick=()=>{
    if(live)latihan(false);
    mainkan(!berjalan);
  };
  $("camera").onclick=()=>{
    kamera=(kamera+1)%4;rotasi=0;
    teks("camera","Kamera · "+["Drone","Kejar","Atas","Sirkuit"][kamera]);gambar();
  };
  $("rays").onclick=()=>{sinar=!sinar;aktif($("rays"),sinar);gambar();};
  $("crowd").onclick=()=>{ramai=!ramai;aktif($("crowd"),ramai);gambar();};
  let drag=null;
  $("world").onpointerdown=e=>{
    drag={x:e.clientX,sudut:rotasi};e.target.setPointerCapture(e.pointerId);
  };
  $("world").onpointermove=e=>{
    if(drag){rotasi=drag.sudut+(e.clientX-drag.x)*.012;gambar();}
  };
  $("world").onlostpointercapture=()=>{drag=null;};
  $("world").ondblclick=()=>{rotasi=0;gambar();};
  document.addEventListener("visibilitychange",()=>{if(document.hidden)jeda();});
  window.addEventListener("keydown",e=>{
    if(e.target.matches("input,select,button,summary") || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.code==="Space"){e.preventDefault();$("play").click();}
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();lompat(waktu+(e.key==="ArrowLeft"?-c.dt:c.dt));
    }
  });
  window.addEventListener("resize",()=>{grafik();gambar();});

  function gambarAudit(){
    const k=Math.max(1,Math.min(fokus.langkah,Math.round(waktu/c.dt)));
    const seq=fokus.frames, [x,z]=seq[k], [px,pz]=seq[k-1];
    const ctx=$("slice").getContext("2d");
    const incident=fokus.kejadian.find(e=>e.tick===k);
    const interval=[];
    const potong=incident?.jenis==="Potong rumput" && sim.lintasRumput(px,pz,x,z,interval);
    const zoom=potong?Math.min(230,430/(Math.abs(x-px)+.01),280/(Math.abs(z-pz)+.01)):26;
    ctx.save();ctx.translate(280,180);ctx.scale(zoom,-zoom);ctx.translate(-(px+x)/2,-(pz+z)/2);
    const kotak=(r,color)=>{
      ctx.fillStyle=color;
      ctx.fillRect(-c.x-r,-c.z-r,2*(c.x+r),2*(c.z+r));
    };
    ctx.fillStyle="#83b778";ctx.fillRect(x-25,z-25,50,50);
    kotak(c.lebar,"#a45447");kotak(c.lebar-c.margin,"#444b5e");
    kotak(-c.lebar+c.margin,"#a45447");kotak(-c.lebar,"#83b778");
    ctx.fillStyle="#f2a600";for(const bx of c.polisi)ctx.fillRect(bx-.18,c.z-c.lebar,.36,c.lebar*2);
    for(let i=Math.max(1,k-18);i<=Math.min(k+18,fokus.langkah);i++){
      const a=seq[i-1],b=seq[i];
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      ctx.strokeStyle=i===k?(incident?"#ff6731":"#54e3cb"):"#a0b7d1";
      ctx.lineWidth=(i===k?5:1.7)/zoom;ctx.stroke();
      ctx.beginPath();ctx.arc(b[0],b[1],3.5/zoom,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();
    }
    if(potong) for(const u of interval){
      ctx.beginPath();ctx.arc(px+(x-px)*u,pz+(z-pz)*u,6/zoom,0,Math.PI*2);
      ctx.strokeStyle="#ffe7a0";ctx.lineWidth=2/zoom;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(x,z,8/zoom,0,Math.PI*2);ctx.lineWidth=2/zoom;ctx.strokeStyle="#fff";ctx.stroke();
    const cm=potong?100*(interval[1]-interval[0])*Math.hypot(x-px,z-pz):0;
    ctx.restore();
    const akhir=!sim.aspal(x,z,c.margin);
    teks("finding",fmt((k-1)*c.dt)+" → "+fmt(k*c.dt)+" detik");
    teks("why",incident?.jenis==="Potong rumput"?
      "Kedua titik aman. Di antara dua cincin kuning, pusat mobil melintasi "+fmt(cm)+" cm jalur di luar batas aman. Tampilan ini diperbesar otomatis.":
      incident?"Mobil menghantam polisi tidur pada "+fmt(incident.kmj)+" km/j. Batasnya 40 km/j.":
      akhir?"Pusat mobil keluar dari batas aman.":"Ruas ini tidak melewati batas jalan.");
    $("backTick").disabled=k<=1;$("nextTick").disabled=k>=fokus.langkah;
  }
  $("audit").ontoggle=()=>{if($("audit").open)gambarAudit();};
  $("backTick").onclick=()=>lompat((Math.round(waktu/c.dt)-1)*c.dt);
  $("nextTick").onclick=()=>lompat((Math.max(1,Math.round(waktu/c.dt))+1)*c.dt);

  pilih(16,null,5);
}
labEvolusi(window.EVOLUSI);
