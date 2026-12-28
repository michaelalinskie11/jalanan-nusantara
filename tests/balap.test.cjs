const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window=global;
require("../docs/balap-data.js");
const c=global.ARENA;
const sim=require("../docs/lab-ai.js")(c);
const {panduanRem,catatanRem,bagianTur}=require("../docs/balap.js");

test("Jaga jarak menghitung interval utuh dan memutus rentang saat angkot hilang",()=>{
  const {bacaJarak,latihanJarak}=require("../docs/balap.js");
  const pemain=[0,0,0,10],depan=x=>[x,0,0,8];
  assert.deepEqual(bacaJarak(pemain,depan(12)),{jarak:12,perubahan:-2,sesuai:true});
  assert.equal(bacaJarak(pemain,depan(25)).sesuai,true);
  for(const x of [11.99,25.01])assert.equal(bacaJarak(pemain,depan(x)).sesuai,false);
  for(const f of [depan(0),depan(-15),depan(61),[15,6,0,8],[15,0,Math.PI,8]])
    assert.equal(bacaJarak(pemain,f),null);
  const arah=Math.PI/2;
  assert.equal(bacaJarak([0,0,arah,4],[0,18,arah,7]).perubahan,3);
  const target=[12,25,-1,...Array(31).fill(16),26].map(depan);
  const frames=target.map(()=>pemain);
  const hasil=latihanJarak(frames.slice(0,3),target);
  assert.equal(hasil.terlama,1);
  latihanJarak(frames,target,hasil);
  assert.deepEqual(hasil,latihanJarak(frames,target));
  assert.equal(hasil.awal,3);
  assert.equal(hasil.terlama*c.dt,3);
  assert.equal(hasil.rekaman.at(-1).durasi,0);
});

test("Pelatih membaca pedal sebelum keluar rentang dan menangani rekaman pendek",()=>{
  const {latihanJarak,fokusJarak}=require("../docs/balap.js");
  function fokus(jarak,manualGas=false){
    const frames=jarak.map((_,i)=>[0,0,0,8,0,i===1?-.6:1]);
    const saran=jarak.slice(1).map(()=>({manualGas}));
    return fokusJarak(latihanJarak(frames,jarak.map(x=>[x,0,0,7])),frames,saran,c.dt);
  }
  const [tick,detail]=fokus([15,13,11],true);
  assert.equal(tick,2);
  assert.match(detail,/Terlalu dekat pada 11,0 m.*Pemain · rem 60%/);
  assert.match(fokus([21,24,26])[1],/Terlalu jauh.*AI · rem 60%/);
  assert.match(fokus([21,24,25.01])[1],/Terlalu jauh pada >25 m/);
  assert.match(fokus([15,13,11.99])[1],/Terlalu dekat pada <12 m/);
  assert.match(fokus([18,19,-1])[1],/keluar dari pantauan/);
  assert.match(fokus([18,19])[1],/Lap berakhir dalam rentang.*gas 100%/);
  assert.match(fokus(Array(31).fill(22))[1],/Target tercapai/);
  assert.match(fokus([18])[1],/satu sampel/);
  assert.match(fokus([-4])[1],/tidak terpantau/);
  assert.equal(fokus([44,28,30])[0],1);
});

test("Koreksi setir membedakan total waktu dan rentang terlama",()=>{
  const {rangkumSetir}=require("../docs/balap.js");
  const aksi=[true,false,true,true,false,true,true].map(koreksi=>({koreksi}));
  assert.deepEqual(rangkumSetir(aksi),{total:5,awal:2,panjang:2});
  assert.deepEqual(rangkumSetir([{manualSetir:true}]),{total:0,awal:0,panjang:0});
});

test("Jelajah menjaga lintasan, kecepatan dan waktu pada batas putaran",()=>{
  const mesin=require("../docs/lab-ai.js")(c,3);
  const tur=mesin.balap(c.pemain,true,true),lap=sim.balap(c.pemain,true,true);
  assert.deepEqual(tur.frames.slice(0,lap.langkah),lap.frames.slice(0,-1));
  // Setir dan pedal di garis finis sudah memerintah langkah berikutnya pada tur.
  const keadaan=f=>[...f.slice(0,4),...f.slice(6)];
  assert.deepEqual(keadaan(tur.frames[lap.langkah]),keadaan(lap.frames.at(-1)));
  assert.ok(tur.selesai&&tur.waktu>c.tMax);
  const bagian=bagianTur(tur.frames,sim.keliling);
  assert.equal(bagian.length,3);
  assert.equal(bagian[0].akhir,lap.langkah);
  for(const [i,{awal,akhir,lengkap}] of bagian.entries()){
    assert.ok(lengkap);
    assert.equal(awal,i?bagian[i-1].akhir:0);
    assert.ok(tur.frames[akhir][7]>=(i+1)*sim.keliling);
    assert.ok(catatanRem(tur,[],c,awal,akhir).every(p=>p&&p.tick>awal&&p.tick<=akhir));
  }
  const putus=bagianTur(tur.frames.slice(0,lap.frames.length+5),sim.keliling);
  assert.deepEqual(putus[1],{awal:lap.langkah,akhir:lap.langkah+5,lengkap:false});
  const {sektorTur,sektorLap}=require("../docs/balap.js");
  const awalLap=sektorLap(lap.frames,sim.keliling);
  assert.equal(awalLap.reduce((sum,r)=>sum+r.durasi,0),lap.langkah);
  for(const [i,{mulai}] of awalLap.entries()){
    if(!i){assert.equal(mulai,0);continue;}
    const batas=i*sim.keliling/4;
    assert.ok(lap.frames[mulai-1][7]<batas&&lap.frames[mulai][7]>=batas);
  }
  assert.deepEqual(sektorTur(tur.frames,putus,sim.keliling),[]);
  const ruas=sektorTur(tur.frames,bagian,sim.keliling);
  assert.equal(ruas.length,4);
  const {nilaiRitme}=require("../docs/balap.js");
  const uji=[5,-5,6,0].map((selisih,i)=>({dua:{mulai:i,durasi:1},tiga:{mulai:i+4,durasi:1},selisih}));
  const input=Array.from({length:8},(_,i)=>({manualGas:i<4,manualSetir:i>=4&&i!==7}));
  assert.deepEqual(nilaiRitme(uji,input,.1).map(n=>n.poin),[true,true,false,false]);
  for(const [i,kunci] of ["dua","tiga"].entries()){
    const {awal,akhir}=bagian[i+1];
    assert.equal(ruas.reduce((sum,s)=>sum+s[kunci].durasi,0),akhir-awal);
    ruas.forEach((s,j)=>{
      const batas=(i+1+j/4)*sim.keliling,t=s[kunci].mulai;
      assert.ok(tur.frames[t-1][7]<batas&&tur.frames[t][7]>=batas);
      assert.equal(s.selisih,s.tiga.durasi-s.dua.durasi);
    });
  }
});

test("Rekaman polisi tidur menyimpan laju sebelum penalti dan sumber pedal",()=>{
  const lap={frames:[[41,c.z,0,14],[40,c.z,0,15/3.6],[39,c.z,0,5],[0,-c.z,0,8]],
    kejadian:[{jenis:"Benturan",tick:1,kmj:50.4}]};
  assert.deepEqual(catatanRem(lap,[{manualGas:true}],c),[
    {tick:1,kmj:50.4,bentur:true,manual:true},null,null]);
  const contoh=catatanRem(sim.balap(c.pemain,true,true),[],c);
  assert.ok(contoh.every(p=>p&&!p.manual&&!p.bentur&&p.kmj<=40));
});

test("Panduan rem mengikuti urutan laju lalu jarak pada grip tetap",()=>{
  for(const grip of [1,.85,.7])for(const v of [10,12,17,25,c.vmax]){
    let laju=v,jarak=0;
    while((laju-=10*grip*c.dt)>c.batas)jarak+=laju*c.dt;
    assert.ok(Math.abs(panduanRem(v,20,grip,c).rem-jarak)<1e-8);
  }
  const {remTikungan,posisiTikungan,arahTikungan}=require("../docs/balap.js");
  const jalan=posisiTikungan(c.start-.5,c);
  assert.deepEqual(jalan,[170,290,490,610]);
  assert.equal(arahTikungan(109.99,jalan),null);
  assert.deepEqual(arahTikungan(110,jalan),{i:0,meter:60});
  assert.deepEqual(arahTikungan(289.6,jalan),{i:1,meter:1});
  assert.equal(arahTikungan(611,jalan),null);
  const rekam=[0,100,110,130,170,290,810].map((s,i)=>[c.start-.5,0,0,20-i,0,i===3?-1:0,0,s]);
  const sudut=remTikungan(rekam.slice(0,6),c);
  assert.equal(sudut[0].tick,3);
  assert.equal(sudut[0].jarak,40);
  assert.equal(sudut[1].jarak,null);
  assert.equal(sudut[2],null);
  assert.equal(remTikungan(rekam,c,1)[0].lewat,6);
  rekam[1][5]=rekam[2][5]=-1;
  assert.equal(remTikungan(rekam,c)[0].berlanjut,true);
  assert.equal(panduanRem(20,60,1,c),null);
  assert.equal(panduanRem(c.batas,3,1,c).aksi,"Jaga laju");
  assert.equal(panduanRem(20,26,1,c).aksi,"Siap rem");
  assert.equal(panduanRem(20,26,.7,c).aksi,"Rem sekarang");
});
const {kontrol,bacaOtak,interpolasi,instrumenKabin}=require("../docs/balap.js");

test("Panel diam sebelum start meski rekaman berisi pedal",()=>{
  assert.deepEqual(instrumenKabin([1,2,.3,0,0,-1],{rem:true},true),
    {x:1,z:2,yaw:.3,siap:true,pedal:0,manual:false,remAI:false});
});

test("Panel membedakan intervensi rem, rem jaringan dan kendali pemain",()=>{
  const f=Object.freeze([10,12,.2,23,.1,-.487]);
  assert.equal(instrumenKabin(f,{rem:true},false).pedal,-49);
  assert.equal(instrumenKabin(f,{rem:true},false).remAI,true);
  assert.equal(instrumenKabin(f,{},false).remAI,false);
  assert.equal(instrumenKabin(f,{manualGas:true,rem:true},false).remAI,false);
  const {sisiKabin}=require("../docs/balap.js");
  const kanan=[0,[0,-4],"angkot"],kiri=[1,[-6,3],"sedan"];
  assert.deepEqual(sisiKabin([0,0,0],[kanan,kiri]),{kiri:true,kanan:true});
  assert.deepEqual(sisiKabin([0,0,Math.PI],[kanan]),{kiri:true,kanan:false});
  assert.deepEqual(sisiKabin([5,8,Math.PI/2],[[0,[9,8]]]),{kiri:false,kanan:true});
  assert.deepEqual(sisiKabin([0,0,0],[[0,[0,0]],[1,[5,4]],[2,[-8,-3]],[3,[1,7]]]),
    {kiri:false,kanan:false});
  const {tinjauanSisi}=require("../docs/balap.js");
  const rekaman=Array(6).fill([0,0,0]);
  assert.deepEqual(tinjauanSisi(rekaman,[]),[]);
  assert.deepEqual(tinjauanSisi(rekaman,[{frames:[3,0,-4,0,4,4].map(z=>[0,z])}]),
    [{arah:"kiri",awal:4,jumlah:2},{arah:"kanan",awal:2,jumlah:1}]);
});
const {proyeksiKaca,sisaTetes}=require("../docs/balap.js");

test("kaca setir kanan mengikuti arah pandang dan rasio layar",()=>{
  const kamera={arah:0,skala:1.42,aspek:9/16,kemiringan:1.135/7.14};
  const lurus=proyeksiKaca(kamera);
  assert.equal(lurus(-.31,.5)[0],480);
  assert.ok(lurus(.31,.5)[0]<480);
  assert.ok(lurus(-.31,.2)[1]>lurus(-.31,.76)[1]);
  for(const arah of [-55,55]){
    const samping=proyeksiKaca({...kamera,arah:arah*Math.PI/180,aspek:2});
    assert.ok((samping(-.31,.5)[0]-480)*arah>0);
    for(const s of [-.75,.75])for(const h of [.05,.99])assert.ok(samping(s,h).every(Number.isFinite));
  }
});

test("sapuan membersihkan tetes dan dapat diputar mundur tanpa riwayat",()=>{
  const sudut=.91;
  const tetes=fase=>sisaTetes(.064+.48*Math.cos(sudut),.11+.48*Math.sin(sudut),fase);
  assert.equal(tetes(Math.PI/2),0);
  assert.ok(tetes(Math.PI)>0);
  assert.equal(tetes(3*Math.PI/2),0);
  assert.ok(Math.abs(tetes(Math.PI)-tetes(3*Math.PI))<1e-10);
  assert.equal(sisaTetes(0,.96,Math.PI),1);
});

test("profil mengaitkan jeda dengan kerja frame sebelumnya dan melewati jeda permainan",()=>{
  const vm=require("node:vm");
  const sumber=require("node:fs").readFileSync(require.resolve("./profil_lap.js"),"utf8");
  let waktu=0,biaya=0;
  const ctx=vm.createContext({
    window:{},performance:{now:()=>waktu},fase:"jalan",jam:0,awalFrame:null,intervalFrame:[],
    langkah(){waktu+=biaya;},render(){waktu+=2;},gambarHujan(){waktu+=3;},peta(){waktu+=4;},
    frameAsli(now){
      if(ctx.awalFrame!==null)ctx.intervalFrame.push(now-ctx.awalFrame);
      ctx.awalFrame=now;
      ctx.langkah();ctx.render();ctx.peta();
      vm.runInContext("hujanProfil()",ctx);
      ctx.jam+=.5;
    }
  });
  vm.runInContext(sumber,ctx);
  biaya=51;ctx.frame(0);
  biaya=1;ctx.frame(80);
  ctx.frame(180);
  ctx.awalFrame=null;
  ctx.frame(60180);
  ctx.frame(60230);
  const p=ctx.window.ringkasanProfil();
  assert.equal(p.jumlah,3);
  assert.equal(p.lambat,2);
  assert.equal(p.callbackDiAtas50,1);
  assert.equal(p.p95.callback,60);
  assert.deepEqual({...p.terlama},{detik:.5,simulasi:1,webgl:2,hujan:3,peta:4,callback:10,interval:100});
});

test("kopilot menyerahkan tiap sumbu secara terpisah",()=>{
  const keys=new Set(["left"]);
  assert.deepEqual(kontrol("demo",keys,0),{});
  assert.deepEqual(kontrol("assist",keys,0),{setir:.32,pedal:undefined});
  keys.delete("left");keys.add("brake");keys.add("gas");
  assert.deepEqual(kontrol("assist",keys,.32),{setir:undefined,pedal:-1});
  assert.deepEqual(kontrol("manual",new Set(),.32),{setir:0,pedal:0});
});

test("lap pertandingan berjalan langkah demi langkah dengan waktu yang sama",()=>{
  for(const [w,n] of [[c.pemain,408],[c.lawan,382]]){
    const sesi=sim.sesi(w);
    while(sesi.maju()){}
    const r=sesi.hasil();
    assert.equal(r.langkah,n);
    assert.ok(r.selesai&&!r.hits&&!r.rumput);
    assert.deepEqual(r,sim.balap(w,true,true));
    assert.equal(sesi.maju(),false);
  }
  assert.equal(c.motor.length,373);
  assert.ok(c.motor.at(-1)[7]>=sim.keliling);
});

test("manual tanpa gas gugur dan kecepatan tetap dibatasi",()=>{
  const diam=sim.sesi(c.pemain),lurus=sim.sesi(c.pemain);
  while(diam.maju(0,0)){}
  assert.equal(diam.hasil().status,"Berhenti");
  while(lurus.maju(0,1)){}
  assert.equal(lurus.hasil().status,"Keluar jalan");
  assert.ok(lurus.hasil().frames.every(f=>f[3]<=c.vmax));
  const f=lurus.hasil().frames;
  assert.equal(interpolasi(f,.5)[0],(f[0][0]+f[1][0])/2);
});

test("impor otak memeriksa bobot dan menyimulasikan ulang lap",()=>{
  const data=require("../Assets/_JalananNusantara/AI/otak_lab_contoh.json");
  assert.equal(bacaOtak(data,sim,c.n).lap.langkah,408);
  for(const bobot of [[],[NaN],Array(c.n).fill(0),Array(c.n).fill("0")])
    assert.throws(()=>bacaOtak({...data,bobot},sim,c.n));
});

const {dayaCengkeram}=require("../docs/balap.js");

test("sensor cuaca memakai delapan bobot dari otak Unity",()=>{
  const model=require("../Assets/_JalananNusantara/AI/otak_adaptif_tangguh.json");
  assert.deepEqual(c.adaptif,model.bobot.concat(model.bobot_cuaca));
  const h=new Float64Array(8);
  sim.otak(c.adaptif,Array(10).fill(0),h,[0,0],.7);
  model.bobot_cuaca.forEach((w,i)=>assert.ok(Math.abs(h[i]-Math.tanh(-.6*w))<1e-12));
});

test("hujan bertahap mengikuti jam simulasi dan mengurangi kekuatan rem",()=>{
  for(const [t,g] of [[0,1],[8,1],[11,.85],[14,.7],[60,.7]])
    assert.equal(dayaCengkeram("storm",t),g);
  for(const mode of ["wet","dry"]){
    const run=sim.sesi(c.pemain),g=dayaCengkeram(mode,0);
    for(let i=0;i<10;i++)run.maju(0,1,g);
    run.maju(0,-1,g);
    assert.equal(run.hasil().frames.at(-1)[3],mode==="wet"?4.3:4);
  }
});

test("otak adaptif finis bersih di tiga profil cuaca",()=>{
  for(const [mode,n] of [["dry",373],["wet",402],["storm",395]]){
    const run=sim.sesi(c.adaptif);
    let i=0;
    while(run.maju(undefined,undefined,dayaCengkeram(mode,i++*c.dt))){}
    const lap=run.hasil();
    assert.equal(lap.langkah,n);
    assert.ok(lap.selesai&&!lap.hits&&!lap.rumput);
  }
});

const {laluLintas,bersentuhan,kontak,pengawas}=require("../docs/lalu-lintas.js");

test("Kopilot dan angkot menunggu hijau tanpa mengubah aturan berhenti biasa",()=>{
  const {penyeberangan}=require("../docs/lalu-lintas.js");
  for(const mode of ["dry","wet","storm","clearing","slowClear"]){
    const arus=laluLintas(c,0,undefined,0,false,false,true);
    const w=mode==="dry"?c.pemain:c.adaptif,run=sim.sesi(w),jaga=pengawas(arus,sim,w);
    let h=run.hasil(),diam=0;
    assert.equal(arus.sinyal(h.frames[0]).tunggu,false);
    for(;;){
      const f=h.frames.at(-1),g=dayaCengkeram(mode,h.waktu),l=penyeberangan(c,h.waktu);
      const aksi=jaga(f,g,h.langkah);
      const aktif=run.maju(aksi.arah,aksi.pedal,g,arus.sinyal(f)?.tunggu);
      h=run.hasil();
      const berikut=h.frames.at(-1);
      assert.equal(arus.maju(f,berikut,g),null);
      if(l.merah){
        assert.ok(berikut[0]+2.2<=l.x&&arus.agen[0].frames.at(-1)[0]+2.2<=l.x);
        if(berikut[3]===0&&arus.agen[0].v===0)diam++;
      }
      if(h.langkah===110){
        assert.equal(arus.salin().sinyal(berikut),null);
        assert.ok(berikut[0]>18&&berikut[3]===0);
      }
      if(!aktif)break;
    }
    assert.ok(diam*c.dt>2&&h.selesai&&!h.hits);
  }
});

test("Angkot berhenti di halte, prediksi menyalin waktu tunggu di lima cuaca",()=>{
  for(const mode of ["dry","wet","storm","clearing","slowClear"]){
    const arus=laluLintas(c,30,undefined,0,false,true);
    const w=mode==="dry"?c.pemain:c.adaptif,run=sim.sesi(w),jaga=pengawas(arus,sim,w);
    let h=run.hasil(),salinan;
    for(;;){
      const f=h.frames.at(-1),grip=dayaCengkeram(mode,h.waktu);
      const aksi=jaga(f,grip,h.langkah),aktif=run.maju(aksi.arah,aksi.pedal,grip);
      h=run.hasil();
      const baru=h.frames.at(-1);
      assert.equal(arus.maju(f,baru,grip),null);
      if(salinan){
        salinan.maju(f,baru,grip);
        assert.deepEqual(salinan.agen[0].frames.at(-1),arus.agen[0].frames.at(-1));
      }else if(arus.agen[0].tunggu)salinan=arus.salin();
      arus.agen.forEach((a,i)=>{
        const depan=arus.agen[(i+1)%arus.agen.length];
        assert.ok(!bersentuhan(a.frames.at(-1),depan.frames.at(-1)));
      });
      if(!aktif)break;
    }
    assert.ok(h.selesai&&!h.hits&&salinan);
    for(const a of arus.agen){
      const diam=a.frames.filter(f=>f[6]==="Di halte");
      assert.equal(diam.length,a.jenis==="angkot"?Math.round(3/c.dt):0);
      for(const [x,z,,v] of diam)assert.ok(Math.abs(x+40*Math.sign(z))<.5&&v<1e-6);
      assert.ok(a.v>0);
    }
  }
});
const {uji}=require("../tools/turnamen/arus.cjs");

test("lajur umum kontinu dan proyeksi kembali ke posisi semula",()=>{
  const {pose,proyeksi,putaran}=laluLintas(c);
  for(let i=0;i<2000;i++){
    const s=i*putaran/2000,f=pose(s),g=pose(s+.01);
    assert.ok(Math.abs(proyeksi(f)-s)<1e-8);
    assert.ok(Math.abs(Math.hypot(g[0]-f[0],g[1]-f[1])-.01)<1e-6);
    assert.ok(Math.abs(g[2]-f[2])<.002);
    assert.ok(Math.abs(Math.max(Math.abs(f[0])-c.x,Math.abs(f[1])-c.z))<c.lebar-1);
  }
});

test("kontak memakai orientasi bodi dan memeriksa sela antarlangkah",()=>{
  const a=[0,0,0];
  assert.equal(bersentuhan(a,[0,2,0]),false);
  assert.equal(bersentuhan(a,[0,2,Math.PI/2]),true);
  assert.equal(bersentuhan(a,[4.5,0,0]),false);
  assert.equal(kontak([-5,0,0],[5,0,0],a,a),true);
  assert.equal(kontak([-5,2,0],[5,2,0],a,a),false);
});

test("angkot mengerem dan berhenti di belakang mobil diam pada kedua susunan",()=>{
  const dasar=laluLintas(c),campur=laluLintas(c,0,undefined,0,true);
  assert.deepEqual(campur.agen.map(a=>a.frames),dasar.agen.map(a=>a.frames));
  assert.equal(new Set(campur.agen.map(a=>a.gaya.nama)).size,3);
  const salinan=campur.salin();
  for(const arus of [dasar,campur,salinan]){
    const a=arus.agen[0];
    const p=[...arus.pose(a.s+25),0];
    for(let i=0;i<200;i++){
      assert.equal(arus.maju(p,p,.7),null);
      for(const [j,m] of arus.agen.entries()){
        assert.ok(!bersentuhan(m.frames.at(-1),arus.agen[(j+1)%8].frames.at(-1)));
      }
    }
    assert.ok(a.v<.01);
    assert.equal(a.frames.at(-1)[6],"Beri jalan");
  }
  assert.deepEqual(campur.agen,salinan.agen);
  assert.notDeepEqual(campur.agen[1].frames,dasar.agen[1].frames);
});

test("simulasi prediksi tidak mengubah keadaan balapan dan dibatalkan saat diambil alih",()=>{
  const arus=laluLintas(c),f=sim.sesi(c.pemain).hasil().frames[0];
  const jaga=pengawas(arus,sim,c.pemain),awal=JSON.stringify(arus.agen);
  const r=jaga(f,1,0);
  assert.equal(r.jalur.length,26);
  assert.deepEqual(r.jalur[0],f.slice(0,2));
  assert.equal(JSON.stringify(arus.agen),awal);
  assert.deepEqual(jaga(f,1,1,false),{});
});

test("AI menyelesaikan tiga cuaca tanpa menabrak lalu lintas pada susunan standar",()=>{
  for(const mode of ["dry","wet","storm"]){
    const a=uji(undefined,mode,0,true,true);
    assert.equal(a.status,"Finis");
    assert.deepEqual(uji(undefined,mode,0,true,true),a);
  }
});

test("tantangan tikungan memakai posisi yang sama untuk kedua percobaan",()=>{
  const awal=uji(null,"wet",989705608,true);
  assert.equal(awal.status,"Kontak");
  assert.equal(awal.tick,127);
  assert.equal(uji(undefined,"wet",989705608,true,true).status,"Finis");
});

test("arus rapat memerlukan prediksi rem agar lolos pada hujan bertahap",()=>{
  const a=uji(null,"storm",688609782,true);
  const b=uji(undefined,"storm",688609782,true);
  const c=uji(undefined,"storm",688609782,true,true);
  assert.deepEqual([a.status,b.status,c.status],["Kontak","Kontak","Finis"]);
  assert.deepEqual([a.tick,b.tick,c.tick,c.rem],[173,170,403,8]);
});

test("parameter setir berasal dari hasil validasi tetap",()=>{
  const {skenario,nilai}=require("../tools/turnamen/arus.cjs");
  const {setirTerpilih}=require("../docs/lalu-lintas.js");
  const arsip=require("../tools/turnamen/hasil/arus.json");
  const cek=["dry","wet","storm"].map(m=>[m,0]).concat(skenario(77109,24));
  for(const r of arsip){
    const hasil=nilai(r.atur,cek);
    assert.equal(hasil.lolos,r.lolos);
    assert.equal(r.validasi,cek.length);
    assert.ok(Math.abs(hasil.skor-r.skor)<1e-6);
  }
  const terbaik=arsip.slice().sort((a,b)=>b.skor-a.skor)[0];
  assert.deepEqual(terbaik.atur,setirTerpilih);
  assert.equal(terbaik.lolos,73);
});

test("audit arus memakai 10.000 susunan terpisah dan mengulang contoh pertama yang gagal",()=>{
  const arsip=require("../tools/turnamen/hasil/uji_arus.json");
  const {gabung,SEED}=require("../tools/turnamen/uji_arus.cjs");
  const {skenario}=require("../tools/turnamen/arus.cjs");
  const {setirTerpilih}=require("../docs/lalu-lintas.js");
  assert.equal(arsip.seed,SEED);
  assert.deepEqual(arsip.atur,setirTerpilih);
  assert.deepEqual(gabung(arsip.blok),arsip.ringkasan);
  const lama=new Set([77109,...Array.from({length:32},(_,i)=>10000+i)].flatMap(k=>skenario(k,24).map(t=>t[1])));
  const id=new Set(skenario(SEED,10000).map(t=>t[1]));
  assert.equal(id.size,10000);
  assert.ok([...id].every(k=>!lama.has(k)));
  const angka={dry:[9888,9811,9348,9999],wet:[1497,5391,8565,10000],storm:[4512,6599,9250,10000]};
  for(const [m,r] of Object.entries(arsip.ringkasan)){
    assert.deepEqual([r.jaringan.lolos,r.awal.lolos,r.terlatih.lolos,r.prediksi.lolos],angka[m]);
    assert.equal(r.prediksi.jumlah,10000);
    assert.equal(r.prediksi.kontak,0);
    assert.equal(r.pasangan.regresi,0);
    const gagal=r.prediksi.pertama;
    if(gagal)assert.deepEqual(uji(undefined,m,gagal.seed,true,true),gagal);
  }
});

test("prediksi batas jalan memperbaiki kasus sudut rumput pada simulasi kering",()=>{
  const lama=uji(undefined,"dry",429600531,true,true);
  const baru=uji(undefined,"dry",429600531,true,"lintasan");
  assert.deepEqual([lama.status,lama.tick],["Potong rumput",321]);
  assert.deepEqual([baru.status,baru.tick,baru.rem],["Finis",416,3]);
});

test("audit batas jalan memakai set baru dan mengulang blok dengan perubahan hasil",()=>{
  const {susunan,blok,SEED_BARU}=require("../tools/turnamen/uji_lintasan.cjs");
  const {gabung,SEED}=require("../tools/turnamen/uji_arus.cjs");
  const {skenario}=require("../tools/turnamen/arus.cjs");
  const arsip=require("../tools/turnamen/hasil/uji_lintasan.json");
  const lama=new Set(skenario(SEED,10000).map(t=>t[1])),baru=susunan(40000);
  assert.equal(arsip.seed,SEED_BARU);
  assert.equal(new Set(baru).size,40000);
  assert.ok(baru.every(id=>!lama.has(id)));
  assert.deepEqual(arsip.atur,require("../docs/lalu-lintas.js").setirTerpilih);
  assert.equal(arsip.blok.length,400);
  assert.deepEqual(gabung(arsip.blok).lap,arsip.ringkasan);
  for(const m of ["dry","wet","storm"]){
    const r=arsip.ringkasan[m];
    assert.equal(r.jumlah,40000);
    assert.equal(r.baru,40000);
    assert.equal(r.lama,m==="dry"?39999:40000);
    assert.equal(r.regresi+r.kontak+r.keluar,0);
    assert.equal(r.deltaTick,0);
  }
  const i=arsip.blok.findIndex(b=>b.lap.dry.tertolong===1);
  assert.ok(i>=0);
  assert.deepEqual(blok(baru.slice(i*100,(i+1)*100)),arsip.blok[i]);
});

test("tinjauan menyalip mengikuti kendaraan yang sama saat berpindah dari depan ke belakang",()=>{
  const {catatanSusul}=require("../docs/balap.js");
  const kupe=[-9,-6,-3,0,3,6,9].map(x=>[x,4,0,20]);
  const angkot={jenis:"angkot",frames:kupe.map(()=>[0,0,0,0])};
  const rekam=catatanSusul(kupe,[angkot]);
  assert.deepEqual(rekam,[{id:0,jenis:"angkot",awal:1,sejajar:3,akhir:5,sisi:"kanan",jarak:4}]);
  const {jejakPedal}=require("../docs/balap.js");
  const pedal=kupe.map((f,i)=>[...f,0,[1,0,-.5,0,0,0,1][i]]);
  const riwayat=Array.from({length:6},(_,i)=>({manualGas:i===2}));
  const grafik=jejakPedal(pedal,riwayat,rekam[0],.1);
  assert.equal(grafik.awal,0);
  assert.equal(grafik.akhir,5);
  assert.equal(grafik.posisi(3),350);
  assert.equal(grafik.jalur.gas,"M0 46H100v-42H0Z");
  assert.equal(grafik.jalur.rem,"M200 46H300v21H200Z");
  assert.equal(grafik.jalur.manual,"M200 93H300v6H200Z");
  assert.deepEqual(catatanSusul(kupe.slice(0,5),[angkot]),[]);
  assert.deepEqual(catatanSusul([...kupe].reverse(),[angkot]),[]);
  assert.deepEqual(catatanSusul(kupe.map(([x])=>[x,0,0]),[angkot]),[]);
  assert.deepEqual(catatanSusul(kupe.map(([x])=>[x,4,Math.PI]),[angkot]),[]);
  const lain={jenis:"sedan",frames:kupe.map(()=>[0,8,0,0])};
  assert.equal(catatanSusul(kupe,[angkot,lain])[1].sisi,"kiri");
  const pisah=angkot.frames.map((f,i)=>i===3?[0,100,0]:f);
  assert.deepEqual(catatanSusul(kupe,[{jenis:"angkot",frames:pisah}]),[]);
});

test("pelatih menautkan benturan, risiko, dan pengereman ke langkah terkait",()=>{
  const {fokusLap}=require("../docs/balap.js");
  const lap={selesai:true,kejadian:[],frames:[[0,0,0,0,0,1],[0,0,0,12,0,-1]]};
  assert.equal(fokusLap(lap,[])[0],1);
  assert.equal(fokusLap(lap,[{bahaya:20}])[0],0);
  lap.kejadian.push({kmj:43.2,tick:7});
  assert.equal(fokusLap(lap,[])[0],7);
  assert.match(fokusLap(lap,[])[1],/43,2/);
  const merah={selesai:false,status:"Menerobos lampu merah",langkah:51,kejadian:[]};
  assert.equal(fokusLap(merah,[],.1)[0],51);
  assert.match(fokusLap(merah,[],.1)[1],/garis putih/);
  const hijau={selesai:true,kejadian:[{jenis:"Berhenti di garis",tick:54},{jenis:"Lampu hijau",tick:80}]};
  const [tick,tip]=fokusLap(hijau,[],.1);
  assert.equal(tick,54);
  assert.match(tip,/2,6 detik/);
  const tur={selesai:true,kejadian:[],frames:Array(3).fill([0,0,Math.PI/2,12,0,1])};
  const angkot={jenis:"angkot",frames:[[],[0,30,0,0,0,0,"Di halte"],[0,22,0,0,0,0,"Di halte"]]};
  const lain={jenis:"angkot",frames:[[],[0,-10,0,9,0,-1,"Ke halte"],[0,16,0,9,0,-1,"Ke halte"]]};
  assert.equal(fokusLap(tur,[],.1,[lain,angkot])[0],1);
  assert.match(fokusLap(tur,[],.1,[lain])[1],/mengerem menuju halte/);
});

test("hujan reda sesuai uji stres dan prediksi memakai pengukuran grip",()=>{
  const {dayaCengkeram}=require("../docs/balap.js");
  const {kondisi}=require("../tools/turnamen/uji_cuaca.cjs");
  const {uji}=require("../tools/turnamen/arus.cjs");
  const {setirTerpilih}=require("../docs/lalu-lintas.js");
  const grip=(_,t)=>dayaCengkeram("clearing",t);
  for(let i=0;i<=450;i++)assert.equal(grip(null,i/10),kondisi(i/10,14.9,2.9,"reda"));
  const lap=mode=>uji(setirTerpilih,"storm",118321552,true,mode,grip);
  assert.equal(lap("lintasan").status,"Potong rumput");
  assert.equal(lap("tren").status,"Finis");
  assert.equal(lap("tren").tick,399);
});

test("arsip cuaca dan tren terpisah dan agregat sesuai setiap blok",()=>{
  const {daftar,rangkum}=require("../tools/turnamen/uji_cuaca.cjs");
  const {percobaan,total}=require("../tools/turnamen/uji_tren.cjs");
  const awal=require("../tools/turnamen/hasil/uji_cuaca.json");
  const baru=require("../tools/turnamen/hasil/uji_tren.json");
  assert.deepEqual(rangkum(awal.blok),awal.ringkasan);
  assert.deepEqual(total(baru.blok),baru.ringkasan);
  assert.equal(awal.blok.length,800);
  assert.equal(baru.blok.length,400);
  const pola=["turun","reda","lokal"];
  assert.deepEqual(pola.map(k=>awal.ringkasan[k].Finis),[79983,79978,79972]);
  for(const k of pola)assert.equal(Object.values(awal.ringkasan[k]).reduce((a,b)=>a+b),80000);
  assert.deepEqual(pola.map(k=>{
    const r=baru.ringkasan[k];
    return [r.n,r.n-r.lama,r.n-r.baru,r.regresi];
  }),[[40000,14,2,0],[40000,8,0,0],[40000,19,2,0]]);
  // Dua pola berawal identik sampai sesudah mobil memotong rumput.
  const {uji}=require("../tools/turnamen/arus.cjs");
  const {kondisi}=require("../tools/turnamen/uji_cuaca.cjs");
  const {setirTerpilih}=require("../docs/lalu-lintas.js");
  const kasus=[[848467885,8.6,8,"Potong rumput",99],[963085308,29,4.3,"Potong rumput",298]];
  for(const jenis of ["turun","lokal"]){
    assert.deepEqual(baru.blok.map(b=>b[jenis].gagal).filter(Boolean),kasus);
    for(const [id,mulai,durasi,status,tick] of kasus){
      const lap=uji(setirTerpilih,"storm",id,true,"tren",(_,t)=>kondisi(t,mulai,durasi,jenis));
      assert.equal(lap.status,status);
      assert.equal(lap.tick,tick);
    }
  }
  const ekstra=require("../tools/turnamen/hasil/tren_tambahan.json");
  assert.equal(ekstra.seed,baru.seed);
  assert.deepEqual(ekstra.atur,baru.atur);
  assert.equal(ekstra.mulaiBlok,baru.blok.length);
  assert.equal(ekstra.blok.length,180);
  assert.deepEqual(total(ekstra.blok),ekstra.ringkasan);
  assert.deepEqual(pola.map(k=>{
    const r=ekstra.ringkasan[k];
    return [r.n,r.n-r.lama,r.n-r.baru,r.regresi];
  }),[[18000,6,1,0],[18000,4,0,0],[18000,9,1,0]]);
  const ids=[...daftar(80000),...percobaan(58000)].map(row=>row[0]);
  assert.equal(new Set(ids).size,ids.length);
  for(const b of baru.blok)for(const r of Object.values(b)){
    assert.equal(r.n,100);
    assert.equal(r.baru-r.lama,r.tertolong-r.regresi);
  }
});

test("sensor terlambat, terbatas, deterministik dan filter mengikuti perubahan linier",()=>{
  const {sensorGrip,filterGrip}=require("../docs/lalu-lintas.js");
  const baca=sensorGrip(96),ulang=sensorGrip(96);
  let lalu=.7;
  for(const grip of [.7,1,.8,.9,1,.7]){
    const hasil=baca(grip);
    assert.equal(hasil,ulang(grip));
    assert.ok(hasil>=.7&&hasil<=1&&Math.abs(hasil-lalu)<=.01000001);
    lalu=grip;
  }
  const saring=filterGrip(x=>x);
  assert.equal(saring(.705),.7);
  for(const x of [.72,.75,.78,.81,.84])saring(x);
  assert.ok(Math.abs(saring(.87)-.9)<1e-10);
});

test("demo sensor memisahkan grip fisik dan bacaan AI",()=>{
  const {sensorGrip,filterGrip,setirTerpilih}=require("../docs/lalu-lintas.js");
  const {uji}=require("../tools/turnamen/arus.cjs");
  const id=706434862;
  const lap=baca=>uji(setirTerpilih,"wet",id,true,"tren",undefined,baca);
  const a=lap(sensorGrip(id)),b=lap(filterGrip(sensorGrip(id)));
  assert.deepEqual([a.status,a.tick,b.status,b.tick],["Kontak",108,"Finis",412]);
});

test("audit sensor memisahkan susunan dan menghitung lap yang menjadi gagal",()=>{
  const {total}=require("../tools/turnamen/uji_sensor_grip.cjs");
  const {percobaan}=require("../tools/turnamen/uji_tren.cjs");
  const {dayaCengkeram}=require("../docs/balap.js");
  const {kondisi}=require("../tools/turnamen/uji_cuaca.cjs");
  const {uji}=require("../tools/turnamen/arus.cjs");
  const {setirTerpilih,sensorGrip,filterGrip}=require("../docs/lalu-lintas.js");
  const awal=require("../tools/turnamen/hasil/uji_sensor_grip.json");
  const baru=require("../tools/turnamen/hasil/uji_filter_grip.json");
  assert.equal(awal.mulaiBlok,580);
  assert.equal(awal.blok.length,250);
  assert.equal(baru.mulaiBlok,awal.mulaiBlok+awal.blok.length);
  assert.equal(baru.blok.length,400);
  assert.equal(new Set(percobaan(123000).map(x=>x[0])).size,123000);
  for(const a of [awal,baru]){
    assert.deepEqual(total(a.blok),a.ringkasan);
    assert.deepEqual(a.atur,setirTerpilih);
    for(const blok of a.blok)for(const r of Object.values(blok)){
      assert.equal(r.n,100);
      const beda=a===awal?r.tren-r.tetap:r.filter-r.mentah;
      assert.equal(beda,r.tertolong-r.regresi);
    }
  }
  const pola=["turun","reda","lokal"];
  assert.deepEqual(pola.map(k=>{
    const r=awal.ringkasan[k];
    return [r.n,r.n-r.ideal,r.n-r.tetap,r.n-r.tren,r.tertolong,r.regresi];
  }),[[25000,1,25,20,10,5],[25000,0,29,34,10,15],[25000,1,33,27,9,3]]);
  assert.deepEqual(pola.map(k=>{
    const r=baru.ringkasan[k];
    return [r.n,r.n-r.tetap,r.n-r.mentah,r.n-r.filter,r.tertolong,r.regresi];
  }),[[40000,37,37,2,37,2],[40000,40,49,15,49,15],[40000,46,50,9,50,9]]);
  for(let i=0;i<400;i++)assert.equal(dayaCengkeram("slowClear",i/10),kondisi(i/10,4,9.4,"reda"));
  const id=910049339;
  const lap=baca=>uji(setirTerpilih,"slowClear",id,true,"tren",dayaCengkeram,baca);
  const a=lap(sensorGrip(id)),b=lap(filterGrip(sensorGrip(id)));
  assert.deepEqual([a.status,a.tick,b.status,b.tick],["Finis",390,"Potong rumput",102]);
});

test("ringkasan dua contoh sensor identik dengan arsip dan sampel simulasi",()=>{
  const {ringkas,ulang}=require("../tools/turnamen/ulang_sensor.cjs");
  const data=require("../tools/turnamen/hasil/ulang_sensor.json");
  require("../docs/sensor-data.js");
  assert.deepEqual(ringkas(data),global.ULANG_SENSOR);
  assert.equal(data.blok.length,200);
  assert.equal(data.ukuran,100);
  assert.deepEqual(global.ULANG_SENSOR["706434862-wet"],{keduanya:19441,hanyaFilter:559,hanyaMentah:0,gagal:0});
  assert.deepEqual(global.ULANG_SENSOR["910049339-slowClear"],{keduanya:19498,hanyaFilter:425,hanyaMentah:73,gagal:4});
  const i=data.blok.findIndex(b=>b.reda.gagal);
  assert.ok(i>=0);
  assert.deepEqual(ulang(910049339,"slowClear",data.awal+i*100,100),data.blok[i].reda);
});
