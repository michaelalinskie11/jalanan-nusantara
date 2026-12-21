const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window=global;
require("../docs/evolusi-data.js");
const c=global.EVOLUSI;
const lab=require("../docs/lab-ai.js")(c);

test("150 generasi dan 9000 hasil simulasi sama dengan arsip Python",()=>{
  let pertama=0,finish=0,potong=0,invalid=0,bersih=0;
  for(let i=0;i<c.genom.length;i++){
    const h=c.riwayat[i],ref=c.acuan[i];
    const g=lab.simulasi(lab.arsip(i+1),false);
    assert.equal(g.urut[0].id,ref.id);
    assert.equal(g.finis,h.finished);
    assert.ok(Math.abs(100*g.rata-h.mean_progress_pct)<1e-6);
    if(g.bersih && !pertama) pertama=i+1;
    for(const m of g.mobil){
      assert.equal(m.langkah+1024*m.selesai+2048*m.hits,ref.hasil[m.id]);
      assert.equal(m.rumput,ref.potong.includes(m.id));
      potong+=m.rumput;
      invalid+=m.rumput && m.selesai;
    }
    finish+=g.finis;
    bersih+=g.bersih;
  }
  assert.deepEqual([c.genom.length,c.populasi,pertama,finish,potong,invalid,bersih],[150,60,61,1097,667,218,581]);
});

test("bobot mobil rekor utuh dan momen sorotan cocok",()=>{
  const otak=require("../tools/evolusi/hasil/otak_terbaik.json");
  const resmi=lab.arsip(132)[c.acuan[131].id];
  assert.deepEqual([...resmi],otak.bobot);
  const m=lab.balap(resmi);
  assert.equal(m.langkah,382);
  assert.ok(m.selesai && !m.rumput && !m.hits);
  assert.equal(lab.simulasi(lab.arsip(32),false).urut[0].hits,3);
  const awal=lab.balap(lab.arsip(61)[29]);
  assert.ok(awal.selesai&&!awal.hits&&!awal.rumput);
});

test("potongan G37 terlihat antara dua titik legal, mode ketat menghentikannya",()=>{
  const w=lab.arsip(37)[c.acuan[36].id];
  const lama=lab.balap(w),ketat=lab.balap(w,true,true);
  assert.ok(lama.selesai&&!lama.hits&&lama.rumput);
  assert.equal(ketat.status,"Potong rumput");
  assert.equal(ketat.langkah,540);
  const [x,z]=lama.frames[539],[p,q]=lama.frames[540],cut=[];
  assert.ok(lab.aspal(x,z,c.margin)&&lab.aspal(p,q,c.margin));
  assert.ok(lab.lintasRumput(x,z,p,q,cut));
  assert.equal((Math.hypot(p-x,q-z)*(cut[1]-cut[0])*100).toFixed(1),"8.8");
});

test("latihan lokal menjaga elit, tidak mengubah arsip dan dapat diulang",()=>{
  const a=lab.pelatih(8,.15),b=lab.pelatih(8,.15),d=lab.pelatih(8,0);
  const awal=lab.arsip(1).map(w=>w.slice());
  const first=a();b();d();
  const next=a(),beda=d();
  assert.deepEqual(next.pop,b().pop);
  assert.notDeepEqual(next.pop,beda.pop);
  for(let i=0;i<6;i++)assert.deepEqual(next.pop[i],awal[first.hasil.urut[i].id]);
  assert.deepEqual(lab.arsip(1),awal);
  assert.throws(()=>lab.pelatih(1,1.2),RangeError);
  assert.throws(()=>lab.arsip(151),RangeError);
});

test("latihan ketat lokal tidak mengakui lintasan potong sebagai finis",()=>{
  const step=lab.pelatih(1,.15,true);
  for(let i=1;i<=150;i++){
    const h=step();
    assert.equal(h.gen,i);
    assert.ok(h.hasil.mobil.every(m=>!(m.selesai&&m.rumput)));
  }
});

test("ekspor hanya untuk finis bersih dan formatnya sama dengan contoh Unity",()=>{
  const demo=require("../Assets/_JalananNusantara/AI/otak_lab_contoh.json");
  const ekspor=lab.ekspor(demo.bobot,demo.generasi,demo.lab.mobil-1,demo.lab);
  assert.deepEqual(ekspor,demo);
  assert.throws(()=>lab.ekspor(lab.arsip(37)[c.acuan[36].id],37,46,{}),/bersih/);
  assert.throws(()=>lab.ekspor([NaN],1,0,{}),/valid/);
});
