"use strict";
window.addEventListener("load",()=>{
  const get=id=>document.getElementById(id);
  const gl=get("world").getContext("webgl");
  let frame,waktu=performance.now(),segitiga=0,panggilan=0;
  const gambar=gl.drawArrays.bind(gl);
  gl.drawArrays=(jenis,awal,n)=>{if(jenis===gl.TRIANGLES)segitiga+=n/3;panggilan++;gambar(jenis,awal,n);};
  // Hitung juga mesh yang dikirim sekali untuk banyak objek kota.
  const instansi=gl.getExtension("ANGLE_instanced_arrays");
  let salinan=0;
  if(instansi){
    const kirim=instansi.drawArraysInstancedANGLE.bind(instansi);
    instansi.drawArraysInstancedANGLE=(jenis,awal,n,jumlah)=>{
      if(jenis===gl.TRIANGLES)segitiga+=jumlah*n/3;
      salinan+=jumlah;panggilan++;
      kirim(jenis,awal,n,jumlah);
    };
  }
  window.requestAnimationFrame=f=>{frame=f;return 1;};
  window.cancelAnimationFrame=()=>{frame=null;};
  // Jam lap buatan 201 ms per langkah tidak mewakili kecepatan GPU.
  document.querySelector('[data-efek="otomatis"][aria-pressed="true"]')?.click();
  for(const id of ["traffic","demo"])get(id).click();
  if(location.hash.includes("malam")||location.hash.includes("basah"))get("wet").click();
  if(location.hash.includes("malam"))get("night").click();
  if(location.hash.includes("fajar"))get("dawn").click();
  if(location.hash.includes("senja"))get("sunset").click();
  if(location.hash.includes("ringan"))get("light").click();
  if(get("world").bahanSiap!==2)throw Error("Tekstur belum lengkap");
  get("start").click();
  waktu=performance.now();
  for(let i=0;i<250&&frame;i++)frame(waktu+=201);
  if(get("report").hidden)throw Error("Lap tidak selesai");
  const hasil=[];
  const baca=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
  const acuan=new Uint8Array(baca.length);
  const tinjau=t=>{
    get("timeline").value=t;
    get("timeline").dispatchEvent(new Event("input"));
  };
  for(let cam=0;cam<5;cam++){
    tinjau(0);gl.finish();
    function ukur(semua){
      window.semua=semua;
      segitiga=panggilan=salinan=0;
      const awal=performance.now();
      for(let i=0;i<40;i++)tinjau(i*.9);
      gl.finish();
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,baca);
      return {segitiga:Math.round(segitiga/40),panggilan:Math.round(panggilan/40),
        salinan:Math.round(salinan/40),
        ms:Math.round(performance.now()-awal)};
    }
    const penuh=ukur(true),potong=ukur(false);
    if(get("world").dataset.salinan&&(!potong.salinan||potong.salinan>penuh.salinan))
      throw Error("Jumlah instans di luar batas jalur penuh");
    const baris={kondisi:location.hash,kamera:get("camera").textContent,
      penuh,...potong,jejak:[],beda:0,maks:0,selisih:[]};
    for(const t of [2,9,15,22,29,35]){
      tinjau(t);
      gl.finish();
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,baca);
      window.semua=true;
      tinjau(t);
      gl.finish();
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,acuan);
      window.semua=false;
      const sebelum=baris.beda;
      for(let i=0;i<acuan.length;i++){
        const beda=Math.abs(baca[i]-acuan[i]);
        if(beda)baris.beda++;
        baris.maks=Math.max(baris.maks,beda);
      }
      let h=0;
      for(let i=0;i<baca.length;i++)h=Math.imul(h^baca[i],16777619);
      baris.jejak.push(h);
      if(baris.beda!==sebelum){
        // Pertahankan kegagalan pertama. Bedakan selisih pemangkasan dari
        // gambar yang berubah meskipun jalur render dan waktu tetap sama.
        const ulang=new Uint8Array(baca.length);
        const bedaUlang=(semua,awal)=>{
          window.semua=semua;
          tinjau(t);
          gl.finish();
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,ulang);
          let beda=0;
          for(let i=0;i<awal.length;i++)if(ulang[i]!==awal[i])beda++;
          return beda;
        };
        baris.selisih.push({t,beda:baris.beda-sebelum,penuh:bedaUlang(true,acuan),potong:bedaUlang(false,baca)});
      }
    }
    if(gl.getError()!==0)throw Error("WebGL");
    hasil.push(baris);
    get("camera").click();
  }
  const out=document.createElement("output");
  out.id="ukur";out.textContent=JSON.stringify(hasil);document.body.prepend(out);
});
