"use strict";

// Baris replay: x, z, arah, v, miring, perintah miring, gas, jarak polisi tidur, 7 sinar.
function jaringan(model, f, jarak, sensor=3) {
  const input = f.slice(8).map(v => v / 40);
  input[sensor] = jarak / 40;
  input.push(f[3] / REPLAY.vmax, f[7] / 60);
  if (model.miring) input.push(f[4] / REPLAY.maks);
  const layers = [input];
  model.bobot.forEach((matrix, i) => {
    const next = model.bias[i].slice();
    matrix.forEach((row, j) => row.forEach((w, k) => next[k] += w * layers[i][j]));
    layers.push(next.map(v => i === model.bobot.length - 1 ? Math.min(1, Math.max(-1, v)) : Math.tanh(v)));
  });
  return layers;
}

// Cari perubahan target miring terbesar pada frame ini. Ubah satu sensor per percobaan.
function sensitivitas(model, f) {
  const awal=jaringan(model,f,f[11]).at(-1)[0];
  let terbaik=null;
  for (let i=0;i<7;i++) {
    for (const delta of [-1,1]) {
      const d=f[8+i]+delta;
      if (d<0 || d>40) continue;
      const baru=jaringan(model,f,d,i).at(-1)[0];
      const beda=Math.abs(baru-awal)*REPLAY.maks*180/Math.PI;
      if (!terbaik || beda>terbaik.beda) terbaik={i,d,delta,beda};
    }
  }
  return terbaik;
}

function motorLab() {
  const $ = id => document.getElementById(id);
  const tulis = (id, str) => { if ($(id).textContent !== str) $(id).textContent = str; };
  const fmt = n => n.toFixed(1).replace(".", ",");
  const arah = a => Math.abs(a) < .5 ? "Tegak" : Math.round(Math.abs(a)) + "° " + (a > 0 ? "kiri" : "kanan");
  const gas = v => Math.abs(v) < .005 ? "Lepas" : (v < 0 ? "Rem " : "Gas ") + Math.round(Math.abs(v)*100) + "%";
  const derajat = a => a * 180 / Math.PI;
  const namaSinar = REPLAY.sudut.map(a=>a===0?"Depan":arah(derajat(a)));
  for (let i=6;i>=0;i--) $("ray").add(new Option(namaSinar[i],i));
  $("ray").value="3";
  const hijau = "#4bdbb6", oranye = "#ff8648";
  let model, t = 0, akhir, jalan = false, prev = 0, kamera = 0, sinar = true, percobaan = null;
  let scene, frameAktif, foto=null, seret=null;
  let pilihan="aman", derau=false, lajuAwal=null;
  try { scene = buatSirkuit($("world"), REPLAY, ()=>{
    putar(false);
    $("photo").disabled=true;
    if(foto) tutupFoto();
  }); }
  catch (err) {
    console.error(err);
    $("fallback").hidden = false;
    $("photo").hidden=true;
    $("camera").disabled = $("rays").disabled = true;
  }

  function peta(f) {
    const ctx = $("map").getContext("2d");
    ctx.clearRect(0,0,384,248);
    ctx.save();
    ctx.translate(192,124);
    ctx.scale(1.6,-1.6);
    ctx.lineWidth = 11;
    ctx.strokeStyle = "#586879";
    ctx.strokeRect(-100,-60,200,120);
    ctx.fillStyle = "#f2a600";
    REPLAY.polisi.forEach(x => ctx.fillRect(x-1.5,54,3,12));
    ctx.fillStyle = "white";
    ctx.fillRect(REPLAY.start,-69,2,18);
    ctx.beginPath();
    ctx.strokeStyle = hijau;
    ctx.lineWidth = 3;
    for (let i=0; i<=Math.floor(t / REPLAY.dt); i++) ctx.lineTo(...model.frame[i].slice(0,2));
    ctx.stroke();
    ctx.translate(f[0],f[1]);
    ctx.rotate(f[2]);
    ctx.fillStyle = oranye;
    ctx.beginPath();
    ctx.moveTo(11,0);ctx.lineTo(-8,8);ctx.lineTo(-5,0);ctx.lineTo(-8,-8);ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fff";ctx.lineWidth = 1.5;ctx.stroke();
    ctx.restore();
  }

  const bars = REPLAY.sudut.map(()=> $("fan").appendChild(document.createElement("span")));
  function radar(f) {
    // Urutan layar kiri ke kanan berlawanan dengan sudut positif ke kiri di Python.
    f.slice(8).reverse().forEach((d,i) => {
      bars[i].style.color=d < 8 ? oranye : hijau;
      bars[i].style.setProperty("--nilai",d*2.5+"%");
      bars[i].textContent=d === 40 ? "40+" : Math.round(d);
      bars[i].title=fmt(d)+" m";
    });
  }

  function eksperimen(f) {
    const sensor=Number($("ray").value);
    const asli=f[8+sensor];
    const d = percobaan ?? asli;
    $("test").value = d;
    tulis("reading", fmt(d)+" m · asli "+fmt(asli)+" m");
    const layers = jaringan(model,f,d,sensor);
    const [steer,throttle] = layers.at(-1);
    const [s0,g0] = jaringan(model,f,f[11]).at(-1);
    tulis("trialgas", gas(g0)+" → "+gas(throttle));
    tulis("triallean", arah(derajat(s0*REPLAY.maks))+" → "+arah(derajat(steer*REPLAY.maks)));
    tulis("layers",layers.map(row=>row.length).join(" → "));
    const ctx = $("brain").getContext("2d");
    ctx.clearRect(0,0,800,260);
    layers.forEach((row,i) => {
      row.forEach((v,j) => {
        const n = Math.min(row.length,8);
        const x = [46,275,525,752][i] + (Math.floor(j/8) - (Math.ceil(row.length/8)-1)/2)*34;
        const y = (j%n+.5)*260/n;
        ctx.fillStyle = v >= 0 ? "#257de0" : "#f47230";
        ctx.beginPath();ctx.arc(x,y,3+11*Math.abs(v),0,Math.PI*2);ctx.fill();
      });
    });
  }

  function bar(id,v,color) {
    $(id).style.cssText = "left:"+50*(1+Math.min(0,v))+"%;width:"+50*Math.abs(v)+"%;background:"+color;
  }

  let lalu = -1;
  function jejak(i) {
    const awal=Math.max(0,i-20);
    const data=model.ukur.slice(awal,i+1).map(([v],j)=>[v*3.6,model.frame[awal+j][3]*3.6]);
    const batas=REPLAY.batas*3.6;
    const min=Math.min(batas-2,...data.flat()), max=Math.max(batas+2,...data.flat());
    const y=v=>94-84*(v-min)/(max-min);
    const tinggi=y(batas);
    $("limitLine").setAttribute("d","M26 "+tinggi+" H416");
    $("limitLabel").setAttribute("y",tinggi+4);
    ["readLine","speedLine"].forEach((id,k)=>{
      const garis=data.map((pasang,j)=>(j?"L":"M")+(415-19.4*(i-awal-j))+" "+y(pasang[k])).join(" ");
      $(id).setAttribute("d",garis+" h1");
    });
    const [v,d,usul]=model.ukur[i], f=model.frame[i];
    tulis("traceTime","Keputusan · "+fmt(i*REPLAY.dt)+" s");
    tulis("measured","Sensor "+fmt(v*3.6)+" km/j · "+fmt(d)+" m");
    tulis("actualSpeed","Simulasi "+fmt(f[3]*3.6)+" km/j · "+fmt(f[7])+" m");
    tulis("pedalChange","Usulan AI · "+gas(usul)+" → Pedal aktual · "+gas(f[6]));
  }

  function gambar() {
    const frames = model.frame;
    const tick = t / REPLAY.dt;
    const i = Math.min(frames.length-1,Math.floor(tick+1e-8));
    const f = frames[i], next = frames[i+1] || f;
    const selesai = i === frames.length-1;
    // Frame terminal hanya berisi posisi. Tampilkan keputusan terakhir yang benar-benar dibuat.
    const langkah=selesai?i-1:i;
    const keputusan = frames[langkah].slice();
    if(model.ukur){
      // Jaringan menerima bacaan mentah. Hanya penjaga yang memakai filter.
      [keputusan[3],keputusan[7]]=model.ukur[langkah];
    }
    frameAktif=keputusan;
    const pose = f.slice(0,5).map((v,j) => v+(next[j]-v)*(tick-i));
    const jarak = model.jarak[i]+Math.hypot(pose[0]-f[0],pose[1]-f[1]);
    if (scene) scene(pose,keputusan,foto||kamera,!foto&&sinar,foto?null:percobaan,Number($("ray").value),jarak);
    if(foto){
      const v=selesai&&model.benturan>0?model.benturan:f[3]*3.6;
      const koreksi=model.koreksi?.find(([tick])=>tick===i);
      const aksi=koreksi?"AI "+gas(koreksi[1])+" → "+gas(koreksi[2]):gas(keputusan[6]);
      foto.info=fmt(i*REPLAY.dt)+" s  ·  "+v.toFixed(2).replace(".",",")+" km/j  ·  "+
        (selesai?model.status:aksi);
      tulis("caption",model.label+" · "+foto.info);
    }
    peta(pose);
    $("scrub").value = t;
    if (i === lalu) return;
    lalu = i;
    if(model.ukur) jejak(langkah);
    if(percobaan===null) tulis("sensitivity","");
    tulis("elapsed",fmt(i*REPLAY.dt)+" s");
    const belok = Math.abs(f[4]) > .18;
    tulis("tick",selesai ? "PERINTAH TERAKHIR" : "KEPUTUSAN AI");
    const jatuh = selesai && model.benturan>0;
    $("impact").hidden=!jatuh;
    if(jatuh) tulis("impact","Benturan · batas "+Math.round(REPLAY.batas*3.6)+" km/j terlewati");
    tulis("speed",jatuh?model.benturan.toFixed(model.ukur?2:1).replace(".",","):Math.round(f[3]*3.6).toString());
    tulis("sector",selesai ? model.status : i === 0 ? "Start" : f[7]<16 ? "Polisi tidur" : belok ? "Tikungan" : "Lurus");
    const bantuan=model.koreksi?.some(([tick])=>tick===langkah);
    tulis("decision",bantuan?"Penjaga rem":selesai ? model.status : f[6]<-.1 ? "Mengerem" : f[6]>.1 ? "Buka gas" : "Jaga laju");
    tulis("throttle",gas(keputusan[6]));
    tulis("target",arah(derajat(keputusan[5]*REPLAY.maks)));
    tulis("actual",arah(derajat(f[4])));
    tulis("bump", keputusan[7]>=60 ? "≥ 60 m" : fmt(keputusan[7])+" m");
    bar("gasbar",keputusan[6],keputusan[6]<0 ? oranye : hijau);
    bar("leanbar",-keputusan[5],"#4598f7");
    radar(keputusan);
    eksperimen(keputusan);
  }

  function putar(on) {
    if(on&&foto)tutupFoto();
    jalan = on;
    if (on && t>=akhir) t=0;
    if (on) { percobaan=null; lalu=-1; }
    if (on && !raf) raf=requestAnimationFrame(tick);
    if (!on && raf) {cancelAnimationFrame(raf);raf=0;}
    prev = performance.now();
    tulis("play",on ? "Ⅱ" : "▶");
    $("play").setAttribute("aria-label",on ? "Jeda" : "Putar");
  }

  function lompat(waktu) {
    putar(false);
    percobaan=null; lalu=-1;
    t=Math.min(akhir,Math.max(0,foto?Math.floor(waktu/REPLAY.dt+1e-8)*REPLAY.dt:waktu));
    gambar();
  }

  function pilih(k,kasus=false) {
    if(foto)tutupFoto();
    pilihan=k;
    if(!kasus && lajuAwal!==null) {
      $("rate").value=lajuAwal;
      lajuAwal=null;
    }
    model = {...REPLAY[k],...(kasus?REPLAY[kasus]:REPLAY[k][derau?"derau":"normal"])};
    model.label=({kasus:"Uji ke-50",dibantu:"Uji ke-50 + penjaga",mentah:"Validasi tanpa filter",
      tersaring:"Validasi dengan filter",pembanding:"Uji tanpa filter",gagal:"Uji dengan filter"})[kasus]
      ||(k==="aman"?"Klon jalur aman":"Klon awal")+(derau?" + derau":"");
    $("guard").setAttribute("aria-pressed",kasus==="dibantu");
    $("trace").hidden=!model.ukur;
    const contoh=REPLAY[$("scenario").value];
    $("rawGuard").setAttribute("aria-pressed",kasus===contoh?.nama[0]);
    $("filteredGuard").setAttribute("aria-pressed",kasus===contoh?.nama[1]);
    // Jarak kumulatif membuat putaran roda juga tepat ketika pengguna menggeser waktu mundur.
    model.jarak=[0];
    for(let i=1;i<model.frame.length;i++){
      const a=model.frame[i-1],b=model.frame[i];
      model.jarak.push(model.jarak[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));
    }
    $("noise").setAttribute("aria-pressed",derau);
    tulis("noise",model.ukur?"Derau sensor":kasus?"Derau #"+(model.uji.jatuh_pertama+1):derau?"Derau aktif":"Derau mati");
    akhir = (model.frame.length-1)*REPLAY.dt;
    $("scrub").max = akhir;
    tulis("duration",fmt(akhir)+" s");
    tulis("margin",model.margin.toFixed(2).replace(".",",")+" m");
    for (const key of ["aman","lama"]) $(key).setAttribute("aria-pressed",key===k);
    $("events").querySelectorAll("button").forEach(el=>el.remove());
    const titik = [["Tikungan pertama",100,-60],["Polisi tidur",40,60],["Tikungan akhir",-100,-60]];
    for (const [label,x,z] of titik) {
      const idx = model.frame.findIndex(f => Math.hypot(f[0]-x,f[1]-z)<17);
      if (idx<0) continue;
      const btn=document.createElement("button");
      btn.textContent=label;
      btn.onclick=()=>lompat(idx*REPLAY.dt);
      $("events").append(btn);
    }
    if(model.koreksi?.length){
      const b=document.createElement("button");
      b.textContent="Saat rem dikoreksi";
      b.onclick=()=>lompat(model.koreksi[0][0]*REPLAY.dt);
      $("events").append(b);
    }
    const ujung=document.createElement("button");
    ujung.textContent="Akhir rekaman";
    ujung.onclick=()=>lompat(akhir);
    $("events").append(ujung);
    lompat(0);
  }

  function riwayat(k,nama) {
    const {riwayat:hist,normal,uji}=REPLAY[k];
    const row=document.createElement("div");
    row.className="result";
    const berhasil=hist.filter(h=>h.bersih).length;
    const waktu=fmt((normal.frame.length-1)*REPLAY.dt);
    row.innerHTML="<div><b>"+nama+"</b><small>"+berhasil+"/"+hist.length+" iterasi bersih</small></div>"+
      "<div class='history'></div><div><b>"+uji.lolos+"/"+uji.jumlah+" uji derau</b><small>Lap normal "+waktu+" s</small></div>";
    for(const h of hist){
      const btn=document.createElement("button");
      const deskripsi=nama+" · iterasi "+h.iterasi+" · "+h.data+" contoh · "+
        (h.bersih?"finis "+fmt(h.lap)+" s":"gagal di "+fmt(h.progress)+"% lap");
      btn.style.setProperty("--tinggi",Math.max(3,h.progress)+"%");
      btn.style.setProperty("--warna",h.bersih?"#257de0":"#f47230");
      btn.setAttribute("aria-label",deskripsi);
      btn.onfocus=btn.onmouseenter=btn.onclick=()=>tulis("detail",deskripsi);
      row.querySelector(".history").append(btn);
    }
    $("history").append(row);
  }

  $("play").onclick=()=>putar(!jalan);
  $("scrub").oninput=e=>lompat(+e.target.value);
  $("aman").onclick=()=>pilih("aman");
  $("lama").onclick=()=>pilih("lama");
  $("noise").onclick=()=>{
    derau=!derau;
    pilih(pilihan);
  };
  if (REPLAY.kasus){
    $("case").hidden=false;
    const nomor=REPLAY.aman.uji.jatuh_pertama+1;
    tulis("explain","Uji ke-"+nomor+" · Klon jalur aman melewati polisi tidur pada "+
      fmt(REPLAY.kasus.benturan)+" km/j. Tonton dua detik terakhir dalam gerak lambat.");
    function bedah(mode){
      derau=true;
      pilih("aman",mode);
      const benturan=(REPLAY.kasus.frame.length-1)*REPLAY.dt;
      lompat(benturan-2);
      if(lajuAwal===null) lajuAwal=$("rate").value;
      $("rate").value=".25";
      document.querySelector(".console").scrollIntoView({block:"start"});
      putar(true);
    }
    $("review").onclick=()=>bedah("kasus");
    if(REPLAY.dibantu?.koreksi.length){
      $("guard").hidden=false;
      const [i,asli,baru]=REPLAY.dibantu.koreksi[0];
      const laju=REPLAY.dibantu.frame[i+1][3]*3.6;
      $("explain").textContent+=" Dengan derau yang sama, penjaga mengubah "+gas(asli).toLowerCase()+
        " menjadi "+gas(baru).toLowerCase()+" pada detik "+fmt(i*REPLAY.dt)+
        ". Laju berikutnya "+laju.toFixed(2).replace(".",",")+" km/j. Panel jaringan tetap menampilkan saran asli.";
      $("guard").onclick=()=>bedah("dibantu");
    }
  }
  $("camera").onclick=()=>{
    kamera=(kamera+1)%4;
    tulis("camera","Kamera · "+["Kejar","Drone","Samping","Detail"][kamera]);
    gambar();
  };
  $("rays").onclick=()=>{
    sinar=!sinar;
    $("rays").setAttribute("aria-pressed",sinar);
    gambar();
  };
  $("test").oninput=e=>{
    putar(false);percobaan=+e.target.value;tulis("sensitivity","");lalu=-1;gambar();
  };
  $("probe").onclick=()=>{
    putar(false);
    const {i,d,delta,beda}=sensitivitas(model,frameAktif);
    $("ray").value=i;
    percobaan=d;
    tulis("sensitivity","Pada momen ini, mengubah sinar "+namaSinar[i].toLowerCase()+
      " sebesar "+(delta>0?"+1":"−1")+" m paling memengaruhi target miring. Selisihnya "+
      fmt(beda)+"°. Uji dibatasi jangkauan 0–40 m.");
    lalu=-1;gambar();
  };
  $("ray").onchange=$("reset").onclick=()=>{percobaan=null;lalu=-1;gambar();};
  const world=$("world");
  function aturFoto(){
    if(!foto)return;
    foto.sudut=+$("orbit").value*Math.PI/180;
    foto.tinggi=+$("height").value/100;
    foto.jarak=+$("zoom").value/100;
    tulis("degrees",$("orbit").value+"°");
    tulis("meters",foto.tinggi.toFixed(2).replace(".",",")+" m");
    tulis("distance",foto.jarak.toFixed(2).replace(".",",")+" m");
    tulis("photoStatus","Seret gambar untuk memutar kamera.");
    gambar();
  }
  function tutupFoto(){
    foto=null;
    seret=null;
    $("studio").hidden=true;
    document.querySelector(".console").classList.remove("studioOpen");
    $("photo").setAttribute("aria-expanded","false");
    $("photo").focus({preventScroll:true});
    gambar();
  }
  $("photo").onclick=()=>{
    if(foto)return tutupFoto();
    lompat(Math.floor(t/REPLAY.dt+1e-8)*REPLAY.dt);
    foto={};
    $("studio").hidden=false;
    document.querySelector(".console").classList.add("studioOpen");
    $("photo").setAttribute("aria-expanded","true");
    aturFoto();
    $("orbit").focus({preventScroll:true});
    document.querySelector(".console").scrollIntoView({block:"start"});
  };
  $("leaveStudio").onclick=tutupFoto;
  for(const id of ["orbit","height","zoom"])$(id).oninput=aturFoto;
  world.addEventListener("webglcontextrestored",()=>{$("photo").disabled=!$("fallback").hidden;});
  world.onpointerdown=e=>{
    if(!foto||seret||e.button!==0)return;
    seret={id:e.pointerId,x:e.clientX,y:e.clientY,sudut:+$("orbit").value,tinggi:+$("height").value};
    world.setPointerCapture(e.pointerId);
  };
  world.onpointermove=e=>{
    if(!foto||seret?.id!==e.pointerId)return;
    const sudut=seret.sudut+360*(e.clientX-seret.x)/world.clientWidth;
    $("orbit").value=(sudut%360+360)%360;
    $("height").value=seret.tinggi+240*(seret.y-e.clientY)/world.clientHeight;
    aturFoto();
  };
  world.onlostpointercapture=world.onpointercancel=world.onpointerup=e=>{
    if(seret?.id===e.pointerId)seret=null;
  };
  $("saveShot").onclick=()=>{
    if(!foto||!$("fallback").hidden||!world.clientWidth||!world.clientHeight)return;
    const hasil=document.createElement("canvas");
    // Render ulang sebelum menyalin buffer WebGL, lalu pulihkan ukuran pemutar.
    foto.ekspor=true;
    try{
      gambar();
      hasil.width=world.width;
      hasil.height=world.height;
      hasil.getContext("2d").drawImage(world,0,0);
    }finally{
      foto.ekspor=false;
      gambar();
    }
    const {width:w,height:h}=hasil,ctx=hasil.getContext("2d");
    if($("stamp").checked){
      const unit=Math.max(10,Math.round(Math.min(w/38,h/20)));
      ctx.fillStyle="#081421e8";ctx.fillRect(0,h-unit*3.6,w,unit*3.6);
      ctx.fillStyle=oranye;ctx.fillRect(0,h-unit*3.6,unit*.28,unit*3.6);
      ctx.font="bold "+unit+"px Arial";ctx.fillStyle="#fff";
      ctx.fillText("JALANAN NUSANTARA  /  "+model.label,unit,h-unit*2.05,w-2*unit);
      ctx.fillStyle=hijau;ctx.fillText(foto.info,unit,h-unit*.65,w-2*unit);
    }
    const link=document.createElement("a");
    link.download="motor-"+pilihan+"-"+t.toFixed(1)+"s-"+$("orbit").value+"deg.png";
    link.href=hasil.toDataURL("image/png");
    link.click();
    tulis("photoStatus","PNG disiapkan · "+w+" × "+h+" px");
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden)putar(false);});
  window.addEventListener("resize",gambar);
  window.addEventListener("keydown",e=>{
    if(foto&&e.key==="Escape"){tutupFoto();return;}
    if (e.target.matches("input,select,button") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code==="Space") {e.preventDefault();putar(!jalan);}
    if (e.key==="ArrowRight" || e.key==="ArrowLeft") {
      e.preventDefault();lompat(t+(e.key==="ArrowRight"?1:-1)*REPLAY.dt);
    }
  });
  let raf=0;
  function tick(now) {
    raf=0;
    if (jalan) {
      t=Math.min(akhir,t+Math.max(0,now-prev)*.001*Number($("rate").value));
      prev=now;
      if(t>=akhir) putar(false);
      gambar();
    }
    if (jalan) raf=requestAnimationFrame(tick);
  }
  pilih("aman");
  riwayat("lama","Klon awal");
  riwayat("aman","Klon jalur aman");
  if(REPLAY.pulih && REPLAY.regresi){
    $("instruments").hidden=false;
    const skenario=$("scenario");
    const contoh=()=>REPLAY[skenario.value];
    const jatuh=()=>REPLAY[contoh().nama[skenario.value==="pulih"?0:1]];
    function jelaskan(){
      const {seed,peserta,profil}=contoh();
      const sukses=skenario.value==="pulih";
      tulis("sample",(sukses?"Validasi":"Uji terpisah")+" · seed "+seed+" · motor ke-"+(peserta+1)+
        ". Derau laju "+fmt(profil[0])+" km/j dan jarak "+profil[1].toLocaleString("id-ID")+" m. "+
        (sukses?"Tanpa filter":"Dengan filter")+", motor jatuh pada "+
        jatuh().benturan.toFixed(2).replace(".",",")+" km/j. "+
        (sukses?"Dengan riwayat sensor dan pedal, motor finis.":"Penjaga tanpa filter mengerem lebih awal dan finis."));
    }
    function banding(index,ulang=false){
      const waktu=model.ukur&&!ulang?t:contoh().beda*REPLAY.dt;
      derau=true;
      pilih("aman",contoh().nama[index]);
      lompat(waktu);
    }
    $("rawGuard").onclick=()=>banding(0);
    $("filteredGuard").onclick=()=>banding(1);
    $("compareMoment").onclick=()=>lompat(contoh().beda*REPLAY.dt);
    $("lastBrake").onclick=()=>lompat((jatuh().frame.length-2)*REPLAY.dt);
    skenario.onchange=()=>{jelaskan();banding(1,true);};
    skenario.value=location.hash==="#regresi"?"regresi":"pulih";
    jelaskan();
    if(location.hash==="#filter"||location.hash==="#regresi"){
      banding(1);
      $("instruments").scrollIntoView({block:"center"});
    }
  }
  if(location.hash==="#penjaga" && REPLAY.dibantu){
    $("guard").click();
    if(matchMedia("(prefers-reduced-motion: reduce)").matches) putar(false);
  }else if(location.hash==="#kegagalan" && REPLAY.kasus) {
    $("review").click();
    if(matchMedia("(prefers-reduced-motion: reduce)").matches) putar(false);
  }
}
if (typeof document !== "undefined") motorLab();
