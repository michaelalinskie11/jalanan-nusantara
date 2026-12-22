// node --test tests/replay.test.cjs
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ctx = vm.createContext({});
ctx.window = ctx;
for (const file of ["motor-data.js", "motor.js", "sirkuit.js"]) {
  vm.runInContext(fs.readFileSync(require.resolve("../docs/"+file),"utf8"),ctx,{filename:file});
}
for (const k of ["aman","lama"]) {
  const model = ctx.REPLAY[k];
  for (const mode of k==="aman" ? ["normal","derau","kasus"] : ["normal","derau"]) {
    test(k+" "+mode+" · semua keputusan browser sama dengan Python",()=>{
      const rekaman=mode==="kasus" ? ctx.REPLAY.kasus : model[mode];
      for (const f of rekaman.frame.slice(0,-1)) {
        const layers = ctx.jaringan(model,f,f[11]);
        const [steer,gas] = layers.at(-1);
        assert.ok(Math.abs(steer-f[5])<1e-5);
        assert.ok(Math.abs(gas-f[6])<1e-5);
      }
    });
  }
  test(k+" · intervensi mengubah keputusan tanpa mengubah data",()=>{
    const f = model.normal.frame[0], sebelum=f.slice();
    const a=ctx.jaringan(model,f,0), b=ctx.jaringan(model,f,40);
    assert.equal(a[0][3],0);
    assert.equal(b[0][3],1);
    assert.notDeepEqual(a.at(-1),b.at(-1));
    assert.deepEqual(f,sebelum);
  });
  test(k+" · sensitivitas memilih satu sinar dan menjaga batas jarak",()=>{
    for (const f of model.derau.frame.slice(0,-1).filter((_,i)=>i%19===0)) {
      const {i,d,delta,beda}=ctx.sensitivitas(model,f);
      assert.equal(d,f[8+i]+delta);
      assert.ok(d>=0 && d<=40 && Math.abs(delta)===1);
      const awal=ctx.jaringan(model,f,f[11]);
      const ubah=ctx.jaringan(model,f,d,i);
      const perubahan=awal[0].filter((v,j)=>v!==ubah[0][j]);
      assert.equal(perubahan.length,1);
      const efektif=Math.abs(ubah.at(-1)[0]-awal.at(-1)[0])*ctx.REPLAY.maks*180/Math.PI;
      assert.equal(efektif,beda);
    }
  });
}

test("filter hanya memengaruhi penjaga, jaringan membaca instrumen berderau",()=>{
  const {aman,pulih,mentah,tersaring,pembanding,gagal,regresi}=ctx.REPLAY;
  assert.equal(mentah.status,"Jatuh");
  assert.equal(mentah.benturan.toFixed(2),"40.02");
  assert.equal(tersaring.status,"Finis");
  assert.equal(tersaring.frame.length,497);
  assert.equal(gagal.benturan.toFixed(2),"40.19");
  assert.equal(pembanding.status,"Finis");
  assert.equal(gagal.koreksi.length,0);
  assert.equal(pembanding.koreksi[0][0],regresi.beda);
  const i=pulih.beda;
  assert.deepEqual(mentah.frame.slice(0,i),tersaring.frame.slice(0,i));
  assert.deepEqual(mentah.ukur.slice(0,i+1),tersaring.ukur.slice(0,i+1));
  assert.notEqual(mentah.frame[i][6],tersaring.frame[i][6]);
  for(const lap of [mentah,tersaring,pembanding,gagal]){
    assert.equal(lap.ukur.length,lap.frame.length-1);
    lap.ukur.forEach(([v,d,usul],tick)=>{
      const f=lap.frame[tick].slice();
      f[3]=v; f[7]=d;
      const [arah,gas]=ctx.jaringan(aman,f,f[11]).at(-1);
      assert.ok(Math.abs(arah-f[5])<1e-5 && Math.abs(gas-usul)<1e-5);
      const koreksi=lap.koreksi.find(row=>row[0]===tick);
      if(koreksi) assert.ok(koreksi[2]<koreksi[1]);
      assert.ok(Math.abs((koreksi?koreksi[2]:usul)-f[6])<1e-5);
    });
  }
});

test("penjaga rem hanya mengubah pedal pada langkah yang tercatat",()=>{
  const {aman,kasus,dibantu}=ctx.REPLAY;
  const [tick,lama,baru]=dibantu.koreksi[0];
  assert.equal(dibantu.status,"Finis");
  assert.equal(kasus.status,"Jatuh");
  assert.equal(dibantu.koreksi.length,1);
  dibantu.frame.slice(0,-1).forEach((f,i)=>{
    const [steer,gas]=ctx.jaringan(aman,f,f[11]).at(-1);
    assert.ok(Math.abs(steer-f[5])<1e-5);
    assert.ok(Math.abs(gas-(i===tick?lama:f[6]))<1e-5);
  });
  assert.ok(Math.abs(dibantu.frame[tick][6]-baru)<1e-5);
  assert.ok(dibantu.frame[tick+1][3]<=ctx.REPLAY.batas);
});

test("kehilangan WebGL menghentikan animasi dan membangun ulang frame terakhir",()=>{
  const info={hidden:true},event={},gambar=[];
  const data={document:{getElementById:()=>info}};
  vm.runInNewContext(fs.readFileSync(require.resolve("../docs/sirkuit.js"),"utf8"),data);
  let jeda=0,nomor=0,cegah=false;
  data.bangunSirkuit=()=>{
    const id=++nomor;
    return f=>gambar.push([id,f]);
  };
  const render=data.buatSirkuit({addEventListener:(k,v)=>event[k]=v},{},()=>jeda++);
  render(7);
  event.webglcontextlost({preventDefault:()=>cegah=true});
  assert.ok(cegah&&!info.hidden&&jeda===1);
  render(8);render(9);
  assert.deepEqual(gambar,[[1,7]]);
  event.webglcontextrestored();
  assert.deepEqual(gambar,[[1,7],[2,9]]);
  assert.equal(info.hidden,true);
});
