"use strict";

// Koordinat mengikuti Python: x ke timur, y tinggi, z ke utara. Miring positif ke kiri.
function buatKameraKejar(polisi,zJalan,lebar){
  let jam=-1,arah=0,lag=0,belok=0,angguk=0,terakhir=0;
  const putar=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function sampel(aktif,waktu,sudut,x,z,laju,setir=null){
    const dt=waktu-jam;
    if(!aktif||jam<0||dt<0||dt>=.25||waktu===0)lag=0;
    else if(dt>0){
      // Integrasi eksak saat arah berubah linier di antara dua sampel.
      const t=dt/.105;
      lag=lag*Math.exp(-t)+putar(sudut-arah)*Math.expm1(-t)/t;
      lag=Math.max(-.125,Math.min(.125,lag));
    }else if(Math.abs(putar(sudut-arah))>.0001)lag=0;
    // Redam respons kamera jelajah terhadap perubahan setir dan pengereman.
    if(!aktif||setir===null||jam<0||dt<0||dt>=.25||waktu===0){
      belok=angguk=0;
    }else if(dt>0){
      const kurva=laju*Math.tan(setir)/2.7;
      const percepatan=Math.max(-10,Math.min(6,(laju-terakhir)/dt));
      belok+=(Math.tanh(kurva*1.25)-belok)*-Math.expm1(-dt/.19);
      angguk+=(percepatan*.009-angguk)*-Math.expm1(-dt/.22);
    }
    terakhir=laju;jam=waktu;arah=sudut;
    const v=aktif?Math.min(1,Math.max(0,laju/33.33)):0;
    let tinggi=0,bidik=0;
    if(v>0&&Math.abs(z-zJalan)<lebar){
      // Dua respons suspensi berjarak satu wheelbase. Posisi lintasan
      // menentukan fase supaya jeda dan pemutaran ulang tetap konsisten.
      for(const pusat of polisi){
        if(Math.abs(x-pusat)>9)continue;
        const d=(x-pusat)*Math.sign(Math.cos(sudut));
        if(d< -1.8||d>8)continue;
        for(const poros of [1.35,-1.35]){
          const fase=(d+poros)/Math.max(5,laju);
          if(fase<0||fase>.48)continue;
          const ayun=.091*v*Math.exp(-fase*9)*Math.sin(fase*31);
          tinggi+=ayun;
          bidik+=poros*ayun*.61;
        }
      }
    }
    return {arah:sudut+lag,tinggi:3.05+tinggi-angguk*.46,bidik:1+bidik+angguk,
      skala:1.82-.18*v*v,samping:.86*belok};
  }
  return {sampel,reset(){jam=-1;}};
}

function buatSirkuit(canvas,data,saatHilang=()=>{}){
  let render,terakhir;
  const ulang=()=>{if(render&&terakhir)render(...terakhir);};
  render=bangunSirkuit(canvas,data,ulang);
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    render=null;
    saatHilang();
    const info=document.getElementById("fallback");
    info.textContent="Grafis 3D terhenti. Menunggu WebGL pulih.";
    info.hidden=false;
  });
  canvas.addEventListener("webglcontextrestored",()=>{
    const info=document.getElementById("fallback");
    try{
      render=bangunSirkuit(canvas,data,ulang);
      if(terakhir)render(...terakhir);
      info.hidden=true;
    }catch(error){
      render=null;
      info.textContent="Grafis belum pulih. Muat ulang halaman untuk mencoba lagi.";
      console.error(error);
    }
  });
  return (...args)=>{
    terakhir=args;
    if(render)render(...args);
  };
}

function bangunSirkuit(canvas, data, ulang) {
  // Pada jalur mobil, sampel MSAA yang bertumpuk pada irisan cahaya
  // menghasilkan piksel berbeda di frame identik. Gunakan supersampling.
  const gl = canvas.getContext("webgl", {alpha:false,antialias:false});
  if (!gl) throw Error("WebGL tidak tersedia");
  const kampung=data.kotaBebas&&globalThis.ASET_KAMPUNG;
  // Satu daftar posisi untuk kisi fisik dan arah arus pada shader aspal.
  const intervalKisi=7;
  const saluran=(data.kotaBebas?.ruasGang||[]).map(g=>{
    const kiri=g.barat+data.lebar+2,kanan=g.timur-data.lebar-2;
    const kisi=[];
    for(let x=kiri+3.5;x<kanan;x+=intervalKisi)kisi.push(x);
    return {g,kiri,kanan,kisi};
  });
  const bertekstur=kampung&&gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>8;
  const program = gl.createProgram();
  function shader(type, source) {
    const obj=gl.createShader(type);
    gl.shaderSource(obj, source);
    gl.compileShader(obj);
    if (!gl.getShaderParameter(obj,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(obj));
    gl.attachShader(program,obj);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 point, tint, pusatSalin, dimensiSalin;
    attribute vec4 warnaSalin;
    ${data.kotaBebas?"attribute vec3 normalPanel; varying vec3 halusPanel;":""}
    uniform bool salin;
    uniform mediump vec2 hembus;
    uniform vec3 eye, right, up, forward, origin;
    uniform mat3 axes;
    uniform vec2 scale;
    varying vec3 color, delta, world, lokal;
    varying float material;
    void main(){
      vec3 bentuk=salin?pusatSalin+point*dimensiSalin:point;
      ${data.kotaBebas?`
      // Tag 50?58 untuk kain dan 60?68 untuk daun. Bobot nol di titik ikat.
      if(tint.g>=100. && hembus.y>0.){
        float tag=floor(tint.g*.5);
        float lentur=(tag-(tag>=60.?60.:50.))*.125;
        float t=hembus.x;
        float gelombang=sin(t*2.1+point.x*.84+point.z*.48-lentur);
        float besar=lentur*hembus.y;
        if(tag>=60.){
          bentuk+=vec3(.15,.055,-.075)*besar*gelombang;
        }else{
          float lipat=sin(point.x*9.-t*4.2+lentur*3.);
          float ayun=.15*gelombang+.05*lipat;
          bentuk+=besar*vec3(.055*gelombang,ayun*ayun,ayun);
        }
      }`:""}
      vec3 d = origin + axes * bentuk - eye;
      float z = dot(d,forward);
      gl_Position=vec4(vec2(dot(d,right),dot(d,up))*scale, z*1.0005-0.2,z);
      gl_PointSize=tint.g>=42.?clamp(tint.r*scale.y/max(.1,z),1.,128.):1.;
      world=origin+axes*bentuk;
      ${data.kotaBebas?"halusPanel=axes*normalPanel;":""}
      lokal=bentuk;
      material=floor(tint.g*.5);
      color=tint-vec3(0.,2.*material,0.);
      ${data.kotaBebas?"if(material>=50.)material=material<60.&&abs(point.z+28.)<6.&&point.x<0.? .25:0.;":""}
      if(salin){
        color=warnaSalin.rgb*tint.r;
        material=warnaSalin.a;
        if(material==12.){
          // Interpolasi dulu, hitung jarak dari sudut di fragment shader.
          lokal=vec3(point.x+point.z,
            .5-point.y,fract(sin(dot(pusatSalin,vec3(.42,.73,.19)))*152.4));
        }
      }
      if(material==30.){
        material=salin?13.25:13.;
        lokal=point*dimensiSalin;
      }
      delta=d;
    }`);
  const turunan=gl.getExtension("OES_standard_derivatives");
  shader(gl.FRAGMENT_SHADER,(turunan?"#extension GL_OES_standard_derivatives : enable\n#define NORMAL_PERMUKAAN\n":"")+`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 color, delta, world, lokal;
    varying float material;
    uniform sampler2D papan, tekstur, bayang, agregat, beton, cahayaJalan;
    ${data.kotaBebas?"varying vec3 halusPanel;":""}
    ${bertekstur?"uniform sampler2D nusantara;":""}
    uniform samplerCube distrik;
    uniform bool pantulanKota,metalik;
    uniform sampler2D genangan;
    uniform bool aspalBasah,sebarAktif,film,pbr,oklusi;
    uniform bool volume,bloom,tetes,suasana,drainase;
    uniform vec4 proyeksiLampu;
    uniform vec2 ukuranFilm;
    vec3 sinema(vec3 c){
      if(!film)return c;
      ${data.kotaBebas?`
      // Kurva bahu halus mempertahankan perbedaan warna pada lampu terang.
      vec3 lebih=max(c-.63,vec3(0.));
      c=min(c,vec3(.63))+.35*lebih/(lebih+.35);
      `:""}
      vec2 p=gl_FragCoord.xy*ukuranFilm-.5;
      float y=dot(c,vec3(.2126,.7152,.0722));
      vec3 nada=mix(vec3(-.012,.001,.027),vec3(.034,.008,-.024),smoothstep(.12,.86,y));
      float bintik=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
      return ((c-.38)*1.058+.38+nada)*(1.-.24*dot(p,p))+.013*bintik;
    }
    uniform float lajuAir;
    uniform vec2 pikselLayar;
    uniform bool malam,senja,fajar,rinci,etalase;
    uniform vec2 cuaca;
    uniform mediump vec2 hembus;
    uniform float waktuLangit;
    float butir(vec2 p){return texture2D(tekstur,p).r;}
    vec3 sorotGenangan(vec3 warna){
      return warna*smoothstep(.36,.86,max(warna.r,max(warna.g,warna.b)));
    }
    // Rak berada di belakang kaca. Proyeksikan sinar pandang ke bidang
    // rak agar bingkai menutupi barang secara bertahap saat mobil lewat.
    vec3 isiRuko(vec2 kaca,vec3 arah,float jenis){
      vec2 rak=kaca+.29*arah.xy/max(.18,abs(arah.z))/vec2(1.6,1.85);
      vec2 tepi=min(rak,1.-rak);
      float dalam=smoothstep(-.02,.06,min(tepi.x,tepi.y));
      bool bengkel=jenis==1.,kopi=jenis==4.;
      vec2 petak=rak*(bengkel?vec2(2.,2.):kopi?vec2(6.,3.):jenis==5.?vec2(9.,4.):vec2(4.,3.));
      vec2 kotak=fract(petak);
      float acak=butir((floor(petak)+jenis*11.)*.057);
      vec3 kemasan=mix(vec3(.86,.25,.10),vec3(.96,.72,.26),smoothstep(.24,.47,acak));
      if(acak>.59)kemasan=mix(vec3(.11,.54,.54),vec3(.28,.41,.78),acak);
      float barang=(1.-smoothstep(.32,.42,abs(kotak.x-.5)))*
        (1.-smoothstep(.48,.56,kotak.y-.32*acak))*step(.09,acak);
      float label=1.-smoothstep(.06,.09,abs(kotak.y-.33));
      vec3 isi=mix(vec3(.14,.09,.08),mix(kemasan,vec3(.98,.9,.71),.75*label),barang);
      if(bengkel){
        float radius=length((kotak-.5)*vec2(1.,1.16));
        isi=vec3(.09,.12,.16)+vec3(.41,.49,.55)*(1.-smoothstep(.24,.28,radius));
        isi+=.23*(1.-smoothstep(.012,.032,abs(radius-.34)));
        isi*=.5+.5*smoothstep(.07,.11,radius);
      }else if(kopi){
        float tutup=smoothstep(.63,.69,kotak.y);
        isi*=vec3(.78,.55,.41);
        if(abs(kotak.x-.5)<.31&&kotak.y<.78)isi+=vec3(.61,.39,.18)*tutup;
      }else if(jenis==0.){
        // Nasi bungkus. Bidang segitiga lebih gelap di lipatan daun.
        float u=kotak.x-.5;
        u+=(acak-.5)*.23*kotak.y;
        float atas=.71+.19*acak-1.52*abs(u);
        float bungkus=1.-smoothstep(atas-.025,atas+.025,kotak.y);
        float lipat=smoothstep(.02,.05,u+.28*kotak.y-.13);
        vec3 daun=mix(vec3(.28,.46,.13),vec3(.55,.68,.21),lipat);
        daun*=.83+.17*cos((u-.11*kotak.y)*48.);
        float tali=1.-smoothstep(.016,.038,abs(u+.065*kotak.y));
        isi=mix(vec3(.23,.12,.055),mix(daun,vec3(.98,.81,.5),tali),bungkus);
      }else if(jenis==3.&&rak.y>.667){
        // Ketupat di rak atas warung soto.
        vec2 p=(kotak-vec2(.5,.44))*vec2(1.,1.06);
        vec2 anyam=vec2(p.x+p.y,p.x-p.y);
        float belah=1.-smoothstep(.37,.41,max(abs(anyam.x),abs(anyam.y)));
        float pola=mod(dot(floor(anyam*6.),vec2(1.)),2.);
        vec3 janur=mix(vec3(.52,.65,.18),vec3(.91,.82,.33),pola);
        float pita=1.-smoothstep(.025,.06,abs(abs(p.x)-.28*p.y));
        isi=mix(vec3(.22,.13,.065),janur,max(belah,pita*step(.3,p.y)));
      }else if(jenis<4.){
        // Mangkuk keramik bertumpuk di kedai bakso dan soto.
        float tingkat=floor(kotak.y*6.);
        float bibir=fract(kotak.y*6.);
        float mangkuk=1.-smoothstep(.31,.36,abs(kotak.x-.5)-.08*bibir);
        vec3 garis=jenis==2.?vec3(.12,.48,.32):vec3(.72,.21,.12);
        vec3 keramik=mix(vec3(.92,.86,.72),garis,smoothstep(.67,.84,bibir));
        isi=mix(vec3(.21,.12,.06),keramik*(.56+.44*bibir),mangkuk*step(tingkat,1.+3.*acak));
      }
      isi=mix(vec3(.62,.42,.25),isi,smoothstep(.07,.13,kotak.y));
      vec3 ruang=mix(vec3(.20,.13,.11),isi,dalam)*(.57+.43*rak.y);
      ruang+=vec3(1.,.78,.42)*smoothstep(.89,.99,kaca.y);
      vec3 pantul=malam?vec3(.09,.20,.33):vec3(.32,.55,.69);
      float kilau=fract(.6*kaca.x+.26*kaca.y-.42*arah.x);
      pantul+=vec3(.12,.17,.21)*(1.-smoothstep(.01,.09,abs(kilau-.55)));
      return mix(ruang,pantul,(malam?.14:.34)+.47*pow(1.-abs(arah.z),2.));
    }
    vec3 arahSurya(){
      return normalize(fajar?vec3(4.,1.,-.7):senja?vec3(-3.4,1.,.6):vec3(-.86,1.,.64));
    }
    vec3 langit(vec3 v){
      float y=max(v.y,0.);
      vec3 matahari=arahSurya();
      float sudut=max(dot(v,matahari),0.);
      vec3 cerah=mix(vec3(.98,.87,.73),vec3(.16,.51,.82),smoothstep(0.,.58,y));
      vec3 mendung=mix(vec3(.71,.76,.8),vec3(.26,.36,.48),y);
      // Kecepatan sudut berbeda untuk lapisan tipis di atas awan rendah.
      vec2 angin=vec2(.00064,-.00027)*waktuLangit;
      vec2 uv=v.xz/(.18+y)*.045;
      vec2 bawah=uv+angin;
      float tinggi=butir(uv*vec2(.53,1.18)+angin*.32);
      float awan=butir(bawah)*.52+butir(bawah*2.2)*.24+butir(bawah*5.)*.10+tinggi*.14;
      float tutup=smoothstep(.45,.68,awan+.08*cuaca.x)*smoothstep(.01,.2,y);
      float pinggir=tutup*(1.-tutup)*pow(sudut,4.);
      if(malam){
        float bintang=step(.996,butir(v.xz/(y+.25)*.82))*smoothstep(.12,.5,y);
        return mix(vec3(.13,.14,.27),vec3(.012,.029,.082),smoothstep(0.,.52,y))+
               vec3(.052,.056,.09)*tutup+vec3(bintang*.5)*(1.-cuaca.x)*(1.-tutup);
      }
      if(fajar){
        vec3 pagi=mix(vec3(1.,.73,.64),vec3(.24,.48,.72),smoothstep(.03,.54,y));
        vec3 awanPagi=mix(vec3(1.,.88,.75),vec3(.56,.61,.76),smoothstep(.09,.51,y));
        pagi=mix(pagi,awanPagi,tutup*.88);
        pagi+=vec3(1.,.69,.39)*(.38*pow(sudut,14.)+.46*pow(sudut,155.)+pinggir);
        pagi+=vec3(1.,.97,.82)*smoothstep(.9993,.9997,sudut)*(1.-.85*tutup);
        return mix(pagi,mendung*vec3(.95,.89,.99),cuaca.x*.82);
      }
      if(senja){
        vec3 langitSore=mix(vec3(1.,.53,.26),vec3(.24,.30,.58),smoothstep(.04,.65,y));
        vec3 awanSore=mix(vec3(1.,.77,.55),vec3(.37,.33,.51),smoothstep(.1,.57,y));
        vec3 warnaSore=mix(langitSore,awanSore,tutup*.81);
        warnaSore+=vec3(1.,.62,.23)*(.42*pow(sudut,10.)+.58*pow(sudut,140.));
        warnaSore+=vec3(1.,.96,.68)*smoothstep(.9993,.9997,sudut)*(1.-.85*tutup);
        warnaSore+=vec3(1.,.64,.28)*pinggir;
        return mix(warnaSore,mendung*vec3(.76,.62,.65),cuaca.x*.81);
      }
      vec3 warna=mix(cerah,vec3(1.,.98,.94),tutup*.87);
      warna+=vec3(1.,.84,.53)*(.43*pow(sudut,16.)+smoothstep(.998,.9999,sudut));
      return mix(warna+vec3(.4,.34,.25)*pinggir,mendung*(.85+.23*tutup),cuaca.x);
    }
    uniform vec4 mobil;
    uniform bool sorotArus,sorotTepi;
    float jarakJalan(vec2 p){
      ${data.kotaBebas?`vec2 d=abs(p-vec2(50.,60.)*floor(p/vec2(50.,60.)+.5));
      ${data.kotaBebas.ruasGang.map(g=>`if(p.x>=${g.barat}.&&p.x<=${g.timur}.)d.y=min(d.y,abs(p.y-(${g.z}.))*1.5);`).join("")}
      return min(d.x,d.y);`:"return max(abs(p.x)-100.,abs(p.y)-60.);"}
    }
    float lampuDekat(float maju,float sisi){
      float cone=1.-smoothstep(.4,1.,sisi/max(.1,1.3+.29*maju));
      return cone*smoothstep(1.7,4.,maju)*(1.-smoothstep(6.,29.,maju));
    }
    // Titik lampu jalan terdekat, sama dengan deretan tiang di bawah.
    vec2 lampu(vec2 p){
      float x=29.*clamp(floor(p.x/29.+.5),-3.,3.);
      float z=29.*clamp(floor((p.y+43.)/29.+.5),0.,2.)-43.;
      vec2 a=vec2(x,p.y<0.?-65.5:65.5)-p;
      vec2 b=vec2(p.x<0.?-105.5:105.5,z)-p;
      ${data.kotaBebas?`
      vec2 c=vec2(clamp(50.*floor(p.x/50.)+25.,-75.,75.),sign(p.y+.001)*5.5)-p;
      vec2 d=vec2(clamp(50.*floor((p.x-5.6)/50.+.5),-50.,50.)+5.6,sign(p.y+.001)*30.)-p;
      if(p.y>0.&&p.x<30.6)d.y=23.-p.y;
      if(dot(c,c)<dot(a,a))a=c;
      if(dot(d,d)<dot(b,b))b=d;
      vec2 e=vec2(p.x>8.&&p.y>0.?83.:-67.,sign(p.y+.001)*54.5)-p;
      if(dot(e,e)<dot(a,a))a=e;
      `:""}
      return dot(a,a)<dot(b,b)?a:b;
    }
    // Satukan warna dan emisi agar kusen dan ruangan gelap tetap bebas pijar.
    vec4 ruangMenara(){
      vec2 sel=vec2((world.x+world.z)/2.3,world.y*.25+.5);
      vec2 indeks=floor(sel);
      vec2 uv=fract(sel);
      float lantai=fract(sin(dot(vec2(floor(indeks.x/6.),indeks.y),vec2(3.3,5.71)))*43.);
      float acak=fract(sin(dot(indeks,vec2(7.3,3.1)))*87.);
      float kaca=smoothstep(.055,.14,uv.x)*(1.-smoothstep(.913,.96,uv.x));
      kaca*=1.-smoothstep(.127,.176,abs(uv.y-.5));
      float tirai=1.-.65*smoothstep(.485,.515,uv.y+.19*(acak-.46));
      float kusen=.71+.29*smoothstep(.012,.046,abs(uv.x-.51));
      float hidup=smoothstep(.48,.59,acak+.29*(lantai-.5));
      float nyala=kaca*tirai*kusen*hidup;
      vec3 nada=mix(vec3(.98,.69,.38),vec3(.43,.72,.96),smoothstep(.33,.71,lantai));
      return vec4(nada,nyala);
    }
    vec3 kotaMalam(vec3 dasar,vec4 ruang){
      vec2 p=world.xz;
      vec2 d=lampu(p);
      float terang=1.-smoothstep(0.,12.,length(d));
      vec3 hangat=vec3(1.,.62,.26);
      vec3 c=dasar*(vec3(.20,.27,.46)+hangat*terang*.85);
      if(world.y<7.&&color.r>=0.&&(material<.5||material>7.5)){
        vec3 cahaya=texture2D(cahayaJalan,p/288.+.5).rgb;
        c+=cahaya*(dasar+.06)*(1.-smoothstep(3.,7.,world.y));
      }
      if(color.r<0.) return dasar*1.36+vec3(.04,.05,.11);
      if(material>4.5&&material<5.5){
        if(sorotTepi&&world.y<2.1&&dasar.r>.8&&dasar.g>.5){
          vec2 r=p-mobil.xy;
          float maju=dot(r,mobil.zw);
          float sisi=abs(dot(r,vec2(-mobil.w,mobil.z)));
          return dasar+vec3(.18,.26,.39)*lampuDekat(maju,sisi);
        }
        return dasar;
      }
      if(material>3.5&&material<4.5){
        return mix(c,ruang.rgb,ruang.a);
      }else if(material>2.5&&material<3.5){
        float jendela=fract(sin(floor((p.x+p.y)*.44)+floor(world.y/3.)*12.)*42.);
        ${data.kotaBebas?`
        if(world.y>3.&&jendela>.38){
          float u=p.x+p.y;
          float tinggi=fract((world.y-.5)/3.);
          float lipat=.79+.12*sin(u*24.)+.07*sin(u*41.);
          float tirai=mix(1.,lipat,smoothstep(.41,.78,jendela));
          float kisi=smoothstep(.013,.052,abs(fract(u*.83)-.5));
          vec3 interior=mix(vec3(.34,.53,.64),vec3(1.,.67,.35),smoothstep(.54,.69,jendela));
          return mix(c,interior*tirai,(.44+.48*tinggi)*(.59+.41*kisi));
        }
        `:""}
        if(jendela>.38) return jendela>.7?vec3(.98,.68,.36):vec3(.22,.68,.81);
      }else if(material>1.5&&material<2.5) return dasar*1.55;
      else if(material>.5&&material<1.5) return dasar*vec3(.78,.73,.85);
      float tepi=jarakJalan(p);
      // Pantulan pendek di kanstin dan cat reflektif penanda belokan.
      if(sorotTepi&&tepi>6.&&tepi<8.8&&world.y<2.1){
        vec2 r=p-mobil.xy;
        float maju=dot(r,mobil.zw);
        float sisi=abs(dot(r,vec2(-mobil.w,mobil.z)));
        float berkas=lampuDekat(maju,sisi);
        float rendah=1.-smoothstep(.61,.94,world.y+.012*maju);
        c+=(dasar+.06)*vec3(.59,.64,.75)*berkas*rendah;
      }
      if(abs(world.y)<.16 && abs(tepi)<=6.){
        vec2 r=p-mobil.xy;
        float maju=dot(r,mobil.zw);
        float sisi=abs(dot(r,vec2(-mobil.w,mobil.z)));
        float lamp=lampuDekat(maju,sisi);
        c+=lamp*(dasar+.09)*vec3(1.08,1.15,1.24);
        float tail=(1.-smoothstep(.35,1.5,sisi))*(1.-smoothstep(0.,3.8,abs(maju+2.)));
        c+=vec3(1.,.035,.012)*tail*(.16+.55*cuaca.y);
        if(cuaca.x>0.){
          // Cari sumber sepanjang arah pantul lalu bandingkan sudut datang dan sudut pandang.
          vec2 arah=delta.xz/max(.1,length(delta.xz));
          float jarak=length(delta.xz);
          float sumber=min(9.,6.71*jarak/max(.25,-delta.y));
          vec2 pantul=lampu(p+arah*sumber)+arah*sumber;
          float majuLampu=dot(pantul,arah);
          float lintang=abs(dot(pantul,vec2(-arah.y,arah.x)));
          float lebar=.23+.046*max(0.,majuLampu);
          float inti=1.-smoothstep(.02,lebar,lintang);
          float sebar=1.-smoothstep(.0,lebar*2.3,lintang);
          float kilau=(inti*.53+sebar*.47)*smoothstep(-.9,2.,majuLampu)
                    *(1.-smoothstep(4.,19.,abs(majuLampu-sumber)));
          float riak=.25+.94*butir(p*.41)+.16*butir(p*1.74);
          c+=cuaca.x*(riak*hangat*kilau+vec3(.023,.054,.095)+lamp*.17);
        }
      }
      return c;
    }
    void main(){
      ${data.kotaBebas?`
      if(material>41.5&&material<42.5){
        // Lapisan optik terpisah agar proyektor di baliknya tetap terbaca.
        vec3 n=normalize(halusPanel),v=normalize(delta),r=reflect(v,n);
        float tepi=pow(clamp(1.-abs(dot(v,n)),0.,1.),4.);
        float atas=smoothstep(-.18,.48,r.y);
        float lis=pow(max(0.,1.-abs(r.y-.35)),42.);
        vec3 warna=mix(vec3(.045,.075,.106),vec3(.67,.8,.92),atas);
        if(pantulanKota)warna=mix(warna,textureCube(distrik,r,.7).rgb,.62);
        if(malam)warna*=.46;
        warna+=vec3(.61,.76,.89)*lis;
        gl_FragColor=vec4(warna,clamp(.09+.16*atas+.38*tepi+.29*lis,.08,.78));
        return;
      }
      if(material>42.5&&material<43.5){
        vec3 n=normalize(halusPanel),v=normalize(delta),r=reflect(v,n);
        float radius=length(lokal.xy);
        float tepi=pow(clamp(1.-abs(dot(n,v)),0.,1.),3.);
        float langit=smoothstep(-.1,.36,r.y);
        float kilau=pow(max(0.,1.-abs(r.y-.46)),22.);
        float ban=smoothstep(.249,.259,radius);
        float kontak=smoothstep(.02,.43,world.y);
        vec3 hasil=color*(.34+.56*langit+.18*kontak);
        hasil+=vec3(.74,.84,.96)*((.085*tepi+.33*kilau)*(1.-ban)+.021*ban*tepi);
        // Bidang bubut pelek, rongga di balik jari-jari dan cakram rem.
        // Pakai koordinat lokal supaya guratan tetap ikut berputar.
        float luar=abs(lokal.z);
        float bibir=smoothstep(.105,.122,luar)*(1.-ban);
        float baja=smoothstep(.31,.63,color.r)*bibir;
        if(pantulanKota&&bibir>.01){
          vec3 kota=textureCube(distrik,r,1.7).rgb;
          hasil+=kota*(.085*bibir+.29*baja);
        }
        hasil*=1.-.29*(1.-smoothstep(.083,.104,luar))*(1.-ban);
        float kilap=pow(max(0.,dot(r,arahSurya())),52.);
        hasil+=vec3(1.,.95,.84)*kilap*baja*.65;
        // Alur dinding samping ban mengapit bidang karet, dengan tepi
        // berbaur saat diameter roda pada layar mengecil.
        if(ban>.0&&luar>.108){
          float alur=min(abs(radius-.282),abs(radius-.308));
          float garis=1.-smoothstep(.0006,.0024,alur);
          hasil*=1.-.26*garis*(1.-smoothstep(6.,12.,length(delta)));
        }
        hasil*=.41+.59*kontak;
        if(malam)hasil*=vec3(.47,.56,.69);
        gl_FragColor=vec4(hasil,0.);
        return;
      }`:""}
      if(color.r< -1.5){
        vec3 lcd=texture2D(papan,color.gb).rgb;
        gl_FragColor=vec4(lcd*(malam?.84:1.),0.);
        return;
      }
      ${data.kotaBebas?`
      if(material>38.5&&material<39.5){
        vec2 q=2.*gl_PointCoord-1.;
        q.x*=1.22;
        float kabut=1.-smoothstep(.04,1.,dot(q,q));
        gl_FragColor=vec4(mix(vec3(.87,.92,1.),vec3(1.,.91,.77),color.b),kabut*color.g);
        return;
      }
      if(material>37.5&&material<38.5){
        vec2 q=2.*gl_PointCoord-1.;
        if(color.b>1.5){
          // Jejak memanjang dengan satu sisi terang dan satu sisi gelap.
          float sisi=q.x-.16*q.y*sign(color.b-3.);
          float alfa=(1.-smoothstep(.14,.49,abs(sisi)))*(1.-smoothstep(.64,1.,abs(q.y)));
          gl_FragColor=vec4(mix(vec3(.04,.085,.13),vec3(.72,.89,1.),smoothstep(-.11,.13,sisi)),alfa*color.g);
          return;
        }
        q.x*=1.+color.b*.32;
        float r=length(q);
        float tepi=smoothstep(.49,.84,r);
        float kilap=1.-smoothstep(.06,.36,length(q-vec2(-.24,-.39)));
        float bawah=smoothstep(.22,.79,q.y)*(1.-smoothstep(.7,.94,r));
        vec3 air=mix(vec3(.035,.075,.105),vec3(.68,.86,1.),bawah);
        air+=kilap*vec3(1.,.98,.84);
        float alfa=(.09+.37*tepi+.66*kilap+.58*bawah)*(1.-smoothstep(.81,1.,r));
        gl_FragColor=vec4(air,alfa*color.g);
        return;
      }`:""}
      if(material>30.5){
        float jarak=length(delta);
        float pudar=smoothstep(.55,2.3,jarak)*(1.-smoothstep(8.,16.,jarak));
        vec3 warna=malam?vec3(.69,.82,1.):vec3(.86,.93,1.);
        ${data.kotaBebas?`
        if(malam)warna=mix(warna,vec3(1.,.79,.48),color.b);
        `:""}
        gl_FragColor=vec4(warna,pudar*color.g*(.18+.82*color.r));
        return;
      }
      if(material>24.5){
        if(material<26.5){
          // Penampang melintang menyimpan koordinat kedua di [-4,-2].
          bool lintang=color.b< -1.;
          float v=lintang?color.b+3.:0.;
          float d=max(0.,1.-color.r*color.r-v*v);
          float debu=(.22+.78*cuaca.x)*(.88+.12*butir(world.xz*.16+world.y*.031));
          vec3 nada=material<25.5?vec3(1.,.74,.42):vec3(.77,.89,1.);
          float kuat=(lintang?1.:pow(max(0.,1.-color.b),1.8))*d*d*debu*color.g;
          gl_FragColor=vec4(nada*kuat,1.);
        }else{
          float r=length(color.rb);
          vec3 neon=material<27.5?vec3(1.,.33,.14):material<28.5?vec3(.21,.74,1.):vec3(1.,.7,.37);
          gl_FragColor=vec4(neon*color.g*pow(max(0.,1.-r),2.6),1.);
        }
        return;
      }
      if(material>21.5&&material<23.5){
        gl_FragColor=vec4(1.);
        return;
      }
      if(material>20.5&&material<21.5){
        vec2 bulat=2.*gl_PointCoord-1.;
        if(dot(bulat,bulat)>1.)discard;
        vec3 air=malam?vec3(.38,.51,.65):vec3(.69,.77,.84);
        if(malam)air+=vec3(.44,.015,.004)*(color.b==0.?cuaca.y:max(0.,color.b));
        gl_FragColor=vec4(air*(.53+.46*color.g+.14*bulat.y),0.);
        return;
      }
      // Trim kabin memakai koordinat lokal agar tekstur ikut berputar bersama setir.
      if(material>17.5&&material<20.5){
        vec2 uv=vec2(lokal.x+lokal.z,lokal.y+.35*lokal.x);
        float serat=butir(uv*2.7)-.5;
        float cahaya=.58+.42*smoothstep(-.65,.8,lokal.y);
        vec3 lapisan=color*cahaya;
        #ifdef NORMAL_PERMUKAAN
        if(pbr){
          bool kulit=material<18.5;
          vec4 pola=texture2D(tekstur,uv*(kulit?vec2(.72,.94):vec2(.028,1.25)));
          vec2 seratN=(pola.gb*2.-1.)*(kulit?vec2(.19,.16):vec2(.011,.085));
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          vec3 poros=abs(n.y)>.94?vec3(mobil.z,0.,mobil.w):vec3(0.,1.,0.);
          vec3 t=normalize(cross(poros,n));
          n=normalize(n+t*seratN.x+cross(n,t)*seratN.y);
          vec3 v=normalize(-delta);
          float kasar=clamp((kulit?.69:.31)+(pola.a-.55)*.38,.19,.92);
          vec3 l=normalize(vec3(mobil.z,.63,mobil.w));
          float nh=clamp(abs(dot(n,normalize(v+l))),0.,1.);
          float tepi=1.-min(1.,abs(dot(n,v)));
          float kilau=pow(nh,2./(kasar*kasar))*(1.-kasar);
          lapisan+=vec3(.92,.94,1.)*((kulit?.085:.23)*kilau+.031*tepi*tepi);
        }
        #endif
        if(material<18.5){
          lapisan+=vec3(.035,.038,.044)*serat;
        }else if(material<19.5){
          float gurat=butir(uv*vec2(.17,3.6));
          lapisan+=vec3(.07,.08,.11)*(gurat-.42+.57*cos(uv.x*8.+uv.y*6.));
        }else{
          gl_FragColor=vec4(color*(malam?1.28:.7),1.);
          return;
        }
        if(malam){
          lapisan=lapisan*vec3(.32,.44,.62)+vec3(.007,.017,.026);
          ${data.kotaBebas?`
          if(suasana){
            // Pantulan panel instrumen dan lis pintu pada kulit dasbor.
            float layar=1.-smoothstep(.05,.42,length((lokal-vec3(.51,.88,-.31))*vec3(1.,1.8,.8)));
            float lis=1.-smoothstep(.0,.069,abs(lokal.y-.709));
            float pintu=1.-smoothstep(.0,.12,abs(abs(lokal.z)-.75));
            lapisan+=vec3(.018,.108,.135)*layar+vec3(.022,.127,.16)*lis*(.45+.55*pintu);
          }`:""}
          // Warna ruko masuk dari jendela terdekat. Proyeksi dalam
          // koordinat dunia membuat sorot tetap mengikuti posisi replay.
          if(etalase){
            vec2 sisi=vec2(-mobil.w,mobil.z);
            float lintang=dot(world.xz-mobil.xy,sisi);
            vec2 d=lampu(world.xz);
            float maju=dot(d,mobil.zw);
            float masuk=smoothstep(-3.,1.,maju)*(1.-smoothstep(2.,11.,maju));
            float sorot=masuk*(1.-smoothstep(3.,10.,abs(dot(d,sisi))));
            vec3 kiri=texture2D(cahayaJalan,(world.xz+sisi*7.)/288.+.5).rgb;
            vec3 kanan=texture2D(cahayaJalan,(world.xz-sisi*7.)/288.+.5).rgb;
            vec3 cahayaSamping=mix(kanan,kiri,smoothstep(-.8,.8,lintang));
            float tepi=smoothstep(.54,.86,world.y);
            vec3 pantul=vec3(1.,.67,.32)*sorot+.65*cahayaSamping;
            lapisan+=pantul*(.048+.48*color)*tepi;
          }
        }
        else if(senja)lapisan*=vec3(1.15,.95,.85);
        gl_FragColor=vec4(lapisan,0.);
        return;
      }
      if(material>15.5&&material<17.5){
        float r=length(color.rb);
        float halo=.35*pow(max(0.,1.-r),2.)+.57*(1.-smoothstep(0.,.27,r));
        vec3 lampuMobil=material>16.5?vec3(1.,.035,.008):vec3(.68,.79,1.);
        gl_FragColor=vec4(lampuMobil*halo*color.g,1.);
        return;
      }
      // Dua jejak lampu di jalan. Kanal hijau menyimpan kuat cahaya,
      // merah posisi melintang dan biru jarak relatif dari sumber.
      if(material>13.5&&material<15.5){
        float butiran=butir(world.xz*5.);
        float tepi=abs(color.r+.32*(butiran-.5));
        float inti=1.-smoothstep(0.,.27,tepi);
        float sebar=1.-smoothstep(.08,1.,tepi);
        float intensitas=(.64*inti+.36*sebar)*(.36+butiran)*color.g;
        intensitas*=smoothstep(0.,.12,color.b)*(1.-smoothstep(.14,1.,color.b));
        vec3 warna=material>14.5?vec3(1.,.042,.014):vec3(.68,.81,1.);
        gl_FragColor=vec4(warna*intensitas,1.);
        return;
      }
      if(material>10.5&&material<11.5){
        if(color.g>.125&&color.g<.375){
          // Potong sinar dari tanah ke bohlam pada ketinggian bodi dan atap.
          vec2 p=lokal.xz;
          float h=proyeksiLampu.z;
          bool motor=h<1.2,bus=h>1.8;
          float bawah=motor?.59:.83;
          vec2 alas=mix(p,proyeksiLampu.xy,bawah/6.71);
          vec2 atap=mix(p,proyeksiLampu.xy,h/6.71);
          vec2 a=abs(alas)-(motor?vec2(.97,.19):vec2(2.12,.76));
          vec2 b=abs(atap+vec2(bus?.04:.18,0.))-(motor?vec2(.34,.18):bus?vec2(1.86,.71):vec2(1.13,.64));
          float bodi=length(max(a,vec2(0.)))+min(max(a.x,a.y),0.)-.13;
          float kabin=length(max(b,vec2(0.)))+min(max(b.x,b.y),0.)-.115;
          float halus=.12+.016*length(proyeksiLampu.xy);
          float tutup=min(smoothstep(-halus,halus,bodi),smoothstep(-halus*h,halus*h,kabin));
          gl_FragColor=vec4(.024,.027,.058,proyeksiLampu.w*(1.-tutup));
          return;
        }
        vec2 d=abs(color.rb);
        float alpha=(1.-smoothstep(.61,1.,d.x))*(1.-smoothstep(.48,1.,d.y));
        float pekat=.68*alpha;
        if(color.g>.5){
          // Titik kontak mengikuti poros kupe, terpisah dari bayangan bodi.
          vec2 r=world.xz-mobil.xy;
          vec2 poros=vec2(dot(r,mobil.zw),dot(r,vec2(-mobil.w,mobil.z)));
          vec2 ban=(abs(poros)-vec2(1.4285,.795))/vec2(.34,.22);
          float tapak=1.-smoothstep(.15,1.,dot(ban,ban));
          pekat+=.86*tapak*(1.-pekat);
        }
        gl_FragColor=vec4(.022,.025,.049,pekat);
        return;
      }
      if(material>6.5&&material<7.5){
        gl_FragColor=vec4(sinema(langit(normalize(delta))),0.);
        return;
      }
      if(material>5.5&&material<6.5){
        float r=length(color.rb);
        float halo=.34*pow(max(0.,1.-r),3.)+.48*(1.-smoothstep(0.,.19,r));
        gl_FragColor=vec4(vec3(1.,.72,.32)*halo,1.);
        return;
      }
      float fog=smoothstep(0.08,1.,length(delta/340.));
      // Puncak di atas lapisan kabut lembah tetap terbaca saat kering.
      if(world.x>160.&&world.y>35.)
        fog*=1.-.36*smoothstep(35.,72.,world.y)*(1.-.8*cuaca.x);
      bool toko=material>2.5&&material<3.5&&color.r>1.5;
      vec3 surface=toko?vec3(.19,.29,.36):color.r<0.?texture2D(papan,vec2(.5*color.g,color.b)).rgb:color;
      ${data.kotaBebas?`
      // Empat kelopak kawung. Motif mengikuti kain sebelum deformasi angin.
      if(material>.24&&material<.26){
        vec2 q=fract(lokal.xy*3.25)-.5;
        vec2 r=abs(q)-.25;
        float oval=length(vec2(r.x+r.y,2.25*(r.x-r.y)));
        float garis=1.-smoothstep(.025,.065,abs(oval-.37));
        float inti=1.-smoothstep(.045,.095,length(q));
        float motif=max(garis,inti)*(1.-smoothstep(9.,24.,length(delta)));
        surface=mix(surface,vec3(.96,.73,.39),motif*.86);
      }`:""}
      ${bertekstur?`
      if(material<.5&&color.r>64.){
        float kode=color.g*32.;
        float id=mod(floor(kode),8.);
        vec2 sel=vec2(mod(id,4.),floor(id*.25));
        vec2 uv=fract(vec2(color.r-128.,color.b));
        vec4 albedo=texture2D(nusantara,(sel+.008+.984*uv)*vec2(.25,.5));
        if(albedo.a<.45)discard;
        surface=albedo.rgb*(fract(kode)*1.5);
        if(kode>=16.)surface*=vec3(.62,.91,.85);
        else if(kode>=8.)surface*=vec3(1.,.74,.48);
      }`:""}
      float talang=0.,buih=0.;
      vec2 arusKisi=vec2(0.);
      vec2 pecahan=vec2(0.);
      float altitude=abs(normalize(delta).y);
      if(material>7.5&&material<8.5){
        vec2 uv=world.xz;
        float grain=butir(uv*.16)-.5;
        float aus=butir(uv*.011)-.5;
        float sumbu=jarakJalan(uv);
        float jejak=1.-smoothstep(.08,.62,abs(abs(abs(sumbu)-2.8)-.8));
        surface=vec3(.292,.304,.326)+grain*.092+aus*.065-jejak*.034;
        vec3 batu=texture2D(agregat,uv/5.).rgb;
        pecahan=vec2(batu.r-.40,butir(uv.yx*.16)-.5);
        surface+=(batu-.40)*.72;
        // Tambalan dan lapis perekat tetap memakai tekstur dan pantulan aspal.
        if(color.r>.5){
          float beda=1.-smoothstep(15.,47.,length(delta));
          float gelap=color.r>.8?.43:.19;
          surface*=1.-beda*(gelap+.055*aus+.04*grain);
        }
        // Debu menumpuk dekat kanstin, lalu menggelap ketika basah.
        float bahu=smoothstep(5.34,6.,abs(sumbu)+.21*aus);
        surface=mix(surface,vec3(.39,.35,.31)+grain*.25,bahu*(.52-.28*cuaca.x));
        // Cekungan di antara marka tepi dan kanstin. Pakai derau yang sudah
        // dibaca agar detail kering tidak membutuhkan sampel tekstur baru.
        float pinggir=abs(sumbu)+.08*aus+.035*grain;
        talang=smoothstep(5.72,5.87,pinggir);
        surface*=1.-talang*(.18+.19*cuaca.x);
        ${data.kotaBebas?`
        if(drainase&&cuaca.x>.01&&sumbu>4.8&&length(delta)<32.){
          float tepi=9.,tujuan=0.;
          ${saluran.filter(s=>s.kisi.length).map(({g,kiri,kanan,kisi})=>`
          if(uv.x>=${kiri.toFixed(2)}&&uv.x<=${kanan.toFixed(2)}){
            tepi=uv.y-(${g.z.toFixed(2)});
            float pertama=${kisi[0].toFixed(2)};
            tujuan=clamp(pertama+${intervalKisi}. *floor((uv.x-pertama)/${intervalKisi}.+.5),pertama,${kisi.at(-1).toFixed(2)});
          }`).join("")}
          float sisi=4.-abs(tepi);
          if(sisi>=0.&&sisi<.72){
            float dx=uv.x-tujuan;
            float jarak=length(vec2(dx,sisi*1.55));
            float dekat=1.-smoothstep(.35,1.12,jarak);
            float lebar=.23+.24*dekat+.075*aus;
            float aliran=(1.-smoothstep(lebar-.09,lebar+.12,sisi+.037*grain))
              *(1.-smoothstep(17.,32.,length(delta)))*cuaca.x;
            // Puncak gelombang menuju kisi dari kedua sisi.
            float fase=jarak*13.+waktuLangit*6.8+2.6*sin(sisi*37.+aus*3.);
            float riak=sin(fase)+.42*sin(fase*1.61+grain*1.6);
            aliran*=1.-smoothstep(3.12,3.52,abs(dx));
            arusKisi=aliran*riak*vec2(-dx,sign(tepi)*sisi)/max(.12,jarak);
            buih=aliran*(.18+.82*dekat)*smoothstep(.68,1.34,riak+grain*.6);
            talang=max(talang,aliran);
            surface*=1.-aliran*.16;
          }
        }`:""}
        surface*=1.-.29*cuaca.x;
        float air=cuaca.x*max(talang,smoothstep(.38,.65,butir(uv*.03)));
        if(!malam&&!aspalBasah)surface=mix(surface,vec3(.65,.74,.82),air*pow(1.-altitude,3.)*.64);
      }
      if(material>8.5&&material<9.5){
        surface=mix(vec3(.26,.41,.16),vec3(.53,.64,.33),butir(world.xz*.025));
        surface+=(butir(world.xz*.19)-.5)*.11;
      }
      if(material>11.5&&material<12.5){
        vec2 uv=vec2(world.x+world.z,world.y);
        surface*=.44+.72*texture2D(beton,uv/5.).rgb;
        surface*=.73+.27*smoothstep(0.,1.6,world.y);
      }
      bool pelataran=material>12.5&&material<13.5&&abs(world.y)<.001;
      float nat=0.;
      if(material>12.5&&material<13.5){
        vec2 uv=world.xz;
        surface*=.47+.63*texture2D(beton,uv/3.).rgb;
        vec2 ubin=abs(fract(uv*1.5)-.5);
        nat=smoothstep(.474,.5,max(ubin.x,ubin.y));
        surface*=1.-.29*nat;
        if(oklusi&&material>13.1){
          // Pijakan dua pasang kaki dan bidang teduh di bawah bangku.
          vec2 p=vec2(abs(lokal.x),lokal.z);
          vec2 meja=vec2(p.x-.882,abs(p.y+.23)-.238);
          vec2 kursi=vec2(p.x-.727,abs(p.y-.44)-.122);
          float kaki=min(length(meja),length(kursi));
          float teduh=min(max(p.x-.9,abs(p.y+.23)-.19),
                          max(p.x-.76,abs(p.y-.44)-.09));
          surface*=.48+.52*smoothstep(.025,.17,kaki);
          surface*=.68+.32*smoothstep(-.07,.25,teduh);
        }
        if(pelataran)surface*=1.-cuaca.x*(.32+.14*nat);
      }
      if(material>9.5&&material<10.5){
        float fresnel=pow(1.-altitude,3.);
        float bagian=smoothstep(.81,1.36,world.y);
        surface=mix(surface,vec3(.31,.55,.69),.09+.35*fresnel);
        surface*=.55+.63*bagian;
        // Gradasi kaca juga tersedia jika perangkat tidak mendukung turunan GLSL.
        float sapuan=fract((world.x+world.z)*.21+world.y*.36+normalize(delta).x*.7);
        surface+=vec3(.09,.13,.17)*smoothstep(.64,.68,sapuan)*(1.-smoothstep(.75,.83,sapuan));
      }
      if(material>3.5&&material<4.5&&!malam){
        vec2 sel=vec2((world.x+world.z)/2.3,world.y/4.);
        float variasi=fract(sin(dot(floor(sel),vec2(7.3,3.1)))*87.);
        surface*=.76+.43*variasi;
        surface+=vec3(.03,.075,.1)*smoothstep(5.,42.,world.y);
        float kisi=abs(fract(sel.x*2.)-.5);
        surface*=1.-.41*smoothstep(.423,.5,kisi);
        surface+=vec3(.15,.14,.1)*pow(max(0.,dot(normalize(delta),-arahSurya())),8.)*variasi;
      }
      if(material>2.5&&material<3.5&&!malam){
        float tinggi=mod(world.y-.46,3.)/1.86;
        surface+=vec3(.12,.21,.27)*smoothstep(.3,.95,tinggi);
        surface*=.68+.35*butir(floor(world.xz*.4)*.15);
      }
      bool tembok=material>11.5&&material<12.5;
      bool jalan=material>7.5&&material<8.5;
      bool cat=material>.5&&material<1.5;
      bool besi=material>23.5;
      vec2 bidang=vec2(world.x+world.z,world.y);
      float jarakDetail=1.-smoothstep(14.,44.,length(delta));
      ${data.kotaBebas?`
      // Serat sepanjang kusen dan papan jalusi. Koordinat dunia menjaga
      // pola tetap melekat juga saat dilihat lewat kamera pantulan.
      float sisiTeras=abs(world.z-30.);
      if(pbr&&material<.5&&color.r>=0.&&jarakDetail>0.&&abs(world.x+25.)<16.
          &&sisiTeras>5.51&&sisiTeras<5.98&&world.y>.1&&world.y<4.58){
        vec2 kayu=world.y>3.8?bidang.yx:bidang;
        float simpul=butir(kayu*vec2(.019,.009));
        kayu.x+=.052*simpul;
        float serat=butir(kayu*vec2(.21,.006));
        float lapuk=smoothstep(.49,.83,simpul+.23*serat)*(1.-smoothstep(.12,.86,world.y));
        surface*=mix(vec3(1.),vec3(.69+.52*serat)+vec3(.19,.23,.24)*lapuk,jarakDetail);
      }`:""}
      float karat=0.;
      float basahTembok=0.,reliefDinding=0.;
      if(pbr&&tembok&&jarakDetail>0.){
        vec2 batu=bidang*vec2(2.3,5.4);
        batu.x+=.5*mod(floor(batu.y),2.);
        vec2 garis=abs(fract(batu)-.5);
        float mortar=smoothstep(.415,.493,max(garis.x,garis.y));
        float tua=butir(bidang*.004)+.27*butir(bidang*.023);
        float usia=clamp(lokal.z,0.,1.);
        float kelupas=smoothstep(.79,.94,tua+.16*(usia-.5));
        vec3 bata=mix(vec3(.48,.245,.151),vec3(.66,.51,.39),mortar);
        bata*=.81+.32*butir((floor(batu)+.5)/256.);
        float retak=abs(fract(bidang.x*.53+.28*sin(bidang.y*2.)+.16*tua+.032*butir(bidang*.072))-.5);
        float celah=(1.-smoothstep(.003,.014,retak))*smoothstep(.47,.65,tua);
        surface=mix(surface,bata,kelupas*jarakDetail)*(1.-.55*celah*jarakDetail);
        float lembap=(1.-smoothstep(.1,1.05,world.y))*(.55+.45*tua);
        surface=mix(surface,surface*vec3(.49,.63,.54),lembap*jarakDetail);
        ${data.kotaBebas?`
        // Aliran air di bawah lis, cat belang dan plester kasar di dekat kamera.
        float bawahLis=fract((.2-world.y)/3.);
        float alur=butir(bidang*vec2(.031,.002));
        float rembes=smoothstep(.47,.81,alur+.08*tua)*(1.-smoothstep(.0,.69,bawahLis));
        // Air terkumpul di pori plester, nat dan bagian bawah tembok.
        float pasir=butir(bidang*.28)-.5;
        float nat=mortar*kelupas;
        float pori=smoothstep(.15,.44,pasir)*smoothstep(.54,.84,tua);
        reliefDinding=(.0018*pasir-.009*nat-.012*kelupas-.005*celah-.003*pori)*jarakDetail;
        basahTembok=clamp(.18*lembap+cuaca.x*(.16+.5*rembes+.31*lembap+.22*nat),0.,1.)*jarakDetail;
        surface*=1.-vec3(.26,.22,.16)*basahTembok-.16*pori*jarakDetail;
        float lumut=smoothstep(.58,.8,alur+.21*tua)*lembap*jarakDetail;
        surface=mix(surface,surface*vec3(.57,.78,.45),lumut);
        surface*=1.+jarakDetail*(.16*pasir+.23*(tua-.63));
        surface*=1.-jarakDetail*rembes*vec3(.4,.35,.29)*(.62+.38*cuaca.x);
        `:""}
      }
      if(oklusi&&tembok){
        float lantai=1.-smoothstep(.0,.91,world.y);
        float lis=1.-smoothstep(.0,.21,abs(mod(world.y-.14,3.)-.0));
        float tepi=1.-smoothstep(.0,.048,.5-abs(fract(lokal.x)-.5));
        float atap=1.-smoothstep(.0,.103,abs(lokal.y));
        surface*=1.-.29*lantai-.16*lis-.14*tepi-.23*atap;
      }
      if(pbr&&(besi||(cat&&color.b>color.r*1.24&&color.b>color.g*1.13))&&jarakDetail>0.){
        vec2 baja=besi?bidang:vec2(lokal.x+lokal.z,lokal.y);
        float bintik=butir(baja*.017)+.32*butir(baja*.137);
        karat=smoothstep(.79,1.02,bintik)*(1.-smoothstep(.07,besi?2.4:.5,baja.y))*jarakDetail;
        surface=mix(surface,vec3(.38,.143,.054),karat*.88);
        if(besi)surface*=.83+.17*cos(baja.y*83.);
      }
      vec4 ruang=vec4(0.);
      if(malam&&material>3.5&&material<4.5)ruang=ruangMenara();
      vec3 lit=malam?kotaMalam(surface,ruang):surface;
      #ifdef NORMAL_PERMUKAAN
      // BRDF mikrofaset GGX, Smith dan Fresnel Schlick.
      if(pbr&&jarakDetail>0.&&!toko&&color.r>=0.&&(besi||material<1.5||material>7.5&&material<13.5)){
        vec3 n0=normalize(cross(dFdx(world),dFdy(world)));
        ${data.kotaBebas?"if(dot(halusPanel,halusPanel)>.1)n0=normalize(halusPanel);":""}
        vec3 v0=normalize(-delta);
        if(dot(n0,v0)<0.)n0=-n0;
        vec3 t0=normalize(cross(abs(n0.y)>.95?vec3(0.,0.,1.):vec3(0.,1.,0.),n0));
        vec2 p0=cat?vec2(lokal.x+lokal.z,lokal.y+lokal.x*.28):abs(n0.y)>.7?world.xz:bidang;
        vec4 dataM=texture2D(tekstur,p0*(cat?.34:.105));
        vec2 xy=(dataM.gb*2.-1.)*(cat?.016:jalan?.28:.116);
        vec3 n1=normalize(n0+xy.x*t0+xy.y*cross(n0,t0));
        ${data.kotaBebas?`
        if(tembok){
          // Batasi kemiringan normal pada tepi bata dan retakan.
          vec3 dx=dFdx(world),dy=dFdy(world);
          vec3 u=cross(dy,n0),v=cross(n0,dx);
          float det=dot(dx,u);
          vec3 lereng=(dFdx(reliefDinding)*u+dFdy(reliefDinding)*v)*sign(det)/max(abs(det),.000001);
          n1=normalize(n1-lereng/max(1.,length(lereng)*1.6));
        }`:""}
        float kasar=clamp((cat?.24:besi?.44:tembok?.82:.69)+(dataM.a-.56)*(cat?.09:.55)+karat*.32-basahTembok*.38-(jalan?.31:.05)*cuaca.x,.16,.96);
        vec3 l0=malam?normalize(vec3(.26,1.,.38)):normalize(arahSurya());
        vec3 h0=normalize(l0+v0);
        float nl=max(0.,dot(n1,l0)),nv=max(.04,dot(n1,v0)),nh=max(0.,dot(n1,h0));
        float a2=kasar*kasar*kasar*kasar;
        float d=nh*nh*(a2-1.)+1.;
        float k=(kasar+1.)*(kasar+1.)*.125;
        float spec=a2/(12.56637*d*d*mix(nv,1.,k)*mix(nl,1.,k)+.0001);
        vec3 f0=mix(vec3(.04),surface,(cat?.42:besi?.68:0.)*(1.-karat));
        vec3 f=f0+(1.-f0)*pow(1.-clamp(dot(h0,v0),0.,1.),5.);
        vec3 lampu=malam?vec3(.18,.14,.09):vec3(1.,.96,.86);
        lit+=jarakDetail*lampu*(min(f*spec,vec3(.5))*nl+surface*(nl-.6)*.13);
      }
      #endif
      if(toko&&etalase&&length(delta)<42.){
        vec3 arah=normalize(color.b>9.?delta.zyx:delta);
        vec3 isi=isiRuko(vec2(color.r-2.,color.g),arah,mod(floor(color.b+.5),10.));
        lit=mix(isi,lit,smoothstep(19.,42.,length(delta)));
      }
      #ifdef NORMAL_PERMUKAAN
      if((material>.5&&material<1.5)||(material>9.5&&material<10.5)){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 v=normalize(delta);
        ${data.kotaBebas?"if(dot(halusPanel,halusPanel)>.1)n=normalize(halusPanel);":""}
        bool catLogam=metalik&&material<1.5;
        if(catLogam){
          // Lengkungan panel lokal membelokkan pantulan di sepanjang pintu dan kap.
          vec3 maju=vec3(mobil.z,0.,mobil.w),sisi=vec3(-mobil.w,0.,mobil.z);
          vec3 lengkung=maju*lokal.x*.046+sisi*lokal.z*.19;
          lengkung.y=(lokal.y-.51)*.54;
          vec3 arah=maju*lokal.x+sisi*lokal.z+vec3(0.,lokal.y-.4,0.);
          n=normalize(n+sign(dot(n,arah))*(lengkung-n*dot(n,lengkung))${data.kotaBebas?"*.22":""});
        }
        if((pantulanKota||metalik)&&material>9.5){
          // Sedikit kelengkungan optik pada kaca depan, belakang dan jendela samping kupe.
          vec3 maju=vec3(mobil.z,0.,mobil.w),sisi=vec3(-mobil.w,0.,mobil.z);
          vec3 lentur=abs(dot(n,maju))>.35?sisi*lokal.z*.082:maju*lokal.x*.042;
          lentur.y=(lokal.y-1.06)*.17;
          n=normalize(n+sign(dot(n,lokal.x*maju+lokal.z*sisi))*lentur);
        }
        float embun=0.,kilauAir=0.;
        // Butir air melekat di ruang lokal. Redam pola halus saat kamera menjauh.
        if((rinci||(pbr&&material>9.5&&length(delta)<11.))&&cuaca.x>.01){
          vec3 b=abs(cross(dFdx(lokal),dFdy(lokal)));
          vec2 uv=b.y>max(b.x,b.z)?lokal.xz:(b.x>b.z?lokal.zy:lokal.xy);
          vec2 grid=uv*21.;
          float lebar=max(.04,length(fwidth(grid)));
          float dekat=1.-smoothstep(.22,.58,lebar);
          vec2 sel=floor(grid);
          vec3 acak=fract(vec3(sel.xyx)*vec3(.1031,.1030,.0973));
          acak+=dot(acak,acak.yzx+33.33);
          acak=fract((acak.xxy+acak.yzz)*acak.zyx);
          vec2 p=fract(grid)-.22-acak.xy*.56;
          float r=mix(.045,.21,acak.z*acak.z);
          float tetes=1.-smoothstep(r-lebar*.5,r+lebar*.5,length(p));
          float biasAir=1.-smoothstep(.0,r*.76+lebar*.4,length(p+vec2(-.28,.38)*r));
          float basah=dekat*cuaca.x*tetes*smoothstep(.07,.31,acak.x);
          kilauAir=basah*biasAir;
          if(pbr&&material>9.5){
            embun=basah;
            vec3 t=normalize(cross(abs(n.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
            n=normalize(n+(t*p.x+cross(n,t)*p.y)*embun*2.6);
          }
        }
        vec3 pantul=reflect(v,n);
        float pinggir=pow(max(0.,1.-abs(dot(v,n))),3.);
        float kilap=pow(max(dot(pantul,arahSurya()),0.),42.-embun*24.);
        vec3 lingkungan=mix(vec3(.105,.14,.18),vec3(.66,.83,.98),smoothstep(-.12,.55,pantul.y));
        // Lingkungan analitis. Siluet berubah dengan sudut kamera dan posisi kendaraan.
        vec2 proyeksi=world.xz+pantul.xz*19.;
        float blok=floor((proyeksi.x+proyeksi.y)*.105);
        float tinggi=.12+.32*fract(sin(blok*12.47)*341.7);
        float siluet=1.-smoothstep(tinggi-.012,tinggi+.012,pantul.y);
        float kaca=step(9.5,material);
        vec3 langitKaca=mix(vec3(.54,.68,.83),vec3(.16,.38,.62),max(0.,pantul.y));
        langitKaca=mix(langitKaca,vec3(.53,.59,.65),cuaca.x*.85);
        lingkungan=mix(lingkungan,langitKaca,kaca*.8);
        lingkungan=mix(lingkungan,vec3(.076,.107,.152),siluet*.76);
        if(malam){
          lingkungan*=vec3(.19,.27,.42);
          float neon=smoothstep(.39,.49,abs(fract((proyeksi.x+proyeksi.y)*.13)-.5));
          lingkungan+=siluet*neon*vec3(.34,.22,.11);
        }
        float lapis=material>9.5?.45+.42*pinggir:.092+.39*pinggir;
        if(pantulanKota){
          // Kaca lebih tajam dari lapisan pernis. Warna sumber sudah memuat pencahayaan kota.
          vec3 sekitar=textureCube(distrik,pantul,mix(1.35,.35,kaca)).rgb;
          float sorotan=smoothstep(.38,.92,max(max(sekitar.r,sekitar.g),sekitar.b));
          float pernis=.12+.46*pinggir+.07*cuaca.x;
          lapis=mix(pernis,.43+.46*pinggir,kaca);
          lingkungan=sekitar*(1.+sorotan*(malam?.62:.15));
        }
        if(metalik&&!pantulanKota){
          // Saat melaju, gunakan langit yang sama dengan latar tanpa enam render kota.
          vec3 langitPanel=langit(pantul);
          float terbuka=smoothstep(tinggi-.08,tinggi+.12,pantul.y);
          lingkungan=mix(lingkungan,langitPanel,terbuka*.88);
          if(malam){
            // Perkiraan warna ruko dari peta cahaya di arah pantulan.
            vec2 titik=world.xz+pantul.xz*10.;
            vec3 ruko=texture2D(cahayaJalan,titik/288.+.5).rgb;
            vec2 tiang=lampu(world.xz);
            vec3 sorot=normalize(vec3(tiang.x,5.5,tiang.y));
            float kilauLampu=pow(max(dot(pantul,sorot),0.),48.);
            // Pantulan fasad pada pernis. Potong sinar di ketinggian
            // reklame dan pisahkan jalur lis dari cahaya baur toko.
            float jarakPapan=clamp((5.2-world.y)/max(.18,pantul.y),4.,24.);
            vec2 q=world.xz+pantul.xz*jarakPapan;
            vec3 reklame=texture2D(cahayaJalan,q/288.+.5).rgb;
            float elevasi=smoothstep(-.12,.2,pantul.y)*(1.-smoothstep(.63,.96,pantul.y));
            float lis=1.-smoothstep(.015,.095,abs(fract((q.x+q.y)*.11)-.5));
            lingkungan+=ruko*(1.-terbuka)*.82+vec3(1.,.74,.43)*kilauLampu;
            lingkungan+=reklame*elevasi*(.47+1.42*lis);
            ${data.kotaBebas?`
            // Pantulan sempit di bahu panel, melebar ke bagian cat yang basah.
            float kilat=pow(max(dot(pantul,sorot),0.),12.);
            lingkungan+=vec3(1.,.72,.39)*kilat*.52+reklame*elevasi*pinggir*1.35;
            `:""}
          }
          lapis=mix(.105+.51*pinggir,.48+.4*pinggir,kaca)+.055*cuaca.x;
        }
        ${data.kotaBebas?`
        // Kaca film yang sama untuk pantulan kubus dan perkiraan mode hemat.
        if(kaca>.5&&(metalik||pantulanKota)){
          float pita=smoothstep(1.13,1.33,lokal.y);
          vec3 film=mix(vec3(.034,.065,.074),vec3(.013,.031,.042),pita);
          lit=mix(film,lit,.24);
          lingkungan*=mix(vec3(.64,.76,.78),vec3(.94,.98,1.),pinggir);
          lapis=mix(.21-.08*pita,.72,pinggir)+.04*cuaca.x;
        }
        if(metalik&&!malam&&!pantulanKota){
          // Cahaya langit di celah atap dan refleksi lis ruko pada pernis.
          float sudut=abs(dot(n,v));
          float celah=smoothstep(.08,.24,pantul.y)*(1.-smoothstep(.55,.91,pantul.y));
          float selisih=abs(pantul.y-.32-.08*sin(proyeksi.x*.22));
          float lebar=clamp(fwidth(selisih),.004,.16);
          float lisAtap=1.-smoothstep(.012,.024+lebar,selisih);
          float jendela=smoothstep(.05,.18,fract(proyeksi.x*.089+proyeksi.y*.061));
          vec3 putih=vec3(.88,.96,1.);
          lingkungan=mix(lingkungan,putih,.22*celah*jendela);
          lingkungan+=putih*lisAtap*jendela*(.021/lebar)*.32;
          if(catLogam){
            float langitBaur=smoothstep(-.34,.77,faceforward(n,v,n).y);
            float kolong=smoothstep(.12,.68,lokal.y);
            float bahu=smoothstep(.48,.92,lokal.y);
            lit=mix(lit,color,.25)*(.53+.41*langitBaur+.15*bahu)*(.73+.27*kolong);
            lit+=color*vec3(.18,.26,.31)*pow(1.-min(sudut,1.),1.8);
            lapis=.09+.5*pinggir+.08*celah+.06*cuaca.x;
            lingkungan*=vec3(.87,.97,1.)*(.56+.54*langitBaur);
          }
        }`:""}
        if(catLogam&&pantulanKota){
          // Pigmen menyebarkan pantulan kasar berwarna di bawah pernis bening.
          vec3 baur=textureCube(distrik,pantul,3.2).rgb;
          float sorot=dot(baur,vec3(.21,.72,.07));
          vec3 pigmen=lit*(.79+.08*max(n.y,0.))+color*baur*vec3(.46,.37,.28);
          float kilau=pow(kilap,.24)*(1.-cuaca.x)*(malam?.025:.16);
          lit=pigmen+color*kilau;
          lapis=.085+.57*pinggir+.06*cuaca.x;
          lingkungan*=1.+.45*sorot;
          ${data.kotaBebas?`
          if(!malam){
            float langitBaur=smoothstep(-.48,.78,faceforward(n,v,n).y);
            float dasar=smoothstep(.14,.63,lokal.y);
            float bahu=smoothstep(.51,.89,lokal.y);
            float atas=smoothstep(.28,.87,pantul.y);
            vec3 luas=textureCube(distrik,pantul,2.2).rgb;
            // Filter pantulan lebih kuat pada lekukan tajam agar detail
            // kota tidak pecah menjadi garis bergerigi di pipi bumper.
            float sebar=smoothstep(.014,.13,length(fwidth(pantul)));
            lingkungan=mix(lingkungan,luas,.44+.45*sebar);
            lingkungan*=mix(vec3(.83,.91,1.),vec3(1.),atas);
            vec3 catBaur=color*(.34+.54*langitBaur+.16*bahu);
            lit=mix(lit,catBaur,.52)*(.54+.35*langitBaur+.13*bahu)*(.68+.32*dasar);
            lit+=color*vec3(.19,.23,.26)*pow(pinggir,.5);
            lapis=.084+.34*pinggir+.028*atas+.05*cuaca.x;
          }`:""}
        }
        lit=mix(lit,lingkungan,lapis)+kilap*(malam?.04:.56)*(1.-cuaca.x);
        if(catLogam&&malam){
          // Pantulan kasar dari papan terdekat pada panel menghadap toko.
          // Gunakan normal yang menghadap mata karena kedua sisi mesh digambar.
          vec3 luar=faceforward(n,v,n);
          vec2 fasad=world.xz+luar.xz*5.4;
          vec3 papanDekat=texture2D(cahayaJalan,fasad/288.+.5,1.6).rgb;
          float bahu=smoothstep(.42,.88,lokal.y)*(1.-smoothstep(.93,1.21,lokal.y));
          float tepi=.22+.43*bahu+.19*pinggir;
          float tepiPanel=pow(clamp(1.-abs(dot(n,v)),0.,1.),2.);
          vec3 pantulSisi=texture2D(cahayaJalan,(world.xz+luar.xz*9.)/288.+.5).rgb;
          lit*=mix(.65,1.,smoothstep(.15,.98,lokal.y));
          lit+=papanDekat*(.19+.41*color)*tepi+pantulSisi*(.09+.52*tepiPanel)*bahu;
          // Sinar lampu atas membentuk garis pada bahu dan permukaan melengkung.
          vec2 d=lampu(world.xz);
          vec3 sumber=normalize(vec3(d.x,6.71-world.y,d.y));
          float jangkauan=1.-smoothstep(4.,14.,length(d));
          float garis=pow(max(dot(sumber,pantul),0.),86.);
          vec3 hangat=vec3(1.,.81,.56);
          // Cahaya samping mengikuti lengkungan panel dan posisi tiang.
          float separuh=clamp(dot(luar,normalize(sumber-v)),0.,1.);
          lit+=hangat*jangkauan*(pow(separuh,16.)*.22+pow(separuh,110.)*.48);
          lit+=hangat*jangkauan*(garis*(.38+.28*cuaca.x)+color*.21*max(0.,dot(luar,sumber)));
          // Cahaya langit mendung mengisi sisi gelap, meredup di dekat kolong.
          lit+=color*vec3(.16,.20,.27)*smoothstep(.12,.9,lokal.y)*(.6+.4*cuaca.x);
        }
        ${data.kotaBebas?`
        if(metalik&&material>9.5&&lokal.x< -1.04&&abs(lokal.z)<.57){
          // Jejak pemanas mengikuti permukaan kaca. Redam garis subpiksel.
          float y=lokal.y*22.;
          float pita=1.-smoothstep(.025,.055+fwidth(y)*.53,abs(fract(y)-.5));
          float bingkai=smoothstep(.83,.91,lokal.y)*(1.-smoothstep(1.19,1.25,lokal.y));
          lit=mix(lit,vec3(.45,.26,.16),.21*pita*bingkai*(1.-smoothstep(.36,.84,fwidth(y))));
          lit+=vec3(.032,.053,.079)*bingkai*(1.-smoothstep(.39,.57,abs(lokal.z)));
        }`:""}
        lit=lit*(1.-.23*embun)+vec3(.78,.91,1.)*kilauAir*(malam?.32:.63);
      }
      #endif
      ${data.kotaBebas?`
      if(metalik&&material<.5&&dot(halusPanel,halusPanel)>.1){
        vec3 r=reflect(normalize(delta),normalize(halusPanel));
        float langit=smoothstep(-.08,.38,r.y);
        float strip=pow(max(0.,1.-abs(r.y-.29)),26.);
        float sisi=abs(lokal.z);
        if(lokal.x< -2.26&&lokal.y<.29&&sisi>.30&&sisi<.56){
          // Logam knalpot memantulkan aspal gelap di sisi bawah.
          float bibir=smoothstep(.35,.83,color.r);
          float baja=smoothstep(.06,.22,color.r);
          float tepi=smoothstep(.17,.28,lokal.y);
          lit=color*(.18+.44*langit+.29*tepi)+vec3(.55,.64,.73)*baja*
              (.11*langit+.41*strip+.18*bibir*tepi);
          if(malam)lit*=vec3(.58,.67,.8);
        }else if(lokal.x>1.92&&sisi>.31&&lokal.y>.54&&lokal.y<.78&&color.b>color.r){
          // Lensa memiliki lapisan bening di atas reflektor dan proyektor.
          vec3 refleksi=vec3(.62,.78,.92)*(.14*langit+.52*strip);
          float titik=pow(max(0.,dot(r,arahSurya())),30.);
          lit+=refleksi*(malam?.32:.89)+vec3(.72,.88,1.)*titik*.69;
          if(color.b>.43)lit+=vec3(.26,.31,.36);
        }else if(lokal.x< -1.88&&lokal.y>.62&&lokal.y<.82&&color.r>1.5*color.g){
          lit+=vec3(.32,.024,.018)*langit+vec3(.41,.19,.14)*strip;
        }else if(color.b>color.r&&color.b<.38){
          lit+=vec3(.72,.83,.93)*(.046*langit+.14*strip)*(malam?.31:1.);
        }
      }`:""}

      // Batas atas berkas turun perlahan. Kaca, sein dan lampu rem tetap mandiri.
      if(sorotArus&&material<1.5&&color.r>=0.&&world.y>.16){
        vec2 r=world.xz-mobil.xy;
        float maju=dot(r,mobil.zw);
        float sisi=abs(dot(r,vec2(-mobil.w,mobil.z)));
        float batas=.91-.012*maju;
        float kena=lampuDekat(maju,sisi)*smoothstep(2.3,3.5,maju)
                  *(1.-smoothstep(batas-.24,batas+.18,world.y));
        lit+=kena*(surface+.07)*vec3(.48,.54,.61);
      }
      if(senja){
        float zonasi=smoothstep(.0,12.,world.y);
        lit*=mix(vec3(.94,.71,.64),vec3(1.12,.86,.67),zonasi);
        if(material>2.5&&material<4.5)lit+=vec3(.26,.102,.031)*zonasi;
        if(material>7.5&&material<8.5){
          vec3 pantulan=reflect(normalize(delta),vec3(0.,1.,0.));
          float silau=max(0.,dot(pantulan,normalize(vec3(-3.4,1.,.6))));
          lit+=vec3(1.,.53,.18)*pow(silau,32.)*(.08+.53*cuaca.x)*(.48+butir(world.xz*.13));
        }
      }
      if(fajar){
        lit*=mix(vec3(.78,.83,.96),vec3(1.12,.94,.84),smoothstep(0.,10.,world.y));
        if(material>7.5&&material<8.5){
          float kilau=max(0.,dot(reflect(normalize(delta),vec3(0.,1.,0.)),arahSurya()));
          lit+=vec3(1.,.71,.42)*pow(kilau,42.)*(.06+.45*cuaca.x)*(.48+butir(world.xz*.13));
        }
      }
      if(!malam&&world.y<.24){
        ${data.kotaBebas?`
        // Merah untuk geometri kaku. Hanya sampel hijau mengikuti angin.
        vec2 uvBayang=world.xz/288.+.5;
        vec2 lapis=texture2D(bayang,uvBayang).rg;
        float teduh=max(lapis.r,lapis.g);
        if(hembus.y>0.){
          vec2 proyeksi=fajar?vec2(-4.,.7):senja?vec2(3.4,-.6):vec2(.86,-.64);
          float fase=dot(world.xz-proyeksi*6.,vec2(.84,.48))-.75;
          float goyang=sin(hembus.x*2.1+fase)*hembus.y;
          vec2 geser=(vec2(.15,-.075)+.055*proyeksi)*(.72*goyang/288.);
          float daun=texture2D(bayang,uvBayang-geser).g;
          teduh=max(lapis.r,mix(daun,lapis.g,smoothstep(22.,40.,length(delta))));
        }`:"float teduh=texture2D(bayang,world.xz/288.+.5).a;"}
        lit*=mix(vec3(1.),vec3(.48,.57,.72),teduh*(1.-.75*cuaca.x));
      }
      if(aspalBasah&&(pelataran||(material>7.5&&material<8.5))){
        vec2 p=world.xz;
        float sumbu=jarakJalan(p);
        float roda=1.-smoothstep(.06,.49,abs(abs(abs(sumbu)-2.8)-.8));
        float cekung=butir(p*.0037)*.58+butir(p*.019)*.29+butir(p*.085)*.13-.09*roda;
        float kolam=max(talang,smoothstep(.43,.61,cekung+.07*cuaca.x));
        ${data.kotaBebas?`
        if(pbr&&!pelataran){
          float relief=butir(p*.037)-.5;
          kolam=max(talang,smoothstep(.45,.595,cekung+.065*cuaca.x+.085*relief-.06*roda));
          lit*=1.-cuaca.x*(.12*kolam+.07*roda);
        }
        `:""}
        // Detail melekat pada aspal dan mereda di kejauhan, bukan mengikuti kamera.
        float dekat=1.-smoothstep(12.,52.,length(delta));
        vec2 riak=vec2(butir(p*.13),butir(p.yx*.071))-.5;
        if(pbr&&dekat>0.){
          riak+=pecahan*(1.-.86*kolam)*.86;
          ${data.kotaBebas?`
          if(!pelataran){
            // Kemiringan permukaan mengikuti butir agregat.
            vec2 sela=vec2(.0032,0.);
            float h=texture2D(agregat,p/5.).r;
            vec2 lereng=vec2(texture2D(agregat,p/5.+sela).r,texture2D(agregat,p/5.+sela.yx).r)-h;
            riak+=lereng*mix(2.1,.22,kolam)*(1.-.29*roda);
          }
          `:""}
        }
        // Gelombang tetes hujan mengikuti waktu simulasi, termasuk saat
        // rekaman dijeda. Pusat dan fase tetap dalam koordinat dunia.
        if(tetes&&kolam>.12&&dekat>.0){
          // Sama dengan pusatTetes di CPU. Gunakan modulo positif untuk koordinat negatif.
          vec2 petak=floor(p);
          vec2 ij=mod(petak,31.);
          float biji=mod(ij.x*ij.y+ij.x*7.+ij.y*13.+mod(ij.y*ij.y,31.)+mod(ij.x*ij.x,31.),31.);
          vec2 acak=mod(vec2(biji*7.+ij.y,biji*11.+ij.x),31.)/31.;
          vec2 radial=fract(p)-(.34+.32*acak);
          float umur=fract(waktuLangit*1.73+biji/31.);
          float r=length(radial);
          float alun=(r-.29*umur)*24.;
          float cincin=alun*max(0.,1.-abs(alun))*(1.-umur)*kolam;
          riak+=radial/max(.035,r)*cincin*2.8;
        }
        vec2 uv=gl_FragCoord.xy*pikselLayar;
        uv.y=1.-uv.y;
        riak+=arusKisi*.62;
        uv+=riak*vec2(.012,.048)*mix(1.,.21,kolam)*dekat;
        vec3 cermin=texture2D(genangan,uv).rgb;
        float fresnel=pow(1.-altitude,3.);
        float kuat=cuaca.x*(.09+.44*fresnel)*mix(malam?.49:.34,1.,kolam);
        ${data.kotaBebas?"if(pbr&&!pelataran)kuat*=mix(.91,1.19,kolam);":""}
        if(pelataran)kuat*=1.-.86*nat;
        // Ambil sampel pantulan sekali untuk warna baur dan sebaran cahaya.
        vec3 tambahan=vec3(0.);
        if(sebarAktif&&dekat>0.){
          float kasar=mix(1.,.18,kolam);
          float lebar=(.007+.059*abs(riak.x))*kasar*dekat;
          vec2 pendek=vec2(.19,1.)*lebar;
          vec2 jauh=vec2(-.31,2.35)*lebar;
          vec3 a=texture2D(genangan,uv+pendek).rgb;
          vec3 b=texture2D(genangan,uv-pendek).rgb;
          vec3 c=texture2D(genangan,uv+jauh).rgb;
          vec3 d=texture2D(genangan,uv-jauh).rgb;
          vec3 baur=(a+b)*.34+(c+d)*.16;
          cermin=mix(cermin,baur,.79*kasar*kasar*dekat);
          if(malam){
            vec3 inti=sorotGenangan(a)+sorotGenangan(b);
            vec3 luar=sorotGenangan(c)+sorotGenangan(d);
            tambahan=mix(inti,luar,.32*kasar)*(.57*cuaca.x*dekat*kasar*(.32+fresnel));
          }
        }
        float sorot=smoothstep(.34,.96,max(max(cermin.r,cermin.g),cermin.b));
        lit=mix(lit,cermin,kuat)+cermin*sorot*kuat*(malam?1.12:.16)+tambahan;
        ${data.kotaBebas?`
        // Lobus kasar di sekitar citra cermin lampion. Untuk tiap posisi
        // di kabel, hanya kabel terdekat arah pantulan yang berkontribusi.
        if(malam&&sebarAktif&&!pelataran&&abs(p.y-30.)<4.1&&abs(p.x+25.)<24.&&delta.y<-.15){
          vec2 arah=delta.xz/(-delta.y);
          float kasar=1.-kolam;
          vec2 bias=riak*(.19+.47*kasar);
          vec3 kilau=vec3(0.);
          for(int j=1;j<=5;j++){
            float t=float(j)/6.;
            float tinggi=4.2-2.8*t*(1.-t);
            vec2 q=p+arah*tinggi+bias-vec2(-38.+1.2*t,24.1+11.8*t);
            float i=clamp(floor(q.x/6.4+.5),0.,4.);
            q.x-=6.4*i;
            // Lebar jejak memanjang searah pandangan pada sudut rendah.
            float sejajar=dot(q,arah);
            float d2=max(0.,dot(q,q)-sejajar*sejajar/(1.+dot(arah,arah)));
            float lobus=max(0.,1.-d2/(.48+.72*kasar));
            vec3 warna=mod(i+float(j),3.)<.5?vec3(1.,.68,.27):vec3(1.,.165,.046);
            kilau+=warna*lobus*lobus;
          }
          lit+=kilau*kuat*(.48+.38*kasar)*(1.-smoothstep(3.5,4.1,abs(p.y-30.)));
        }`:""}
        if(lajuAir>3.&&dekat>0.){
          // Dua jejak kabut tipis pada lapisan air di belakang tapak ban.
          vec2 offset=p-mobil.xy;
          float ekor=-dot(offset,mobil.zw)-1.35;
          float umur=ekor/(.36*lajuAir);
          if(umur>0.&&umur<.45){
            float samping=dot(offset,vec2(-mobil.w,mobil.z));
            float lebar=.12+.88*umur;
            float d=abs(abs(samping)-.795-umur*.65);
            float derau=butir(vec2(samping*.22,(umur-waktuLangit)*.82));
            float kabut=(1.-smoothstep(.0,lebar,d))*sin(umur*6.98);
            kabut*=cuaca.x*smoothstep(3.,20.,lajuAir)*(.09+.29*derau);
            vec3 air=malam?vec3(.37+.46*cuaca.y,.48,.62):vec3(.74,.83,.89);
            lit=mix(lit,air,kabut);
          }
        }
      }
      lit+=vec3(.27,.36,.42)*buih;
      vec3 kabut=malam?vec3(.12,.14,.27):mix(vec3(.95,.85,.75),vec3(.64,.72,.79),cuaca.x);
      if(malam&&cuaca.x>0.){
        // Hamburan di lorong ruko, dengan lapisan lembap dekat permukaan.
        float jauh=length(delta);
        float uap=cuaca.x*(1.-exp(-${data.kotaBebas?".014":".009"}*max(0.,jauh-8.)));
        kabut=mix(kabut,vec3(.33,.205,.395),cuaca.x*exp(-max(0.,world.y)*.04));
        fog=max(fog,uap*.81);
        if(volume&&sorotTepi){
          // Integrasi pendek di sepanjang garis pandang. Jarak berhenti
          // pada permukaan pertama supaya dinding menutup cahaya di baliknya.
          vec3 selang=delta*(min(jauh,46.)/max(.01,jauh));
          vec3 awal=world-delta;
          vec3 sebaran=vec3(0.);
          for(int i=0;i<4;i++){
            vec3 p=awal+selang*((float(i)+.5)*.25);
            float lapisan=1.-smoothstep(4.,13.,abs(p.y-4.));
            sebaran+=texture2D(cahayaJalan,p.xz/288.+.5,2.).rgb*lapisan;
          }
          lit+=sebaran*(.0025*min(jauh,46.)*cuaca.x);
        }
      }
      if(fajar)kabut=mix(vec3(.98,.78,.73),vec3(.64,.69,.79),cuaca.x);
      if(senja)kabut=vec3(.91,.56,.41);
      // Hanya material sumber cahaya masuk ke kanal emisi. Pelat, menu,
      // marka putih dan pantulan pada aspal tidak ikut tersaring.
      float emisi=0.;
      if(malam&&bloom){
        if(material>3.5&&material<4.5)emisi=.48*ruang.a*(1.-.85*fog);
        else if(material>1.5&&material<2.5)emisi=smoothstep(.35,.9,max(color.r,max(color.g,color.b)));
        else if(color.r<0.&&color.g<1.&&(color.b<.375||color.b>.75))emisi=.77;
        else if(material>2.5&&material<3.5&&!toko){
          float nyala=fract(sin(floor((world.x+world.z)*.44)+floor(world.y/3.)*12.)*42.);
          if(nyala>.38)emisi=${data.kotaBebas?"mix(.12,.36,smoothstep(.24,.79,max(lit.r,lit.b)))":".43"};
        }
      }
      gl_FragColor=vec4(sinema(mix(lit,kabut,fog*(malam?.85:.78))),emisi);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const pos=gl.getAttribLocation(program,"point"), rgb=gl.getAttribLocation(program,"tint");
  const normalPanel=data.kotaBebas?gl.getAttribLocation(program,"normalPanel"):-1;
  gl.enableVertexAttribArray(pos);
  gl.enableVertexAttribArray(rgb);
  const uniform={};
  for(const name of ["drainase","suasana","proyeksiLampu","pbr","oklusi","volume","bloom","tetes","salin","film","ukuranFilm","sebarAktif","aspalBasah","pikselLayar","sorotArus","sorotTepi","etalase","lajuAir"])
    uniform[name]=gl.getUniformLocation(program,name);
  for(const name of ["eye","right","up","forward","origin","axes","scale","malam","senja","fajar","mobil","cuaca","waktuLangit","hembus","rinci","pantulanKota","metalik"])
    uniform[name]=gl.getUniformLocation(program,name);
  const distrik=gl.createTexture(),kubus=gl.TEXTURE_CUBE_MAP;
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(kubus,distrik);
  gl.uniform1i(gl.getUniformLocation(program,"distrik"),5);
  // Sampler harus lengkap bahkan ketika pratinjau tidak aktif.
  function alokasiKubus(sisi){
    gl.texParameteri(kubus,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    // Kanvas utama alpha:false, jadi salinan warnanya juga RGB.
    for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGB,sisi,sisi,0,gl.RGB,gl.UNSIGNED_BYTE,null);
  }
  alokasiKubus(1);
  const genangan=gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D,genangan);
  gl.uniform1i(gl.getUniformLocation(program,"genangan"),6);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,null);
  gl.activeTexture(gl.TEXTURE0);

  const {sin,cos,PI}=Math, tau=2*PI;
  const plus=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k);
  const unit=a=>mul(a,1/Math.hypot(...a));
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], zero=[0,0,0];
  const ident=[...X,...Y,...Z];
  const verts=[];
  // Satu atlas kecil dari teks lokal. Nilai merah negatif menandai verteks bertekstur.
  const atlas=document.createElement("canvas");
  atlas.width=1024; atlas.height=2048;
  const ctx=atlas.getContext("2d");
  ctx.textAlign="center";ctx.textBaseline="middle";
  const toko=[
    ["WARUNG NASI","#b33621"],["BENGKEL","#16639c"],["BAKSO","#228353"],
    ["SOTO AYAM","#bd6328"],["KEDAI KOPI","#40332c"],["TOKO JAYA","#164e66"],
    ["NUSANTARA","#162437"],["40 km/j","#d64e24"],["ANGKOT","#12635d"],["B 26 JN","#121724"],
    ["HALTE","#155985"],["CAKRAWALA","#117059"],["PECEL LELE","#a12c19"],
    ["ES TEH","#216859"],["SATE AYAM","#984527"],["ANGKRINGAN","#49322d"]
  ];
  toko.forEach(([nama,warna],i)=>{
    const lebar=i===7||i===10?256:512;
    ctx.fillStyle=warna;ctx.fillRect(0,i*128,lebar,128);
    ctx.fillStyle="#fff5dd";ctx.font="900 italic 78px Arial";
    ctx.fillText(nama,lebar/2,i*128+67,lebar-47);
  });
  // Papan tulis memakai separuh kanan atlas. Stiker mobil tetap di kiri.
  const daftarToko=[
    ["LAUK HARI INI","Ayam kremes","Telur balado","Sayur asem","Tempe orek"],
    ["SERVIS","Ganti oli","Tambal ban","Isi angin","Setel rantai"],
    ["MENU","Bakso urat","Mie ayam","Bihun kuah","Es jeruk"],
    ["SOTO","Soto bening","Soto santan","Sate telur","Perkedel"],
    ["SEDUHAN","Kopi tubruk","Kopi susu","Kopi aren","Teh poci"],
    ["TERSEDIA","Beras","Gula pasir","Minyak goreng","Air galon"]
  ];
  daftarToko.forEach(([judul,...isi],i)=>{
    ctx.save();
    ctx.translate(512+256*(i%2),512*Math.floor(i/2));
    ctx.fillStyle=i===1?"#142534":"#14342f";ctx.fillRect(0,0,256,512);
    ctx.strokeStyle="#cdbf92";ctx.lineWidth=3;ctx.strokeRect(12,12,232,488);
    ctx.fillStyle="#fcca71";ctx.font="bold 35px Arial";ctx.fillText(judul,128,68,206);
    ctx.fillRect(28,110,200,3);
    ctx.font="italic bold 31px Georgia";ctx.fillStyle="#fffae2";
    isi.forEach((baris,j)=>ctx.fillText(baris,128,163+70*j,200));
    ctx.fillStyle="#e0b168";ctx.fillRect(34,424,188,3);
    for(const x of [105,128,151]){
      ctx.save();ctx.translate(x,462);ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.restore();
    }
    ctx.restore();
  });
  // Ruang di bawah enam menu. Stiker angkot tidak menimpa atlas GLB.
  ctx.save();
  ctx.translate(512,1536);
  ctx.fillStyle="#122f3a";ctx.fillRect(0,0,512,128);
  ctx.fillStyle="#f5b832";ctx.fillRect(6,6,110,116);
  ctx.font="900 80px Arial";ctx.fillStyle="#172934";ctx.fillText("C1",61,68,99);
  ctx.font="900 51px Arial";ctx.fillStyle="#fffae0";ctx.fillText("CAKRAWALA - STASIUN",312,43,361);
  ctx.font="bold 31px Arial";ctx.fillStyle="#88e5c8";ctx.fillText("VIA ALUN-ALUN",312,97,351);
  ctx.translate(0,128);
  ctx.fillStyle="#19555a";ctx.fillRect(0,0,512,128);
  for(let j=-1;j<9;j++){
    ctx.save();ctx.translate(j*64,0);
    ctx.strokeStyle="#f8c555";ctx.lineWidth=9;
    ctx.beginPath();ctx.moveTo(-6,124);ctx.lineTo(39,59);ctx.lineTo(21,59);ctx.lineTo(60,4);ctx.stroke();
    ctx.fillStyle="#e6ebcd";
    for(const [x,y] of [[10,33],[51,94]]){
      ctx.save();ctx.translate(x,y);ctx.rotate(.7854);ctx.fillRect(-7,-7,14,14);ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
  // Sisi kanan baris 7 dan 10 menampung empat penunjuk tanpa tekstur ekstra.
  const ruasKota=data.kotaBebas?["Jl. Pasar","Jl. Anggrek","Jl. Melati","Jl. Merdeka"]:
    ["Jl. Kelapa","Jl. Pasar","Jl. Merdeka","Cakrawala"];
  function asalRambu(i){return [256,(i<2?7:10)*128+(i%2)*64];}
  ruasKota.forEach((nama,i)=>{
    ctx.save();
    ctx.translate(...asalRambu(i));
    ctx.fillStyle="#075340";ctx.fillRect(0,0,256,64);
    ctx.strokeStyle="#eefaf0";ctx.lineWidth=2;ctx.strokeRect(6,6,244,52);
    ctx.lineWidth=5;ctx.lineJoin="round";
    ctx.beginPath();ctx.moveTo(38,48);ctx.lineTo(38,27);ctx.lineTo(17,27);
    ctx.moveTo(28,16);ctx.lineTo(17,27);ctx.lineTo(28,38);ctx.stroke();
    ctx.fillStyle="#fffef4";ctx.font="bold 27px Arial";ctx.fillText(nama,121,34,135);
    ctx.fillStyle="#fbc44d";ctx.fillRect(197,12,47,40);
    ctx.fillStyle="#122d2a";ctx.font="bold 19px Arial";ctx.fillText("30 m",220,33,42);
    ctx.restore();
  });
  // Dua cetakan berbagi baris 11. Sisakan tepi agar warna tidak bocor di mipmap.
  ctx.save();
  ctx.translate(0,11*128);
  ctx.fillStyle="#07594e";ctx.fillRect(0,0,512,66);
  ctx.fillStyle="#ffbb40";ctx.fillRect(7,6,68,52);
  ctx.font="900 36px Arial";ctx.fillStyle="#12332f";ctx.fillText("C1",41,34);
  ctx.font="bold 46px Arial";ctx.fillStyle="#fff5dd";ctx.fillText("CAKRAWALA",275,34,365);
  for(let i=0;i<3;i++){
    const u=465+15*i;
    ctx.fillStyle=i===1?"#fff5dd":"#ffbb40";
    ctx.beginPath();ctx.moveTo(u,13);ctx.lineTo(u+7,32);
    ctx.lineTo(u,51);ctx.lineTo(u-7,32);ctx.fill();
  }
  ctx.fillStyle="#fff4d7";ctx.fillRect(0,66,512,62);
  ctx.fillStyle="#07594e";ctx.fillRect(50,82,412,5);
  ctx.font="bold 16px Arial";
  ["Terminal","Pasar","Cakrawala","Alun-alun","Stasiun"].forEach((nama,i)=>{
    const u=50+103*i;
    ctx.fillStyle=i===2?"#b33418":"#123847";
    ctx.beginPath();ctx.arc(u,84,i===2?10:7,0,tau);ctx.fill();
    ctx.fillText(nama,u,108,96);
    ctx.fillStyle="#fff4d7";ctx.beginPath();ctx.arc(u,84,3,0,tau);ctx.fill();
  });
  ctx.restore();
  // Dua baris kosong di bawah stiker angkot pada sisi kanan atlas.
  if(data.kotaBebas){
    ["BUAH SEGAR","RUJAK BUAH"].forEach((nama,i)=>{
      const y=1792+128*i;
      ctx.fillStyle=i?"#873825":"#165840";ctx.fillRect(512,y,512,128);
      ctx.fillStyle="#fbc65b";ctx.fillRect(523,y+9,490,5);ctx.fillRect(523,y+114,490,5);
      ctx.fillStyle="#fff6df";ctx.font="900 72px Arial";ctx.fillText(nama,768,y+67,463);
    });
  }
  const teksturPapan=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,teksturPapan);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.generateMipmap(gl.TEXTURE_2D);
  // Data JPEG lokal agar file:// tetap bisa dipakai tanpa jaringan.
  canvas.bahanSiap=0;
  function materialKota(unit,nama,aset,netral){
    gl.activeTexture(gl.TEXTURE0+unit);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,
      new Uint8Array([netral,netral,netral,255]));
    gl.uniform1i(gl.getUniformLocation(program,nama),unit);
    if(!aset)return;
    const gambar=new Image();
    gambar.onload=()=>{
      if(gl.isContextLost()||!gl.isTexture(tex))return;
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,gambar);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);
      canvas.bahanSiap++;
      ulang();
    };
    gambar.src=aset;
  }
  materialKota(3,"agregat",globalThis.BAHAN_KOTA?.asphalt_01,102);
  materialKota(4,"beton",globalThis.BAHAN_KOTA?.concrete_wall_001,204);
  if(bertekstur){
    const lembar=document.createElement("canvas");
    lembar.width=2048;lembar.height=1024;
    const pena=lembar.getContext("2d"),tex=gl.createTexture();
    pena.fillStyle="#968577";pena.fillRect(0,0,2048,1024);
    function kirim(){
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lembar);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniform1i(gl.getUniformLocation(program,"nusantara"),8);
    kirim();
    canvas.kampungSiap=false;
    Promise.all(kampung.tekstur.map(async(uri,i)=>{
      const gambar=new Image();
      gambar.src=uri;
      await gambar.decode();
      const x=(i%4)*512,y=Math.floor(i/4)*512;
      pena.clearRect(x,y,512,512);
      pena.drawImage(gambar,x,y,512,512);
    })).then(()=>{
      if(gl.isContextLost()||!gl.isTexture(tex))return;
      kirim();canvas.kampungSiap=true;ulang();
    }).catch(e=>{console.warn("Tekstur kampung",e);canvas.kampungSiap=true;});
  }
  gl.activeTexture(gl.TEXTURE0);
  const sebaranLampu=[];
  function papan(pusat,normal,lebar,tinggi,i,peta=false,radius=7.4){
    if(data.motor&&!peta&&(i<6||(i>=11&&i<16))){
      const warna=["#ff7151","#4aceff","#52e9ac","#ffac53","#eb83c9","#76b2ff"];
      const kios=i>=12;
      sebaranLampu.push({pusat:plus(pusat,mul(normal,kios?.94:1.32)),
        warna:kios?"#c08442":i===11?"#62bddb":warna[i],radius:kios?(kotaBebas?3.35:4.7):radius});
    }
    const samping=mul(cross(normal,Y),lebar/2);
    const rambu=i>=16&&i<20?asalRambu(i-16):null;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const titik=plus(plus(pusat,mul(samping,2*u-1)),mul(Y,tinggi*(.5-v)));
      if(i===20||i===21){
        verts.push(...titik,-1,1.01+.98*u,(14+i-20+.036+.928*v)/16);
        continue;
      }
      if(rambu){
        verts.push(...titik,-1,(rambu[0]+2+252*u)/512,(rambu[1]+2+60*v)/2048);
        continue;
      }
      const baris=i===11?(peta ? .54 : .02)+.44*v:.045+.91*v;
      verts.push(...titik,-1,(.01+.98*u)*(i===7||i===10 ? .5 : 1),(i+baris)/16);
    }
  }
  // Tag material disimpan di atas rentang hijau biasa agar format mesh tetap sama.
  const bahan=new Map([
    [0x17212f,18],[0x364354,18],[0x16212d,18],[0x808d98,19],[0x477581,20],
    [0xbbaa96,30],[0x687681,24],[0x92b2cf,1],[0x31b7ac,1],[0xb6aa99,13],[0xf3b772,12],[0xefdad0,12],[0x79b8ad,12],[0xffe6b6,12],[0x8599ab,12],
    [0x454758,8],[0x84a658,9],[0x16304a,10],
    [0xff762e,1],[0x3f95ed,1],[0x18dca1,1],
    [0xa21a16,2],[0xff4731,2],[0xffffcf,2],[0xff1c17,2],[0xff7661,2],[0xff2d21,2],[0xfffce9,2],[0xffe399,2],
    [0x31495c,3],[0x536579,4],[0xff7647,5],[0x51ffe2,5],[0xffb33e,5]
  ]);
  function shade(c,k=1) {
    return [(c>>16)*k/255,((c>>8)&255)*k/255+2*(bahan.get(c)||0),(c&255)*k/255];
  }
  function face(a,b,c,d,col,k=1) {
    const color=shade(col,k);
    verts.push(...a,...color,...b,...color,...c,...color);
    if(d) verts.push(...a,...color,...c,...color,...d,...color);
  }
  const instansi=gl.getExtension("ANGLE_instanced_arrays");
  const salinan=[],kelompok=new Map();
  let kumpul=false;
  function daftar(kunci,p,d,c,jumlah){
    const usia=.94+.06*Math.abs(sin(p[0]*.39+p[2]*.95+p[1]*.61));
    const warna=shade(c,bahan.has(c)?1:usia);
    warna[1]-=2*(bahan.get(c)||0);
    salinan.push({kunci,merah:(c>>16)/255,awal:verts.length,p,d,warna:[...warna,bahan.get(c)||0],jumlah});
  }
  function box(x,y,z,w,h,d,c) {
    if(kumpul&&w>0&&h>0&&d>0)daftar("balok",[x,y,z],[w,h,d],c,36);
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,p=z-d/2,q=z+d/2;
    face([l,t,p],[l,t,q],[r,t,q],[r,t,p],c,1.09);
    face([l,b,p],[l,b,q],[r,b,q],[r,b,p],c,.55);
    for (const a of [l,r]) face([a,b,p],[a,b,q],[a,t,q],[a,t,p],c,a===l?.92:.7);
    for (const a of [p,q]) face([l,b,a],[r,b,a],[r,t,a],[l,t,a],c,a===p?.79:1);
  }
  function tube(a,b,r,c,top=r,n=7) {
    if(kumpul&&(c===0x19222b||c===0x242c36||c===0x6e6d69)&&top>0){
      const kunci=[r,top,n,...sub(b,a).map(v=>v.toFixed(5))].join("/");
      daftar(kunci,a,[1,1,1],c,12*n);
    }
    const axis=unit(sub(b,a));
    const u=unit(cross(axis,Math.abs(axis[1])>.9?X:Y)),v=cross(axis,u);
    const edge=i=>plus(mul(u,cos(tau*i/n)),mul(v,sin(tau*i/n)));
    for(let i=0;i<n;i++){
      const j=edge(i),k=edge(i+1);
      const l=plus(a,mul(j,r)),m=plus(a,mul(k,r)),p=plus(b,mul(k,top)),q=plus(b,mul(j,top));
      face(l,m,p,q,c,.84+.2*j[1]+.13*j[2]-.06*j[0]);
      if(top) face(b,p,q,null,c,1.04);
      face(a,l,m,null,c,.72);
    }
  }
  function oval(x,y,z,w,h,d,c,n=10) {
    const point=(i,j)=>[x+w*cos(i*tau/n)*cos(j),y+h*sin(j),z+d*sin(i*tau/n)*cos(j)];
    for(let i=0;i<n;i++) for(let k=-2;k<2;k++){
      const a=k*PI/4,b=a+PI/4;
      face(point(i,a),point(i+1,a),point(i+1,b),point(i,b),c,.87+.22*sin((a+b)/2)+.09*sin(i*tau/n));
    }
  }
  function upload(mesh) {
    const item=mesh || {buffer:gl.createBuffer()};
    gl.bindBuffer(gl.ARRAY_BUFFER,item.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),mesh?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    item.count=verts.length/6;
    verts.length=0;
    return item;
  }
  function ikat(mesh,origin=zero,axes=ident) {
    gl.uniform3fv(uniform.origin,origin);
    gl.uniformMatrix3fv(uniform.axes,false,axes);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(rgb,3,gl.FLOAT,false,24,12);
  }
  function draw(mesh,origin=zero,axes=ident){
    ikat(mesh,origin,axes);
    if(mesh.normal){
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.normal);
      gl.enableVertexAttribArray(normalPanel);
      gl.vertexAttribPointer(normalPanel,3,gl.FLOAT,false,0,0);
    }
    if(mesh.indeks){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indeks);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    }else gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    if(mesh.normal)gl.disableVertexAttribArray(normalPanel);
  }

  let seed=1812;
  function acak(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  const putih=0xfff1d4, hitam=0x222c3b, merah=0xea4634, aspal=0x454758;
  // Tekstur ubin lokal dengan mipmap. Generator terpisah menjaga susunan kota.
  let benih=519;
  const piksel=new Uint8Array(256*256);
  for(let i=0;i<piksel.length;i++){
    benih=(Math.imul(1664525,benih)+1013904223)>>>0;
    piksel[i]=benih>>>24;
  }
  gl.activeTexture(gl.TEXTURE1);
  const teksturMikro=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,teksturMikro);
  // Pertahankan kanal R lama. GB adalah normal tangent XY dari beda pusat
  // ketinggian periodik, A menyimpan kekasaran permukaan.
  const mikro=new Uint8Array(256*256*4);
  const tinggiButir=(x,y)=>piksel[((y&255)<<8)+(x&255)];
  for(let i=0;i<piksel.length;i++){
    const x=i%256,y=i>>8;
    const dx=(tinggiButir(x-1,y)-tinggiButir(x+1,y))/196;
    const dy=(tinggiButir(x,y-1)-tinggiButir(x,y+1))/196;
    const faktor=127/Math.hypot(dx,dy,1);
    mikro[4*i]=piksel[i];mikro[4*i+1]=128+dx*faktor;mikro[4*i+2]=128+dy*faktor;
    mikro[4*i+3]=65+Math.round(.62*piksel[i]+.1*tinggiButir(x+1,y+1));
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,mikro);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program,"tekstur"),1);
  const a=data.x,b=data.z,h=data.lebar;
  const kotaBebas=data.kotaBebas;
  box(0,-.65,0,620,1,620,0x84a658);
  if(kotaBebas){
    // Satu bidang per ruas. Tidak ada muka aspal bertumpuk di simpang.
    const {timur,utara}=kotaBebas;
    for(const {g,kisi} of saluran){
      const x=(g.barat+g.timur)/2,w=g.timur-g.barat-2*h;
      box(x,-.08,g.z,w,.16,8,aspal);
      for(const s of [-1,1]){
        box(x,.005,g.z+s*4.69,w-4,.17,1.38,0xb6aa99);
        // Kanstin pracetak dengan sela dan kisi pembuangan di sisi aspal.
        for(let j=0;j<w-4;j++){
          const u=x-(w-4)/2+j+.5;
          if(kisi.includes(u)){
            box(u,.05,g.z+s*4.14,.99,.09,.315,0x3a4245);
            for(let k=-4;k<=4;k++){
              box(u+.104*k,.097,g.z+s*4.14,.067,.008,.25,0x151e23);
              box(u+.104*k,.05,g.z+s*3.978,.067,.065,.015,0x151e23);
            }
          }else{
            const cat=[0x948d82,0x827e76,0x999486][j%3];
            box(u,.053,g.z+s*4.064,.986,.106,.165,cat);
          }
        }
      }
    }
    for(const z of utara)box(0,-.08,z,2*(a+h),.16,2*h,aspal);
    for(const x of timur)for(let i=1;i<utara.length;i++){
      const d=utara[i]-utara[i-1];
      box(x,-.08,utara[i]-d/2,2*h,.16,d-2*h,aspal);
    }
    kumpul=!!instansi;
    function ruas(tegak,garis,silang){
      for(const v of garis)for(let i=1;i<silang.length;i++){
        const l=silang[i-1]+h,r=silang[i]-h;
        const blok=(u,y,t,w,dy,d,c)=>tegak?box(v+t,y,u,d,dy,w,c):box(u,y,v+t,w,dy,d,c);
        for(const s of [-1,1]){
          const bukaan=tegak&&kotaBebas.ruasGang.find(g=>g.z>l&&g.z<r&&v===(s===1?g.barat:g.timur));
          for(const [d,e] of bukaan?[[l,bukaan.z-4],[bukaan.z+4,r]]:[[l,r]]){
            blok((d+e)/2,.008,s*(h-.34),e-d,.012,.12,putih);
            blok((d+e)/2,.01,s*(h+1),e-d,.19,2,0xb6aa99);
            for(let k=d;k<e;k+=2)blok(k+1,.1,s*(h+.09),2,.17,.22,(k-l)%4?hitam:putih);
          }
          if(v===0||silang[i]===0)for(let k=-5;k<=5;k++)
            blok(s<0?l+1.5:r-1.5,.012,k*.94,1.85,.012,.45,putih);
        }
        for(let k=l+5;k<r-3;k+=6)blok(k,.008,0,2.8,.01,.14,putih);
      }
    }
    ruas(false,utara,timur);ruas(true,timur,utara);
    kumpul=false;
  }else{
  // Jalan, garis bahu, trotoar, marka dan zebra start.
  for(const s of [-1,1]){
    box(0,-.08,s*b,2*(a+h),.16,2*h,aspal);
    box(s*a,-.08,0,2*h,.16,2*(b-h),aspal);
    for(const t of [-1,1]){
      box(0,.008,s*(b+t*(h-.35)),2*(a+t*(h-.35)),.012,.12,putih);
      box(s*(a+t*(h-.35)),.008,0,.12,.012,2*(b+t*(h-.35)),putih);
      const x=a+t*(h+1),z=b+t*(h+1);
      kumpul=!!instansi;
      box(0,.01,s*z,2*x,.19,2,0xb6aa99);
      box(s*x,.01,0,2,.19,2*z,0xb6aa99);
      for(let i=-x;i<x;i+=2) box(i+1,.1,s*(z-t*.91),2,.17,.22,(i+x)%4?hitam:putih);
      for(let i=-z;i<z;i+=2) box(s*(x-t*.91),.1,i+1,.22,.17,2,(i+z)%4?hitam:putih);
      kumpul=false;
    }
    for(let i=-a+9;i<a-6;i+=6) box(i,.009,s*b,3,.01,.145,putih);
    for(let i=-b+9;i<b-6;i+=6) box(s*a,.009,i,.145,.01,3,putih);
  }
  for(let i=0;i<24;i++) for(let j=0;j<2;j++)
    box(data.start+.5*j,.017,-b-h+.25+i*.5,.5,.016,.5,(i+j)%2?putih:hitam);
  }
  // Dua penanda warna pada material 8. Tepi tambalan memakai kadar aspal lebih gelap.
  const tambalan=0x985453,perekat=0xe95343;
  bahan.set(tambalan,8);bahan.set(perekat,8);
  function perbaikan(x,z,panjang,lebar,melintang=false){
    // Simpangan deterministik menjaga batas tidak terlalu lurus tanpa mengubah seed kota.
    const titik=(u,v)=>melintang?[x+v,.006,z+u]:[x+u,.006,z+v];
    const tengah=titik(0,0),luar=[],dalam=[];
    const sudut=[[-1,-1],[-1,1],[1,1],[1,-1]];
    for(let j=0;j<4;j++){
      const [u,v]=sudut[j],[du,dv]=sudut[(j+1)%4];
      const n=Math.ceil((u===du?lebar:panjang)/.44);
      for(let i=0;i<n;i++){
        const p=u+(du-u)*i/n,q=v+(dv-v)*i/n;
        const a=p*panjang*.5+.044*sin(x+i*23+j*9)+q*.09;
        const b=q*lebar*.5+.039*sin(z+j*8+i*17);
        luar.push(titik(a,b));
        dalam.push(titik(a-.055*p,b-.055*q));
      }
    }
    for(let i=0;i<luar.length;i++){
      const j=(i+1)%luar.length;
      face(tengah,dalam[i],dalam[j],null,tambalan);
      face(dalam[i],luar[i],luar[j],dalam[j],perekat);
    }
  }
  perbaikan(-58,-b-2.2,4.8,1.48);
  perbaikan(-54.4,-b-2.6,1.7,1.05);
  perbaikan(34,-b+3.1,3.7,1.35);
  perbaikan(67,b+2.7,5.3,1.65);
  perbaikan(-26,b-3.4,2.6,1.18);
  perbaikan(a-2.2,-19,3.85,1.42,true);
  perbaikan(-a-3.3,17,5.1,1.62,true);
  if(kotaBebas){
    // Tambalan galian pipa serta tutup akses besi rata dengan jalan gang.
    function akses(x,z){
      const p=(a,r,y)=>[x+r*cos(a),y,z+r*sin(a)];
      for(let i=0;i<32;i++){
        const a=i*tau/32,b=(i+1)*tau/32;
        face(p(a,.49,.008),p(b,.49,.008),p(b,.423,.01),p(a,.423,.01),0x534941);
        face([x,.011,z],p(a,.424,.011),p(b,.424,.011),null,0x202529);
        face([x,.013,z],p(a,.402,.013),p(b,.402,.013),null,0x535759);
        if(i%4===0)oval(...p(a,.46,.011),.014,.006,.014,0x92918b,5);
      }
      for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
        if(i*i+j*j>19)continue;
        const u=x+.079*i,v=z+.079*j;
        face([u-.033,.015,v],[u,.016,v+.015],[u+.033,.015,v],[u,.016,v-.015],0x787976);
      }
      for(const s of [-1,1])box(x+s*.29,.016,z,.046,.003,.108,0x1d2329);
    }
    for(const {g,kisi} of saluran){
      if(kisi.length<4)continue;
      const s=g.z<0?-1:1;
      perbaikan(kisi[1],g.z-s*1.97,3.54,.96,true);
      perbaikan(kisi[3]-1.55,g.z+s*2.11,3.27,1.13);
      akses(kisi[1],g.z-s*.28);
      akses(kisi[3],g.z+s*2.11);
    }
  }
  // Detail datar trotoar ikut kelompok tanah agar tidak terpantul di aspal.
  function lantaiHalte(x,s){
    // u sepanjang halte, v dari tepi aspal ke arah bangku.
    function bidang(u,v,w,d,y,c){
      const p=(i,j)=>[x+i,y,s*(b+h+j)];
      face(p(u,v),p(u,v+d),p(u+w,v+d),p(u+w,v),c);
    }
    const kuning=0xe6aa26;
    function alur(u,v,w,d,melintang){
      bidang(u,v,w,d,.111,kuning);
      for(let k=0;k<4;k++){
        const r=.03+k*.07;
        if(melintang)bidang(u+r,v,.034,d,.115,0xffcf56);
        else bidang(u,v+r,w,.034,.115,0xffcf56);
      }
    }
    // Jalur memanjang dan cabang menuju pintu angkot serta bangku.
    alur(-6,.85,5.7,.30,false);
    alur(.30,.85,5.7,.30,false);
    alur(-.15,.30,.30,.40,true);
    alur(-.15,1.30,.30,1.165,true);
    bidang(-.30,.70,.60,.60,.111,kuning);
    for(let i=0;i<6;i++)for(let j=0;j<6;j++)
      bidang(-.28+i*.10,.72+j*.10,.06,.06,.115,0xffd462);
    // Kisi besi di antara kanstin dan jalur pemandu.
    for(const u of [-4.5,4.5]){
      bidang(u-.52,.25,1.04,.40,.11,0x586067);
      for(let i=0;i<10;i++)bidang(u-.48+i*.10,.29,.064,.32,.114,0x202630);
      // Mulut saluran di sisi kanstin sejajar dengan kisi atas.
      const depan=s*(b+h-.024);
      box(x+u,.083,depan,.94,.137,.025,0x515966);
      box(x+u,.078,depan-s*.016,.88,.096,.014,0x111b24);
      for(let i=-3;i<=3;i++)box(x+u+i*.112,.081,depan-s*.03,.024,.102,.018,0x48505b);
    }
  }
  const posisiHalte=s=>-40*s;
  for(const s of [-1,1])lantaiHalte(posisiHalte(s),s);
  const alunX=78,alunZ=-36;
  // Permukaan selevel jalan. Jangan masukkan lantai dalam kamera pantulan.
  box(alunX,-.11,alunZ-5.3,20,.22,21.6,0xb6aa99);
  // Perekaman dari bawah aspal hanya memerlukan geometri di atas jalan.
  const akhirTanah=verts.length/6-salinan.reduce((n,m)=>n+m.jumlah,0);
  for(const x of data.polisi) {
    for(let j=0;j<12;j++) box(x,.055,b-h+.5+j,.48,.12,1,j%2?0xffba27:hitam);
    for(let j=1;j<=3;j++) box(x+2*j,.01,b,.28,.01,10,putih);
  }
  if(!kotaBebas)for(const s of [-1,1]){
    const x=data.polisi[0]+16,z=b+s*(h+1);
    tube([x,0,z],[x,3.4,z],.067,hitam);
    papan([x+.08,3.05,z],X,2.5,1.1,7);
  }
  const awalBayang=verts.length;
  kumpul=!!instansi;
  // Tiang berada di trotoar luar. Jarak diukur ke titik sudut garis tengah.
  function penunjuk(x,z,arah,i){
    const luar=cross(Y,arah);
    const titik=(r,y,d=0)=>plus(plus([x,y,z],mul(luar,r)),mul(arah,d));
    const panel=(r,y,d,w,t,l,c)=>box(...titik(r,y,d),arah[0]?l:w,t,arah[0]?w:l,c);
    const besi=0x586873;
    panel(h+1,.26,0,.51,.36,.51,0x787c80);
    tube(titik(h+1,.41),titik(h+1,6.19),.152,besi,.116,8);
    for(let j=0;j<4;j++)tube(titik(h+1,.43+j*.23),titik(h+1,.66+j*.23),
      .157,j%2?hitam:0xf6b028,.157,8);
    for(const y of [5.25,6.06])tube(titik(h+1,y),titik(1.05,y),.076,besi,.076,6);
    for(let j=1;j<=6;j++){
      const y=j%2?6.06:5.25;
      tube(titik(h+2-j,y),titik(h+1-j,11.31-y),.032,besi,.032,5);
    }
    panel(3.35,5.65,-.15,5.22,1.32,.12,0x233e3d);
    papan(titik(3.35,5.65,-.22),mul(arah,-1),5.16,1.28,16+i);
    // Empat penanda di luar lajur, masing-masing mengikuti nama ruas tujuan.
    const tugu=(u,y,v=0)=>titik(7.12+u,y,37.15+v);
    const alasTugu=(y,w,t,c)=>panel(7.12,y,37.15,w,t,w,c);
    const aksen=[0x29bf83,0xf78735,0xe74737,0x30b2da][i];
    const emas=0xffb33e,batu=0x3e484d;
    alasTugu(.31,1.52,.45,batu);
    alasTugu(.59,1.32,.11,emas);
    tube(tugu(0,.64),tugu(0,2.92),.65,batu,.42,8);
    for(let j=0;j<=i;j++){
      const y=1.05+j*.33,r=.68-.23*(y-.64)/2.28;
      tube(tugu(0,y),tugu(0,y+.11),r,aksen,r-.011,8);
    }
    alasTugu(2.88,1.15,.16,emas);
    if(i===0){
      // Tunas kelapa berdaun lipat.
      tube(tugu(0,2.93),tugu(.04,4.36),.22,0x96552a,.12,7);
      for(let j=0;j<9;j++){
        const a=j*tau/9,r=1.28+.29*(j%2);
        const p=(d,y,s)=>tugu(d*cos(a)-s*sin(a),y,d*sin(a)+s*cos(a));
        for(const sisi of [-1,1]){
          const luar=p(.81,4.68+.19*(j%2),.27*sisi);
          const tengah=p(.74,4.99+.19*(j%2),0);
          face(p(0,4.35,0),luar,tengah,null,aksen,sisi>0?.91:.64);
          face(tengah,luar,p(r,4.1+.24*(j%2),0),null,aksen,sisi>0?1:.73);
        }
      }
      for(const u of [-.23,.23])oval(...tugu(u,4.25,-.18),.24,.33,.24,emas,7);
    }else if(i===1){
      // Bakul pasar dengan pegangan melengkung.
      tube(tugu(0,2.96),tugu(0,4.06),.57,aksen,1.13,12);
      for(let j=0;j<4;j++){
        const r=.69+j*.14;
        tube(tugu(0,3.08+j*.27),tugu(0,3.15+j*.27),r,emas,r+.04,12);
      }
      const busur=j=>tugu(.98*cos(j*PI/12),4+1.2*sin(j*PI/12));
      for(let j=0;j<12;j++)tube(busur(j),busur(j+1),.078,emas,.078,6);
    }else if(i===2){
      // Dua pita merah putih melilit tiang.
      tube(tugu(0,2.96),tugu(0,5.56),.29,batu,.13,8);
      for(const s of [-1,1]){
        const p=(j,r)=>tugu(s*r*cos(j*PI/9),3+j*.115,s*r*sin(j*PI/9));
        for(let j=0;j<21;j++)face(p(j,.22),p(j,.84),p(j+1,.84),p(j+1,.22),s>0?aksen:putih);
      }
      oval(...tugu(0,5.65),.25,.25,.25,emas,8);
    }else{
      // Matahari terbit dan tiga lengkung cakrawala.
      oval(...tugu(0,4.24),.82,.82,.33,emas,12);
      for(let j=0;j<3;j++){
        const p=k=>tugu(k*.19,3.14+j*.31+.12*cos(k*.65+j),-.43);
        for(let k=-6;k<6;k++)tube(p(k),p(k+1),.095,aksen,.095,5);
      }
    }
    if(data.motor)sebaranLampu.push({pusat:tugu(0,1,-.77),warna:["#63ffbc","#ffad46","#ff5848","#56dcff"][i],radius:5.4});
    // Tiga chevron di seberang lajur masuk, di belakang kanstin tikungan.
    const ujung=30+h+.58;
    for(const r of [-3.75,0,3.75]){
      panel(r,.78,ujung,.095,1.48,.095,besi);
      panel(r,1.42,ujung,1.14,1.14,.09,hitam);
      panel(r,1.42,ujung-.055,1.06,1.06,.031,0xffb33e);
      const p=(u,v)=>titik(r+u,1.42+v,ujung-.08);
      for(const t of [-1,1])face(p(-.4,0),p(-.02,t*.46),p(.32,t*.46),p(-.06,0),hitam);
    }
  }
  penunjuk(a-30,-b,X,0);
  penunjuk(a,b-30,Z,1);
  penunjuk(30-a,b,mul(X,-1),2);
  penunjuk(-a,30-b,mul(Z,-1),3);
  // Gapura dan bendera merah putih.
  function bendera(x,z,s){
    tube([x,0,z],[x,5,z],.046,putih);
    for(let i=0;i<2;i++){
      const y=5-i*.44;
      face([x,y,z],[x+s*1.6,y-.15,z+.3],[x+s*1.6,y-.59,z+.3],[x,y-.44,z],i?putih:merah);
    }
  }
  if(!kotaBebas){
  for(const s of [-1,1]) {
    const z=-b+s*(h+.6);
    box(data.start,3,z,1,6,1,merah);
    for(let i=0;i<3;i++) box(data.start,1+i*1.6,z,1.1,.35,1.1,putih);
    bendera(data.start,z,s);
  }
  box(data.start,5.8,-b,1.2,1.28,2*h+2.6,hitam);
  // Sisakan ruang tulisan di tengah. Kotak putih yang menonjol
  // sebelumnya menutupi huruf saat dilihat dari kamera tegak.
  papan([data.start-.66,5.8,-b],mul(X,-1),5.1,1.08,6);
  for(const s of [-1,1])for(let i=0;i<8;i++)for(let j=0;j<2;j++)
    if((i+j)%2)box(data.start,5.54+j*.53,-b+s*(3.03+i*.53),1.25,.53,.53,putih);
  }

  function kelapa(x,z){
    const t=5+acak()*4,fase=x*.43+z*.27;
    // Sambung cincin tanpa tutup di dalam batang. Hemat segitiga untuk anak daun.
    const pusat=u=>[x+.72*cos(fase)*u*u,t*u,z+.46*sin(fase)*u*u];
    const cincin=u=>Array.from({length:6},(_,i)=>{
      const a=i*PI/3,r=.145+.055*(1-u)+.095*(1-u)**8;
      return plus(pusat(u),[r*cos(a),0,r*sin(a)]);
    });
    let bawah=cincin(0);
    for(let j=1;j<=9;j++){
      const atas=cincin(j/9);
      for(let k=0;k<6;k++){
        const n=(k+1)%6;
        face(bawah[k],atas[k],atas[n],bawah[n],j%2?0x89694b:0x806044,.86+.14*cos(k*PI/3));
      }
      bawah=atas;
    }
    const p=pusat(1);
    // Dua sampel per pelepah mempertahankan tata letak kota dari seed lama.
    for(let i=0;i<9;i++){
      const u=fase+i*2.4,muda=i/8,l=(2.85+acak()*1.2)*(1-.32*muda**3);
      const v=[cos(u),0,sin(u)],w=[-sin(u),0,cos(u)];
      const tinggi=2.95*muda-1.2-acak()*.78;
      const daun=a=>plus(p,plus(mul(v,l*a),[0,a*(tinggi+3.8*(1-a)),0]));
      const c=[0x4d7334,0x347343,0x65983d][Math.floor(i/3)];
      for(const sisi of [-1,1]){
        const tepi=a=>{
          const lebar=sin(PI*a)**.65;
          return plus(daun(a+.095*lebar),plus(mul(w,sisi*.55*lebar),[0,-.39*lebar,0]));
        };
        for(let j=0;j<10;j++){
          const a=j/10,b=(j+1)/10;
          const awal=verts.length;
          face(daun(a),daun(b),tepi(b),tepi(a+.035+.012*sin(j+u)),c,
               (sisi<0?.77:.97)*(.91+.14*sin(j*2+u)));
          if(kotaBebas)for(let k=awal;k<verts.length;k+=6){
            const r=Math.hypot(verts[k]-p[0],verts[k+2]-p[2])/l;
            verts[k+4]+=120+2*Math.min(8,Math.round(8*r*r));
          }
        }
      }
    }
  }
  // Rumpun pandan di jalur hijau. Hindari menggeser urutan acak gedung dan pohon.
  function pandan(x,z,dasar=0){
    const fase=x*.37+z*.13;
    for(let i=0;i<13;i++){
      const a=fase+i*2.4,r=.35+.43*(i%5)/4,h=.82-.57*r+.12*sin(a*3);
      const pangkal=[x,dasar+.015,z],arah=[cos(a),0,sin(a)];
      const tengah=plus([x,dasar+h,z],mul(arah,r*.48));
      const tepi=mul([-sin(a),0,cos(a)],.085);
      const ujung=plus([x,dasar+h+.27-.48*r,z],mul(arah,r));
      const warna=[0x47773a,0x86a740,0x29633e,0x62963d][i%4];
      for(const s of [-1,1]){
        const lipat=plus(plus(tengah,mul(tepi,s)),[0,-.055,0]);
        const awal=verts.length;
        face(pangkal,lipat,tengah,null,warna,s===1?.74:.52);
        face(tengah,lipat,ujung,null,warna,s===1?1:.83);
        if(kotaBebas)for(let j=0;j<6;j++)verts[awal+6*j+4]+=j===0?120:j===5?126:122;
      }
    }
  }
  // Pisang-pisangan hias dengan daun lebar dan seludang berselang-seling.
  function heliconia(x,z){
    const fase=x*.37+z*.23;
    for(let i=0;i<8;i++){
      const a=fase+i*2.4,v=[cos(a),0,sin(a)],w=[-sin(a),0,cos(a)];
      const h=.68+.43*(i%3)/2,r=1.22-.55*h;
      const titik=u=>plus([x,.02+h*u*(2.35-1.5*u),z],mul(v,r*u));
      for(const s of [-1,1]){
        const tepi=u=>plus(titik(u),plus(mul(w,s*.15),[0,-.06,0]));
        const c=i%2?0x438440:0x609437,k=s<0?.72:1;
        face(titik(0),titik(.45),tepi(.45),null,c,k*.72);
        face(titik(.45),titik(.78),tepi(.78),tepi(.45),c,k);
        face(titik(.78),titik(1),tepi(.78),null,c,k*.89);
      }
    }
    for(const s of [-1,1]){
      const a=fase+s*.6,v=[cos(a),0,sin(a)],h=1.02+s*.16;
      const tangkai=y=>[x+s*.24*y,y,z];
      tube(tangkai(0),tangkai(h+.24),.018,0x749336,.012,4);
      for(let i=0;i<4;i++){
        const y=h+i*.08,l=.21-i*.026;
        const ujung=plus(tangkai(y+.14),mul(v,i%2?l:-l));
        for(const sisi of [-1,1]){
          const lipat=plus(tangkai(y+.06),mul([-sin(a),0,cos(a)],sisi*.055));
          face(tangkai(y),lipat,ujung,null,0xdc401b);
          face(lipat,tangkai(y+.115),ujung,null,0xff9924);
        }
      }
    }
  }
  const neon=[],bohlam=[],emisiKota=[],papanRuko=new Map(),lapak=[],perajin=[];
  function rumah(x,z,sisi,sign){
    const w=8+acak()*3, t=4+3*Math.floor(acak()*3);
    const c=[0xf3b772,0xefdad0,0x79b8ad,0xffe6b6,0x8599ab][Math.floor(acak()*5)];
    const atap=acak()>.5?0xbc4c36:0x813e34;
    box(x,t*.5,z,w,t,w,c);
    if(kotaBebas&&((z===-15&&(x===-82||x===-68))||(z===41&&(x===18||x===32)))){
      // Fasad servis menghadap gang. Ikuti lebar dan tinggi ruko hasil seed.
      const d=z-w/2,besi=0x38414a;
      box(x,.38,d-.05,w,.76,.14,0x596061);
      for(const s of [-1,1]){
        const u=x+s*(w/2-.32);
        tube([u,.18,d-.17],[u,t,d-.17],.068,0x657275,.068,6);
        for(let y=.52;y<t;y+=2.1)box(u,y,d-.15,.19,.095,.19,besi);
      }
      for(let y=1.85;y<t;y+=3)for(const s of [-1,1]){
        const u=x+s*w*.23;
        box(u,y,d-.08,2.37,1.52,.18,besi);
        box(u,y,d-.19,2.16,1.32,.06,0x31495c);
        for(const k of [-1,0,1])box(u+k*.68,y,d-.25,.047,1.34,.05,besi);
        box(u,y-.76,d-.2,2.56,.12,.47,0xb6aa99);
        box(u,y+.87,d-.42,2.7,.09,.96,0x555865);
        for(const k of [-1,1])tube([u+k,y+.44,d-.12],[u+k,y+.85,d-.8],.035,besi,.035,4);
      }
      box(x,1.17,d-.14,1.44,2.34,.3,0x4a3830);
      for(let k=0;k<5;k++)box(x,1.69+k*.095,d-.31,1.19,.05,.048,0x987354);
      box(x+.49,.94,d-.35,.07,.22,.08,0xd6b785);
      // Unit luar AC, dudukan siku dan selang yang turun ke pipa samping.
      const y=t>5?4.61:2.84;
      box(x,y,d-.24,1.04,.71,.45,0xc8bfac);
      tube([x+.14,y,d-.47],[x+.14,y,d-.49],.278,besi,.278,18);
      for(let j=-4;j<=4;j++){
        const l=Math.sqrt(.276**2-(j*.057)**2);
        box(x+.14,y+j*.057,d-.51,l*2,.019,.026,0xa5a69e);
      }
      for(const s of [-1,1]){
        box(x+s*.39,y-.39,d-.26,.068,.066,.59,besi);
        tube([x+s*.39,y-.7,d-.04],[x+s*.39,y-.39,d-.48],.028,besi,.028,5);
      }
      tube([x-.46,y-.19,d-.15],[x-.76,y-.64,d-.13],.043,0xbdb4a5,.043,6);
      tube([x-.76,y-.64,d-.13],[x-w/2+.32,y-.75,d-.13],.043,0xbdb4a5,.043,6);
    }
    // Sambungan atap dan bayangan lis di sisi samping ruko.
    box(x,t-.12,z,w+.36,.18,w+.36,0x594d48);
    for(let y=3.18;y<t-.6;y+=3)box(x,y,z,w+.12,.14,w+.12,0xb6aa99);
    const p=[x,t+2.8,z],r=w*.55;
    box(x+1.4,-.105,z-1.4,w+3,.1,w+3,0x607e4d);
    for(const s of [-1,1]){
      face([x-r,t,z+r*s],[x+r,t,z+r*s],p,null,atap,s<0?.84:1);
      face([x+s*r,t,z-r],[x+s*r,t,z+r],p,null,atap,s<0?.92:.68);
    }
    const blok=(u,y,v,dx,dy,dz,color)=>sisi?
      box(x+sign*v,y,z+u,dz,dy,dx,color):box(x+u,y,z+sign*v,dx,dy,dz,color);
    if(kotaBebas&&!sisi&&Math.abs(z)<50){
      // Dinding menghadap gang, dengan kisi ventilasi dan talang tegak.
      for(const arah of [-1,1]){
        const tepi=arah*(w/2+.06);
        blok(tepi,.37,0,.14,.74,w,0x544e49);
        blok(tepi,t/2,w*.39,.17,t,.16,0x687681);
        for(let y=2.2;y<t;y+=3)for(const v of [-1.65,1.65]){
          blok(tepi,y,v,.12,1.18,1.86,0x31495c);
          blok(tepi,y+.64,v,.72,.12,2.16,0xb6aa99);
          for(const dy of [-.46,0,.46])blok(tepi+arah*.09,y+dy,v,.13,.08,1.94,0x364354);
        }
      }
    }
    for(let j=1;j<t;j+=3)for(let i=-1;i<=1;i++){
      if(data.motor&&j===1&&i!==0){
        const varian=Math.abs(Math.round((x+z)/13))%6;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const a=i*2.4+(u-.5)*1.6,b=sign*(w/2+.065);
          verts.push(x+(sisi?b:a),1.4+(v-.5)*1.85,z+(sisi?a:b),2+u,6+v,(sisi?10:0)+varian);
        }
      }else blok(i*2.4,j+.4,w/2,1.6,1.85,.12,0x31495c);
      blok(i*2.4,j+.4,w/2+.08,.06,1.85,.12,c);
      blok(i*2.4,j-.53,w/2+.09,1.78,.12,.29,putih);
    }
    const index=Math.abs(Math.round((x+z)/13))%6;
    const muka=(u,y,v)=>sisi?[x+sign*(w/2+v),y,z+u]:[x+u,y,z+sign*(w/2+v)];
    if(data.motor){
      const arah=sisi?-sign:sign;
      const bingkai=index===1?0x454953:0x694432;
      for(const s of [-1,1]){
        blok(.69*s,1.32,w/2+.208,.093,2.26,.104,bingkai);
        blok(.31*s,1.61,w/2+.254,.55,.043,.032,0x353532);
        for(const j of [.46,.65,.84])blok(.317*s,j,w/2+.223,.557,.132,.046,bingkai);
      }
      blok(0,2.43,w/2+.214,1.52,.094,.12,bingkai);
      blok(0,2.54,w/2+.264,1.65,.058,.23,0xa3724d);
      blok(0,.323,w/2+.42,1.48,.031,.39,0x473e38);
      const tengah=-1.168*arah;
      if(!sisi&&z===-b-16)papanRuko.set(x,{pusat:muka(tengah,1.49,.218),isi:daftarToko[index]});
      blok(tengah,1.49,w/2+.174,.716,1.27,.081,0x99623e);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const posisi=muka(tengah+arah*(.5-u)*.637,1.49+(.5-v)*1.192,.218);
        verts.push(...posisi,-1,1+((index%2)*256+2+u*252)/512,(Math.floor(index/2)*512+2+508*v)/2048);
      }
    }
    if(index===0||index===4){
      // Meja di sisi kanan pintu. Sisakan jalur masuk dan ruang baca menu.
      if(data.motor&&!sisi&&z===-b-16){
        const meja=(a,y,d,l,h,r,c)=>blok(-2.43+a,y,w/2+d,l,h,r,c);
        const kayuMeja=index===0?0xac6032:0x835035;
        meja(0,.021,1.02,2.48,.18,1.38,0xbbaa96);
        for(const [tinggi,v,lebar,dalam] of [[.86,.79,2.1,.66],[.54,1.46,1.73,.34]]){
          const p=lebar*.42;
          for(const s of [-1,1]){
            for(const j of [-1,1])
              meja(s*p,(tinggi+.05)/2,v+j*dalam*.36,.074,tinggi-.15,.074,0x412e21);
            meja(s*p,tinggi-.115,v,.085,.13,dalam-.025,kayuMeja);
          }
          meja(0,.27,v,2*p,.078,.068,kayuMeja);
          for(const j of [-1,1])meja(0,tinggi-.03,v+j*dalam*.25,lebar,.06,dalam*.49,kayuMeja);
        }
        const wadah=(u,d,y,h,r,c,atas=r)=>tube(muka(-2.43+u,y,d),muka(-2.43+u,y+h,d),r,c,atas,10);
        if(index===0){
          wadah(-.69,.74,.86,.37,.168,0xe3bc79);
          for(const y of [.868,1.207])wadah(-.69,.74,y,.036,.177,0xb33321);
          wadah(-.69,.74,1.243,.042,.046,0x843221);
          meja(-.69,1.045,.908,.18,.102,.018,0xa83525);
          for(const s of [-1,1]){
            const u=.36+.078*s;
            wadah(u,.89,.86,.19,.061,s>0?0x922d15:0xe68f24,.053);
            wadah(u,.89,1.05,.083,.053,0xe9d2a7,.013);
          }
        }else{
          for(const u of [-.55,.55]){
            wadah(u,.84,.86,.021,.155,0xe5ded3);
            wadah(u,.84,.881,.13,.071,0xf3ece1,.099);
            wadah(u,.84,1.011,.005,.083,0x392215);
          }
        }
      }
      // Lis gigi balang di bawah teritis warung dan kedai kopi.
      const kayu=index===0?0x227b68:0x61382a,lis=index===0?0xffdf83:0xffce8b;
      for(const s of [-1,1]){
        blok(s*3.86,1.36,w/2+1.18,.15,2.72,.15,kayu);
        blok(s*3.86,.33,w/2+1.18,.26,.66,.26,0x605758);
        blok(s*3.86,2.42,w/2+1.18,.29,.17,.29,lis);
        face(muka(s*3.77,2.07,1.17),muka(s*3.77,2.72,1.17),muka(s*3.1,2.72,1.17),null,kayu);
      }
      face(muka(-4.19,3.09,0),muka(4.19,3.09,0),muka(4.19,2.79,1.41),muka(-4.19,2.79,1.41),atap);
      blok(0,2.76,w/2+1.39,8.4,.16,.13,kayu);
      for(let i=-12;i<=12;i++){
        const u=i*.33;
        face(muka(u-.14,2.7,1.43),muka(u+.14,2.7,1.43),muka(u+.14,2.6,1.43),muka(u-.14,2.6,1.43),lis);
        face(muka(u-.14,2.6,1.43),muka(u+.14,2.6,1.43),muka(u,2.47,1.43),null,lis,.93);
      }
    }else if(index===1){
      // Rangka baja dan garis kuning di depan bengkel.
      blok(0,2.94,w/2+.81,8.3,.2,1.77,0x334355);
      blok(0,2.92,w/2+1.71,8.32,.09,.05,0xffbd3a);
      for(const s of [-1,1]){
        blok(s*3.68,1.42,w/2+1.49,.19,2.84,.19,0x37414b);
        for(let j=0;j<3;j++)blok(s*3.68,.24+.31*j,w/2+1.49,.2,.16,.2,0xf7b636);
      }
    }else{
      const kain=index===2?0x338364:index===5?0x25587a:atap;
      for(let i=-4;i<=4;i++)blok(i*.94,2.9,w/2+.48,.94,.4,1.45,i%2?putih:kain);
    }
    // Kap anyaman di bawah teritis, dengan bidang cahaya di balik bilah.
    if(data.motor&&(index===0||index===4)){
      for(const s of [-1,1]){
        const u=s*2.36;
        const titik=(i,y,r)=>muka(u+r*cos(i*tau/8),y,.87+r*sin(i*tau/8));
        blok(u,2.69,w/2+.87,.037,.44,.037,0x383434);
        for(let i=0;i<8;i++){
          face(titik(i,2.51,.085),titik(i+1,2.51,.085),titik(i+1,2.27,.29),titik(i,2.27,.29),
            i%2?0xb37035:0xdb9d52);
          face(titik(i,2.27,.29),titik(i+1,2.27,.29),titik(i+1,2.22,.29),titik(i,2.22,.29),0x633820);
        }
        sebaranLampu.push({pusat:muka(u,2.21,.87),warna:"#ffb557",radius:2.7});
        neon.push(()=>{
          const kaca=0xffcf73;
          bahan.set(kaca,2);
          for(let i=0;i<8;i++){
            face(titik(i,2.24,.22),titik(i+1,2.24,.22),titik(i+1,2.13,.14),titik(i,2.13,.14),kaca);
            face(titik(i,2.13,.14),titik(i+1,2.13,.14),titik(i,2.13,0),null,kaca);
          }
        });
      }
    }else if(data.motor&&index===1){
      blok(0,2.78,w/2+1.33,3.25,.12,.28,0x4b5660);
      neon.push(()=>{
        bahan.set(0xbdecff,2);
        blok(0,2.68,w/2+1.33,3.08,.096,.19,0xbdecff);
      });
    }
    // Pondasi, pintu masuk, kisi ventilasi, talang dan ambang toko.
    blok(0,.145,w/2+.17,w,.27,.45,0x706b61);
    blok(0,.235,w/2+.48,2.08,.16,.82,0xbfb29e);
    // Paving dari anak tangga ke sisi luar trotoar, menyisakan lantai halte.
    if((sisi||Math.abs(z)>b)&&Math.abs(sisi?z:x)<(sisi?b:a)&&
       (sisi||Math.abs(x-posisiHalte(-sign))>5.8)){
      const mulai=w/2+.8,akhir=16-h-2;
      blok(0,.02,(mulai+akhir)/2,1.62,.17,akhir-mulai,0xb6aa99);
      for(const s of [-1,1])blok(.82*s,.03,(mulai+akhir)/2,.09,.17,akhir-mulai,0x776c60);
    }
    if(index===1||index===5){
      const tinggi=index===1?.42:1.24;
      blok(-2.4,2.39-tinggi/2,w/2+.16,1.71,tinggi,.064,0x687681);
      blok(-2.4,2.39-tinggi,w/2+.18,1.76,.052,.093,0x303940);
    }
    blok(0,1.33,w/2+.14,1.32,2.15,.13,0x263947);
    for(const s of [-1,1]){
      blok(s*.31,1.61,w/2+.226,.535,1.37,.04,0x31495c);
      blok(s*.1,1.2,w/2+.27,.04,.36,.04,0xbaa67a);
      blok(s*(w/2-.23),t/2,w/2+.1,.13,t,.14,0xb1a897);
    }
    blok(0,t-.1,w/2+.19,w*1.1,.21,.37,0x443935);
    for(let j=0;j<4;j++)blok(2.4,2.47+j*.083,w/2+.13,1.7,.04,.08,0x453b38);
    if(t>5){
      blok(-2.42,4.12,w/2+.33,2.36,.14,.73,0xb6aa99);
      for(const y of [4.34,4.64,4.92])blok(-2.42,y,w/2+.68,2.35,.052,.055,hitam);
      for(const u of [-3.56,-2.42,-1.28])blok(u,4.51,w/2+.68,.065,.83,.065,hitam);
      blok(2.2,4.11,w/2+.31,1.21,.61,.56,0xcecbc1);
      for(let i=-3;i<=3;i++)blok(2.2+i*.12,4.1,w/2+.602,.044,.42,.04,0x52616b);
    }
    const depan=mul(sisi?X:Z,sign);
    if(data.motor)neon.push(()=>{
      const warna=[0xff5089,0x42eaff,0x28ffc6,0xff9343,0xf685ff,0x5d9aff][index];
      bahan.set(warna,2);
      for(const i of [-1,1]){
        blok(0,3.6+i*.56,w/2+.26,5.36,.07,.08,warna);
        blok(i*2.64,3.6,w/2+.26,.07,1.14,.08,warna);
      }
    });
    papan(plus([x,3.6,z],mul(depan,w/2+.25)),depan,5.2,1.03,index);
    if(data.motor){
      const pusat=(u,y,d)=>sisi?[x+sign*d,y,z+u]:[x+u,y,z+sign*d];
      emisiKota.push([pusat(0,3.6,w/2+.34),index===0||index===3||index===4?27:28,4.6,1.68,.36,depan]);
      for(let y=4.4;y<t+.4;y+=3)for(const u of [-2.4,0,2.4]){
        const p=pusat(u,y,w/2+.093);
        const f=sin(Math.floor((p[0]+p[2])*.44)+Math.floor(y/3)*12)*42;
        if(f-Math.floor(f)>.38)emisiKota.push([p,f-Math.floor(f)>.7?29:28,1.8,1.65,.22,depan]);
      }
    }
  }
  function lampu(x,z,arah) {
    const p=[x,0,z],q=[x,6.3,z],ujung=plus(plus(q,mul(arah,2)),[0,.54,0]);
    bohlam.push(sub(ujung,[0,.13,0]));
    if(data.motor)sebaranLampu.push({pusat:ujung,warna:"#ffbd61",radius:5.8});
    tube(p,q,.103,0x46525c,.068);
    tube(q,ujung,.065,0x46525c);
    box(...ujung,arah[0]?.91:.36,.14,arah[0]?.36:.91,0x38404a);
    box(...sub(ujung,[0,.08,0]),arah[0]?.8:.29,.04,arah[0]?.29:.8,0xffe399);
    for(let i=0;i<4;i++)tube([x,i*.25,z],[x,i*.25+.25,z],.13,i%2?hitam:0xffb631);
  }
  // Jaga ruang di depan pintu saat menanam di bahu luar.
  function tepiPintu(u,sisi=false){
    const awal=sisi?-57:-108;
    const pusat=awal+13*Math.round((u-awal)/13);
    return Math.abs(u-pusat)<1.43?pusat+(u<pusat?-1.43:1.43):u;
  }
  for(const s of [-1,1]){
    for(let i=-108;i<=108;i+=13) rumah(i,s*(b+16),false,-s);
    for(let i=-57;i<=57;i+=13) rumah(s*(a+16),i,true,-s);
    for(let i=-96;i<=96;i+=16){
      kelapa(tepiPintu(i),s*(b+9));
      pandan(tepiPintu(i-1.25),s*(b+9.6));
      pandan(tepiPintu(i+.92),s*(b+9.7));
      if(i%32===0){
        heliconia(tepiPintu(i+2.15),s*(b+9.15));
        heliconia(tepiPintu(i-2.55),s*(b+9.24));
        // Jauhkan tiang dari jalur pemandu di depan halte.
        const dekatHalte=Math.abs(i+5-posisiHalte(s))<=6;
        bendera(dekatHalte?posisiHalte(s)+5.65*s:i+5,s*(b+h+(dekatHalte?1.8:1)),s);
      }
      if(!kotaBebas&&Math.abs(i)<87){
        kelapa(i+3,s*(b-10));
        for(const dx of [1.55,2.67,3.83])pandan(i+dx,s*(b-9.15));
      }
    }
    for(let i=-45;i<=45;i+=15){
      kelapa(s*(a+9),tepiPintu(i,true));if(!kotaBebas)kelapa(s*(a-10),i+4);
      pandan(s*(a+9.6),tepiPintu(i+1.15,true));
      if(!kotaBebas||(i!==0&&(s>0||Math.abs(i+3.2+28)>5)))pandan(s*(a-9.15),i+3.2);
      bendera(s*(a+7),i+6,s);
    }
    if(!kotaBebas)for(let i=-68;i<=68;i+=18) rumah(i,s*35,false,s);
    for(let i=-87;i<=87;i+=29)lampu(i,s*(b+h+1.5),mul(Z,-s));
    for(let i=-43;i<=43;i+=29)lampu(s*(a+h+1.5),i,mul(X,-s));
  }
  // Distrik Cakrawala. Seluruh hiasan berada di luar bidang berkendara.
  function kabel(s){
    const z=s*(b+10.5);
    for(let i=-100;i<=100;i+=25){
      tube([i,0,z],[i,8.85,z],.142,0x6e6d69,.082,6);
      box(i,8.37,z,.13,.13,2.23,0x42444b);
      box(i,5.43,z,.43,.67,.39,0x484952);
      // Jalur telekomunikasi di bawah penghantar utama, dengan gulungan cadangan.
      const sambung=z-.24*s;
      if(i<100){
        const titik=t=>[i+25*t,5.26-2.7*t*(1-t),sambung];
        for(let j=0;j<6;j++)tube(titik(j/6),titik((j+1)/6),.042,0x19222b,.042,4);
      }
      if(i%50===0){
        const lilit=t=>[i+.29+.33*cos(t),5.02+.33*sin(t),sambung];
        for(let j=0;j<12;j++)tube(lilit(j*tau/12),lilit((j+1)*tau/12),.044,hitam,.044,4);
        box(i+.29,5.32,sambung,.065,.18,.11,0x939ba7);
      }
      for(const k of [-1,0,1]){
        const q=z+.88*k;
        box(i,8.55,q,.11,.28,.11,0x29413e);
        if(i===100)continue;
        const titik=t=>[i+t*25,8.68-(.84+.16*k)*4*t*(1-t),q];
        for(let j=0;j<8;j++)tube(titik(j/8),titik((j+1)/8),.027,0x242c36,.027,3);
      }
    }
  }
  function halte(x,s){
    const z=s*(b+9.63);
    const kayu=0x995530,gelap=0x593528,genteng=0xb95132;
    for(const u of [-2.8,2.8]){
      box(x+u,1.54,z+s*.69,.15,3.08,.15,hitam);
      box(x+u,2.99,z,.16,.11,2.4,hitam);
      tube([x+u,2.27,z+s*.69],[x+u,2.96,z-s*.36],.065,kayu,.065,6);
      box(x+u,.28,z+s*.69,.27,.37,.27,0x787270);
    }
    // Empat bidang limasan, nok pendek dan jurai miring.
    box(x,3.07,z,6.72,.14,2.82,gelap);
    const nok=u=>[x+u*2.08,3.94,z];
    const tepi=(u,v)=>[x+3.44*u,3.13,z+1.48*v];
    tube(nok(-1),nok(1),.081,0x853727,.081,6);
    for(const v of [-1,1]){
      face(tepi(-1,v),tepi(1,v),nok(1),nok(-1),genteng,v<0?.96:.85);
      face(tepi(v,-1),tepi(v,1),nok(v),null,genteng,v<0?.76:.88);
      for(const u of [-1,1])tube(tepi(u,v),nok(u),.056,0x803b2e,.066,5);
      // Tumpang tindih baris genteng mengikuti lebar setiap bidang.
      for(let k=1;k<6;k++){
        const t=k/6,y=3.13+.81*t,lebar=3.44-1.36*t,d=1.48*(1-t);
        const p=(u,r)=>[x+u*lebar,y+r,z+v*(d+.012)];
        face(p(-1,0),p(1,0),p(1,.023),p(-1,.023),0x8b3b28);
        const q=(u,r)=>[x+v*(lebar+.012),y+r,z+u*d];
        face(q(-1,0),q(1,0),q(1,.023),q(-1,.023),0x8b3b28);
      }
    }
    box(x,2.98,z-s*1.36,6.71,.06,.095,0xf6b028);
    for(let j=-10;j<=10;j++){
      const u=x+j*.31;
      face([u-.145,2.97,z-s*1.35],[u+.145,2.97,z-s*1.35],
           [u,2.78,z-s*1.35],null,kayu);
    }
    box(x,1.47,z+s*.84,5.66,2.23,.1,0x456271);
    for(let j=-1;j<=1;j++){
      box(x,.57,z+j*.195,4.66,.09,.175,j===0?kayu:0xb97445);
      box(x,.93+j*.157,z+s*.314,4.66,.133,.064,j===0?0xb97445:kayu);
    }
    for(const u of [-2,0,2]){
      box(x+u,.31,z,.115,.43,.44,hitam);
      box(x+u,.49,z,.10,.07,.73,hitam);
      box(x+u,.82,z+s*.37,.085,.72,.07,hitam);
    }
    box(x,2.56,z-s*1.12,4.68,.61,.095,hitam);
    papan([x,2.56,z-s*1.178],[0,0,-s],4.6,.53,11);
    for(const u of [-1.84,1.84]){
      box(x+u,2.924,z-s*1.12,.075,.18,.075,hitam);
      box(x+u,2.985,z,.96,.048,.12,0xffe399);
    }
    // Permukaan menyambung ke trotoar dan menopang cabang ubin pemandu.
    box(x,.034,z-s*.43,7.42,.14,3.14,0xb6aa99);
    // Papan melintang terbaca dari arah kendaraan yang datang.
    const tiang=x+4.11*s;
    box(tiang,.05,z-s*.35,.52,.12,.52,0xb6aa99);
    box(tiang,1.57,z-s*.35,.105,3.04,.105,hitam);
    box(tiang,2.69,z-s*.35,.11,.84,2.03,0x155985);
    for(const sisi of [-1,1])papan([tiang+sisi*.064,2.69,z-s*.35],[sisi,0,0],1.91,.63,10);
    // Peta rute di dinding, jalur pemandu dan patok pembatas halte.
    box(x,1.69,z+s*.762,4.52,.64,.063,hitam);
    papan([x,1.69,z+s*.72],[0,0,-s],4.42,.55,11,true);
    for(const u of [-2.85,2.85]){
      box(x+u,.51,z-s*1.44,.14,.91,.14,hitam);
      box(x+u,.83,z-s*1.44,.15,.14,.15,0xffb33e);
    }
    box(x,.113,z-s*1.04,5.55,.02,.25,0xe6aa26);
  }
  const kuliner=canvas.kuliner=[];
  function gerobak(x,s,tipe,dalam=false){
    const z=dalam?-s*(b-9.23):s*(b+9.53),k=tipe%2?0x287968:0xb34721;
    if(!dalam&&tipe<15)kuliner.push({x,z,s,tipe,nama:toko[tipe][0]});
    // Pelataran rata hingga ke tepi trotoar, termasuk di bawah roda.
    box(x,-.031,z,4.6,.27,3.5,0xb6aa99);
    // Bayangan kontak memudar hingga tepi pelataran.
    const pusat=[x,.108,z],alas=shade(0xb6aa99,.32),tepi=shade(0xb6aa99,1.09);
    for(let j=0;j<16;j++){
      const simpul=(n,r)=>[x+1.91*r*cos(n*PI/8),.108,z+.99*r*sin(n*PI/8)];
      const a=simpul(j,.78),b=simpul(j+1,.78),u=simpul(j,1),v=simpul(j+1,1);
      verts.push(...pusat,...alas,...a,...alas,...b,...alas,
        ...a,...alas,...u,...tepi,...v,...tepi,...a,...alas,...v,...tepi,...b,...alas);
    }
    box(x,.69,z,2.76,.76,1.18,k);
    box(x,1.13,z,2.92,.115,1.27,0xe3d2aa);
    for(const u of [-1.22,1.22]){
      tube([x+u,.11,z],[x+u,2.29,z],.052,0x5b3a23,.052,5);
      tube([x+u,.42,z-s*.49],[x+u,.42,z-s*.68],.316,hitam,.316,10);
      tube([x+u,.42,z-s*.68],[x+u,.42,z-s*.695],.226,0x999b93,.226,12);
      tube([x+u,.42,z-s*.695],[x+u,.42,z-s*.701],.194,0x303539,.194,12);
      for(let j=0;j<5;j++){
        const titik=r=>[x+u+r*cos(j*PI/5),.42+r*sin(j*PI/5),z-s*.708];
        tube(titik(-.2),titik(.2),.009,0xbbb7aa,.009,3);
      }
      tube([x+u,.42,z-s*.7],[x+u,.42,z-s*.746],.061,0xa7a598,.05,8);
    }
    box(x,2.28,z,3.29,.14,1.89,k);
    for(let j=-4;j<=4;j++)box(x+j*.36,2.14,z-s*.91,.36,.25,.09,j%2?k:putih);
    papan([x,.74,z-s*.61],[0,0,-s],2.11,.48,tipe);
    if(tipe!==15){
      const besi=0x344251;
      // Lampu kerja di dalam gerobak. Lis kuningan membingkai papan dagang.
      box(x,2.148,z-s*.22,1.36,.068,.14,besi);
      box(x,2.1,z-s*.22,1.28,.04,.097,0xffe399);
      for(const y of [.462,1.017])box(x,y,z-s*.621,2.24,.028,.026,0xd7ac59);
      for(const u of [-1.11,1.11])box(x+u,.74,z-s*.622,.027,.57,.026,0xd7ac59);
      if(tipe===13){
        // Dispenser es teh, keran dan deretan gelas dengan sedotan.
        tube([x-.65,1.18,z],[x-.65,1.77,z],.246,0x9a491e,.285,10);
        for(const y of [1.21,1.77])tube([x-.65,y,z],[x-.65,y+.056,z],.296,0x96d9c2,.296,10);
        box(x-.65,1.32,z-s*.29,.06,.08,.14,putih);
        for(let j=0;j<3;j++){
          const u=x-.37+.18*j,v=z-s*.38;
          tube([u,1.18,v],[u,1.37,v],.055,0xeab360,.072,7);
          tube([u,1.37,v],[u,1.39,v],.075,putih,.075,7);
          tube([u,1.39,v],[u+.032,1.49,v],.009,merah,.009,4);
        }
      }else if(tipe===14){
        // Panggang sate memanjang dengan bara di antara bilah besi.
        box(x-.49,1.28,z,.99,.2,.5,besi);
        box(x-.49,1.386,z,.93,.016,.44,0xff4731);
        for(let j=0;j<9;j++){
          const u=x-.9+.102*j;
          box(u,1.398,z,.04,.018,.47,hitam);
          box(u,1.436,z-s*.096,.015,.015,.65,0xdab070);
          for(const v of [-.12,0,.12])box(u,1.45,z+v,.082,.076,.092,j%3?0x9d4a26:0x663422);
        }
      }else{
        // Rak pecel lele dan cobek sambal di sisi pelanggan.
        for(const y of [1.21,1.51]){
          box(x-.53,y,z,.98,.048,.51,0x96653c);
          for(let j=0;j<4;j++){
            const u=x-.89+j*.23;
            tube([u,y+.092,z-.196],[u,y+.092,z+.172],.078,0xb26b32,.033,5);
          }
        }
        for(const u of [-1,-.06])box(x+u,1.38,z,.032,.31,.042,0x79472c);
        tube([x+.11,1.18,z-s*.38],[x+.11,1.26,z-s*.38],.1,hitam,.17,9);
        tube([x+.11,1.26,z-s*.38],[x+.11,1.278,z-s*.38],.13,0xc33c20,.13,9);
      }
    }else for(let i=0;i<4;i++)tube([x-.8+i*.2,1.18,z],[x-.8+i*.2,1.54,z],.085,i%2?0xe89829:merah,.053,6);
    tube([x+.6,1.18,z],[x+.6,1.52,z],.28,0x98a6a9,.28,9);
    tube([x+.6,1.52,z],[x+.6,1.59,z],.29,0xd4dbe0,.11,10);
    box(x+.6,1.62,z,.1,.06,.05,hitam);
    if(tipe!==15)return;
    const kayu=0x84452a;
    // Tenda angkringan, papan menu dan dua lampu gantung.
    for(const sisi of [-1,1]){
      face([x-1.8,2.83,z],[x+1.8,2.83,z],[x+1.8,2.34,z+sisi*1.2],
        [x-1.8,2.34,z+sisi*1.2],0xa54a26,sisi===s?.73:1);
      const u=x+sisi*1.67;
      tube([u,.105,z],[u,2.79,z],.055,kayu,.046,6);
      tube([u,2.8,z],[u,2.3,z-s*1.2],.045,kayu,.045,5);
      box(x+sisi*.96,2.1,z-s*.59,.025,.28,.025,hitam);
      tube([x+sisi*.96,1.94,z-s*.59],[x+sisi*.96,2.07,z-s*.59],.156,0xcc6025,.046,8);
      box(x+sisi*.96,1.912,z-s*.59,.14,.065,.14,0xffe399);
      for(const t of [-1,1])box(x+sisi*.86,.31,z-s*(1.42+t*.13),.09,.41,.085,kayu);
    }
    box(x,.55,z-s*1.42,2.16,.085,.38,0xae6537);
    papan([x,2.365,z-s*1.21],[0,0,-s],2.5,.37,15);
    box(x,2.365,z-s*1.18,2.59,.43,.05,kayu);
    // Bungkusan nasi dan tusuk sate di atas baki.
    box(x-.43,1.205,z-s*.38,1.06,.046,.3,0xcf9354);
    for(let j=0;j<4;j++){
      const u=x-.84+j*.155;
      tube([u,1.23,z-s*.38],[u,1.415,z-s*.38],.107,0x638546,.021,4);
      tube([x-.15+j*.065,1.23,z-s*.49],[x-.15+j*.065,1.32,z-s*.21],.013,0xeab064,.011,4);
      box(x-.15+j*.065,1.261,z-s*.39,.053,.05,.147,0x7d381d);
    }
  }
  for(const s of [-1,1]){
    kabel(s);
    halte(posisiHalte(s),s);
    if(!kotaBebas){
      gerobak(-21*s,-s,15,true);
      gerobak(43*s,-s,13,true);
    }
    for(const [j,x] of [-91,-22,25,72].entries())gerobak(x,s,12+j);
  }
  // Koridor niaga. Menara di belakang atap ruko, papan dua muka
  // terbaca sepanjang arah jalan dan terlihat oleh kamera pantulan.
  if(data.motor){
    const palet=[0xff3299,0x2ceaff,0xff7532,0xb351ff];
    for(const c of palet)bahan.set(c,2);
    for(const s of [-1,1]){
      for(let i=0;i<(kotaBebas?10:17);i++){
        const luar=i<10;
        const x=luar?-94+i*21:-66+(i-10)*21,z=s*(luar?91+(i%3)*2:19+(i%3)),j=(i+(s>0?1:0))%4;
        const depan=luar?-s:s;
        const tinggi=18+3*((i*7+3*s+12)%11),w=13+i%4;
        const warna=palet[j];
        box(x,tinggi/2,z,w,tinggi,14,0x394258);
        box(x+2,tinggi+1.4,z,6,2.8,6,0x465365);
        for(let y=10;y<tinggi-1;y+=3){
          box(x,y,z,w+.12,1.74,14.12,0x536579);
          for(let k=-2;k<=2;k++)
            if(sin(k*18+y*4+i)>0)box(x+k*2.4,y,z+depan*7.09,1.96,1.29,.09,0x31495c);
        }
        for(const u of [-1,1])box(x+u*(w/2-.4),tinggi/2,z+depan*7.25,.47,tinggi,.6,0x28354b);
        neon.push(()=>{
          box(x,tinggi-.52,z,w+.26,.23,14.26,warna);
          box(x-w/2+.4,tinggi-4,z+depan*7.61,.22,7,.16,warna);
        });
      }
      // Selasar taman dan reklame warung di sisi dalam.
      if(!kotaBebas)for(const [i,x] of [-70,-54,-38,-22,-6,10,26,42,58,74].entries()){
        if(Math.abs(x+21*s)<6||Math.abs(x-43*s)<6||(s<0&&x>60))continue;
        const z=s*47,warna=palet[(i+2)%4];
        box(x,.005,z,5.7,.17,3.4,0xb6aa99);
        box(x+1.8,.005,s*50.25,1.46,.17,3.4,0xb6aa99);
        for(const d of [-1,1]){
          box(x+d*.86,.34,z,.13,.52,.54,0x364454);
          box(x+d*.86,.72,z-s*.24,.09,.79,.09,0x364454);
        }
        for(let k=0;k<3;k++){
          box(x,.62,z+s*(k-1)*.18,2.14,.08,.16,0x995130);
          box(x,.77+.14*k,z-s*.19,2.14,.115,.07,0xae6434);
        }
        if(i%2===0){
          const u=x-1.96;
          box(u,2.79,z,.21,5.58,.21,0x293549);
          box(u,4.85,z,.39,2.05,4.75,0x202739);
          for(const d of [-1,1])papan([u+d*.21,4.85,z],mul(X,d),4.48,1.18,(i+(s>0?1:0))%6);
          neon.push(()=>{
            for(const d of [-1,1]){
              box(u,4.85+d*.91,z,.45,.13,4.55,warna);
              box(u,4.85,z+d*2.21,.45,1.86,.13,warna);
            }
          });
          sebaranLampu.push({pusat:[u,3,z+s*4],warna:"#"+warna.toString(16),radius:13});
        }else{
          const u=x-2.1,t=3.35+.45*sin(x);
          tube([u,.08,z],[u,t,z],.24,0x654332,.15);
          const tajuk=(a,b,c,w,h,d,cat)=>{
            if(kumpul)daftar("tajuk",[a,b,c],[2*w,2*h,2*d],cat,144);
            oval(a,b,c,w,h,d,cat,6);
          };
          for(let k=0;k<5;k++){
            const sudut=k*tau/5+x,v=u+1.57*sin(sudut),p=z+1.57*cos(sudut),y=t+1.18+.52*sin(k+x);
            tube([u,t-.69,z],[v,y,p],.13,0x654332,.065,5);
            tajuk(v,y,p,1.88,.84,1.69,k%2?0x386242:0x204736);
            const mulai=salinan.length;
            tajuk(v+.47,y+.53,p,.97,.39,.84,k%2?0xe85824:0xc43623);
            for(let j=mulai;j<salinan.length;j++)salinan[j].detail=true;
          }
        }
      }
      // Los pasar di sela taman. Rak menghadap trotoar, papan samping
      // terbaca dari kendaraan yang melintas di kedua arah.
      for(let i=0;i<16;i++){
        const samping=i>=10;
        const x=samping?s*(a-10.45):-74.5+i*16,z=samping?-34+(i-10)*15:s*(b-10.45);
        if(kotaBebas&&(samping?Math.abs(z)<11:kotaBebas.timur.some(u=>Math.abs(x-u)<11)))continue;
        if(!samping&&(Math.abs(x+21*s)<5||Math.abs(x-43*s)<5||(s<0&&x>60)))continue;
        if(samping&&s>0&&z< -24)continue;
        const jenis=(i+(s>0?2:0))%4;
        const kanvas=[0xb42b29,0x146968,0xde731c,0x274c92][jenis];
        const tipe=kotaBebas&&samping?20+jenis%2:(samping?[15,14,3,2]:[0,5,12,13])[jenis];
        const titik=(u,y,d)=>samping?[x+s*d,y,z+u]:[x+u,y,z+s*d];
        const blok=(u,y,d,w,h,l,c)=>box(...titik(u,y,d),samping?l:w,h,samping?w:l,c);
        blok(0,.01,.35,4.4,.19,4.2,0xb6aa99);
        blok(0,1.43,-1.24,4.18,2.68,.18,0x454150);
        blok(0,2.9,-.26,4.37,.14,2.4,0x374455);
        for(const v of [-1,1]){
          blok(v*1.98,1.48,-.3,.1,2.8,1.84,kanvas);
          blok(v*1.98,1.28,1.82,.067,2.4,.067,0x41444a);
          papan(titik(v*2.05,2.03,-.32),mul(samping?Z:X,v),1.75,.54,tipe);
        }
        for(let k=0;k<11;k++){
          const u=k*.4-2.2,c=k%2?0xf6e5bf:kanvas;
          face(titik(u,2.9,.68),titik(u+.4,2.9,.68),titik(u+.4,2.48,2.03),titik(u,2.48,2.03),c);
          blok(u+.2,2.39,2.03,.4,.19,.036,c);
        }
        blok(0,3.34,.46,3.66,.86,.17,0x333340);
        papan(titik(0,3.34,.56),mul(samping?X:Z,s),3.54,.75,tipe);
        blok(.43,.55,.55,2.86,.88,.69,kanvas);
        blok(.43,1.01,.55,2.96,.08,.78,0xd5be94);
        if(kotaBebas&&samping){
          lapak.push({pusat:titik(.34,.105,-.13),s,jenis});
          // Panel bambu dan rangka kayu di bawah kanopi.
          for(const u of [-1.87,1.87]){
            blok(u,1.43,.57,.095,2.69,.11,0x815336);
            blok(u,2.61,.88,.12,.15,2.32,0x67432e);
          }
          for(let j=0;j<16;j++)blok(-.92+j*.18,.55,.904,.16,.78,.034,j%3?0xa36e40:0x86592e);
          blok(.43,.21,.932,2.89,.075,.043,0x513a2c);
          // Dua nampan dengan ruang kerja di tengah.
          for(const u of [-.55,1.31]){
            blok(u,1.09,.58,.77,.08,.6,0x845632);
            for(const k of [-1,1])blok(u,1.16,.58+k*.29,.78,.114,.04,0xc8975b);
            for(let j=0;j<8;j++){
              const buah=u<0?[0xd14b25,0xee8e22]:[0x8ba442,0xb4bd48];
              oval(...titik(u+(j%4-1.5)*.175,1.21,.47+.21*Math.floor(j/4)),.091,.102,.09,buah[j%2],5);
            }
          }
          blok(.34,1.085,.44,.55,.06,.41,0x995f37);
          // Pelataran batu menyambung lantai los ke trotoar.
          blok(0,.044,1.98,6.4,.11,.92,0xb6aa99);
        }
        neon.push(()=>blok(0,2.56,1.32,2.72,.075,.093,0xffffcf));
        sebaranLampu.push({pusat:titik(0,2.5,1.55),warna:jenis%2?"#7cdeff":"#ffb768",radius:6.6});
        const rinci=salinan.length;
        for(let j=0;j<3;j++){
          const y=.83+j*.56;
          blok(0,y,-.87,3.88,.06,.53,0xaf733f);
          for(let k=0;k<10;k++){
            const h=.21+.14*Math.abs(sin(k+5*j+x+z));
            blok(-1.64+.36*k,y+.03+h/2,-.76,.27,h,.24,
              [0xf1ca44,0xe65328,0x279d84,0x528dd7,0xffebc1][(i+3*j+k)%5]);
          }
        }
        for(const u of [-.47,.37,1.21]){
          blok(u,.33,1.55,.33,.46,.32,0x453736);
          blok(u,.59,1.55,.41,.08,.4,kanvas);
        }
        for(let j=rinci;j<salinan.length;j++)salinan[j].detail=true;
      }
      // Rusun di belakang deretan warung. Lorong terbuka, kisi tangga
      // dan balkon panjang mengikuti arah ruas pendek.
      for(let i=0;i<5;i++){
        const x=s*(a+31),z=(i-2)*26,tingkat=5+(i*3+s+6)%5;
        const blok=(u,y,d,w,h,l,c)=>box(x-s*d,y,z+u,l,h,w,c);
        const cat=s>0?0xbb8068:0x648b8e;
        const tinggi=tingkat*3.4;
        blok(0,tinggi/2,0,22,tinggi,13,cat);
        blok(0,tinggi+.2,0,22.7,.45,13.8,0x485269);
        blok(-8,tinggi+1.12,0,4,2,5,0x516473);
        blok(-8,tinggi*.5,7,3.8,tinggi,1.8,0x263b54);
        for(let j=2;j<tingkat;j++){
          const y=j*3.4;
          blok(2,y,7.25,17,.23,1.8,0xc6b6a1);
          blok(2,y+.84,8,17,.19,.14,0x416373);
          for(let k=0;k<5;k++){
            blok(-4.8+k*3.4,y+1.51,6.56,2.1,1.94,.17,0x31495c);
            blok(-6.38+k*3.4,y+1.67,7.94,.19,3.4,.21,cat);
          }
        }
        const warna=palet[(i+(s>0?0:1))%4];
        neon.push(()=>{
          blok(-8,tinggi-4,8.02,.21,8,.2,warna);
          blok(2,tinggi-.18,6.71,17,.18,.16,warna);
        });
      }
      // Balai pasar dengan atap limasan. Teras berhenti di belakang kios
      // dan tetap menyisakan gang untuk berjalan ke arah pendopo.
      for(const z of (s>0?[-11.5,18.5]:[-26.5,3.5,33.5])){
        if(kotaBebas&&(Math.abs(z)<21||z<0))continue;
        const p=(u,y,d)=>[s*(81+d),y,z+u];
        const blok=(u,y,d,w,h,l,c)=>box(...p(u,y,d),l,h,w,c);
        const kayu=0x76412e,genteng=s>0?0xa24931:0x863d33;
        blok(0,.16,0,24,.46,10.6,0x73665c);
        blok(0,.21,5.63,7,.29,.72,0xb6aa99);
        blok(0,.09,6.23,7,.22,.5,0xb6aa99);
        blok(0,2.06,-2.25,22.8,3.5,4.5,0x774c37);
        for(const v of [-1,1]){
          face(p(-12.8,4.03,5.7*v),p(12.8,4.03,5.7*v),p(8.4,7.42,0),p(-8.4,7.42,0),genteng,v>0?1:.78);
          face(p(12.8*v,4.03,-5.7),p(12.8*v,4.03,5.7),p(8.4*v,7.42,0),null,genteng,.85);
          blok(0,3.94,v*5.65,25.6,.22,.2,kayu);
          blok(12.72*v,3.94,0,.18,.22,11.4,kayu);
          for(const r of [-1,1])tube(p(v*12.8,4.05,r*5.7),p(v*8.4,7.44,0),.11,0xbc643a,.11,5);
        }
        blok(0,7.46,0,17.5,.22,.29,0xb56942);
        for(let k=-2;k<=2;k++){
          const u=k*5;
          blok(u,2.12,4.3,.29,3.48,.29,kayu);
          blok(u,.64,4.3,.48,.55,.48,0x625952);
          blok(u,3.65,4.3,1.27,.24,.49,0xaa6435);
          blok(u,2.08,.07,3.86,2.89,.13,0x31495c);
          for(const v of [-1,1])blok(u+v*.75,2.08,.17,.09,2.9,.12,kayu);
          blok(u,1.12,1.16,3.9,1.43,.73,0x76412e);
          blok(u,1.88,1.16,4.18,.11,.85,0xb97341);
        }
        for(const u of [-7.5,-2.5,2.5,7.5]){
          blok(u,3.38,4.37,.035,1,.035,0x372f2c);
          blok(u,3.1,4.37,.59,.27,.59,0xae5830);
          blok(u,2.91,4.37,.38,.15,.38,0xffe399);
          sebaranLampu.push({pusat:p(u,2.92,4.37),warna:"#ff9b47",radius:6.3});
        }
        blok(0,4.28,5.89,7.4,1.39,.2,0x371f21);
        papan(p(0,4.28,6.01),mul(X,s),7.2,1.2,6);
        neon.push(()=>blok(0,3.73,5.62,24.9,.067,.086,0xffe399));
        for(const u of [-7.5,7.5]){
          blok(u,.29,6.2,4.7,.63,1.14,0x87553e);
          blok(u,.65,6.2,4.83,.1,1.2,0xbd8968);
          for(const a of [-1.6,-.8,0,.8,1.6]){
            const [x,,v]=p(u+a,0,6.2);
            tube([x,.67,v],[x,.98+.14*sin(v),v],.51,0x43672e,.23,6);
          }
        }
      }
      // Untaian lampu pasar kuliner di sisi dalam, di atas sela antarlos.
      for(let i=0;i<5;i++){
        if(kotaBebas&&(i===2||i===1))continue;
        if(s>0&&i===0)continue;
        // Tiang di tepi los agar tidak membelah papan dan meja dagang.
        const z=-34+i*15+(kotaBebas&&i>0?3.5:0),x=s*(a-(kotaBebas?7.82:8.6));
        const p=t=>[x,4.62-2.5*t*(1-t),z+t*15];
        if(i===0||(s>0&&i===1)||(kotaBebas&&i===3))tube([x,.1,z],p(0),.05,0x364454);
        tube([x,.1,z+15],p(1),.05,0x364454);
        for(let k=0;k<8;k++){
          tube(p(k/8),p((k+1)/8),.019,0x243444,.019,4);
          const [u,y,v]=p((k+.5)/8);
          box(u,y-.08,v,.091,.18,.091,0x344650);
          box(u,y-.23,v,.16,.2,.16,k%3?0xffe399:0xff7661);
        }
      }
      for(const [i,x] of [-82,-56,-30,-4,22,48,74].entries()){
        const j=(i+(s>0?2:1))%4,warna=palet[j],z=s*(b+8.75),y=6.5+(i%3)*.82;
        // Tiang baja, bingkai enamel dan belah ketupat bertingkat.
        for(const v of [-1,1])box(x,y+v*1.65,z+s*1.6,.14,.15,2.5,0x394253);
        box(x,y,z,.36,4.6,1.69,0x202133);
        const pusat=[x,y,z];
        sebaranLampu.push({pusat:[x,y,z-s*1.7],warna:"#"+warna.toString(16),radius:12});
        neon.push(()=>{
          for(const v of [-1,1]){
            box(x,y+v*2.15,z,.41,.085,1.47,warna);
            box(x,y,z+v*.71,.41,4.31,.085,warna);
            const p=x+v*.21;
            for(const h of [-1.31,0,1.31]){
              for(const d of [-1,1]){
                const a=[p,y+h,z+d*.52];
                for(const r of [-1,1])tube(a,[p,y+h+r*.57,z],.077,warna,.077,4);
              }
              box(p,y+h,z,.05,.34,.24,warna);
            }
          }
        });
        emisiKota.push([pusat,j%2?28:27,3,6,.42,mul(Z,-s)]);
      }
    }
  }
  // Pendopo di sisi dalam tikungan tenggara. Pelataran dan undakan
  // berhenti sebelum trotoar. Tidak mengubah lintasan atau urutan acak kota.
  function pendopo(x,z){
    const jati=0x814732,kayu=0xb97341,lis=0xe8ab55,batu=0x686566;
    const blok=(u,y,v,w,h,d,c)=>box(x+u,y,z+v,w,h,d,c);
    const p=(u,y,v)=>[x+u,y,z+v];
    for(let j=0;j<3;j++){
      blok(0,.09+j*.18,0,15.8-j*.46,.18,11.8-j*.46,j===2?0xc7a97d:batu);
      blok(0,.163+j*.18,0,15.84-j*.46,.044,11.84-j*.46,0xe4ca9d);
    }
    for(const s of [-1,1]){
      // Empat soko guru dan kolom penyangga keliling.
      for(const t of [-1,1]){
        blok(s*2.3,3.07,t*1.67,.44,5.15,.44,jati);
        for(const y of [1.04,4.48,5.17])blok(s*2.3,y,t*1.67,.5,.115,.5,lis);
      }
      for(const u of [-6.6,-3.3,0,3.3,6.6]){
        blok(u,.81,s*4.67,.55,.53,.55,batu);
        blok(u,2.38,s*4.67,.25,2.72,.25,jati);
        for(const y of [1.13,3.36])blok(u,y,s*4.67,.34,.12,.34,lis);
        for(const t of [-1,1])tube(p(u,3.04,s*4.67),p(u+t*.65,3.65,s*4.67),.062,kayu,.079,4);
      }
      blok(0,3.66,s*4.67,14.72,.25,.32,jati);
      blok(s*6.6,3.66,0,.32,.25,10.5,jati);
      blok(s*6.6,2.13,0,.25,3.2,.25,jati);
      blok(0,3.83,s*5.84,16.04,.18,.18,lis);
      // Lis kayu bergerigi dan kelopak emas di bawah teritis pendopo.
      for(let i=-22;i<=22;i++){
        const a=.346*i,z=s*5.91;
        face(p(a-.168,3.75,z),p(a+.168,3.75,z),p(a,3.49,z),null,jati);
        face(p(a-.095,3.735,z+s*.008),p(a+.095,3.735,z+s*.008),
          p(a,3.56,z+s*.008),null,i%2?kayu:lis);
      }
      blok(s*7.94,3.83,0,.18,.18,11.7,lis);
      for(const u of [-4.95,-1.65,1.65,4.95]){
        blok(u,3.33,s*3.5,.04,.71,.04,hitam);
        tube(p(u,2.86,s*3.5),p(u,3.25,s*3.5),.155,0xffe399,.21,6);
        blok(u,3.27,s*3.5,.43,.07,.43,jati);
      }
      sebaranLampu.push({pusat:p(0,3,s*4),warna:"#ffc474",radius:9});
    }
    // Bentuk joglo dengan dua tingkat kemiringan dan bubungan memanjang.
    const lapis=[[8.2,6.1,3.92],[5.17,3.59,4.71],[3.41,2.46,5.55],[1.57,0,8.58]];
    for(let i=1;i<lapis.length;i++){
      const [w,d,y]=lapis[i-1],[r,q,h]=lapis[i];
      const warna=[0,0x9c4931,0x893827,0xa2452b][i];
      for(const s of [-1,1]){
        face(p(-w,y,d*s),p(w,y,d*s),p(r,h,q*s),p(-r,h,q*s),warna,s>0?.81:1);
        face(p(w*s,y,d),p(w*s,y,-d),p(r*s,h,-q),q?p(r*s,h,q):null,warna,s>0?.73:.91);
        for(const t of [-1,1])tube(p(w*s,y,d*t),p(r*s,h,q*t),.105,0x633326,.095,6);
        for(let k=1;k<=8;k++){
          const a=k/8,W=w+(r-w)*a,D=d+(q-d)*a,Y=y+(h-y)*a;
          face(p(-W,Y,D*s),p(W,Y,D*s),p(W,Y+.04,D*s),p(-W,Y+.04,D*s),0x72301f);
          if(D>0)face(p(W*s,Y,-D),p(W*s,Y,D),p(W*s,Y+.04,D),p(W*s,Y+.04,-D),0x672c20);
        }
      }
    }
    blok(0,8.6,0,3.38,.24,.25,0x5d3026);
    for(const s of [-1,1]){
      tube(p(s*1.42,8.61,0),p(s*1.89,8.98,0),.15,lis,.025,6);
      // Dua taman pendek mengapit akses dari pelataran.
      blok(s*6.15,.28,-7.3,5.8,.56,1.45,batu);
      blok(s*6.15,.58,-7.3,5.94,.12,1.56,0xc7a97d);
      const u=s*3.68;
      blok(u,.65,-8.35,.34,1.3,.34,0x473632);
      blok(u,1.51,-8.35,.42,.46,.42,0xffe399);
      blok(u,1.8,-8.35,.57,.12,.57,jati);
      for(const a of [-.2,.2])for(const b of [-.2,.2])
        blok(u+a,1.51,-8.35+b,.045,.5,.045,jati);
      sebaranLampu.push({pusat:p(u,1.5,-8.35),warna:"#ffb557",radius:6});
      for(let j=-2;j<=2;j++){
        const u=s*6.15+j*1.04;
        oval(x+u,.82,z-7.3,.69,.34,.65,j%2?0x26654a:0x407349,6);
      }
    }
  }
  pendopo(alunX,alunZ);
  // Ruko menghadap ruas luar. Bidang toko mundur di belakang kolom selasar.
  function deretNiaga(x,s,i){
    const z=s*48.9,hadapan=mul(Z,s);
    const blok=(u,y,v,w,h,d,c)=>box(x+u,y,z+s*v,w,h,d,c);
    const cat=[0xad6952,0x537f7c,0xc69762,0x8594a1][i];
    bahan.set(cat,12);
    const kain=[0xb33327,0x226253,0x305584,0x973532][i];
    const tinggi=[9.7,12.7,9.7,6.7][i],besi=0x26303a;
    blok(0,.036,-2,6.8,.14,10,0xb6aa99);
    blok(0,tinggi/2,-3.45,6.74,tinggi,6.9,cat);
    blok(0,tinggi,-3.3,6.8,.24,7.5,besi);
    if(s<0&&x< -50){
      // Sisi servis lantai atas menghadap halaman Kampung Pisang.
      for(let y=5;y<tinggi;y+=3){
        for(const u of [-1.63,1.63]){
          blok(u,y,-6.94,2.38,1.68,.1,besi);
          blok(u,y,-7.02,2.18,1.49,.08,0x31495c);
          blok(u,y,-7.09,.078,1.51,.08,0xb6aa99);
          blok(u,y+.47,-7.09,2.18,.064,.08,0xb6aa99);
        }
        blok(0,y-.87,-7.32,6.56,.16,1.12,0x687681);
        for(const u of [-3,-1,1,3])blok(u,y-.39,-7.8,.065,.98,.064,besi);
        for(const h of [-.42,.08])blok(0,y+h,-7.8,6.05,.06,.06,besi);
        if(i===1){
          for(let j=0;j<4;j++){
            const u=-2.38+j*.79;
            blok(u,y-.24,-7.87,.68,.62+.17*sin(j+y),.05,[0x327579,0xb45944,0xdfba6f,0x45597c][j]);
          }
        }
      }
      blok(3.12,tinggi*.5,-7.04,.11,tinggi,.12,0x606676);
    }
    for(const k of [-1,1]){
      blok(k*3.24,tinggi/2,.19,.21,tinggi,.5,0xd2c4a7);
      blok(k*3.13,1.53,2.24,.13,3,.13,besi);
      blok(k*3.13,.38,2.24,.27,.56,.27,0x574740);
    }
    for(let y=5;y<tinggi;y+=3){
      blok(0,y,.04,5.72,2,.13,besi);
      for(let k=-2;k<=2;k++){
        blok(k*1.09,y,.125,1.01,1.78,.06,0x31495c);
        blok(k*1.09,y+.52,.17,1.03,.064,.07,0x615a50);
      }
      blok(0,y-.99,.31,5.98,.17,.78,0xb6aa99);
      blok(0,y+1.09,.26,6,.15,.68,besi);
      for(const h of [.26,.67])blok(0,y-.97+h,.65,5.84,.05,.055,besi);
      for(const u of [-2.88,0,2.88])blok(u,y-.61,.65,.06,.75,.06,besi);
      // Jendela dan ambang pada dinding sudut yang tampak dari simpang.
      if(i===0||i===3)for(const v of [-1.6,-4.6]){
        const u=i===0?-3.39:3.39;
        blok(u,y,v,.08,1.74,1.75,0x31495c);
        blok(u,y-.94,v,.42,.16,2,0xb6aa99);
        blok(u,y,v,.15,1.8,.08,besi);
      }
    }
    blok(0,1.55,.09,6.15,2.91,.15,0x30262a);
    blok(1.95,1.32,.21,1.49,2.4,.12,0x31495c);
    blok(-.9,.55,1.16,3.88,.88,.8,kain);
    blok(-.9,1,1.16,4,.1,.94,0xd8bc8f);
    for(let j=0;j<12;j++){
      const u=(j-5.5)*.55,c=j%2?kain:0xedd5a0;
      blok(u,3,1.41,.55,.14,2.72,c);
      blok(u,2.84,2.73,.55,.31,.08,c);
    }
    blok(0,3.52,.29,6.36,.93,.44,besi);
    papan([x,3.52,z+s*.53],hadapan,6.17,.82,[1,4,0,3][i],false,3.55);
    // Parit sempit di batas paving, dengan kisi besi di depan tiap toko.
    blok(0,.115,2.96,6.79,.016,.22,0x25262c);
    for(let k=-6;k<=6;k++)blok(k*.088,.132,2.96,.044,.025,.25,0x687681);
    const awal=salinan.length;
    for(let j=0;j<3;j++){
      const y=.92+j*.51;
      blok(-.91,y,.5,3.98,.075,.64,0xab8153);
      for(let k=0;k<10;k++){
        const h=.21+.16*Math.abs(sin(k*7+j+i));
        blok(-2.64+k*.38,y+.04+h/2,.53,.3,h,.38,
          [0xc16a35,0xe3ba63,0x468377,0xa33728,0xdcccb3][(k*3+j+i)%5]);
      }
    }
    for(let j=awal;j<salinan.length;j++)salinan[j].detail=true;
    neon.push(()=>blok(0,2.88,1.38,4.7,.078,.12,i%2?0xffffcf:0xffe399));
    sebaranLampu.push({pusat:[x,2.84,z+s*2.16],warna:i%2?"#8c734d":"#964a22",radius:3.3});
    emisiKota.push([[x,2.84,z+s*1.44],27,4.3,1.54,.37,hadapan]);
  }
  if(kotaBebas){
    for(const s of [-1,1]){
      // Selasar pasar utara. Atap dua bidang dengan jalusi di bawah bubungan.
      const balok=(u,y,z,w,h,d,c)=>box(s*u,y,z,w,h,d,c);
      balok(90,.019,26,3.94,.14,37.8,0xb6aa99);
      for(const z of [11,26,41]){
        const p=(u,y,d)=>[s*u,y,z+d];
        for(const sisi of [-1,1]){
          const tepi=89.28+sisi*2.63;
          face(p(89.28,5.58,-3.8),p(tepi,4.12,-3.8),p(tepi,4.12,3.8),p(89.28,5.58,3.8),
            sisi>0?0x984e36:0x763e30);
          balok(tepi,4.1,z,.14,.21,7.64,0x5a3d34);
          for(const d of [-3.5,3.5]){
            balok(89.28+2.14*sisi,2.15,z+d,.18,4.3,.18,0x724632);
            balok(89.28+2.14*sisi,.37,z+d,.31,.74,.31,0x5e5952);
            tube(p(89.28,5.47,d),p(tepi,4.04,d),.095,0x64392a,.095,5);
          }
          face(p(86.7,4.13,3.52*sisi),p(91.86,4.13,3.52*sisi),p(89.28,5.52,3.52*sisi),null,0x553a2d);
          for(let j=0;j<5;j++)balok(89.28,4.28+j*.21,z+3.58*sisi,4.25-.71*j,.085,.12,0xbe8b52);
        }
        balok(89.28,5.57,z,.23,.18,7.75,0x673928);
        balok(89.28,4.04,z,4.72,.16,7.1,0x604438);
        for(const d of [-2.96,2.96]){
          tube(p(90.6,4,d),p(90.6,3.31,d),.02,0x242c36,.02,5);
          tube(p(90.6,3.14,d),p(90.6,3.36,d),.26,0x30313d,.075,8);
          neon.push(()=>oval(...p(90.6,3.13,d),.16,.079,.16,0xffe399,6));
        }
      }
      // Hindari pendopo dan sisakan ruang untuk gerobak di tengah blok.
      for(const pusat of (s<0?[-75]:[-75,75])){
        [-12.4,-5.6,5.6,12.4].forEach((u,i)=>deretNiaga(pusat+u,s,i));
        lampu(pusat+8,s*52.5,mul(Z,s));
        for(const u of [-15,15])tube([pusat+u,0,s*52.18],[pusat+u,7.4,s*52.18],.096,0x6e6d69,.07,6);
        for(let j=0;j<4;j++){
          const titik=t=>[pusat+30*t-15,7.2-j*.24-(.69+j*.14)*4*t*(1-t),s*52.18];
          for(let k=0;k<10;k++)tube(titik(k/10),titik((k+1)/10),j?.017:.033,0x19222b,j?.017:.033,4);
        }
      }
      for(const x of [-75,-25,25,75]){
        // Empat blok di tiap sisi jalan utama, dengan gang hijau di tengah.
        for(const u of [-7,7])rumah(x+u,s*15,false,-s);
        // Rumah selebar maksimum 11 m harus bebas dari kios sampai z=38.575.
        if(Math.abs(x)===25)for(const u of [-7,7])rumah(x+u,x===-25&&s>0?44.5:s*41,false,s);
        // Geser kedua kelapa tanpa mengubah urutan acak bangunan setelahnya.
        if(x===-25&&s>0)for(const u of [-9,9])kelapa(x+u,21);
        if(x===-25&&s<0)for(const u of [-9,9])kelapa(x+u,-20);
        if(x===25&&s<0){
          for(const u of [-9,9])kelapa(x+u,s*30);
          box(x,8,s*29,11,16,11,0x536579);
          for(let k=3;k<16;k+=3){
            box(x,k-1,s*29,11.42,.21,11.42,0x435264);
            for(const arah of [-1,1])for(let j=-2;j<=2;j++){
              box(x+2.08*j,k,s*29+arah*5.52,1.72,1.74,.1,0x31495c);
              box(x+arah*5.52,k,s*29+2.08*j,.1,1.74,1.72,0x31495c);
            }
          }
        }
        for(const u of [-14,14]){
          kelapa(x+u,s*10);
          pandan(x+u+1,s*9);
        }
        lampu(x,s*7.5,mul(Z,-s));
        if(Math.abs(x)===75)gerobak(x,-s,s>0?14:13,true);
      }
      for(const x of [-50,0,50]){
        lampu(x+7.6,s*(x<=0&&s>0?23:x===-50&&s<0?21:30),mul(X,-1));
        const mulut=x<=0&&s<0||x>=0&&s>0;
        kelapa(x-9.5,s*(mulut?21:26));
        pandan(x-9.4,s*(mulut?22:28));
      }
    }
  }
  // Peralihan gelap ke terang dari kaki fasad ke bibir teras.
  function teduhTeras(x,y,z,w,d){
    const warna=k=>shade(0xb6aa99,k);
    const tepi=(u,v,k)=>[x+u*w,y,z+d*v,...warna(k)];
    for(const [a,b,k,l] of [[0,.18,.36,.68],[.18,1,.68,1]]){
      const p=tepi(-.5,a,k),q=tepi(.5,a,k),r=tepi(.5,b,l),t=tepi(-.5,b,l);
      verts.push(...p,...q,...r,...p,...r,...t);
    }
  }
  if(kotaBebas){
    // Gang Lampion. Teras teduh, daun pintu lipat dan jalusi kayu.
    const bata=0x893625,emas=0xd29442,jati=0x522f26;
    // Gang Batik. Gawangan di bawah atap, dengan jalan masuk di tengah.
    const sogan=[0x963e28,0x24496a,0x246357,0x6d3026,0x522d4a];
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const x=-37.8+i*6.4;
      const p=(u,y,d)=>[x+u,y,-28+s*d];
      const balok=(u,y,d,w,h,l,c)=>box(...p(u,y,d),w,h,l,c);
      const lis=(i+s+1)%2?0x235856:jati;
      const membatik=(s>0&&i===2)||(s<0&&(i===0||i===3));
      const arah=i%2?1:-1;
      balok(0,1.88,6.35,6.33,3.76,1.52,[0xefdad0,0x79b8ad,0xf3b772][(i+s+1)%3]);
      balok(0,1.37,5.54,1.46,2.68,.14,lis);
      for(const u of [-.33,.33]){
        balok(u,1.71,5.45,.54,1.16,.06,0x31495c);
        balok(u,.61,5.45,.54,.78,.06,0x9b5934);
      }
      for(const a of [-1,1]){
        balok(a*2.93,1.56,4.39,.16,3.06,.16,lis);
        balok(a*2.93,.31,4.39,.32,.46,.32,0x68635d);
        if(membatik&&a!==arah){
          perajin.push({pusat:p(a*1.86-s*.29,.46,4.46),s,i});
          continue;
        }
        balok(a*1.89,2.44,4.58,2.14,.073,.073,0xb88347);
        for(const u of [1,2.78])balok(a*u,1.27,4.58,.056,2.38,.056,jati);
        const warna=sogan[(i+2*a+s+5)%5];
        const titik=(k,j)=>{
          const c=shade(j===4?0xeac07a:warna,1-.19*(k%2));
          c[1]+=100+4*j;
          return [...p(a*1.89+(k-4)*.205,2.43-j*.413,4.56+.043*(k%2)),...c];
        };
        for(let k=0;k<8;k++)for(let j=0;j<4;j++){
          const b=titik(k,j),c=titik(k+1,j+1);
          verts.push(...b,...titik(k+1,j),...c,...b,...c,...titik(k,j+1));
        }
      }
      balok(0,2.97,4.33,6.38,.23,.22,lis);
      balok(0,2.86,4.31,6.38,.046,.26,emas);
      face(p(-3.19,3.08,4.04),p(3.19,3.08,4.04),p(3.19,3.97,6.5),p(-3.19,3.97,6.5),0x8f3926);
      for(let k=-9;k<=9;k++)tube(p(k*.34,3.09,4.04),p(k*.34,3.98,6.5),.048,0xb25936,.048,5);
      balok(0,2.61,4.36,.58,.15,.27,0xffe399);
      sebaranLampu.push({pusat:p(0,2.58,4.25),warna:"#ffd394",radius:5});
      if((i+s+1)%3===0||i===3&&s>0){
        // Gunungan kayu dengan lubang angin di atas pintu.
        const puncak=i===3?4.49:4.91;
        face(p(-2.35,3.09,4.09),p(2.35,3.09,4.09),p(0,puncak,4.09),null,lis);
        for(const a of [-1,1]){
          face(p(0,puncak,3.91),p(a*2.42,3.08,3.91),p(a*2.42,3.97,6.5),p(0,puncak,6.5),0x963f26);
          tube(p(0,puncak,3.89),p(a*2.42,3.08,3.89),.079,0xc98348,.079,6);
        }
        for(let j=0;j<6;j++)balok(0,3.27+j*.146,4.03,2.5-.33*j,.065,.12,0xcc965b);
      }
      if(i%3!==1){
        const u=1.85*arah;
        balok(u,.61,4.26,1.48,.09,.47,jati);
        for(const a of [-1,1])balok(u+a*.58,.35,4.26,.095,.52,.33,lis);
        for(let k=0;k<5;k++){
          const v=u+(k-2)*.255;
          tube(p(v,.768,4.04),p(v,.768,4.48),.112,sogan[(i+k)%5],.112,9);
          tube(p(v,.768,4.027),p(v,.768,4.04),.049,0xe2b688,.049,8);
        }
      }else{
        const u=1.48*arah;
        tube(p(u,.09,4.3),p(u,.51,4.3),.16,0x98472c,.26,9);
        pandan(x+u,-28+s*4.3,.51);
      }
    }
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const x=-37.8+i*6.4;
      const p=(u,y,d)=>[x+u,y,30+s*d];
      const balok=(u,y,d,w,h,l,c)=>box(...p(u,y,d),w,h,l,c);
      const cat=[0x79b8ad,0xefdad0,0xf3b772,0x8599ab,0xffe6b6][(i+s+1)%5];
      const kayu=(i+s+1)%3?jati:0x205251;
      balok(0,.02,5.92,6.4,.14,3.7,0xb6aa99);
      const lapakDepan=i%2===(s>0?0:1);
      if(lapakDepan){
        // Sisakan volume di belakang jendela saji agar rak punya paralaks.
        balok(0,3.73,7.25,6.34,2.22,2.65,cat);
        // Batas ruang servis sebelum dinding ruko di blok sebelah.
        balok(0,1.31,6.86,6.34,2.62,.19,0x663826);
        balok(0,.04,7.25,6.34,.1,2.65,0x58433d);
        for(const u of [-1,1]){
          balok(u*2.66,1.31,7.25,1.02,2.62,2.65,cat);
          balok(u*2.54,1.48,5.89,.78,2.74,.12,kayu);
          balok(u*1.84,1.5,6.49,.08,1.85,.54,jati);
        }
        for(let baris=0;baris<3;baris++){
          const y=.84+baris*.5;
          balok(0,y,6.49,3.7,.064,.56,0xc38451);
          for(let j=0;j<10;j++){
            const n=(i*3+j+baris*2)%7;
            if(n===3)continue;
            const h=.19+.035*n;
            const u=(j-4.5)*.34;
            if((i===1||i===4)&&baris===1){
              // Mangkuk ditumpuk di rak tengah warung makan.
              for(let k=0;k<3;k++){
                const dasar=y+.032+k*.045;
                tube(p(u,dasar,6.44),p(u,dasar+.11,6.44),.068,0xe6e2cd,.139,8);
              }
              continue;
            }
            if(i===3){
              // Botol sirup berleher ramping.
              const c=[0x75302a,0x427358,0xb36022][j%3];
              tube(p(u,y+.032,6.44),p(u,y+.255,6.44),.086,c,.082,7);
              tube(p(u,y+.255,6.44),p(u,y+.357,6.44),.082,c,.034,7);
              balok(u,y+.375,6.44,.071,.043,.071,emas);
              continue;
            }
            balok(u,y+.032+h/2,6.44,.22,h,.22,
              [0xb8422a,0xe6b761,0x528573,0,0xcf975e,0x904132,0xf0d8a6][n]);
            balok(u,y+.032+h*.57,6.325,.15,.062,.016,0xf2deab);
          }
        }
        balok(0,2.48,6.02,2.85,.055,.11,0xffe399);
        sebaranLampu.push({pusat:p(0,2.36,6.1),warna:"#ffb869",radius:3.3});
      }else{
        balok(0,2.42,7.25,6.34,4.84,2.65,cat);
        balok(0,1.48,5.89,5.86,2.74,.12,kayu);
        balok(0,1.69,5.8,4.32,1.83,.08,0x31495c);
      }
      for(const u of [-2.96,2.96]){
        balok(u,1.78,4.65,.2,3.4,.21,bata);
        // Umpak batu bertingkat. Hindari material kaca gedung pada kaki tiang.
        balok(u,.16,4.65,.46,.14,.44,0x434449);
        balok(u,.41,4.65,.35,.36,.34,0x77736c);
        balok(u,.62,4.65,.4,.07,.39,0xaaa093);
        balok(u,2.88,4.65,.35,.13,.35,emas);
      }
      // Daun lipat berpanel di bawah kaca, dengan rel dan pegangan kuningan.
      const panelKayu=kayu===jati?0x885038:0x336965;
      for(const u of [-1.62,-.54,.54,1.62]){
        balok(u,.45,5.74,1,.62,.11,panelKayu);
        balok(u,.45,5.68,.84,.46,.035,kayu);
        balok(u,.45,5.65,.75,.37,.038,panelKayu);
        balok(u,2.24,5.69,1,.052,.11,kayu);
      }
      for(const y of [.15,.77,2.62])balok(0,y,5.67,4.4,.085,.13,kayu);
      if(!lapakDepan)for(const u of [-.11,.11]){
        balok(u,1.17,5.68,.085,.49,.09,kayu);
        for(const y of [1.02,1.32])balok(u,y,5.6,.045,.045,.12,emas);
        tube(p(u,1.01,5.54),p(u,1.33,5.54),.024,emas,.024,6);
      }
      for(const u of [-2.16,-1.08,0,1.08,2.16]){
        if(lapakDepan&&Math.abs(u)<2)balok(u,2.48,5.69,.08,.52,.12,kayu);
        else balok(u,1.52,5.69,.08,2.54,.12,kayu);
        balok(u,4.17,5.88,.89,.68,.13,kayu);
        for(let j=0;j<4;j++)balok(u,3.94+j*.14,5.79,.84,.065,.11,0xa96e46);
      }
      balok(0,2.31,5.71,4.38,.067,.13,kayu);
      balok(0,.76,5.64,4.68,.16,.45,0xb97d4d);
      balok(0,3.05,4.66,6.38,.28,.24,kayu);
      balok(0,3.23,4.53,6.39,.062,.11,emas);
      face(p(-3.2,3.3,4.22),p(3.2,3.3,4.22),p(3.2,3.88,6),p(-3.2,3.88,6),0x763b2c);
      for(let j=-10;j<=10;j++)tube(p(j*.31,3.32,4.21),p(j*.31,3.9,6),.052,0xa55034,.052,5);
      balok(0,4.87,6.99,6.42,.18,3.42,0x613933);
      if(lapakDepan){
        papan(p(0,2.89,4.49),mul(Z,-s),3.03,.62,[4,14,5,13,2][i],false,3.9);
        lapak.push({pusat:p(.34*s,.09,5.83),s,jenis:i,lampion:true});
        balok(.34*s,.95,5.36,.63,.032,.31,0x986135);
        balok(0,.47,5,2.64,.76,.61,kayu);
        balok(0,.89,5,2.8,.09,.73,0xdba364);
        // Stoples di ambang kedai. Garis putih meniru sorot kaca tanpa
        // perlu mengurutkan lapisan transparan satu per satu.
        if(i===0||i===2)for(let k=0;k<5;k++){
          const u=(k-2)*.39,h=1.19+.055*((k+i)%3);
          const isi=[0xd69a52,0x804332,0xeac27c,0xaa662f,0x61372d][(k+i)%5];
          tube(p(u,.935,5),p(u,h,5),.142,isi,.142,9);
          tube(p(u,h,5),p(u,h+.048,5),.142,0xb3bfb7,.108,9);
          tube(p(u,h+.048,5),p(u,h+.091,5),.127,k%2?0xb33825:0xf4c65d,.128,9);
          balok(u,1.067,4.862,.124,.075,.014,0xf3e3bc);
          balok(u-.085,(h+.964)/2,4.89,.013,h-.994,.012,0xffedcd);
        }
        if(i===1){
          // Anglo sate, bara di bawah jeruji dan tusuk menghadap pembeli.
          balok(0,1.015,5,1.56,.16,.42,0x343237);
          balok(0,1.099,5,1.49,.014,.37,0x893726);
          for(let k=-5;k<=5;k++){
            const u=k*.125;
            balok(u,1.111,5,.038,.012,.34,k%3?0xff4731:0x443938);
            tube(p(u,1.172,4.67),p(u,1.172,5.22),.011,0xd5a769,.011,4);
            for(let n=0;n<3;n++)balok(u,1.17,4.91+n*.11,.089,.073,.096,(k+n)%3?0x984524:0x592b19);
          }
          sebaranLampu.push({pusat:p(0,1.18,5),warna:"#db5323",radius:1.3});
        }else if(i===3){
          for(const u of [-.74,.74]){
            tube(p(u,.935,5),p(u,1.45,5),.222,u<0?0xb35d20:0x873116,.235,10);
            tube(p(u,1.45,5),p(u,1.51,5),.25,0xf4e7c3,.23,10);
            balok(u,1.036,4.73,.064,.058,.17,0xe6e2cd);
          }
          for(const u of [-.26,0,.26]){
            tube(p(u,.935,5),p(u,1.155,5),.067,0xc37a32,.09,8);
            tube(p(u,1.155,5),p(u,1.18,5),.097,0xfff2d6,.097,8);
            tube(p(u,1.18,5),p(u+.043,1.33,5),.009,0xc83327,.009,5);
          }
        }else if(i===4){
          for(const u of [-.52,.52]){
            tube(p(u,.935,5),p(u,1.36,5),.309,0x85939c,.312,12);
            tube(p(u,1.36,5),p(u,1.43,5),.33,0xd1d7d4,.088,12);
            balok(u,1.452,5,.12,.05,.081,0x222329);
            for(const arah of [-1,1])balok(u+arah*.35,1.27,5,.13,.05,.11,0x343237);
          }
        }
        if(i===0)for(const u of [-1.12,1.12]){
          tube(p(u,.935,5),p(u,1.07,5),.063,0xf0e5cb,.084,8);
          tube(p(u,1.07,5),p(u,1.075,5),.069,0x3a2018,.069,8);
        }
      }else{
        // Tenda kain di atas pot, dengan ujung melengkung dan dua lengan besi.
        const kainTenda=[0xa63326,0x19746c,0x345579,0xb86325,0x823939][i];
        const lebar=5.48/15;
        for(let j=0;j<15;j++){
          const a=-2.74+j*lebar,b=a+lebar,c=(a+b)*.5;
          const warna=j%2?0xffdea4:kainTenda;
          face(p(a,3.02,4.58),p(b,3.02,4.58),p(b,2.53,3.64),p(a,2.53,3.64),warna);
          for(const [l,r,h,k] of [[a,c,2.37,2.29],[c,b,2.29,2.37]]){
            face(p(l,2.53,3.64),p(r,2.53,3.64),p(r,k,3.64),p(l,h,3.64),warna,.85);
          }
        }
        for(const u of [-2.68,2.68]){
          tube(p(u,2.47,3.68),p(Math.sign(u)*2.96,2.07,4.65),.031,0x323844,.031,5);
        }
        for(const u of [-1.47,1.47]){
          balok(u,.31,5.13,.92,.43,.72,0x98513c);
          pandan(x+u,30+s*5.13);
        }
      }
    }
    // Kabel melengkung di atas gang dengan jarak bebas tiga meter.
    for(let i=0;i<5;i++){
      const x=-38+i*6.4;
      const taliLampion=t=>[x+1.2*t,4.66-2.8*t*(1-t),24.1+11.8*t];
      for(let j=0;j<12;j++)tube(taliLampion(j/12),taliLampion((j+1)/12),.017,0x242c36,.017,4);
      for(let j=1;j<=5;j++){
        const [u,y,z]=taliLampion(j/6),merah=(i+j)%3!==0;
        tube([u,y,z],[u,y-.22,z],.014,jati,.014,4);
        for(const h of [.21,.71])box(u,y-h,z,.21,.065,.21,emas);
        tube([u,y-.74,z],[u,y-.92,z],.027,bata,.052,5);
        // Bahan emisi menyala hanya pada malam hari. Kertas tetap tampak saat siang.
        oval(u,y-.46,z,.27,.265,.27,merah?0xff4731:0xffe399,10);
        for(const offset of [-.18,.18]){
          tube([u,y-.47+offset,z],[u,y-.45+offset,z],.201,emas,.201,10);
        }
        sebaranLampu.push({pusat:[u,y-.46,z],warna:merah?"#b42b18":"#dfa15a",radius:3.25});
      }
    }
    // Gang Melati. Teras berkanopi dan deret rumah dengan jemuran di seberangnya.
    const palet=[0x79b8ad,0xffe6b6,0xefdad0,0x8599ab,0xf3b772];
    const kain=[0x21878a,0xe8ce81,0xcd5941,0x3a5c91,0xcbbcb2];
    for(let i=0;i<5;i++){
      const x=12.2+6.4*i,c=palet[i],kayu=i%2?0x694230:0x294f53;
      // Bukaan sungguhan dengan ambang, dinding samping dan ruang di belakangnya.
      box(x,1.64,21.79,6.32,3.28,2.26,c);
      box(x,.43,23.88,6.32,.86,1.92,c);
      box(x,2.78,23.88,6.32,1,1.92,c);
      box(x,1.57,23.88,1.94,1.42,1.92,c);
      for(const sisi of [-1,1])box(x+sisi*2.925,1.57,23.88,.47,1.42,1.92,c);
      box(x,.015,25.12,6.35,.15,1.64,0xb6aa99);
      teduhTeras(x,.094,24.85,6.31,1.08);
      box(x,1.24,24.88,1.28,2.46,.14,0x373031);
      box(x,1.18,24.96,1.09,2.22,.06,kayu);
      for(const a of [-.24,.24]){
        box(x+a,.62,25,.38,.77,.038,0x45352b);
        box(x+a,.62,25.03,.32,.71,.026,kayu);
        box(x+a,1.69,25,.38,.89,.038,0x31495c);
        for(const y of [1.47,1.78])box(x+a,y,25.03,.4,.043,.03,kayu);
      }
      box(x+.43,1.1,25.06,.058,.21,.07,0xd6b785);
      box(x,.122,25.21,1.34,.095,.54,0x807975);
      if(i!==1)for(const u of [1.43,2.28]){
        const p=[x+u,.09,25.35];
        tube(p,plus(p,[0,.45,0]),.19,i%2?0x786556:0xb96343,.26,9);
        for(let j=0;j<9;j++){
          const ujung=plus(p,[.37*cos(j*2),.92+.32*sin(j*4+x),.28*sin(j*2)]);
          tube(plus(p,[0,.41,0]),ujung,.094,j%2?0x4f8346:0x295f46,.014,5);
        }
      }
      for(const u of [-1.83,1.83]){
        const pusat=x+u,jenis=(i+(u>0?1:0))%3;
        for(const sisi of [-1,1]){
          box(pusat+sisi*.824,1.57,24.88,.11,1.47,.18,kayu);
          box(pusat,1.57+sisi*.66,24.88,1.66,.105,.18,kayu);
        }
        box(pusat,1.57,22.97,1.72,1.42,.08,[0x573d30,0x324644,0x494054][jenis]);
        box(pusat,.884,23.88,1.71,.045,1.91,0x533d32);
        box(pusat,2.245,23.88,1.71,.055,1.91,0x473831);
        const kedai=i===1&&u>0;
        if(kedai){
          // Meja kedai di balik bukaan, cukup dalam agar trotoar tetap kosong.
          box(pusat,1.074,24.39,1.62,.078,.45,0x93623b);
          box(pusat,1.011,24.6,1.62,.086,.04,0x563929);
          for(let j=0;j<2;j++){
            const y=1.31+j*.52;
            box(pusat,y,23.13,1.65,.045,.22,0x775035);
            for(let k=0;k<6;k++){
              const a=pusat-.66+k*.26;
              tube([a,y+.024,23.14],[a,y+.22,23.14],.081,kain[(j+k)%5],.071,7);
              tube([a,y+.22,23.14],[a,y+.25,23.14],.074,0x2f3437,.074,7);
            }
          }
          neon.push(()=>box(pusat,2.16,24.23,1.16,.045,.047,0xffe399));
          sebaranLampu.push({pusat:[pusat,1.74,24.55],warna:"#ffcb8e",radius:2.6});
        }else if(jenis===0){
          // Rak warung dengan kaleng, botol dan tutup yang berbeda warna.
          for(let j=0;j<3;j++){
            const y=.98+j*.36;
            box(pusat,y,23.96,1.63,.05,.46,0x9e704b);
            for(let k=0;k<6;k++){
              if((k+j+i)%7===0)continue;
              const a=pusat-.62+k*.247,h=.16+.05*((k+i)%3);
              tube([a,y+.025,24],[a,y+h,24],.084,kain[(k+j)%5],.077,7);
              box(a,y+h+.023,24,.108,.047,.108,0xe5ce97);
            }
          }
        }else if(jenis===1){
          // Gorden disibak ke sisi bingkai, menyisakan ruang untuk lampu meja.
          for(const sisi of [-1,1])for(let k=0;k<5;k++){
            const a=pusat+sisi*(.34+k*.102),z=24.58+.055*(k%2);
            face([a,2.21,z],[a+sisi*.102,2.21,z+.055],
              [a+sisi*.16,.94,z+.055],[a+sisi*.058,.94,z],0xc38a59,k%2?.74:1);
          }
          box(pusat,1.01,23.72,1.34,.22,.56,0x704733);
          tube([pusat,1.12,23.8],[pusat,1.49,23.8],.04,0x473831,.03,6);
          tube([pusat,1.46,23.8],[pusat,1.71,23.8],.24,0xeab66e,.124,10);
          neon.push(()=>oval(pusat,1.45,23.8,.083,.066,.083,0xffe399,7));
          sebaranLampu.push({pusat:[pusat,1.48,23.86],warna:"#ffae55",radius:2.4});
        }else{
          box(pusat,1.16,24.07,1.64,.06,.52,0x896451);
          for(let j=0;j<8;j++){
            const h=.23+.08*((j+i)%3);
            box(pusat-.59+j*.16,1.19+h/2,24.1,.14,h,.31,kain[(j+i)%5]);
          }
          for(let j=0;j<4;j++)box(pusat,2.08-j*.07,24.75,1.58,.044,.15,0xc7ad7e);
        }
        if(!kedai&&jenis!==1)neon.push(()=>box(pusat,2.18,23.95,.83,.052,.078,0xffe399));
        if(!kedai)box(pusat,1.57,24.98,.045,1.32,.055,kayu);
        box(x+u,.81,25.04,1.93,.11,.34,0xb6aa99);
      }
      for(let j=0;j<16;j++){
        const a=x-3.2+j*.4;
        face([a,3.38,20.5],[a+.4,3.38,20.5],[a+.4,2.78,26.07],[a,2.78,26.07],i%2?0xa04835:0x617680,j%2?.89:1);
        tube([a,3.38,20.5],[a,2.78,26.07],.035,0x687681,.035,4);
      }
      box(x,2.75,26.06,6.38,.13,.13,kayu);
      // Talang di bibir atap dan pipa buang di belakang jalur pejalan kaki.
      tube([x-3.2,2.79,26.13],[x+3.2,2.79,26.13],.068,0x687681,.068,8);
      const pipa=x+2.91;
      tube([pipa,2.79,26.13],[pipa,2.44,24.97],.055,0x687681,.055,7);
      tube([pipa,2.44,24.97],[pipa,.22,24.97],.055,0x687681,.055,7);
      tube([pipa,.22,24.97],[pipa,.137,25.17],.055,0x687681,.055,7);
      for(const y of [.45,1.91])box(pipa,y,24.96,.15,.046,.18,0x363f46);
      // Sambungan listrik tiap rumah turun ke meteran di sisi pintu.
      const meter=x-.81;
      box(meter,1.59,24.92,.27,.39,.15,0x546363);
      box(meter,1.65,25.004,.19,.108,.025,0x182c38);
      box(meter,1.65,25.019,.13,.042,.009,0xb8cf94);
      tube([meter,1.78,24.94],[meter,2.71,24.94],.019,0x242c36,.019,5);
      if(i===1||i===3){
        const nama=i===1?4:5;
        box(x,2.51,26.11,2.54,.58,.108,0x282931);
        papan([x,2.51,26.169],Z,2.44,.49,nama,false,4.1);
        for(const s of [-1,1]){
          box(x+1.11*s,2.75,26.02,.055,.34,.26,0x303941);
          box(x+1.11*s,2.51,26.17,.026,.026,.02,0xd4c39a);
        }
      }
      if(i!==0&&i!==2)tube([x-3,0,25.8],[x-3,2.78,25.8],.064,0x687681,.064,6);
      neon.push(()=>box(x,2.62,25.11,1.17,.058,.085,0xffe399));
      if(i===2){
        // Kanopi loreng menandai teras di tengah gang.
        for(let j=0;j<14;j++){
          const a=x-2.8+j*.4,c=j%2?0x9b3727:0xe6c08e;
          face([a,2.76,25],[a+.4,2.76,25],[a+.4,2.33,26.52],[a,2.33,26.52],c);
          box(a+.2,2.24,26.52,.4,.18,.044,c);
        }
      }
      box(x,.008,35.93,6.4,.16,1.14,0xb6aa99);
      teduhTeras(x,.093,36.48,6.37,-1.08);
      for(const u of [-2.93,2.93])tube([x+u,0,35.69],[x+u,2.48,35.69],.053,kayu,.053,6);
      const tali=t=>[x+5.86*(t-.5),2.39-.84*t*(1-t),35.69];
      for(let j=0;j<8;j++)tube(tali(j/8),tali((j+1)/8),.014,0x30394c,.014,4);
      if(i%2===0)for(let j=0;j<5;j++){
        const [u,,z]=tali(.14+j*.18),h=.62+.17*((i+j)%3);
        for(const sisi of [-1,1]){
          const a=u+sisi*.34;
          box(a,tali((a-x)/5.86+.5)[1],z,.034,.11,.052,0xd2a26c);
        }
        // Bagi kain menjadi empat baris agar ujung bebas melengkung.
        for(let k=0;k<6;k++)for(let r=0;r<4;r++){
          const titik=(kolom,baris)=>{
            const a=u-.42+kolom*.14,v=baris/4;
            const warna=shade(baris===4?0xe8dbba:kain[(j+i)%5],k%2?.8:1);
            warna[1]+=100+baris*4;
            return [a,tali((a-x)/5.86+.5)[1]-v*h,z+v*(.045*(kolom%2)-.12),...warna];
          };
          const a=titik(k,r),b=titik(k+1,r),c=titik(k+1,r+1),d=titik(k,r+1);
          verts.push(...a,...b,...c,...a,...c,...d);
        }
      }
      else lampu(x,35.52,mul(Z,-1));
    }
    for(const x of [12,18.6,25,31.4,38])sebaranLampu.push({pusat:[x,2.3,25.35],warna:"#ffbb73",radius:5});
    // Kabel distribusi ditopang tiga tiang, dengan cabang ke lis setiap rumah.
    function sambungan(a,b,lendut,r){
      const titik=t=>plus(plus(a,mul(sub(b,a),t)),[0,-4*lendut*t*(1-t),0]);
      for(let j=0;j<12;j++)tube(titik(j/12),titik((j+1)/12),r,0x19222b,r,5);
    }
    for(const u of [9.2,22,41]){
      tube([u,0,25.8],[u,5.86,25.8],.102,0x807f77,.068,8);
      for(let i=0;i<4;i++)tube([u,.24+i*.21,25.8],[u,.45+i*.21,25.8],.105,i%2?0x242c36:0xe4a533,.105,8);
      box(u,5.49,25.8,.12,.09,1.04,0x3b454a);
      for(const v of [-.39,0,.39]){
        tube([u,5.52,25.8+v],[u,5.67,25.8+v],.055,0x44505c,.073,6);
        if(u<41)sambungan([u,5.66,25.8+v],[u===22?41:22,5.66,25.8+v],.46+v*.28,.018);
      }
    }
    for(const x of [12.2,18.6,25,31.4,37.8])
      sambungan([x<16?9.2:x<29?22:41,5.31,25.8],[x-.81,2.71,24.94],.27,.014);
    // Halaman kecil di belakang jemuran. Ubin dan pagar berhenti di dalam blok.
    for(let j=0;j<10;j++)for(const s of [-1,1])
      box(25+s*.39,-.018,36.91+j*.92,.75,.12,.88,0xb6aa99);
    for(const s of [-1,1]){
      const x=25+s*1.24;
      box(x,.22,40.97,.65,.48,8.4,0x826959);
      for(let j=0;j<8;j++)pandan(x,37.26+j,.44);
      for(const z of [37,41,45]){
        box(x,.94,z,.13,1.88,.13,0x574337);
        box(x,1.77,z,.31,.42,.31,0x34313a);
        neon.push(()=>box(x,1.77,z,.32,.28,.32,0xffe399));
        sebaranLampu.push({pusat:[x,1.7,z],warna:"#ffad51",radius:2.7});
      }
    }
    for(let j=0;j<15;j++)box(23.53+.21*j,1,46,.18,2,.12,j%2?0x6c5142:0x845f46);
    for(const y of [.36,1.58])box(25,y,45.93,3.21,.11,.1,0x44382f);
  }
  let buatBecak;
  if(kampung){
    // Asia 3D Assets LOD2. Dekode sekali, lalu ikut pemangkasan dan bayangan kota.
    const buffer=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
    const model={};
    function pasang(nama,x,y,z,sudut,skala=1,pilih=null){
      if(!model[nama])model[nama]=kampung.model[nama].map(([bahan,warna,slot,titik,indeks])=>
        ({bahan,warna,slot,xyz:new Int16Array(buffer(titik)),indeks:new Uint16Array(buffer(indeks))}));
      const a=cos(sudut),b=sin(sudut);
      let poros=null;
      for(const {bahan,warna,slot,xyz,indeks} of model[nama]){
        // Pada aset becak, ban diikuti pelek dan jeruji di sumbu yang sama.
        if(pilih){
          if(bahan==="tyre")poros=xyz[2]>0?"depan":"belakang";
          if(!pilih(poros))continue;
        }
        const normal=new Int8Array(xyz.buffer),nilai=[];
        for(let j=0;j<xyz.length;j+=7){
          const dx=xyz[j]*skala*.001,dz=xyz[j+2]*skala*.001;
          const nx=normal[j*2+10],ny=normal[j*2+11],nz=normal[j*2+12];
          const terang=.81+(.24*ny-.13*(a*nx+b*nz)+.1*(a*nz-b*nx))/127;
          const rata=(warna[0]+warna[1]+warna[2])/3;
          let rgb=warna.map(c=>c*terang);
          if(bahan==="window_glass")rgb=shade(0x31495c);
          else if(slot>=0&&bertekstur){
            const cat=bahan==="wall"?(x===-73?16:x===-82?8:0):0;
            rgb=[128+xyz[j+3]/1024,(slot+cat+rata*terang/1.5)/32,xyz[j+4]/1024];
          }
          else if(bahan==="leaf_banana")rgb=shade(0x437639,terang);
          nilai.push([x+a*dx+b*dz,y+xyz[j+1]*skala*.001,z+a*dz-b*dx,...rgb]);
        }
        for(const i of indeks)verts.push(...nilai[i]);
      }
    }
    for(const [x,z,skala] of [[-82,-38.6,.84],[-73,-39.6,.91],[-64,-38.1,.78]]){
      pasang("kampung_house",x,0,z,0,skala);
      if(x!==-73)lampu(x+2.8,-32.53,Z);
      const teras=z+skala*5.3;
      box(x,.012,teras,8.32,.14,3.15,0xb6aa99);
      teduhTeras(x,.086,teras-1.53,8.28,3.06);
      const kayu=x===-82?0x664136:x===-73?0x287267:0x97604a;
      // Tiap penghuni menata halaman dengan cara berbeda.
      if(x===-82){
        for(const u of [-2.3,-1.65,-1.02,1.6,2.32]){
          const p=[x+u,.11,teras+1.18];
          tube(p,plus(p,[0,.43,0]),.17,0xaa5434,.26,8);
          for(let k=0;k<6;k++)tube(plus(p,[0,.38,0]),
            plus(p,[.29*cos(k),.71+.21*sin(k+u),.24*sin(k)]),.096,k%2?0x548645:0x28633d,.013,4);
        }
      }else if(x===-73){
        for(let i=0;i<12;i++){
          const a=x-3+i*.5,c=i%2?0xf5cf8b:kayu;
          face([a,2.79,teras-.51],[a+.5,2.79,teras-.51],[a+.5,2.37,teras+1.24],[a,2.37,teras+1.24],c);
          box(a+.25,2.29,teras+1.24,.5,.17,.045,c);
        }
        for(const s of [-1,1])box(x+s*2.86,1.26,teras+1.14,.07,2.4,.07,kayu);
        for(let k=0;k<3;k++){
          box(x+1.8,1.02+k*.23,teras-.52,1.62,.05,.48,0x956542);
          for(let j=0;j<6;j++)box(x+1.15+j*.26,1.13+k*.23,teras-.43,.19,.18,.19,
            [0xcf5732,0xffcf57,0x59b9ae,0x4778ab][(j+k)%4]);
        }
      }else{
        for(const s of [-1,1])box(x+1.8+s*.83,.39,teras-.27,.12,.57,.46,kayu);
        for(let j=0;j<3;j++)box(x+1.8,.71,teras-.45+j*.18,2,.08,.155,0xb17b51);
        for(let j=0;j<5;j++)box(x-2.1,1.17+j*.18,teras-.4,1.34,.11,.06,kayu);
      }
      for(const sisi of [-1,1]){
        const u=x+2.53*sisi;
        box(u,.27,teras+.64,2.86,.42,.24,0x8599ab);
        box(u,.5,teras+.64,2.94,.07,.32,0xd7b785);
        for(const v of [-1,1])box(u+v*1.32,.56,teras+.64,.23,1.05,.29,0x687681);
        if(x===-64){
          for(let j=-3;j<=3;j++)box(u+j*.34,.73,teras+.64,.22,.52,.09,kayu);
        }else for(let j=-5;j<=5;j++)box(u+j*.21,.73,teras+.64,.042,.4,.042,0x354144);
        box(u,.95,teras+.64,2.7,.065,.064,0x364354);
        if(sisi<0||x===-73)pandan(u,teras+.98);
      }
      const gantung=2.54*skala;
      tube([x,gantung,teras],[x,gantung+.6,teras],.012,0x242c36);
      tube([x,gantung,teras],[x,gantung+.18,teras],.225,0x51372c,.066);
      neon.push(()=>oval(x,gantung-.04,teras,.12,.093,.12,0xffe399,6));
      sebaranLampu.push({pusat:[x,2,teras+.64],warna:x===-73?"#79e5ff":"#ffaa52",radius:6.7});
      for(const s of [-1,1]){
        const u=x+s*3.85;
        box(u,1.17,teras+.64,.32,.34,.32,0x443936);
        box(u,1.4,teras+.64,.37,.08,.37,kayu);
        neon.push(()=>box(u,1.2,teras+.64,.33,.21,.33,x===-73?0xbdecff:0xffe399));
        sebaranLampu.push({pusat:[u,1.2,teras+.87],warna:"#ffb75e",radius:3.65});
      }
    }
    for(const z of [-32.6,-32.92]){
      const tali=t=>[-79.2+18*t,5.88-3.4*t*(1-t),z];
      for(let i=0;i<14;i++)tube(tali(i/14),tali((i+1)/14),.019,0x19222b,.019,4);
    }
    for(const x of [-88,-79,-68,-62]){
      pasang("banana_plant",x,0,-21.8,x,.96);
    }
    pasang("becak",-76,.09,-22.95,1.35);
    pasang("becak",91.1,.09,19,-.19);
    pasang("becak",-91.1,.09,34,1.7);
    buatBecak=()=>{
      const bagian=(pilihan,x,y)=>{
        pasang("becak",x,y,0,PI/2,1,p=>p===pilihan);
        return upload();
      };
      const badan=bagian(null,0,0),depan=bagian("depan",-.621,-.33);
      const belakang=bagian("belakang",1.018,-.33);
      const kulit=0xb46e45,kain=0x23736d;
      tube([-.83,.91,0],[-.69,1.43,0],.15,kain,.195,9);
      tube([-.69,1.41,0],[-.67,1.56,0],.078,kulit,.073);
      tube([-.69,1.39,.155],[-.61,1.18,.235],.081,kain,.066);
      tube([-.61,1.18,.235],[-.34,1.09,.185],.055,kulit,.036);
      oval(-.34,1.09,.185,.051,.05,.055,kulit,6);
      const pengayuh=upload();
      oval(.02,.1,0,.12,.16,.112,kulit);
      oval(0,.2,0,.14,.09,.135,0x243141);
      oval(.09,.196,0,.174,.021,.142,0xc5a46e);
      for(const s of [-1,1])oval(.129,.116,s*.042,.011,.009,.008,0x382925,5);
      const kepala=upload();
      tube(zero,[.239,0,0],.081,kain,.066);
      const lengan=upload();
      tube(zero,[.289,0,0],.055,kulit,.036);
      oval(.289,0,0,.066,.038,.048,kulit,6);
      return {badan,depan,belakang,pengayuh,kepala,lengan,tangan:upload()};
    };
    // Gardu kecil di antara pohon pisang, di belakang batas trotoar.
    const pos=-84.5;
    box(pos,.13,-21.5,4.96,.34,2.14,0x73665c);
    for(const u of [-2.18,2.18])for(const v of [-.82,.82])
      box(pos+u,1.54,-21.5+v,.12,2.65,.12,0x644531);
    for(const s of [-1,1]){
      face([pos-2.75,2.68,-21.5+s*1.44],[pos+2.75,2.68,-21.5+s*1.44],
        [pos+2.75,3.44,-21.5],[pos-2.75,3.44,-21.5],0x99432f);
      box(pos+s*2.19,.76,-21.5,.12,.85,1.65,0x29695c);
    }
    for(let j=0;j<5;j++)box(pos,.49+j*.19,-20.69,4.38,.16,.11,0x765034);
    box(pos,.58,-20.98,4.35,.22,.55,0xa16a42);
    box(pos,.46,-21.82,1.6,.088,.59,0x835035);
    for(const s of [-1,1]){
      box(pos+s*.67,.36,-21.82,.09,.18,.43,0x58392b);
      tube([pos+s*.48,.51,-21.82],[pos+s*.48,.67,-21.82],.066,0xf4e7ca,.078,7);
      // Lampion di mulut gardu dan tiang penyangga.
      const u=pos+s*2.18;
      tube([u,2.08,-22.58],[u,2.66,-22.58],.021,0x332d25);
      tube([u,2.04,-22.58],[u,2.12,-22.58],.22,0x654227,.135);
      box(u,1.68,-22.58,.22,.06,.22,0x654227);
      neon.push(()=>oval(u,1.87,-22.58,.14,.19,.14,0xffe399,7));
    }
    box(pos,2.58,-22.38,4.53,.18,.18,0x354543);
    neon.push(()=>box(pos,2.44,-22.42,2.32,.09,.11,0xbdecff));
    sebaranLampu.push({pusat:[pos,2.2,-22.8],warna:"#6fd6ff",radius:7});
  }
  // Proyeksi segitiga statis ke tanah hanya sekali ketika memuat kota.
  function proyeksiBayang(sore,pagi=false){
    const petaBayang=document.createElement("canvas");
    const ukuran=!sore&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=2048?2048:1024;
    petaBayang.width=petaBayang.height=ukuran;
    const pena=petaBayang.getContext("2d");
    pena.translate(ukuran/2,ukuran/2);
    pena.scale(ukuran/288,ukuran/288);
    const daun=[];
    if(kotaBebas){
      pena.fillStyle="#000";pena.fillRect(-144,-144,288,288);
      pena.fillStyle="#f00";
    }
    function segitiga(i){
      pena.beginPath();
      for(let j=i;j<i+18;j+=6){
        pena.lineTo(verts[j]+verts[j+1]*(pagi?-4:sore?3.4:.86),verts[j+2]-verts[j+1]*(pagi?-.7:sore?.6:.64));
      }
      pena.fill();
    }
    for(let i=awalBayang;i<verts.length;i+=18){
      if(verts[i+1]<.2&&verts[i+7]<.2&&verts[i+13]<.2)continue;
      if(kotaBebas&&verts[i+4]>=120&&verts[i+4]<138)daun.push(i);
      else segitiga(i);
    }
    if(daun.length){
      pena.globalCompositeOperation="lighter";
      pena.fillStyle="#0f0";
      for(const i of daun)segitiga(i);
    }
    gl.activeTexture(gl.TEXTURE2);
    const peta=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,peta);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,petaBayang);
    gl.generateMipmap(gl.TEXTURE_2D);
    petaBayang.width=1;
    return peta;
  }
  const bayangSiang=proyeksiBayang(false);
  const bayangPagi=data.motor?proyeksiBayang(true,true):bayangSiang;
  const bayangSore=data.motor?proyeksiBayang(true):bayangSiang;
  gl.uniform1i(gl.getUniformLocation(program,"bayang"),2);
  // Cahaya dekat ruko, halte dan gerobak. Simpan intensitas untuk seluruh distrik
  // sekali saat memuat kota agar biaya per piksel tidak mengikuti jumlah kedai.
  const petaLampu=document.createElement("canvas");
  const sisiLampu=sebaranLampu.length?512:1;
  petaLampu.width=petaLampu.height=sisiLampu;
  const penaLampu=petaLampu.getContext("2d");
  penaLampu.fillStyle="#000";
  penaLampu.fillRect(0,0,sisiLampu,sisiLampu);
  penaLampu.translate(sisiLampu/2,sisiLampu/2);
  penaLampu.scale(sisiLampu/288,sisiLampu/288);
  penaLampu.globalCompositeOperation="lighter";
  for(const {pusat:[x,,z],warna,radius} of sebaranLampu){
    const gradasi=penaLampu.createRadialGradient(x,z,0,x,z,radius);
    gradasi.addColorStop(0,warna+"dc");
    gradasi.addColorStop(.44,warna+"55");
    gradasi.addColorStop(1,warna+"00");
    penaLampu.fillStyle=gradasi;
    penaLampu.fillRect(x-radius,z-radius,2*radius,2*radius);
  }
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,petaLampu);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program,"cahayaJalan"),7);
  petaLampu.width=1;
  gl.activeTexture(gl.TEXTURE0);
  for(let i=0;i<60;i++){
    const ang=i*tau/60,d=161+acak()*45,t=17+acak()*39;
    const x=d*cos(ang),z=d*sin(ang);
    const menara=data.motor&&i%5===2;
    const tingkat=menara?Math.floor(t/4)+5:Math.floor(t/4);
    const lebar=data.motor?14+2*(i%3):16;
    const dalam=data.motor?18-2*(i%4):16;
    const warna=data.motor?[0x638197,0x8b8b94,0x587c81,0x7889a1][i%4]:0x7388a0;
    const puncak=menara?tingkat*4+2:t;
    if(menara){
      // Tiga undakan dan atap limasan dengan garis cahaya di bawah lis.
      for(let j=0;j<3;j++){
        const bawah=j===0?0:puncak-12+6*(j-1);
        const atas=j===2?puncak:puncak-12+6*j;
        box(x,(bawah+atas)/2,z,lebar-3*j,atas-bawah,dalam-3*j,warna);
        box(x,atas-.36,z,lebar-3*j+.35,.48,dalam-3*j+.35,i%2?0x51ffe2:0xffb33e);
      }
      const a=lebar/2-2.4,b=dalam/2-2.4,h=puncak+4;
      for(const s of [-1,1]){
        face([x-a,puncak,z+b*s],[x+a,puncak,z+b*s],[x+2,h,z],[x-2,h,z],0x864837,s>0?.74:1);
        face([x+a*s,puncak,z-b],[x+a*s,puncak,z+b],[x+2*s,h,z],null,0x995039,.87);
      }
    }else box(x,t/2,z,lebar,t,dalam,warna);
    for(let y=4;y<puncak;y+=4){
      const susut=menara?(y>puncak-6?6:y>puncak-12?3:0):0;
      if(menara&&y===puncak-6)continue;
      box(x,y,z,lebar+.4-susut,1.4,dalam+.4-susut,0x536579);
    }
    if(data.motor&&!menara){
      const batasDetail=salinan.length;
      // Gedung pinggir distrik. Aksen vertikal menghadap sirkuit.
      const sisi=Math.abs(x)>Math.abs(z),arah=-Math.sign(sisi?x:z);
      const muka=sisi?dalam:lebar,tebal=sisi?lebar:dalam;
      const panel=(u,y,v,w,h,d,c)=>sisi?
        box(x+arah*v,y,z+u,d,h,w,c):box(x+u,y,z+arah*v,w,h,d,c);
      const lis=[0xbda187,0xbabeb9,0x567a80,0x496479][i%4];
      const jarak=tebal/2;
      if(i%3!==1){
        for(const k of [-1,1]){
          panel(k*(muka/2-.75),t*.5,jarak+.33,.74,t+.42,.68,lis);
          panel(k*(muka/2-1.23),t*.5,jarak+.21,.17,t,.31,0x304253);
        }
      }
      if(i%3===0){
        // Inti tangga menonjol dengan kisi peneduh beton.
        const u=muka*(i%2?.17:-.19);
        panel(u,t*.5+.73,jarak+.43,3.25,t+1.46,1.52,lis);
        for(let y=3.2;y<t;y+=4)panel(u,y,jarak+1.24,2.45,.56,.24,0x304253);
      }else if(i%3===1){
        for(let y=2.92;y<t;y+=8)
          panel(0,y,jarak+.41,muka+.78,.38,1.32,lis);
      }
      panel(0,t+.25,0,muka+.85,.52,tebal+.85,lis);
      panel(-muka*.22,t+1.24,0,muka*.31,1.5,tebal*.46,0x405462);
      const tinggi=2.8+(i%3)*.43;
      panel(0,tinggi*.5,jarak+.45,muka-.4,tinggi,1.15,0x304253);
      for(const k of [-1,0,1]){
        panel(k*muka*.27,1.23,jarak+1.08,muka*.19,2.4,.23,0x536579);
        panel(k*muka*.27,2.59,jarak+1.35,muka*.22,.21,.91,lis);
      }
      for(let j=batasDetail;j<salinan.length;j++)salinan[j].detail=true;
    }
    if(i%4===0){
      const antena=acak();
      const dasar=menara?puncak+4:t;
      if(!menara)box(x,t+.56,z,5,1.2,5,0x556373);
      tube([x,dasar,z],[x,dasar+antena*8+2,z],.21,0x485766,.085,5);
    }
  }
  // Dua punggung bukit dengan kontur kontinu di cakrawala.
  for(let lapis=0;lapis<2;lapis++){
    const titik=(i,j)=>{
      const a=i*tau/256;
      const tinggi=21+lapis*17+11*sin(5*a+lapis)+4*cos(17*a)+2*sin(29*a)+1.3*cos(77*a);
      const r=212+lapis*39+j*9+9*sin(7*a);
      return [r*cos(a),-2+(tinggi+2)*j/3,r*sin(a)];
    };
    for(let i=0;i<256;i++)for(let j=0;j<3;j++){
      face(titik(i,j),titik(i+1,j),titik(i+1,j+1),titik(i,j+1),
        lapis?0x7496a4:0x47796a,.91+.09*sin(i*.71)+j*.027);
    }
  }
  // Kerucut vulkanik di timur. Alur erosi menyambung dari kawah ke kaki.
  function gunung(x,z,tinggi,lebar){
    const ruas=72;
    const profil=[[1,-.04],[.74,.12],[.52,.32],[.31,.59],[.14,.91],[.097,1],[.06,.89],[0,.87]];
    const warna=[0x456961,0x466960,0x476666,0x52646b,0x686b72,0x464858,0x353946];
    const cincin=profil.map(([r,h],j)=>Array.from({length:ruas},(_,i)=>{
      const a=tau*i/ruas;
      const alur=.062*cos(11*a)+.047*sin(19*a)+.029*sin(31*a);
      const d=r*lebar*(1+.09*sin(3*a)+alur);
      const tepi=j>=4?.025*sin(3*a)+.014*cos(7*a)+.008*sin(17*a):0;
      return [x+d*cos(a),tinggi*(h+tepi),z+.87*d*sin(a)];
    }));
    for(let j=0;j<warna.length;j++)for(let i=0;i<ruas;i++){
      const a=cincin[j],b=cincin[j+1],k=(i+1)%ruas;
      const nilai=.91+.13*sin(tau*i/ruas)+.085*cos(11*tau*i/ruas)+.06*sin(19*tau*i/ruas);
      face(a[i],a[k],b[k],j===warna.length-1?null:b[i],warna[j],nilai);
    }
  }
  gunung(265,-83,76,128);
  kumpul=false;
  // Pertahankan geometri utuh sampai proyeksi bayangan selesai. Baru padatkan
  // buffer kota dan sisakan satu prototipe per bentuk untuk seluruh kamera.
  let baca=0,tulis=0;
  for(const {kunci,merah,awal,p,d,warna,jumlah,detail} of salinan){
    if(!kelompok.has(kunci)){
      const bentuk=[];
      for(let i=awal;i<awal+jumlah*6;i+=6){
        const k=kunci==="balok"?[1.09,.55,.92,.7,.79,1][Math.floor((i-awal)/36)]:
          verts[i+3]/merah;
        bentuk.push((verts[i]-p[0])/d[0],(verts[i+1]-p[1])/d[1],(verts[i+2]-p[2])/d[2],k,0,0);
      }
      kelompok.set(kunci,{bentuk,utama:[],detail:[]});
    }
    const grup=kelompok.get(kunci);
    const opsional=detail||kunci==="balok"&&Math.max(...d)<.55&&p[1]>1.8&&warna[3]===0;
    (opsional?grup.detail:grup.utama).push(...p,...d,...warna);
    while(baca<awal)verts[tulis++]=verts[baca++];
    baca=awal+jumlah*6;
  }
  if(salinan.length){
    while(baca<verts.length)verts[tulis++]=verts[baca++];
    verts.length=tulis;
    canvas.dataset.salinan=String(salinan.length);
    canvas.dataset.salinanHemat=String(Array.from(kelompok.values()).reduce((n,g)=>n+g.utama.length/10,0));
    salinan.length=0;
  }
  // Kelompok segitiga berurutan agar urutan gambar dan bayangan tidak berubah.
  // Satu buffer kota dipakai semua kamera, termasuk spion.
  const bagianKota=[];
  const ukuranBagian=18*256;
  for(let i=0;i<verts.length;i+=ukuranBagian){
    const akhir=Math.min(i+ukuranBagian,verts.length);
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let j=i;j<akhir;j+=6){
      x0=Math.min(x0,verts[j]);x1=Math.max(x1,verts[j]);
      y0=Math.min(y0,verts[j+1]);y1=Math.max(y1,verts[j+1]);
      z0=Math.min(z0,verts[j+2]);z1=Math.max(z1,verts[j+2]);
    }
    bagianKota.push({awal:i/6,akhir:akhir/6,x0,y0,z0,x1,y1,z1});
  }
  const kota=upload();
  const atribut=["pusatSalin","dimensiSalin","warnaSalin"].map(n=>gl.getAttribLocation(program,n));
  for(const [nama,g] of kelompok){
    verts.push(...g.bentuk);
    g.mesh=upload();g.buffer=gl.createBuffer();
    g.n=g.utama.length/10;g.total=g.n+g.detail.length/10;
    gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
    const dataSalin=new Float32Array(g.utama.concat(g.detail));
    gl.bufferData(gl.ARRAY_BUFFER,dataSalin,gl.STATIC_DRAW);
    // Pertahankan urutan asli dan pisahkan batas detail opsional. Batang
    // kabel memakai titik asal di ujung sehingga tidak memakai batas balok.
    if(nama==="balok"||nama==="tajuk"){
      g.blok=[];
      for(let awal=0;awal<g.total;){
        const akhir=Math.min(awal+48,awal<g.n?g.n:g.total);
        let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
        for(let i=awal*10;i<akhir*10;i+=10){
          const x=dataSalin[i],y=dataSalin[i+1],z=dataSalin[i+2];
          const w=dataSalin[i+3]*.5,h=dataSalin[i+4]*.5,d=dataSalin[i+5]*.5;
          x0=Math.min(x0,x-w);x1=Math.max(x1,x+w);
          y0=Math.min(y0,y-h);y1=Math.max(y1,y+h);
          z0=Math.min(z0,z-d);z1=Math.max(z1,z+d);
        }
        g.blok.push({awal,akhir,x0,y0,z0,x1,y1,z1});
        awal=akhir;
      }
    }
    delete g.utama;delete g.detail;delete g.bentuk;
  }
  function terlihat(b,eye,bidang){
    for(const [x,y,z] of bidang){
      if(x*((x>0?b.x1:b.x0)-eye[0])+y*((y>0?b.y1:b.y0)-eye[1])+
         z*((z>0?b.z1:b.z0)-eye[2])<-.05)return false;
    }
    return true;
  }
  function gambarSalinan(eye,bidang){
    if(!kelompok.size)return;
    const hemat=canvas.dataset.ringan==="ya"||canvas.dataset.hemat==="ya"||canvas.dataset.rinciKota==="tidak";
    gl.uniform1i(uniform.salin,1);
    for(const a of atribut){gl.enableVertexAttribArray(a);instansi.vertexAttribDivisorANGLE(a,1);}
    for(const g of kelompok.values()){
      ikat(g.mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
      const batas=hemat?g.n:g.total;
      const kirim=(awal,akhir)=>{
        for(let i=0;i<3;i++)gl.vertexAttribPointer(atribut[i],i===2?4:3,gl.FLOAT,false,40,awal*40+i*12);
        instansi.drawArraysInstancedANGLE(gl.TRIANGLES,0,g.mesh.count,akhir-awal);
      };
      if(!g.blok||!bidang){kirim(0,batas);continue;}
      let mulai=-1,akhir=0;
      for(const b of g.blok){
        if(b.awal>=batas)break;
        if(!terlihat(b,eye,bidang))continue;
        if(mulai>=0&&b.awal-akhir>48){kirim(mulai,akhir);mulai=-1;}
        if(mulai<0)mulai=b.awal;
        akhir=b.akhir;
      }
      if(mulai>=0)kirim(mulai,akhir);
    }
    for(const a of atribut){instansi.vertexAttribDivisorANGLE(a,0);gl.disableVertexAttribArray(a);}
    gl.uniform1i(uniform.salin,0);
  }
  function gambarKota(eye,forward,right,up,sx,sy){
    const mulai=eye[1]<0?akhirTanah:0;
    const bidang=[plus(forward,mul(right,sx)),sub(forward,mul(right,sx)),
                  plus(forward,mul(up,sy)),sub(forward,mul(up,sy))];
    let awal=-1,akhir=0;
    for(const b of bagianKota){
      if(b.akhir<=mulai)continue;
      if(!terlihat(b,eye,bidang))continue;
      // Gabungkan rentang yang dipisahkan paling banyak satu blok.
      if(awal>=0&&b.awal-akhir>ukuranBagian/6){
        gl.drawArrays(gl.TRIANGLES,awal,akhir-awal);
        awal=-1;
      }
      if(awal<0)awal=Math.max(mulai,b.awal);
      akhir=b.akhir;
    }
    if(awal>=0)gl.drawArrays(gl.TRIANGLES,awal,akhir-awal);
    return bidang;
  }
  bahan.set(0x100801,7);
  box(0,0,0,420,420,420,0x100801);
  const kubah=upload();
  for(const buat of neon)buat();
  const papanNeon=neon.length?upload():null;
  const pijar=papanNeon?upload():null;
  // Bidang yang menghadap kamera, diuji kedalamannya agar lampu di balik bangunan tetap tertutup.
  const bidangEfek=[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]];
  function kerucut(p,arah,panjang,r0,r1,jenis,kuat){
    const lihat=sub(mataAktif,p),sumbu=unit(arah),silang=cross(lihat,sumbu);
    const jarak=Math.hypot(...silang);
    const sisi=jarak>.0001?unit(silang):unit(cross(Math.abs(sumbu[1])>.9?[1,0,0]:Y,sumbu));
    const dalam=cross(sumbu,sisi);
    // Campurkan irisan memanjang dan melintang saat melihat sepanjang berkas.
    const f=Math.min(1,jarak/Math.max(.001,Math.hypot(...lihat))/.48);
    const samping=f*f*(3-2*f);
    if(samping<1){
      for(let j=0;j<8;j++){
        const t=(j+.5)/8,r=r0+(r1-r0)*t,q=plus(p,mul(arah,t*panjang));
        const bobot=kuat*(1-samping)*Math.pow(1-t,1.8)*1.6;
        for(const [i,k] of bidangEfek){
          const v=2*k-1;
          const titik=plus(plus(q,mul(sisi,i*r)),mul(dalam,v*r));
          verts.push(...titik,i,jenis*2+bobot,v-3);
        }
      }
    }
    if(!samping)return;
    for(const k of [-.64,-.32,0,.32,.64]){
      const bobot=(1-k*k)*kuat*samping;
      for(const [i,t] of bidangEfek){
        const r=t?r1:r0,q=plus(p,mul(arah,t*panjang));
        const titik=plus(plus(q,mul(sisi,i*r*Math.sqrt(1-k*k))),mul(dalam,k*r));
        verts.push(...titik,i,jenis*2+bobot,t);
      }
    }
  }
  function sorot(right,up){
    const ringan=canvas.dataset.ringan==="ya";
    if(!ringan&&canvas.dataset.volume==="ya"){
      for(const p of bohlam)if(Math.hypot(...sub(mataAktif,p))<55)
        kerucut(p,[0,-1,0],6.68,.41,3.19,25,.29);
    }
    if(!pakaiPijar&&!ringan&&canvas.dataset.bloom==="ya"){
      for(const [p,id,w,h,kuat,n] of emisiKota){
        const v=sub(mataAktif,p);
        if(Math.hypot(...v)>64||v[0]*n[0]+v[2]*n[2]<0)continue;
        for(const [i,t] of bidangEfek){
          const j=t*2-1;
          verts.push(...plus(plus(p,mul(cross(Y,n),i*w)),mul(Y,j*h)),i,id*2+kuat,j);
        }
      }
    }
    if(!pakaiPijar&&canvas.dataset.bloom!=="tidak")for(const pusat of bohlam){
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
        const p=plus(plus(pusat,mul(right,1.75*u)),mul(up,1.75*v));
        verts.push(...p,u,12,v);
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
    gl.depthMask(false);
    draw(upload(pijar));
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  // Simpan warna dan bobot emisi yang lolos uji kedalaman pada satu target.
  // Hanya target pertama yang memerlukan buffer kedalaman.
  let pijarLayar=null,pakaiPijar=false;
  function buatPijarLayar(){
    const pass=gl.createProgram(),segitiga=gl.createBuffer();
    const tahap=(jenis,kode)=>{
      const bagian=gl.createShader(jenis);
      gl.shaderSource(bagian,kode);gl.compileShader(bagian);
      if(!gl.getShaderParameter(bagian,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(bagian));
      gl.attachShader(pass,bagian);gl.deleteShader(bagian);
    };
    tahap(gl.VERTEX_SHADER,`
      attribute vec2 p;
      varying vec2 uv;
      void main(){gl_Position=vec4(p,0.,1.);uv=p*.5+.5;}`);
    tahap(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 uv;
      uniform sampler2D sumber,adegan;
      uniform vec2 langkah;
      uniform int mode;
      vec3 emisi(vec2 titik){
        vec4 c=texture2D(sumber,titik);
        return c.rgb*c.a;
      }
      vec3 saring(){
        vec3 c=texture2D(sumber,uv).rgb*.227027;
        c+=(texture2D(sumber,uv+langkah*1.384615).rgb+
            texture2D(sumber,uv-langkah*1.384615).rgb)*.316216;
        c+=(texture2D(sumber,uv+langkah*3.230769).rgb+
            texture2D(sumber,uv-langkah*3.230769).rgb)*.070270;
        // Lingkar luar dari lapisan emisi yang sama pada resolusi rendah.
        vec3 luar=texture2D(sumber,uv+langkah*5.).rgb+texture2D(sumber,uv-langkah*5.).rgb;
        luar+=texture2D(sumber,uv+langkah*7.).rgb+texture2D(sumber,uv-langkah*7.).rgb;
        return c*.79+luar*.0525;
      }
      void main(){
        if(mode==0){
          vec2 q=vec2(langkah.x,-langkah.y);
          gl_FragColor=vec4((emisi(uv+q)+emisi(uv-q)+emisi(uv+langkah)+emisi(uv-langkah))*.25,1.);
        }else if(mode==1){
          gl_FragColor=vec4(saring(),1.);
        }else{
          vec3 c=texture2D(adegan,uv).rgb;
          vec3 pijar=texture2D(sumber,uv).rgb;
          gl_FragColor=vec4(c+(1.-exp(-2.15*pijar))*(1.-.86*c),1.);
        }
      }`);
    gl.bindAttribLocation(pass,pos,"p");
    gl.linkProgram(pass);
    if(!gl.getProgramParameter(pass,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pass));
    const mode=gl.getUniformLocation(pass,"mode"),langkah=gl.getUniformLocation(pass,"langkah");
    gl.useProgram(pass);
    gl.uniform1i(gl.getUniformLocation(pass,"sumber"),0);
    gl.uniform1i(gl.getUniformLocation(pass,"adegan"),1);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,segitiga);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    function buat(dalam){
      const fb=gl.createFramebuffer(),tex=gl.createTexture(),z=dalam?gl.createRenderbuffer():null;
      if(!fb||!tex||(dalam&&!z)){
        if(fb)gl.deleteFramebuffer(fb);
        if(tex)gl.deleteTexture(tex);
        if(z)gl.deleteRenderbuffer(z);
        throw Error("Memori target pijar tidak tersedia");
      }
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,p,dalam?gl.NEAREST:gl.LINEAR);
      for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
      return {fb,tex,z,w:0,h:0};
    }
    let utama,a,b;
    function lepas(){
      if(!utama)return;
      for(const t of [utama,a,b]){
        if(!t)continue;
        gl.deleteFramebuffer(t.fb);
        gl.deleteTexture(t.tex);
        if(t.z)gl.deleteRenderbuffer(t.z);
      }
      utama=a=b=null;
    }
    function ukuran(t,w,h){
      if(t.w===w&&t.h===h)return;
      gl.bindTexture(gl.TEXTURE_2D,t.tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
      if(t.z){
        gl.bindRenderbuffer(gl.RENDERBUFFER,t.z);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,t.z);
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw Error("Target pijar tidak tersedia");
      t.w=w;t.h=h;
    }
    function mulai(w,h){
      if(!utama){utama=buat(true);a=buat(false);b=buat(false);}
      const r=Math.min(.25,384/Math.max(w,h));
      ukuran(utama,w,h);
      ukuran(a,Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r)));
      ukuran(b,a.w,a.h);
      gl.bindTexture(gl.TEXTURE_2D,teksturPapan);
      gl.bindFramebuffer(gl.FRAMEBUFFER,utama.fb);
    }
    function tahapGambar(dari,ke,i,x,y){
      gl.bindFramebuffer(gl.FRAMEBUFFER,ke?ke.fb:null);
      gl.viewport(0,0,ke?ke.w:utama.w,ke?ke.h:utama.h);
      gl.bindTexture(gl.TEXTURE_2D,dari.tex);
      gl.uniform2f(langkah,x,y);gl.uniform1i(mode,i);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function gabung(){
      gl.disable(gl.DEPTH_TEST);gl.disableVertexAttribArray(rgb);
      gl.useProgram(pass);
      gl.bindBuffer(gl.ARRAY_BUFFER,segitiga);
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,utama.tex);
      gl.activeTexture(gl.TEXTURE0);
      tahapGambar(utama,a,0,.25/a.w,.25/a.h);
      tahapGambar(a,b,1,1.6/a.w,0);
      tahapGambar(b,a,1,0,1.6/a.h);
      tahapGambar(a,null,2,0,0);
      gl.bindTexture(gl.TEXTURE_2D,teksturPapan);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,teksturMikro);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(program);gl.enableVertexAttribArray(rgb);gl.enable(gl.DEPTH_TEST);
    }
    function tutup(){
      lepas();
      gl.deleteBuffer(segitiga);
      gl.deleteProgram(pass);
    }
    return {mulai,gabung,lepas,tutup,get fb(){return utama&&utama.fb;}};
  }
  let malam=false,senja=false,fajar=false;
  function layar(ekspor=false,orbitKupe=false){
    const ringan=canvas.dataset.ringan==="ya";
    const ratio=ekspor?1600/Math.max(1,canvas.clientWidth,canvas.clientHeight):
      ringan?Math.min(.75,960/Math.max(1,canvas.clientWidth)):
      canvas.dataset.irit==="ya"?Math.min(.65,720/Math.max(1,canvas.clientWidth)):
      canvas.dataset.hemat==="ya"?Math.min(.85,900/Math.max(1,canvas.clientWidth)):
      orbitKupe?Math.max(1,Math.min(2,1920/Math.max(1,canvas.clientWidth,canvas.clientHeight))):
      Math.min(1.6,Math.max(1.15,window.devicePixelRatio||1));
    const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
    if(!width || !height) return false;
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width; canvas.height=height;
    }
    gl.viewport(0,0,width,height);
    gl.uniform1i(uniform.malam,malam?1:0);
    const terangTepi=malam&&!ringan&&!!data.motor;
    gl.uniform1i(uniform.sorotTepi,terangTepi?1:0);
    gl.uniform1i(uniform.etalase,ringan?0:1);
    if(kotaBebas)gl.uniform1i(uniform.drainase,!ringan&&canvas.dataset.irit!=="ya"&&canvas.dataset.drainase==="ya");
    for(const nama of ["oklusi","pbr","volume","bloom","tetes"])
      gl.uniform1i(uniform[nama],!ringan&&canvas.dataset[nama]==="ya");
    gl.uniform1i(uniform.fajar,fajar?1:0);
    gl.uniform1i(uniform.senja,senja?1:0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D,fajar?bayangPagi:senja?bayangSore:bayangSiang);
    gl.activeTexture(gl.TEXTURE0);
    pakaiPijar=false;
    if(malam&&!ringan&&canvas.dataset.bloom==="ya"&&canvas.dataset.hemat!=="ya"&&pijarLayar!==false){
      try{
        if(!pijarLayar)pijarLayar=buatPijarLayar();
        pijarLayar.mulai(width,height);
        pakaiPijar=true;
      }catch(e){
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,teksturPapan);
        if(pijarLayar)pijarLayar.tutup();
        pijarLayar=false;
        console.warn("Kembali ke pijar lokal",e);
      }
    }
    if(!pakaiPijar&&pijarLayar)pijarLayar.lepas();
    canvas.pijarSelektif=pakaiPijar;
    if(malam)gl.clearColor(.045,.058,.16,0);
    else gl.clearColor(.39,.74,.91,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    return true;
  }
  let mataAktif;
  function kamera(eye,aim,scale,aspek=canvas.height/canvas.width,vertikal=Y) {
    mataAktif=eye;
    const forward=unit(sub(aim,eye)),right=unit(cross(vertikal,forward)),up=cross(forward,right);
    gl.uniform2f(uniform.scale,scale*aspek,scale);
    for(const [key,vec] of Object.entries({eye,right,up,forward}))gl.uniform3fv(uniform[key],vec);
    gl.depthMask(false);
    draw(kubah,eye);
    gl.depthMask(true);
    ikat(kota);
    gambarSalinan(eye,gambarKota(eye,forward,right,up,scale*aspek,scale));
    if(malam&&papanNeon){
      draw(papanNeon);
      sorot(right,up);
    }
  }

  // Bayangan kontak elips yang bergerak bersama kendaraan, termasuk saat replay.
  function alas(panjang,lebar,kupe=false,lampu=false){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      verts.push(panjang*u,.039,lebar*v,u,lampu?22.25:kupe?23:22,v);
    }
    return upload();
  }
  const alasMobil=alas(2.73,1.43),alasMotor=alas(1.48,.71);
  const alasKupe=alas(2.73,1.43,true);
  const alasLampu=alas(7.4,6.3,false,true);
  function teduh(x,z,yaw,motor=false,kupe=false,bus=false){
    const kontak=canvas.dataset.kontak!=="tidak";
    const sorot=malam&&canvas.dataset.bayangLampu==="ya"&&canvas.dataset.ringan!=="ya";
    if(!kontak&&!sorot)return;
    const u=cos(yaw),v=sin(yaw);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.depthMask(false);
    if(sorot){
      for(const p of bohlam){
        const a=p[0]-x,b=p[2]-z,d=Math.hypot(a,b);
        if(d>=10)continue;
        const f=Math.min(1,(10-d)/6);
        gl.uniform4f(uniform.proyeksiLampu,a*u+b*v,b*u-a*v,motor?1.12:bus?2.02:1.39,.54*f*f*(3-2*f));
        draw(alasLampu,[x,0,z],[u,0,v,0,1,0,-v,0,u]);
      }
    }
    const dx=malam?0:fajar?-.34:senja?.34:.22;
    const dz=malam?0:fajar?.06:senja?-.06:-.17;
    if(kontak)draw(kupe?alasKupe:motor?alasMotor:alasMobil,[x+dx,0,z+dz],[u,0,v,0,1,0,-v,0,u]);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  if(data.genom) return garasiMobil();

  function garasiMobil(){
    const kaca=0x16304a, gelap=0x141d26;
    // Coupe berporos 2,7 m. Semua mobil berada dalam simulasi independen.
    // Dimensi visual G82. Titik pusat roda terpisah dari wheelbase simulasi.
    const asM4=1.4285;
    // Satukan normal di simpul cat dan kaca sesudah skala G82 diterapkan.
    // Batas 38 derajat mempertahankan lipatan kap dan tepi panel.
    function normalKupe(){
      const hasil=new Float32Array(verts.length/2),simpul=new Map();
      for(let i=0;i<verts.length;i+=18){
        const bahan=Math.floor(verts[i+4]/2);
        if(bahan!==1&&bahan!==10)continue;
        const a=verts.slice(i,i+3),b=verts.slice(i+6,i+9),c=verts.slice(i+12,i+15);
        const n=cross(sub(b,a),sub(c,a)),luas=Math.hypot(...n);
        if(luas<1e-9)continue;
        const arah=mul(n,1/luas);
        for(let j=i;j<i+18;j+=6){
          const k=bahan+":"+verts[j]+":"+verts[j+1]+":"+verts[j+2];
          if(!simpul.has(k))simpul.set(k,[]);
          simpul.get(k).push({arah,offset:j/2});
        }
      }
      for(const grup of simpul.values())for(const {arah,offset} of grup){
        let jumlah=[0,0,0];
        for(const {arah:n} of grup){
          const d=n[0]*arah[0]+n[1]*arah[1]+n[2]*arah[2];
          if(Math.abs(d)>.788)jumlah=plus(jumlah,mul(n,Math.sign(d)));
        }
        hasil.set(unit(jumlah),offset);
      }
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,hasil,gl.STATIC_DRAW);
      return buffer;
    }
    function panelM4(bodiUtama=false){
      for(let i=0;i<verts.length;i+=6){
        const x=verts[i],y=verts[i+1],z=verts[i+2];
        const kabin=Math.min(1,Math.max(0,(y-.81)/.51));
        const ujung=Math.max(0,(Math.abs(x)-1.72)/.48);
        // Turunkan dan geser kaca ke belakang, panjangkan moncong di luar poros.
        const lengkung=Math.max(0,Math.abs(z)-.28)**2*ujung;
        // Tegakkan dudukan lensa dan rapatkan bezel ke bumper.
        const rapat=x>2.11&&y>.195?Math.min(.042,(x-2.11)*.69):0;
        verts[i]=x*asM4/1.35+Math.sign(x)*(.071*ujung-.225*lengkung)
          -kabin*(.13+.135*x)-rapat;
        const sabuk=.049*Math.max(0,1-Math.abs(y-.835)/.515)*Math.min(1,Math.max(0,(2.08-x)/.89));
        verts[i+1]=y+sabuk-.035*kabin+.038*Math.max(0,-x-1.35)*Math.min(1,y/.71);
        verts[i+2]=z*(Math.abs(z)>.91?1.018:1.024);
      }
      const normal=bodiUtama&&normalPanel>=0?normalKupe():null;
      const mesh=upload();
      if(normal)mesh.normal=normal;
      return mesh;
    }
    // Penampang G82. Kurva Hermite mempertahankan tinggi dan garis bahu
    // setiap stasiun, dengan titik tambahan di sekitar bukaan roda.
    function bundar(titik){
      for(let j=0;j<24;j++){
        const tepi=k=>titik(cos(tau*k/24),sin(tau*k/24));
        face(titik(0,0),tepi(j),tepi(j+1),null,(j%12)<6?0x2385ce:0xeaf2f6);
      }
    }
    // BEGIN BLENDER G82
    const g82={
      bahu:[[-2.11,0.784,0.752],[-2.04,0.838,0.785],[-1.85,0.892,0.837],[-1.51,0.921,0.869],[-1.29,0.924,0.88],[-1.03,0.902,0.865],[-0.71,0.867,0.836],[-0.22,0.851,0.818],[0.48,0.858,0.804],[0.91,0.886,0.801],[1.26,0.914,0.822],[1.48,0.916,0.818],[1.76,0.89,0.78],[1.97,0.84,0.73],[2.065,0.801,0.706],[2.11,0.765,0.683]],
      atap:[[-1.85,0.843,0],[-1.7,0.918,0],[-1.45,1.07,0],[-1.16,1.238,0],[-0.96,1.323,0],[-0.8,1.366,0],[-0.61,1.391,0],[-0.33,1.406,0],[0,1.399,0],[0.29,1.35,0],[0.46,1.277,0],[0.6,1.186,0],[0.79,1.022,0],[0.91,0.919,0],[1.055,0.813,0]],
      panah:[[2.17,0.626,0.528],[2.174,0.591,0.515],[2.174,0.547,0.504],[2.174,0.545,0.487],[2.17,0.555,0.45]],
      pita:[[-2.177,0.646,0.211],[-2.177,0.652,0.43],[-2.177,0.659,0.61],[-2.177,0.664,0.725],[-2.109,0.66,0.833],[-2.04,0.657,0.867],[-1.976,0.654,0.892],[-1.84,0.646,0.912]],
      laser:[[-2.178,0.632,0.295],[-2.178,0.621,0.357],[-2.178,0.591,0.428],[-2.178,0.556,0.49],[-2.178,0.543,0.543],[-2.178,0.548,0.594],[-2.178,0.569,0.653],[-2.178,0.608,0.705],[-2.178,0.651,0.739]],
    };
    // END BLENDER G82
    function kulitG82(c){
      const ruas=[
        [-2.11,.765,.752],[-2.04,.812,.787],[-1.85,.871,.808],
        [-1.51,.916,.83],[-1.29,.919,.843],[-1.03,.901,.844],
        [-.71,.875,.837],[-.22,.862,.827],[.48,.86,.822],
        [.91,.879,.818],[1.26,.911,.812],[1.48,.913,.803],
        [1.76,.893,.768],[1.97,.846,.725],[2.065,.799,.703],[2.11,.765,.683]
      ];
      if(kotaBebas)ruas.splice(0,ruas.length,...g82.bahu);
      function kurva(tabel,x,k){
        let j=1;
        while(j<tabel.length-1&&tabel[j][0]<x)j++;
        const a=tabel[Math.max(0,j-2)],b=tabel[j-1],d=tabel[j],e=tabel[Math.min(tabel.length-1,j+1)];
        const h=d[0]-b[0],t=(x-b[0])/h;
        return b[k]+(d[k]-b[k])*t*t*(3-2*t)+h*t*(1-t)*
          ((1-t)*(d[k]-a[k])/(d[0]-a[0])-t*(e[k]-b[k])/(e[0]-b[0]));
      }
      const xs=ruas.map(r=>r[0]);
      if(kotaBebas)xs.push(-.65,.77);
      for(const p of [-1.35,1.35])xs.push(p-.361,p+.361);
      for(const p of [-1.35,1.35])for(let j=0;j<=22;j++)xs.push(p+.36*cos(PI*j/22));
      for(let i=0;i<30;i++)xs.push(-2.1+.14*i);
      const urut=Array.from(new Set(xs.map(x=>+x.toFixed(5)))).sort((a,b)=>a-b);
      const garis=(x,s)=>{
        const w=kurva(ruas,x,1),h=kurva(ruas,x,2);
        const dx=Math.abs(Math.abs(x)-1.35);
        const busur=.327+.355*Math.sqrt(Math.max(0,1-(dx/.36)**2));
        const y=dx<=.36001?busur:.153;
        const bukaan=Math.min(1,Math.max(0,(.46-dx)*10));
        const p=(v,z)=>[x,v,z*s];
        const pinggul=h-.116+.044*bukaan;
        const lekuk=kotaBebas?Math.max(0,1-(x/1.12)**4):0;
        const sisi=(a,d)=>p(y+(pinggul-y)*a,w+d*(1-bukaan)+lekuk*
          (.012*Math.exp(-((a-.12)**2)/.014)-.033*Math.exp(-((a-.46)**2)/.046)+.012*Math.exp(-((a-.81)**2)/.009)));
        const kap=Math.min(1,Math.max(0,(x-.82)*4))*Math.min(1,(2.11-x)*3);
        const garisKap=kotaBebas?kap*(x-1.45)*.124:0;
        return [p(y,w-.038+.047*bukaan),sisi(.12,-.037),sisi(.28,-.023),sisi(.57,-.013),
          sisi(.79,-.006),sisi(.94,.001),p(pinggul,w),p(h-.079,w-.006),
          p(h-.052,w-.019),p(h-.028,w-.041),p(h-.012,w-.074),
          p(h-.004,w-.115),p(h,w-.173),p(h+.008,.544),
          p(h+.012+kap*.018,.424-garisKap),p(h+.012+kap*(kotaBebas?.041:.024),.402-garisKap),p(h+.009+kap*.012,.37-garisKap),
          p(h+.005,.315),p(h+.012,.266),p(h+.021,.16),p(h+.024,0)];
      };
      for(const s of [-1,1]){
        for(const x of [-1.35,1.35]){
          const d=s*.582;
          face([x-.363,.152,d],[x+.363,.152,d],[x+.363,.35,d],[x-.363,.35,d],gelap);
          for(const arah of [-1,1]){
            const u=x+arah*.36;
            face([u,.153,d],[u,.35,d],[u,.35,.868*s],[u,.153,.865*s],gelap);
          }
        }
        let lama=null;
        for(const x of urut){
          const row=garis(x,s);
          if(kotaBebas&&(x===-.65||x===.77)){
            // Ikuti lekuk panel hingga ke ambang kaca.
            const batas=(j,d)=>[x+d,row[j][1],row[j][2]+s*.002];
            for(let j=2;j<=10;j++)
              face(batas(j-1,-.005),batas(j-1,.005),batas(j,.005),batas(j,-.005),0x203038);
          }
          if(lama){
            const tengah=(x+lama[0][0])*.5;
            const roda=Math.abs(Math.abs(tengah)-1.35)<.36;
            for(let j=1;j<row.length;j++){
              if(j>=13&&tengah> -1.51&&tengah<.8)continue;
              face(lama[j-1],lama[j],row[j],row[j-1],c,kotaBebas?1:j<4?.71:j<7?.88:1);
            }
            if(kotaBebas&&tengah>.91){
              // Sambungan kap mengikuti bahu sepatbor di setiap irisan bodi.
              const tepi=(p,d)=>[p[0],p[1]+.0015,p[2]+s*d];
              const a=lama[12],b=row[12];
              face(tepi(a,.003),tepi(a,-.003),tepi(b,-.003),tepi(b,.003),0x303840);
            }
            if(roda){
              const rim=(p,d)=>[p[0],p[1]+d,s*(Math.abs(p[2])+.004)];
              face(lama[0],row[0],rim(row[0],.018),rim(lama[0],.018),c);
              const dalam=p=>[p[0],p[1],s*.58];
              face(lama[0],row[0],dalam(row[0]),dalam(lama[0]),gelap);
              face(dalam(row[0]),dalam(lama[0]),[Math.sign(x)*1.35,.2,.58*s],null,gelap);
            }
          }
          if(x===-2.11||x===2.11){
            for(let j=1;j<row.length;j++){
              const pusat=[x,.458,0];
              face(row[j-1],row[j],pusat,null,c,.86);
            }
            face(row[0],[x,.153,0],[x,.458,0],null,c,.69);
          }
          lama=row;
        }
      }
      // Kaca dan atap berbagi rusuk agar tidak berongga.
      const pav=[[-1.85,.812],[-1.7,.884],[-1.45,1.027],[-1.16,1.192],[-.96,1.285],
        [-.8,1.338],[-.61,1.383],[-.33,1.411],[0,1.421],[.29,1.374],[.46,1.327],
        [.6,1.246],[.79,1.075],[.91,.958],[1.055,.83]];
      if(kotaBebas)pav.splice(0,pav.length,...g82.atap);
      const tab=pav.flatMap(([x],i)=>i?[.25,.5,.75,1].map(t=>pav[i-1][0]*(1-t)+x*t):[x]);
      if(kotaBebas){
        tab.push(-.65,.77);
        tab.sort((a,b)=>a-b);
      }
      for(const s of [-1,1]){
        let lama=null;
        for(const x of tab){
          const h=kurva(pav,x,1),base=kurva(ruas,x,2),w=kurva(ruas,x,1);
          const dh=Math.max(0,h-base),u=Math.min(1,dh/.55);
          const z=w-.074-.148*u;
          const p=(y,d)=>[x,y,d*s];
          const naik=kotaBebas?Math.min(.58,Math.max(0,(-x-.89)*1.48)):0;
          const row=[p(base-.012,w-.074),p(base+dh*(.09+naik),w-.083-.008*u-naik*.14),
            p(base+dh*(.16+naik),w-.089-.016*u-naik*.14),p(base+dh*.76,z+.041*u),
            p(h-.083*u,z+.019*u),p(h-.071*u,z+.013*u),p(h-.045*u,z),
            p(h-.024*u,z-.04),p(h-.012*u,z-.093),p(h-.005*u,z-.192),p(h-.003*u,z-.228),p(h,0)];
          if(kotaBebas&&(x===-.65||x===.77)){
            const tepi=(j,d)=>[x+d,row[j][1],row[j][2]+s*.002];
            for(let j=1;j<=2;j++)
              face(tepi(j-1,-.005),tepi(j-1,.005),tepi(j,.005),tepi(j,-.005),0x203038);
          }
          if(lama){
            const m=(lama[0][0]+x)*.5;
            for(let j=1;j<row.length;j++){
              let mat=c;
              if(j>=8){
                const belakang=m<-.96;
                mat=belakang||m>.46?kaca:0x182126;
                if(belakang&&(j===8||m< -1.675||m< -1.49&&j===9))mat=c;
                else if(belakang&&j===9)mat=gelap;
              }
              if(j>=2&&j<=5&&m> -1.29&&m<.998){
                mat=j===2||j===5||m>-.48&&m<-.395?gelap:kaca;
                if(kotaBebas){
                  if(m< -1.235||m>.91)mat=c;
                  else if(m< -1.175||m>.862)mat=gelap;
                }else if(m< -1.05&&j>=4||m< -1.185&&j>=3||m< -1.22||m>.9&&j>=4)mat=c;
              }
              face(lama[j-1],lama[j],row[j],row[j-1],mat);
            }
          }
          lama=row;
        }
      }
    }
    // Jalur optik melengkung di balik lensa G82. Gunakan kurva yang sama
    // untuk lampu posisi dan rem agar kedua lapisan tetap sejajar.
    function seratM4(s,rem){
      function jalur(points,r,c,offset=0){
        const titik=([x,y,z])=>[x-(rem?.013:0),y+offset,s*z];
        for(let i=1;i<points.length;i++)tube(titik(points[i-1]),titik(points[i]),r,c,r,6);
      }
      jalur(g82.pita,rem?.016:.009,rem?0xff1c17:0xff4731);
      for(let i=0;i<3;i++){
        const garis=g82.laser.map(([x,y,z])=>[x,y+i*.014,z+i*.032*(.74-z)/.445]);
        jalur(garis,rem?.006:.004,rem?0xff1c17:0xff2d21);
      }
    }
    function bodi(c,detail){
      if(detail)kulitG82(c);
      else{
        // Penampang melintang dari bumper belakang ke hidung mobil.
        const bentuk=[[-2.11,.786,.72],[-1.88,.875,.81],[-1.35,.917,.835],
          [-.77,.872,.81],[.8,.862,.81],[1.35,.914,.825],[1.84,.87,.77],[2.11,.766,.68]];
        const rangka=bentuk.map(([x,w,t])=>[
          [x,.17,-w*.91],[x,.32,-w],[x,t-.135,-w],[x,t-.04,-w*.94],[x,t,-w*.79],
          [x,t,w*.79],[x,t-.04,w*.94],[x,t-.135,w],[x,.32,w],[x,.17,w*.91]
        ]);
        const warnaSisi=[.45,.74,.94,1.08,1.03,1.12,1,.85,.51];
        for(let i=1;i<rangka.length;i++){
          const a=rangka[i-1],b=rangka[i];
          const poros=i===2||i===3?-1.35:i===5||i===6?1.35:null;
          for(let j=0;j<9;j++){
            if(poros!==null&&(j<2||j>6))continue;
            face(a[j],a[j+1],b[j+1],b[j],c,warnaSisi[j]);
          }
          if(poros===null)continue;
          // Iris sisi bodi sesuai busur ban. Ruang gelap di belakang ban ikut
          // berputar bersama bodi, roda depan tetap punya sumbu kemudi sendiri.
          for(const s of [-1,1]){
            const ujung=s<0?0:9,atas=s<0?2:7;
            const sisi=(x,y)=>{
              const t=(x-a[0][0])/(b[0][0]-a[0][0]);
              const atap=plus(mul(a[atas],1-t),mul(b[atas],t));
              const luar=[x,y,atap[2]];
              return {atap,luar,dalam:[x,y,s*.58]};
            };
            const arah=a[0][0]===poros?1:-1;
            const tepi=arah>0?b:a;
            const bawah=sisi(poros+arah*.372,.17);
            const titik=j=>sisi(poros+arah*.372*cos(j*PI/16),.32+.362*sin(j*PI/16));
            const awal=titik(0);
            face(tepi[ujung],tepi[ujung-s],awal.luar,bawah.luar,c,.53);
            face(tepi[ujung-s],tepi[atas],awal.atap,awal.luar,c,.8);
            const pusat=[poros,.17,s*.58];
            let lama=bawah;
            for(let j=0;j<=8;j++){
              const baru=titik(j);
              if(j>0)face(lama.luar,lama.atap,baru.atap,baru.luar,c,.81);
              face(lama.luar,baru.luar,baru.dalam,lama.dalam,gelap);
              face(pusat,lama.dalam,baru.dalam,null,gelap);
              lama=baru;
            }
          }
        }
        for(const ujung of [rangka[0],rangka.at(-1)]){
          for(let j=0;j<4;j++)face(ujung[j],ujung[j+1],ujung[8-j],ujung[9-j],c,.75);
        }
        box(0,.168,0,4.22,.066,1.12,gelap);
        box(0,.168,0,1.95,.066,1.68,gelap);
        for(const s of [-1,1])box(s*1.92,.168,0,.38,.066,1.52,gelap);
        box(-.21,1.34,0,1.54,.075,1.36,c);
        face([1.38,.81,-.81],[1.38,.81,.81],[.56,1.32,.68],[.56,1.32,-.68],kaca,1.6);
        face([-1.67,.81,-.81],[-1.67,.81,.81],[-.98,1.32,.68],[-.98,1.32,-.68],kaca);
        for(const s of [-1,1]){
          const p=[1.38,.81,.81*s],q=[.56,1.32,.68*s],u=[-.98,1.32,.68*s],v=[-1.67,.81,.81*s];
          face(p,q,u,v,kaca,s===1?1.35:1.14);
          for(const [i,j] of [[p,q],[u,v]])tube(i,j,.045,c,.045,4);
        }
      }
      if(detail)box(0,.155,0,4.22,.042,1.36,gelap);
      for(const s of [-1,1]){
        if(detail){
          const bandes=[[.203,.665,.615],[.402,.67,.579],[.626,.684,.512],[.735,.672,.526],[.779,.645,.59]];
          for(let j=1;j<bandes.length;j++){
            const [a,b,d]=bandes[j-1],[u,v,w]=bandes[j];
            face([-2.16,b,a*s],[-2.16,d,a*s],[-2.16,w,u*s],[-2.16,v,u*s],0x35151d);
            if(!kotaBebas)tube([-2.168,b-.016,a*s],[-2.168,v-.016,u*s],.012,0xff4731,.012,5);
            if(!kotaBebas)tube([-2.168,d+.014,a*s],[-2.168,w+.014,u*s],.008,0xd82b26,.009,5);
          }
          const sisiLampu=[[-2.16,.735,.672,.526],[-2.103,.806,.67,.531],
            [-1.975,.863,.666,.575],[-1.834,.89,.65,.634]];
          if(kotaBebas)sisiLampu.splice(1,3,[-2.104,.826,.676,.534],
            [-2.04,.859,.674,.552],[-1.976,.884,.671,.574],[-1.834,.904,.662,.633]);
          for(let j=1;j<sisiLampu.length;j++){
            const [x,z,a,b]=sisiLampu[j-1],[u,v,h,k]=sisiLampu[j];
            face([x,a,z*s],[x,b,z*s],[u,k,v*s],[u,h,v*s],kotaBebas?0x36111b:0x59202b);
            if(kotaBebas)tube([x,b,(z+.003)*s],[u,k,(v+.003)*s],.005,0xa21a16,.004,5);
            if(!kotaBebas)tube([x,a-.012,z*s],[u,h-.012,v*s],.011,0xff4731,.009,5);
          }
          face([-2.142,.184,.29*s],[-2.142,.347,.332*s],[-2.142,.385,.7*s],[-2.142,.197,.764*s],0x151c24);
        }else{
        box(-2.124,.59,.509*s,.055,.164,.495,0x43191f);
        box(-2.158,.634,.51*s,.021,.043,.447,0xa21a16);
        box(-2.158,.551,.636*s,.021,.034,.195,0xa21a16);
        box(-2.16,.585,.723*s,.021,.093,.032,0xa21a16);
        }
        if(!detail)box(2.105,.59,.568*s,.065,.145,.52,0xffffcf);
        if(detail){
          oval(.704,.892,.934*s,.102,.066,.151,gelap,10);
          oval(.71,.913,.936*s,.099,.051,.148,0x141a21,10);
          tube([.699,.951,.92*s],[.717,1.004,.811*s],.022,0x141a21,.006,6);
          // Panel pintu menyentuh sisi bodi yang meruncing.
          if(!kotaBebas)for(const u of [-.65,.77]){
            const v=u<0?.873:.864;
            tube([u,.332,s*v],[u,.69,s*v],.007,0x16242a,.006,4);
            tube([u,.69,s*v],[u,.775,s*(v-.052)],.007,0x16242a,.006,4);
          }
          box(-.49,.671,.874*s,.172,.031,.024,gelap);
          box(-.486,.678,.888*s,.141,.012,.018,0xb7bcc4);
          box(0,.219,.852*s,1.87,.073,.078,gelap);
          box(0,.241,.897*s,1.862,.015,.019,0x75787b);
          tube([.68,.818,s*.81],[.72,.887,s*.919],.028,gelap,.03,5);
          oval(.62,.888,.94*s,.024,.042,.119,0x8299ad,8);
          box(.752,.884,1.061*s,.051,.012,.018,0xffae43);
          // Ventilasi vertikal di belakang roda depan dan garis bahu pintu.
          face([.81,.69,.88*s],[.91,.68,.894*s],[.836,.43,.884*s],[.792,.48,.874*s],gelap);
          tube([.818,.64,.889*s],[.86,.64,.894*s],.008,0x9da9b2,.006,5);
          if(!kotaBebas)tube([.736,.623,.871*s],[-.685,.661,.884*s],.005,c,.012,5);
          box(-2.127,.31,.58*s,.043,.055,.314,0x5f2425);
          if(kotaBebas)seratM4(s,false);
          else for(let i=0;i<3;i++){
            const y=.607-.017*i;
            tube([-2.168,y,.356*s],[-2.168,y-.018,.61*s],.005,0xff6849,.007,5);
            tube([-2.168,y-.018,.61*s],[-2.17,y+.024,.73*s],.007,0xff6849,.005,5);
          }
          for(const v of [.394,.515]){
            if(kotaBebas){
              // Bibir baja mengilap, dinding dalam berjelaga dan ujung cekung.
              const tepi=(j,x,r)=>[x,.227+r*cos(j*tau/20),v*s+r*sin(j*tau/20)];
              for(let j=0;j<20;j++){
                const a=k=>tepi(k,-2.20,.056),b=k=>tepi(k,-2.201,.046);
                const d=k=>tepi(k,-2.166,.042);
                const terang=.77+.23*cos(tau*j/20);
                face(a(j),a(j+1),b(j+1),b(j),0xe4ebf0,terang);
                face(b(j),b(j+1),d(j+1),d(j),0x3e444b,1.3-terang);
                face(a(j+1),a(j),tepi(j,-2.09,.055),tepi(j+1,-2.09,.055),0x697681,terang);
                face(d(j),d(j+1),[-2.166,.227,v*s],null,0x060709);
              }
              continue;
            }
            tube([-2.08,.227,v*s],[-2.195,.227,v*s],.056,0x9faeb6,.055,16);
            tube([-2.196,.227,v*s],[-2.2,.227,v*s],.044,0x080b0f,.045,16);
          }
          // Sambungkan rumah lampu ke sisi bodi yang meruncing.
          const atasLampu=[ [2.134,.577,.351*s],[2.14,.631,.47*s],[2.14,.655,.66*s],[2.118,.663,.785*s],[1.9,.66,.873*s] ];
          const bawahLampu=[ [2.134,.559,.351*s],[2.14,.52,.45*s],[2.14,.523,.67*s],[2.118,.548,.78*s],[1.9,.648,.873*s] ];
          for(let j=1;j<atasLampu.length;j++){
            const a=atasLampu[j-1],b=atasLampu[j],p=bawahLampu[j-1],q=bawahLampu[j];
            face(a,b,q,p,0x101a26);
            const belakang=t=>[t[0]-.04,t[1],t[2]*.94];
            face(a,belakang(a),belakang(b),b,0x34424d);
            face(p,q,belakang(q),belakang(p),0x252d36);
            tube(a,b,.009,0xc1cbd4,.009,5);
            tube(p,q,.006,gelap,.006,5);
          }
          tube([1.92,.628,s*.861],[2.118,.61,s*.768],.009,0xffb33e,.012,6);
          for(const v of (kotaBebas?[.461,.626]:[.49,.655])){
            tube([2.133,.579,s*v],[2.15,.579,s*v],.046,0x273443,.041,16);
            tube([2.15,.579,s*v],[2.155,.579,s*v],.039,0x152438,.035,16);
            tube([2.155,.579,s*v],[2.165,.579,s*v],.026,0x52647c,.021,16);
            tube([2.165,.579,s*v],[2.169,.579,s*v],.014,kotaBebas?0x91a8c0:0xffffcf,.011,12);
          }
          if(kotaBebas)for(const d of [0,.165]){
            const titik=([x,y,z])=>[x,y+.075*d,s*(z+d)];
            const led=g82.panah;
            for(let j=1;j<led.length;j++)
              tube(titik(led[j-1]),titik(led[j]),.012,0xfffce9,j===led.length-1?.005:.012,6);
            tube([2.166,.611,s*(.438+d)],[2.168,.617,s*(.497+d)],.005,0x749cde,.005,5);
          }else for(const v of [.541,.708]){
            tube([2.174,.635,s*(v+.023)],[2.175,.545,s*v],.01,0xf5fbff,.013,5);
            tube([2.175,.545,s*v],[2.172,.552,s*(v-.056)],.013,0xf5fbff,.006,5);
          }
          const mulut=[[.271,.212],[.384,.406],[.64,.435],[.738,.253],[.684,.212]];
          const titik=([z,y])=>[2.151,y,s*z];
          for(let i=1;i<mulut.length-1;i++)
            face(titik(mulut[0]),titik(mulut[i]),titik(mulut[i+1]),null,0x10151c);
          tube(titik(mulut[1]),titik(mulut[0]),.013,c,.014,5);
          tube(titik(mulut[2]),titik(mulut[3]),.012,c,.019,5);
          face([2.15,.438,.65*s],[2.15,.251,.753*s],[2.132,.297,.803*s],[2.13,.485,.753*s],c,.94);
          face([2.14,.481,.752*s],[2.146,.286,.81*s],[2.144,.204,.802*s],[2.13,.44,.786*s],gelap);
          if(kotaBebas){
            // Referensi silang dari ujung lampu ke bibir bawah bumper.
            const sudut=[[2.122,.784,.548,.807],[2.065,.826,.571,.834],
              [1.988,.864,.609,.865],[1.9,.882,.647,.881],[1.775,.89,.656,.884]];
            let lalu;
            for(const [x,z,h,w] of sudut){
              const r=[[x,h,s*z],[x,.485,s*(w-.012)],[x-.012,.38,s*(w-.02)],
                [x,.231,s*w],[x,.184,s*(w+.006)]];
              if(lalu)for(let j=1;j<r.length;j++)
                face(lalu[j-1],lalu[j],r[j],r[j-1],j===4?gelap:c);
              lalu=r;
            }
          }
          tube([2.175,.218,.28*s],[2.171,.424,.401*s],.011,c,.006,4);
          tube([2.154,.215,.272*s],[2.149,.215,.712*s],.012,c,.016,5);
          tube([-.9,.284,.887*s],[.87,.262,.878*s],.012,c,.006,5);
        } else {
          for(const x of [-1.35,1.35])tube([x,.33,.75*s],[x,.33,.91*s],.33,gelap,.33,8);
        }
      }
      box(-2.111,.38,0,.041,.134,.52,gelap);
      if(!detail||!kotaBebas)box(2.105,.36,0,.06,.21,1.03,gelap);
      if(detail){
        for(const s of [-1,1]){
          // Dua kisi tinggi terpisah dengan bahu membulat dan dasar meruncing.
          const kontur=kotaBebas?[[.014,.224],[.014,.584],[.029,.614],[.084,.647],
            [.248,.647],[.291,.618],[.329,.532],[.342,.423],[.325,.335],
            [.273,.221],[.236,.188],[.061,.188]]:[[.022,.24],[.021,.568],[.042,.62],[.074,.635],[.282,.635],
            [.313,.612],[.355,.482],[.348,.389],[.268,.232],[.236,.207],[.051,.207]];
          const kisi=([u,v])=>[2.173,v,s*u];
          for(let i=0;i<kontur.length;i++){
            const a=kisi(kontur[i]),b=kisi(kontur[(i+1)%kontur.length]);
            face(a,b,[2.17,.402,.16*s],null,0x080c10);
            tube(a,b,.011,kotaBebas?0x182026:0x323c42,.011,6);
            face(a,b,[2.108,b[1],b[2]],[2.108,a[1],a[2]],c,.81);
          }
          for(let i=0;i<10;i++){
            const y=.24+i*.04;
            const lebar=kotaBebas ? .306-.071*((y-.44)/.215)**2 : .311-.084*Math.pow((y-.458)/.235,2);
            box(2.18,y,s*((kotaBebas?.028:.037)+lebar/2),.013,.011,lebar,0x30373c);
          }
        }
        tube([2.12,.673,0],[2.156,.673,0],.039,0xafbac3,.037,16);
        tube([2.156,.673,0],[2.159,.673,0],.033,gelap,.033,16);
        papan([2.161,.673,0],X,.052,.014,6);
        bundar((u,v)=>[2.163,.673+.024*v,.024*u]);
        box(2.105,.182,0,.167,.035,1.61,gelap);
        // Aksen tiga warna pada kisi.
        for(const [k,warnaLis] of [0x63ccef,0x29419c,0xe13439].entries()){
          const z=.17+.012*k;
          face([2.192,.571,z],[2.192,.571,z+.011],[2.192,.596,z+.023],[2.192,.596,z+.012],warnaLis);
        }
        box(2.196,.401,0,.019,.12,.49,gelap);
        papan([2.209,.401,0],X,.45,.105,9);
        // Becquet kecil mengikuti tepi bagasi, dengan bibir karbon.
        for(let i=-8;i<8;i++){
          const ujung=(j,t)=>[-2.118+.08*(j/8)**4+t*.092,.797-.036*(j/8)**2-.014*t,j*.086];
          face(ujung(i,0),ujung(i,1),ujung(i+1,1),ujung(i+1,0),0x1d2731);
          tube(ujung(i,0),ujung(i+1,0),.011,0x202733,.011,5);
        }
        box(-2.12,.267,0,.075,.065,1.5,gelap);
        for(const s of [-1,1]){
          face([-2.147,.298,.71*s],[-2.147,.298,0],[-2.153,.169,0],[-2.153,.169,.695*s],0x1d242d);
          tube([-2.17,.32,.617*s],[-2.17,.351,.681*s],.012,0xc53727,.009,5);
        }
        // Sirip diffuser di antara empat ujung knalpot dan lampu rem pada kaca.
        for(const z of [-.39,-.19,0,.19,.39])
          box(-2.082,.205,z,.24,.102,.02,0x252c35);
        box(-1.252,1.15,0,.023,.034,.55,gelap);
        box(-1.268,1.15,0,.012,.014,.54,0x822327);

        if(kotaBebas){
          box(-2.14,.493,0,.023,.131,.446,0x111920);
          box(-2.154,.562,0,.032,.016,.452,0x27363b);
          for(const s of [-1,1]){
            box(-2.168,.552,.133*s,.012,.008,.059,0xfffce9);
            tube([-2.13,.432,.234*s],[-2.123,.363,.33*s],.005,0x203035,.003,4);
            box(-2.161,.351,.637*s,.017,.021,.188,0xc23425);
          }
        }else box(-2.14,.493,0,.015,.109,.423,putih);
        papan([-2.154,.493,0],mul(X,-1),.39,.095,9);
        for(let i=-2;i<=2;i++)box(-2.115,.175,.165*i,.11,.109,.033,gelap);
        tube([-2.115,.655,0],[-2.141,.655,0],.041,0xabb1b8,.039,16);
        tube([-2.142,.655,0],[-2.148,.655,0],.034,0x121d28,.034,16);
        bundar((u,v)=>[-2.15,.655+.025*v,-.025*u]);
        for(const s of [-1,1]){
          tube([-2.105,.17,.76*s],[-2.109,.45,.74*s],.017,gelap,.006,5);
          tube([-2.105,.45,.74*s],[-2.117,.47,.682*s],.006,gelap,.002,4);
        }
        for(const s of [-1,1]){

        }
      }
      return detail?panelM4(true):upload();
    }

    function stikerAngkot(pusat,normal,lebar,tinggi,baris){
      const samping=mul(cross(normal,Y),lebar);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const p=plus(plus(pusat,mul(samping,u-.5)),mul(Y,tinggi*(.5-v)));
        verts.push(...p,-1,(515+506*u)/512,(1539+128*baris+122*v)/2048);
      }
    }
    function buatAngkot(){
      const hijau=0x1ab79a,kuning=0xffcf41;
      bahan.set(hijau,1);
      box(0,.54,0,4.32,.71,1.84,hijau);
      box(-.27,1.28,0,3.68,.85,1.78,kaca);
      box(-.27,1.76,0,3.8,.13,1.85,putih);
      box(-.27,1.835,0,3.48,.055,1.63,putih);
      box(-2.12,1.28,0,.035,.79,1.72,0x183c4c);
      box(-2.15,1.04,0,.035,.038,1.68,gelap);
      box(-2.15,.926,0,.059,.062,1.72,hijau);
      for(const s of [-1,1]){
        box(-2.13,1.28,.834*s,.065,.86,.085,hijau);
        box(-.22,.58,.932*s,.24,.043,.021,gelap);
        box(1.36,1.21,1.014*s,.146,.235,.105,gelap);
        box(1.36,1.12,.96*s,.045,.046,.16,gelap);
        box(-2.165,.41,.55*s,.046,.085,.169,putih);
      }
      for(const s of [-1,1]){
        for(const x of [-2.075,-1.03,.1,1.53])box(x,1.29,.89*s,.095,.86,.05,hijau);
        box(0,.77,.925*s,4.27,.105,.024,kuning);
        box(-2.17,.62,.72*s,.045,.31,.23,0xa21a16);
        box(2.17,.62,.72*s,.045,.2,.29,0xffffcf);
        for(const x of [-1.34,1.34]){
          tube([x,.33,.74*s],[x,.33,.93*s],.33,gelap,.33,10);
          tube([x,.33,.93*s],[x,.33,.94*s],.18,0x8493a0,.18,10);
        }
      }
      for(const s of [-1,1]){
        box(2.15*s,.29,0,.08,.14,1.82,gelap);
        box(2.17*s,.43,0,.055,.14,.48,kuning);
      }
      stikerAngkot([-2.163,1.46,0],mul(X,-1),1.4,.35,0);
      stikerAngkot([1.59,1.46,0],X,1.4,.35,0);
      for(const s of [-1,1]){
        stikerAngkot([-.046,.434,.936*s],mul(Z,s),1.69,.245,1);
        stikerAngkot([1.04,1.38,.902*s],mul(Z,s),.85,.215,0);
      }
      // Pita reflektif kuning di bawah kaca dan pelindung lampu.
      box(-2.169,.894,0,.032,.036,1.74,kuning);
      for(const s of [-1,1])box(-2.164,.63,.857*s,.063,.34,.027,gelap);
      return upload();
    }
    const angkot=data.motor?buatAngkot():null;
    // Pikap distribusi pasar memakai dimensi dan lintasan kendaraan ringan.
    function buatPikap(cat){
      bahan.set(cat,1);
      box(0,.44,0,4.29,.35,1.78,cat);
      box(.99,.78,0,2.26,.39,1.8,cat);
      box(.78,1.28,0,1.65,.72,1.68,kaca);
      box(.78,1.69,0,1.8,.14,1.8,cat);
      box(1.91,.95,0,.46,.17,1.77,cat);
      box(2.14,.68,0,.05,.37,1.05,gelap);
      for(const y of [.56,.68,.8])box(2.17,y,0,.023,.04,1.04,0x929693);
      box(-1.17,.62,0,1.96,.09,1.71,0x454444);
      box(-2.11,.87,0,.1,.51,1.79,cat);
      box(-2.17,.46,0,.03,.156,.48,0xf2e6c9);
      for(const s of [-1,1]){
        box(2.16*s,.29,0,.12,.13,1.82,gelap);
        box(-2.17,.49,.69*s,.045,.21,.28,0xa21a16);
        box(2.15,.7,.68*s,.05,.19,.29,0xffffcf);
        box(.01,1.27,.84*s,.15,.77,.085,cat);
        box(1.57,1.28,.83*s,.09,.74,.093,cat);
        box(1.51,1.16,.98*s,.18,.205,.12,gelap);
        box(.27,.88,.91*s,.23,.053,.035,gelap);
        box(-1.16,.87,.85*s,1.93,.49,.075,cat);
        for(const y of [.78,.97,1.12])box(-1.15,y,.9*s,2.01,.039,.036,0x52606a);
        for(const u of [-1.34,1.34]){
          tube([u,.33,.72*s],[u,.33,.93*s],.33,gelap,.33,14);
          tube([u,.33,.93*s],[u,.33,.95*s],.19,0x93989b,.19,12);
          tube([u,.33,.95*s],[u,.33,.97*s],.096,0x35373c,.096,6);
        }
        for(const x of [-1.57,-.69]){
          const y=x< -1?.97:1.13;
          box(x,y,.39*s,.76,2*(y-.67),.69,0x96623a);
          for(const h of [-.17,0,.17]){
            box(x,2*y-.84+h,.745*s,.81,.1,.045,0xd29a5f);
            box(x-.395,2*y-.84+h,.39*s,.04,.1,.72,0xbe8554);
          }
          for(const j of [-1,1])oval(x+.18*j,2*y-.64,.39*s,.17,.155,.18,
            x< -1?0x83923e:0xd68d28,6);
        }
      }
      return upload();
    }
    const pikap=kotaBebas?[buatPikap(0xe5d7bb),buatPikap(0x375565)]:null;
    function lampuPikap(){
      for(const s of [-1,1])box(-2.2,.49,.69*s,.021,.15,.24,0xff1c17);
      return upload();
    }
    const remPikap=kotaBebas?lampuPikap():null;
    let jendelaAngkot=null;
    function buatJendelaAngkot(){
      const lis=0x242f33,hijau=0x19917c;
      // Dua ambang, karet kaca geser dan tiang di sisi trotoar.
      for(const y of [.86,1.72]){
        box(-.26,y,-.89,3.79,.14,.085,hijau);
        box(-.26,y<1?.946:1.636,-.87,3.79,.04,.063,lis);
        box(-.26,y<1?.898:1.683,-.83,3.79,.018,.032,0xb2bbb7);
      }
      for(const u of [-2.075,-1.03,.1,1.53]){
        box(u,1.29,-.89,.11,.82,.074,lis);
        box(u,1.29,-.846,.072,.78,.037,hijau);
        box(u-.028,1.29,-.823,.009,.78,.012,0x61bc98);
      }
      box(-.26,.45,-.88,3.8,.85,.12,0x264447);
      box(-.26,.11,-.04,3.8,.12,1.76,0x333638);
      for(const u of [-2.14,1.59]){
        box(u,1.04,-.05,.1,1.5,1.74,0x244146);
        box(u,1.33,-.23,.12,.61,1.05,0x172f39);
        box(u,.69,-.32,.16,.6,1.16,0x86452c);
        box(u,1.01,-.32,.17,.045,1.16,0xc58b54);
      }
      box(-.26,1.78,0,3.8,.07,1.84,0xc4b7a5);
      for(const u of [-1.64,-.47,.74])box(u,1.73,0,.045,.04,1.72,0x857a6e);
      box(-.26,.49,-.62,3.7,.17,.52,0x803929);
      box(-.26,.59,-.62,3.7,.04,.51,0xb26b42);
      box(-.465,.96,-.803,.31,.055,.043,lis);
      box(-.465,.98,-.772,.16,.044,.034,0x869a98);
      return upload();
    }
    function buatDetailAngkot(){
      const karet=0x19242b,nikel=0xb8c5cc;
      // Pintu belakang, gagang, lis kaca, wiper dan lampu pelat.
      box(-2.169,.85,0,.022,.038,1.12,0xffcf41);
      box(-2.174,.72,0,.028,.078,.33,karet);
      box(-2.193,.734,0,.016,.026,.27,nikel);
      box(-2.185,.534,0,.051,.041,.51,karet);
      box(-2.204,.43,0,.014,.022,.33,0x57441e);
      box(-2.196,.267,0,.018,.034,1.74,nikel);
      box(-2.159,1.674,0,.043,.025,1.64,karet);
      box(-2.184,1.772,0,.033,.063,.43,0x812922);
      tube([-2.181,1.052,.37],[-2.181,1.178,-.12],.018,karet,.014,5);
      tube([-2.183,1.15,-.52],[-2.183,1.2,.16],.015,karet,.015,5);
      for(const s of [-1,1]){
        box(-2.164,.629,s*.555,.016,.51,.016,karet);
        box(-2.196,.622,s*.72,.014,.017,.215,0x782528);
        box(-2.195,.737,s*.72,.012,.08,.205,0xa45b22);
        box(-2.195,.517,s*.72,.012,.051,.204,0xfff1d4);
        box(-.244,1.665,s*.931,3.77,.026,.026,nikel);
        box(-.244,1.016,s*.909,3.74,.039,.032,karet);
        for(const x of [-1.04,.104,1.534])box(x,.572,s*.937,.016,.59,.012,karet);
        for(const x of [-1.34,1.34]){
          tube([x,.33,s*.942],[x,.33,s*.951],.127,karet,.127,10);
          tube([x,.33,s*.953],[x,.33,s*.974],.081,nikel,.062,8);
          box(x-.355,.188,s*.82,.042,.214,.226,karet);
        }
      }
      return upload();
    }
    let detailAngkot;
    box(-2.205,.737,-.72,.025,.087,.202,0xffb33e);
    box(2.205,.735,-.72,.025,.077,.208,0xffb33e);
    box(1.38,.819,-.943,.147,.062,.026,0xffb33e);
    const seinAngkot=upload();
    let pelican;
    function buatPenyeberangan(){
      const gelap=0x1b2432,besi=0x546371;
      box(.18,.023,0,.36,.018,11.22,putih);
      for(let i=-5;i<=5;i++)box(3.55,.023,i,3.5,.018,.57,putih);
      for(const s of [-1,1]){
        const z=6.62*s;
        tube([8,.1,z],[8,5.83,z],.112,besi,.083,10);
        tube([8,.1,z],[8,.85,z],.19,gelap,.17,8);
        for(let i=0;i<3;i++)tube([8,.98+i*.38,z],[8,1.16+i*.38,z],.122,0xffb33e,.122,8);
        tube([8,5.74,z],[8,5.74,s*2.55],.089,besi,.065,8);
        tube([8,4.92,z],[8,5.74,s*4.91],.053,besi,.053,6);
        box(8,4.91,s*2.65,.33,1.62,.66,gelap);
        for(const y of [4.44,4.91,5.38]){
          tube([7.84,y,s*2.65],[7.78,y,s*2.65],.207,0x353e49,.205,16);
          box(7.7,y+.21,s*2.65,.34,.035,.45,gelap);
        }
      }
      const rangka=upload();
      function lensa(y,warna){
        for(const s of [-1,1])
          tube([7.765,y,s*2.65],[7.726,y,s*2.65],.178,warna,.157,16);
        return upload();
      }
      return {rangka,merah:lensa(5.38,0xff1c17),hijau:lensa(4.44,0x51ffe2)};
    }
    const catKupe=canvas.dataset.cat?parseInt(canvas.dataset.cat.slice(1),16):0xff762e;
    bahan.set(catKupe,1);
    // Geometri Blender memakai sistem koordinat jalan dan tidak melalui panelM4 lagi.
    function muatKupe(aset){
      if(!aset||normalPanel<0)return null;
      const buffer=[];
      function simpan(target,data){
        const b=gl.createBuffer();
        if(!b)throw Error("Buffer kupe tidak tersedia");
        buffer.push(b);
        gl.bindBuffer(target,b);
        gl.bufferData(target,data,gl.STATIC_DRAW);
        return b;
      }
      function baca(teks){
        const raw=atob(teks),u=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i);
        return new DataView(u.buffer);
      }
      function bagian([simpul,segitiga],warna,rem=false){
        const src=baca(simpul),n=src.byteLength/10;
        if(!n||n>65535||!Number.isInteger(n))throw Error("Jumlah simpul kupe");
        const titik=new Float32Array(n*6),normal=new Float32Array(n*3);
        for(let i=0;i<n;i++){
          const j=i*10;
          for(let k=0;k<3;k++){
            titik[i*6+k]=src.getInt16(j+k*2,true)*.0001;
            normal[i*3+k]=src.getInt8(j+6+k)/127;
          }
          const c=warna[src.getUint8(j+9)];
          if(!c)throw Error("Bahan kupe belum tersedia");
          titik.set(rem?[1.95,4.14,.085]:c,6*i+3);
        }
        const idx=baca(segitiga);
        if(!idx.byteLength||idx.byteLength%6)throw Error("Segitiga kupe");
        const order=new Uint16Array(idx.byteLength/2);
        for(let i=0;i<order.length;i++){
          const id=idx.getUint16(i*2,true);
          if(id>=n)throw Error("Indeks kupe");
          order[i]=id;
        }
        return {buffer:simpan(gl.ARRAY_BUFFER,titik),normal:simpan(gl.ARRAY_BUFFER,normal),
          indeks:simpan(gl.ELEMENT_ARRAY_BUFFER,order),count:order.length};
      }
      try{
        const warna=aset.warna.map(c=>shade(c===0x0d603d?catKupe:c));
        const pelek=warna.map(([r,g,b])=>[r,86+g%2,b]);
        const model={bodi:bagian(aset.bodi,warna),roda:bagian(aset.roda,pelek),
          kaliper:bagian(aset.kaliper,warna),lampu:bagian(aset.lampu,warna),
          rem:bagian(aset.lampu,warna,true)};
        model.jauh=aset.jauh?bagian(aset.jauh,warna):model.bodi;
        if(aset.lensa)model.lensa=bagian(aset.lensa,warna.map(()=>[0,84,0]));
        return model;
      }catch(e){
        for(const b of buffer)gl.deleteBuffer(b);
        console.warn("Cadangan kupe aktif",e);
        return null;
      }
    }
    const studio=kotaBebas&&muatKupe(globalThis.KUPE_JELAJAH);
    if(kotaBebas)canvas.dataset.model=studio?"g82":"prosedural";
    const utama=studio?studio.bodi:bodi(catKupe,true),lain=[0x3f95ed,0x31b7ac,0x92b2cf].map(c=>bodi(c,false));
    const sumbuKupe=studio?[-1.32,1.537]:[-asM4,asM4];
    const jarakRoda=u=>studio?(u>0?.8085:.8025):.795;
    const tinggiRoda=studio?.351:.34;
    function lampuBuritan(rem,p,arah){
      if(studio)draw(rem?studio.rem:studio.lampu,p,arah);
      else if(rem)draw(remKupe,p,arah);
    }
    // Hanya terlihat dari dekat. Jangan menambah segitiga pada lap biasa.
    function aksesoriKupe(){
      const karet=0x121a22,nikel=0x9eaab6;

      for(const s of [-1,1]){
        // Lis kaca, sambungan kap dan saluran udara di dekat pilar depan.

        if(!kotaBebas)tube([1.84,.778,.52*s],[2.11,.685,.481*s],.005,0x19242b,.005,5);
        if(!kotaBebas)for(let j=0;j<6;j++){
          const u=1.407+.021*j;
          tube([u,.827-(u-1.35)*.043,.284*s],[u,.827-(u-1.35)*.043,.357*s],.005,karet,.005,5);
        }
        // Cincin lensa proyektor, reflektor samping dan kisi masuk udara.
        if(!kotaBebas)for(const v of [.49,.655])for(let j=0;j<16;j++){
          const rim=a=>[2.156,.579+.032*cos(a),s*(v+.032*sin(a))];
          tube(rim(j*tau/16),rim((j+1)*tau/16),.004,nikel,.004,4);
        }
        if(kotaBebas){
          // Kisi sarang lebah dengan pita tipis untuk setiap rusuk.
          for(let j=0;j<5;j++)for(let i=0;i<8;i++){
            const y=.249+j*.033,z=.369+.038*i+.019*(j%2);
            if(z<.355+(y-.25)*.36||z>.689-(y-.25)*.43)continue;
            const p=(k,r)=>[2.16,y+r*cos(k*tau/6),s*(z+r*sin(k*tau/6))];
            for(let k=0;k<6;k++)face(p(k,.022),p(k+1,.022),p(k+1,.019),p(k,.019),0x394148);
          }
        }else for(let j=0;j<2;j++){
          tube([2.163,.245,(.436+j*.122)*s],[2.162,.395,(.498+j*.105)*s],.004,0x303944,.004,4);

        }
        // Perimeter lampu belakang dan reflektor di atas knalpot.


        box(-2.153,.342,.595*s,.012,.018,.216,0xbd3820);
      }
      return panelM4();
    }
    let aksesori=null;
    const roda=(r,w,c)=>tube([0,0,-w],[0,0,w],r,c,r,16);
    roda(.331,.11,gelap);roda(.23,.114,0x818993);roda(.196,.12,gelap);
    roda(.14,.122,0x555b61);roda(.056,.133,0xa3a6aa);
    for(const s of [-1,1])for(let j=0;j<20;j++){
      const u=j*tau/20,v=(j+1)*tau/20;
      face([.313*cos(u),.313*sin(u),s*.11],[.313*cos(v),.313*sin(v),s*.11],
           [.253*cos(v),.253*sin(v),s*.114],[.253*cos(u),.253*sin(u),s*.114],0x20252b);
    }
    for(const s of [-1,1]) for(let i=0;i<5;i++){
      const u=tau*i/5;
      for(const j of [-1,1])tube([.038*cos(u),.038*sin(u),.129*s],
        [.209*cos(u+j*.18),.209*sin(u+j*.18),.125*s],.017,0xd5d9df,.012,4);
    }
    const banRingan=upload();
    // Profil radial ban dan pelek. Sumbu Z lokal sejajar poros roda.
    const radiusBan=.331;
    function gelang(r1,z1,r2,z2,warna){
      for(let j=0;j<32;j++){
        const a=tau*j/32,b=tau*(j+1)/32;
        face([r1*cos(a),r1*sin(a),z1],[r1*cos(b),r1*sin(b),z1],
          [r2*cos(b),r2*sin(b),z2],[r2*cos(a),r2*sin(a),z2],warna);
      }
    }
    gelang(radiusBan,-.081,radiusBan,.081,0x15191e);
    for(const s of [-1,1]){
      const profil=[
        [radiusBan,.081],[.324,.099,0x1c2026],[.308,.111,0x2c3036],
        [.293,.114,0x21252a],[.251,.114,0x191c21],[.235,.109,0x26292d],
        [.231,.117,0x59606b],[.222,.119,0x707b88],[.216,.105,0x777f8a],
        [.208,.081,0x303541],[.176,.081,0x12161c],[.17,.085,0x91979a],
        [.075,.085,0x666c72],[.052,.098,0x383e49],[.052,.124,0x737a82],
        [.043,.129,0xbcc3ce],[.024,.129,0x414957],[.021,.132,0xe2e7ea]
      ];
      for(let j=1;j<profil.length;j++){
        const [r,z,c]=profil[j],[r0,z0]=profil[j-1];
        gelang(r0,s*z0,r,s*z,c);
      }
      const jumlahPalang=kotaBebas?10:8;
      for(let j=0;j<jumlahPalang;j++){
        const a=tau*j/jumlahPalang;
        const p=(r,b,z)=>[r*cos(a+b),r*sin(a+b),s*z];
        if(kotaBebas){
          // Palang berpasangan. Chamfer terang di atas sisi grafit yang cekung.
          for(const t of [-1,1]){
            const jalur=[[.044,.087,.083,.125],[.098,.122,.079,.116],
              [.163,.147,.047,.119],[.218,.226,.044,.121]];
            let lalu;
            for(const [r,b,w,z] of jalur){
              const kini=[p(r,t*(b-w),z-.014),p(r,t*(b-w),z),
                p(r,t*(b-.23*w),z+.003),p(r,t*(b+w),z-.002),p(r,t*(b+w),z-.021)];
              if(lalu)for(let k=0;k<4;k++)
                face(lalu[k],kini[k],kini[k+1],lalu[k+1],
                  [0x15191e,0xb3bac2,0x414954,0x212730][k]);
              lalu=kini;
            }
          }
          // Perforasi cakram mengikuti putaran roda, terpisah dari kaliper.
          for(let k=0;k<5;k++){
            const r=.099+.014*k,b=.21+k*.071;
            face(p(r-.006,b,.087),p(r,b-.04,.087),p(r+.006,b,.087),p(r,b+.04,.087),0x1b2128);
          }
          continue;
        }
        const l=p(.047,-.22,.125),r=p(.047,.22,.125);
        const u=p(.137,-.086,.12),v=p(.137,.086,.12);
        const tengah=p(.135,0,.127),pangkal=p(.047,0,.131);
        face(l,u,tengah,pangkal,0x69727b);
        face(pangkal,tengah,v,r,0x272f39);
        // Palang Y dengan tepi bubut dan sisi dalam grafit.
        for(const t of [-1,1]){
          const akar=t<0?u:v;
          const ujung=p(.222,.237*t,.117),tepi=p(.222,.157*t,.114);
          const garis=p(.219,.21*t,.123);
          face(akar,ujung,garis,tengah,0xabb4bb);
          face(tengah,garis,tepi,p(.16,.064*t,.12),0x3b424d);
          face(akar,ujung,p(.219,.237*t,.093),p(.137,.086*t,.099),0x171c22);
        }
        // Tumpal dua nada mengikuti bidang miring palang, termasuk di Studio.
        const sisip=(t,w)=>pangkal.map((x,i)=>
          (x*(1-t)+t*tengah[i])*(1-w)+(l[i]*(1-t)+u[i]*t)*w+(i===2?s*.0008:0));
        for(const t of [.16,.46]){
          const ujung=sisip(t+.27,.5),kaki=sisip(t,.5);
          face(sisip(t,.14),kaki,ujung,sisip(t+.1,.27),0x995125);
          face(kaki,sisip(t,.86),sisip(t+.1,.73),ujung,0xffbf5e);
        }
        face(l,u,p(.137,-.086,.096),p(.047,-.22,.1),0x535c67);
        face(r,v,p(.137,.086,.096),p(.047,.22,.1),0x404856);
        for(let k=0;k<3;k++){
          const t=.28+k*.17;
          face(p(.141,t,.086),p(.149,t+.028,.086),p(.141,t+.056,.086),p(.133,t+.028,.086),0x20252b);
        }
      }
      if(kotaBebas){
        gelang(.219,s*.12,.223,s*.121,0xa2a9b2);
        gelang(.252,s*.115,.256,s*.115,0x30343a);
        gelang(.293,s*.115,.297,s*.115,0x393c42);
      }
      for(let i=0;i<5;i++){
        const a=tau*i/5;
        const baut=z=>[.034*cos(a),.034*sin(a),s*z];
        if(kotaBebas)tube(baut(.129),baut(.132),.01,0x151b24,.009,8);
        tube(baut(.129),baut(.134),.007,0xe6ebef,.006,6);
      }
    }
    roda(.021,.132,0x262c34);
    for(const s of [-1,1])bundar((u,v)=>[.016*u,.016*v,.133*s]);
    const banMobil=upload();
    // Kaliper mengikuti sudut kemudi, tidak ikut berguling bersama cakram.
    box(-.144,.025,0,.055,.135,.194,0xb92919);
    box(-.141,.042,0,.041,.08,.198,0xff5226);
    if(kotaBebas)for(const s of [-1,1]){
      box(-.144,.021,s*.1,.046,.121,.009,0xd7311d);
      for(const y of [-.022,.064])box(-.144,y,s*.106,.044,.009,.006,0x751c1a);
      for(let j=0;j<3;j++)box(-.144,.01+j*.009,s*.106,.028,.008,.006,
        [0x6ac2f0,0x193586,0xe72532][j]);
    }
    const kaliper=upload();
    // Hanya sisi luar roda kanan depan yang terlihat dari kamera detail.
    // Sumbu Z negatif menghadap pengamat. Kaliper tetap terikat ke poros.
    let detailBan=null;
    function buatDetailBan(){
      const titik=(a,r,z)=>[r*cos(a),r*sin(a),-z];
      const lingkar=(r,z,w,warna)=>{
        for(let i=0;i<96;i++){
          const a=tau*i/96,b=tau*(i+1)/96;
          face(titik(a,r,z),titik(b,r,z),titik(b,r+w,z),titik(a,r+w,z),warna);
        }
      };
      for(const z of [-.058,-.021,.021,.058])gelang(.332,z-.004,.332,z+.004,0x070a0d);
      for(let j=0;j<64;j++){
        const a=tau*j/64;
        for(const s of [-1,1]){
          const jalur=[[.332,.022,0],[.332,.081,.042],[.325,.1,.05],[.308,.112,.055]];
          for(let k=1;k<jalur.length;k++){
            const [r,z,t]=jalur[k-1],[u,v,b]=jalur[k];
            face(titik(a+t,r,s*z),titik(a+b,u,s*v),titik(a+b+.013,u,s*v),titik(a+t+.013,r,s*z),0x090d12);
          }
        }
        face(titik(a,.286,.115),titik(a+.006,.286,.115),
          titik(a+.022,.295,.115),titik(a+.011,.295,.115),0x373b41);
      }
      lingkar(.282,.115,.002,0x373c42);
      lingkar(.247,.114,.002,0x454950);
      lingkar(.223,.12,.003,0xf0f5ff);
      lingkar(.214,.107,.002,0x333d4a);
      lingkar(.077,.087,.094,0x85898e);
      for(let i=0;i<14;i++)lingkar(.082+i*.006,.0875,.001,i%3?0x747b80:0xa6aaac);
      for(let i=0;i<16;i++)for(let j=0;j<3;j++){
        const a=tau*i/16+j*.064,r=.106+.024*j;
        tube(titik(a,r,.088),titik(a,r,.089),.006,0xb0b4bc,.005,8);
        tube(titik(a,r,.089),titik(a,r,.09),.0046,0x15191f,.0046,8);
      }
      // Katup udara berada di celah antarpalang.
      tube(titik(.48,.206,.093),titik(.48,.202,.119),.006,0x1f242c,.005,8);
      tube(titik(.48,.202,.119),titik(.48,.202,.124),.005,0xbac3cc,.005,8);
      lingkar(.022,.133,.002,0xff902e);
      const putar=upload();
      box(-.142,.025,-.1,.038,.099,.004,0xd73822);
      for(const y of [-.012,.061]){
        tube([-.142,y,-.102],[-.142,y,-.105],.006,0x393c44,.006,6);
      }
      for(let i=0;i<3;i++)box(-.142,.014+i*.009,-.103,.021,.003,.002,0xf7dfc8);
      return {putar,tetap:upload()};
    }
    // Kabin setir kanan. Semua komponen memakai sumbu lokal yang sama dengan bodi.
    function buatKabin(){
      const trim=0x364354,kulit=0x17212f,aluminium=0x808d98;
      const pusat=-.31;
      box(1.7,.714,0,.81,.156,1.68,catKupe);
      for(const s of [-1,1]){
        box(1.72,.797,s*.14,.78,.01,.19,putih);
        tube([.96,.82,.81*s],[.19,1.48,.69*s],.058,kulit,.043,8);
        tube([.95,.835,.762*s],[.21,1.47,.66*s],.011,trim,.013,6);
        box(.49,.685,s*.83,1.12,.26,.058,kulit);
        box(.58,.785,s*.931,.11,.106,.19,catKupe);
        box(.515,.79,s*.931,.027,.087,.169,kaca);
      }
      box(.15,1.49,0,.54,.08,1.49,kulit);
      box(.86,.63,0,.57,.32,1.65,kulit);
      // Tutup ruang kaki sampai ke kedua pintu, termasuk saat kamera menoleh.
      box(.12,.194,0,1.76,.08,1.69,0x101821);
      box(.81,.36,0,.15,.42,1.66,0x131c27);
      box(.22,.33,0,1.05,.21,.23,kulit);
      for(const s of [-1,1]){
        box(.06,.475,s*.82,1.77,.56,.095,kulit);
        box(.03,.73,s*.777,1.73,.055,.038,trim);
        box(.03,.698,s*.754,1.73,.007,.009,aluminium);
        box(.06,.55,s*.754,.65,.066,.086,trim);
        box(.31,.642,s*.764,.19,.057,.025,0x0c121a);
        tube([.245,.65,s*.744],[.374,.65,s*.744],.011,aluminium,.011,8);
        tube([.235,.65,s*.753],[.251,.65,s*.744],.012,trim,.011,8);
      }
      box(.82,.786,0,.46,.056,1.61,trim);
      // Bibir atas dasbor berundak dan jalur jahitan di sisi penumpang.
      tube([.594,.791,-.795],[.594,.791,.795],.023,kulit,.023,12);
      for(let i=0;i<42;i++){
        const z=.346+i*.0105;
        tube([.575,.794,z],[.575,.794,z+.006],.0012,0xcca579,.0012,3);
      }
      box(.59,.706,0,.054,.014,1.61,aluminium);
      box(.64,.856,pusat,.19,.20,.5,kulit);
      box(.545,.889,pusat,.032,.126,.478,0x0b131c);
      box(.635,.971,pusat,.236,.024,.526,trim);
      box(.525,.956,pusat,.034,.009,.525,aluminium);
      for(const s of [-1,1]){
        box(.521,.887,pusat+s*.084,.008,.075,.003,aluminium);
        box(.556,.712,s*.535,.009,.004,.49,0x477581);
        box(.028,.687,s*.746,1.69,.004,.006,0x477581);
      }
      for(const dz of [-.139,.139]){
        for(let i=0;i<25;i++){
          const a=(i-12)*.098;
          const pt=r=>[.523,.889+r*cos(a),pusat+dz+r*sin(a)];
          tube(pt(i%4?.042:.032),pt(.049),.002,i>19?0xff4731:0x51ffe2,.002,4);
        }
      }
      // Bingkai layar menghadap pengemudi di kanan.
      for(const s of [-1,1]){
        tube(titikPanel(0,s*.099),titikPanel(1,s*.099),.009,gelap,.009,6);
        tube(titikPanel(s>0?1:0,-.099),titikPanel(s>0?1:0,.099),.009,gelap,.009,6);
      }
      for(const s of [-1,1]){
        const a=titikPanel(0,s*.099),b=titikPanel(1,s*.099);
        face(a,b,[.60,b[1],b[2]],[.60,a[1],a[2]],kulit,s>0?1.12:.66);
        const u=s>0?1:0,p=titikPanel(u,-.099),q=titikPanel(u,.099);
        face(p,q,[.60,q[1],q[2]],[.60,p[1],p[2]],kulit);
      }
      // Konsol tengah dan kontrol ventilasi.
      face([.426,.684,.33],[.535,.684,.01],[.353,.37,.01],[.300,.37,.28],trim);
      face([.426,.684,.33],[.300,.37,.28],[.595,.38,.28],[.595,.684,.33],kulit);
      face([.535,.684,.01],[.353,.37,.01],[.595,.38,.01],[.595,.684,.01],kulit);
      for(let i=0;i<3;i++){
        const z=.258-.096*i,x=.405+.033*i;
        const putar=(d,h=0)=>[x-d+.48*h,.618+.48*d+h,z-.31*d];
        tube(putar(.039),putar(-.022),.037,gelap,.038,22);
        tube(putar(.043),putar(.031),.036,aluminium,.037,22);
        tube(putar(.045),putar(.042),.031,0x17212f,.031,22);
        tube(putar(.047,.014),putar(.047,.026),.0025,i===2?0xff7647:0x51ffe2,.0025,5);
      }
      for(const s of [-1,1]){
        box(.555,.754,s*.68,.048,.087,.148,aluminium);
        box(.525,.754,s*.68,.022,.08,.139,gelap);
        for(let j=0;j<5;j++)box(.508,.727+j*.014,s*.68,.013,.005,.134,trim);
        box(.501,.754,s*.68,.017,.009,.042,aluminium);
      }
      box(.548,.753,.474,.062,.075,.18,gelap);
      for(let j=0;j<5;j++)box(.513,.726+j*.013,.474,.014,.005,.169,trim);
      box(.503,.752,.474,.017,.009,.044,aluminium);
      if(kotaBebas){
        // Dudukan beralas karet di sisi penumpang, di belakang layar GPS.
        tube([.682,.814,.256],[.682,.828,.256],.066,kulit,.059,24);
        for(let i=0;i<24;i++){
          const bibir=a=>[.682+.051*cos(a),.862,.256+.051*sin(a)];
          tube(bibir(i*tau/24),bibir((i+1)*tau/24),.004,aluminium,.004,5);
        }
        for(const s of [-1,1])box(.682,.844,.256+s*.051,.023,.036,.008,trim);
      }
      // Tuas menempel pada kolom tetap saat lingkar setir berputar.
      for(const s of [-1,1]){
        tube([.489,.722,-.31+.07*s],[.479,.695,-.31+.176*s],.009,gelap,.013,8);
        tube([.479,.695,-.31+.177*s],[.479,.694,-.31+.187*s],.014,0x808d98,.014,8);
      }
      return upload();
    }
    function titikPanel(u,h){
      return [.431+.105*u,.785+h,.326-.311*u];
    }
    const kabin=data.motor?buatKabin():null;
    // Bidang kaca miring mengikuti pilar A. Titik air disimpan dalam meter
    // di bidang yang sama dengan poros dan bilah, terlepas dari rasio layar.
    let penyapu=null;
    function buatPenyapu(){
      const poros=[-.67,.025],awal=.067,busur=1.48;
      const atas=unit([-.77,.66,0]);
      const normal=cross(Z,atas);
      const pangkal=[.96,.82,0];
      const titik=(u,v)=>[pangkal[0]+atas[0]*v,pangkal[1]+atas[1]*v,u];
      tube(zero,[.493,0,0],.009,0x171d22,.005,6);
      tube([.476,0,0],[.476,.015,0],.014,0x323c43,.012,6);
      box(.425,.015,0,.57,.016,.019,0x10151b);
      box(.425,.023,0,.55,.004,.009,0x4c5862);
      const bilah=upload();
      const air={buffer:gl.createBuffer()},butir=[],dataAir=new Float32Array((1350+12*24)*6);
      let benih=381;
      const acakKaca=()=>((benih=Math.imul(1664525,benih)+1013904223>>>0)/4294967296);
      for(let i=0;i<1350;i++){
        const v=.025+acakKaca()*.93,u=(acakKaca()-.5)*(1.5-.22*v);
        const lintasan=[];
        for(const pusat of poros){
          const r=Math.hypot(u-pusat,v),a=Math.atan2(v,u-pusat);
          if(r<.139||r>.712||a<awal||a>awal+busur)continue;
          const f=Math.acos(1-2*(a-awal)/busur)/tau;
          lintasan.push(f,1-f);
        }
        butir.push({u,v,lintasan,r:.0026+.011*acakKaca()**3,biji:acakKaca()});
      }
      return (asal,axes,waktu,laju,{fase,periode,kering})=>{
        const a=awal+busur*(.5-.5*cos(tau*fase));
        const arah=plus(mul(Z,cos(a)),mul(atas,sin(a)));
        const sisi=cross(arah,normal);
        let n=0;
        const jumlah=kering>=4?0:canvas.dataset.hemat==="ya"?480:butir.length;
        for(let i=0;i<jumlah;i++){
          const {u,v,lintasan,r,biji}=butir[i];
          let umur=1;
          for(const t of lintasan)umur=Math.min(umur,(fase-t+1)%1);
          // Setelah hujan reda, bagian yang sudah dilewati bilah tetap bersih.
          if(kering>0&&lintasan.length&&umur*periode<=kering)continue;
          const tumbuh=lintasan.length?umur-kering/periode:1;
          const pulih=Math.min(1,(tumbuh*(1.45+Math.abs(laju)*.025)-.06-biji*.59)*6)*
            Math.max(0,1-kering/(1.6+2.4*biji));
          if(pulih<=0)continue;
          const jatuh=(waktu*(.13+r*16)+biji)%1;
          const y=v-(lintasan.length?0:.06*jatuh**3);
          if(y<.006)continue;
          dataAir[n++]=pangkal[0]+atas[0]*y;
          dataAir[n++]=pangkal[1]+atas[1]*y;
          dataAir[n++]=u;
          dataAir[n++]=r*canvas.height*.715*(.68+.32*pulih);
          dataAir[n++]=76+pulih*.88;
          dataAir[n++]=biji;
        }
        // Tetes besar menyeret jejak tipis mengikuti kemiringan tepi kaca.
        const aliran=kering>=4?0:canvas.dataset.hemat==="ya"?3:6;
        for(const s of [-1,1])for(let i=0;i<aliran;i++){
          const f=(waktu*(.17+.023*i)+.381*i+(s>0?.27:0))%1;
          if(f<kering*(.17+.023*i))continue;
          const kuat=Math.min(1,f*9,(1-f)*7)*Math.max(0,1-kering/4);
          const kepala=.92-.88*f*f;
          for(let k=0;k<24;k++){
            const y=kepala+k*.0045;
            if(y>.94)break;
            const u=s*(.733-.11*y-.012*i+.005*sin(24*y+i*3)+.003*sin(47*y+i));
            const dx=u-(s<0?poros[0]:poros[1]);
            if(dx>.024*y&&dx*dx+y*y<.715*.715)continue;
            const ekor=1-k/24;
            dataAir[n++]=pangkal[0]+atas[0]*y;
            dataAir[n++]=pangkal[1]+atas[1]*y;
            dataAir[n++]=u;
            dataAir[n++]=canvas.height*(k===0?.013:.006+.004*ekor);
            dataAir[n++]=76+kuat*ekor*(k===0?.96:.41);
            dataAir[n++]=k===0?.72:3+s;
          }
        }
        if(n){
          gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
          gl.depthMask(false);
          ikat(air,asal,axes);
          gl.bufferData(gl.ARRAY_BUFFER,dataAir.subarray(0,n),gl.STREAM_DRAW);
          gl.drawArrays(gl.POINTS,0,n/6);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
        const putar=v=>plus(mul(axes.slice(0,3),v[0]),plus(mul(Y,v[1]),mul(axes.slice(6),v[2])));
        const matriks=[...putar(arah),...putar(normal),...putar(sisi)];
        for(const u of poros)draw(bilah,plus(asal,putar(titik(u,0))),matriks);
      };
    }
    // Gunakan unit atlas yang sama hanya selama menggambar layar kabin.
    // Ini juga berfungsi di perangkat WebGL yang hanya memiliki delapan unit tekstur.
    function buatNavigasi(){
      const layar=document.createElement("canvas");
      layar.width=320;layar.height=256;
      const pena=layar.getContext("2d",{alpha:false});
      const tekstur=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tekstur);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D,teksturPapan);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        verts.push(...titikPanel(u,.099-.198*v),-2,u,v*.75);
      }
      // Bagian bawah tekstur memuat label meter dan satuan di panel instrumen.
      for(const [i,z] of [-.171,-.31,-.449].entries()){
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])
          verts.push(.514,.868-v*.021,z+.031-.062*u,-2,(i+u)/3,.755+v*.24);
      }
      const layar3D=upload();
      let terakhir="";
      const px=x=>90+72*x/data.x,py=z=>96-46*z/data.z;
      function isiKota(info){
        pena.fillStyle="#0b1825";pena.fillRect(0,0,320,256);
        pena.fillStyle="#142d3b";pena.fillRect(0,0,184,192);
        pena.drawImage(info.peta,0,35,184,120);
        pena.textAlign="center";pena.textBaseline="middle";
        pena.font="bold 21px Arial";pena.fillStyle="#defaff";
        pena.fillText(info.jalan.toUpperCase(),92,20,176);
        pena.fillStyle="#85f5d0";
        pena.fillText((info.tujuan||"Jelajah").toUpperCase(),92,173,176);
        pena.font="bold 25px Arial";pena.fillStyle="#ffc069";
        pena.fillText(info.tujuan?"SISA":"LAJU",252,28);
        pena.font="bold 48px Arial";pena.fillStyle="#ecf5ff";
        pena.fillText(String(info.sisa??info.laju),252,79,121);
        pena.font="bold 25px Arial";pena.fillText(info.tujuan?"meter":"km/j",252,121);
        pena.fillStyle="#85f5d0";pena.fillText("GIGI "+info.gigi,252,166);
        pena.font="bold 36px Arial";pena.fillStyle="#c4e6ee";
        ["GAS","km/j","LAJU"].forEach((teks,i)=>pena.fillText(teks,(i+.5)*320/3,224,96));
      }
      function isi({x,z,yaw,siap,pedal,manual,remAI,putaran=1,lap=1,belok}){
        pena.fillStyle="#0b1825";pena.fillRect(0,0,320,256);
        pena.fillStyle="#142d3b";pena.fillRect(0,0,184,192);
        pena.lineJoin="round";
        for(const [lebar,warna] of [[21,"#243e51"],[7,"#7edccf"]]){
          pena.lineWidth=lebar;pena.strokeStyle=warna;pena.strokeRect(18,50,144,92);
        }
        pena.fillStyle="#ffc069";
        for(const x of data.polisi)pena.fillRect(px(x)-3,40,6,20);
        pena.fillStyle="#fff";pena.fillRect(px(data.start)-3,130,6,24);
        pena.save();pena.translate(px(x),py(z));pena.rotate(-yaw);
        pena.beginPath();pena.moveTo(16,0);pena.lineTo(-11,-12);pena.lineTo(-6,0);pena.lineTo(-11,12);pena.closePath();
        pena.strokeStyle="#0f1b25";pena.lineWidth=5;pena.stroke();
        pena.fillStyle="#ff803c";pena.fill();pena.restore();
        pena.textAlign="center";pena.textBaseline="middle";
        pena.fillStyle="#defaff";pena.font="bold 20px Arial";pena.fillText("CAKRAWALA",90,20);
        if(belok){
          pena.fillStyle=belok.warna;pena.strokeStyle=belok.warna;
          pena.font="bold 21px Arial";pena.fillText(belok.nama.toUpperCase(),90,173,167);
          pena.lineWidth=7;pena.lineCap="round";pena.beginPath();
          pena.moveTo(59,113);pena.lineTo(59,87);pena.lineTo(38,87);
          pena.moveTo(48,77);pena.lineTo(38,87);pena.lineTo(48,97);pena.stroke();
          pena.font="bold 31px Arial";pena.fillText(belok.meter+"m",109,97,74);
        }else{
          pena.font="bold 16px Arial";pena.fillText("NUSANTARA",90,173);
          if(putaran>1){
            pena.font="bold 30px Arial";pena.fillText("P"+lap+"/"+putaran,90,97,100);
          }
        }
        pena.fillStyle="#ecf5ff";pena.font="bold 23px Arial";
        pena.fillText(siap?putaran+" LAP":manual?"KAMU":"AI",252,26);
        const warna=siap?"#92bbda":pedal<0?"#ff895f":"#62e6cc";
        pena.fillStyle=warna;pena.font="bold 31px Arial";
        pena.fillText(siap?String(putaran*4*(data.x+data.z)):pedal<0?"REM":pedal>0?"GAS":"BEBAS",252,73,116);
        pena.font="bold 34px Arial";pena.fillText(siap?"m":Math.abs(pedal)+"%",252,114,114);
        if(!siap){pena.fillStyle="#344657";pena.fillRect(199,140,106,9);}
        pena.fillStyle=warna;pena.fillRect(199,140,Math.abs(pedal)*1.06,9);
        if(remAI&&!siap){pena.font="bold 15px Arial";pena.fillText("PREDIKSI",252,171);}
        pena.font="bold 36px Arial";pena.fillStyle="#c4e6ee";
        ["GAS","km/j","LAJU"].forEach((teks,i)=>pena.fillText(teks,(i+.5)*320/3,224,96));
      }
      return (asal,axes,info)=>{
        const kunci=info.peta?[info.detik,info.jalan,info.tujuan,info.sisa,info.laju,info.gigi].join("/ "):[info.x,info.z,info.yaw,info.siap,info.pedal,info.manual,info.remAI,info.putaran,info.lap,info.belok?.nama,info.belok?.meter].join("/");
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D,tekstur);
        try{
          if(kunci!==terakhir){
            if(info.peta)isiKota(info);else isi(info);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,layar);
            terakhir=kunci;
          }
          draw(layar3D,asal,axes);
        }finally{gl.bindTexture(gl.TEXTURE_2D,teksturPapan);}
      };
    }
    let navigasi=null;
    function rodaSetir(){
      const p=(a,r)=>[0,r*cos(a),r*sin(a)];
      for(let i=0;i<40;i++){
        tube(p(i*tau/40,.177),p((i+1)*tau/40,.177),.017,i===0||i===39?0xff7647:0x16212d,.017,8);
      }
      for(const a of [-1.69,1.69,PI]){
        tube(zero,p(a,.17),.032,0x2d3a47,.021,6);
        tube([-.018,0,0],plus([-.017,0,0],p(a,.148)),.009,0x84919c,.005,5);
      }
      for(const s of [-1,1]){
        oval(-.003,.01,.156*s,.022,.047,.024,0x16212d,10);
        box(-.027,-.007,.103*s,.017,.042,.065,0x17212f);
        for(const i of [-1,1]){
          box(-.038,-.006,.103*s+.014*i,.008,.023,.021,0x364354);
          box(-.043,-.004,.103*s+.014*i,.002,.002,.010,0x51ffe2);
          if(i===s)box(-.043,-.004,.103*s+.014*i,.002,.010,.002,0x51ffe2);
        }
      }
      for(let i=0;i<72;i++){
        const a=i*tau/72;
        tube(plus(p(a,.165),[-.013,0,0]),plus(p(a+.045,.165),[-.013,0,0]),.0014,0xe09662,.0014,3);
      }
      tube([-.026,0,0],[.036,0,0],.068,0x17212f,.055,24);
      tube([-.034,0,0],[-.026,0,0],.069,0x808d98,.069,24);
      tube([-.037,0,0],[-.033,0,0],.065,0x17212f,.065,24);
      papan([-.038,0,0],mul(X,-1),.093,.022,6);
      return upload();
    }
    const setirKabin=data.motor?rodaSetir():null;
    // Tujuh segmen di bidang lokal YZ. Arah kanan pengemudi menuju -Z.
    const angkaKabin=data.motor?[63,6,91,79,102,109,125,7,127,111].map(mask=>{
      const ruas=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]];
      ruas.forEach(([s,t],i)=>{
        if(mask&(1<<i))box(0,t*.032,-s*.016,.003,s?.028:.006,s?.006:.028,0x51ffe2);
      });
      return upload();
    }):null;
    tube([0,0,0],[0,.045,0],.003,0xff7647,.0018,5);
    const jarum=upload();
    // Lensa terpisah di kedua sisi, menyisakan pelat dan sein.
    for(const s of [-1,1]){
      box(-2.181,.596,.511*s,.018,.122,.465,0xff1c17);
      box(-2.193,.623,.51*s,.009,.031,.402,0xff7661);
    }
    // Lampu ketiga mengikuti kemiringan kaca belakang sedan.
    face([-1.31,1.095,-.227],[-1.31,1.095,.227],
         [-1.229,1.155,.227],[-1.229,1.155,-.227],0xff1c17);
    const remSedan=upload();
    for(const s of [-1,1]){
      box(-2.214,.616,.72*s,.017,.126,.215,0xff1c17);
      box(-2.227,.645,.72*s,.01,.035,.184,0xff7661);
    }
    box(-2.212,1.772,0,.023,.058,.405,0xff1c17);
    const remAngkot=upload();
    // LED di dalam rumah lampu kupe dan di kaca belakang.
    for(const s of [-1,1]){
      if(kotaBebas){seratM4(s,true);continue;}
      box(-2.175,.626,.51*s,.012,.056,.447,0xff1c17);
      box(-2.175,.554,.636*s,.012,.043,.195,0xff1c17);
      box(-2.175,.587,.723*s,.012,.095,.032,0xff1c17);
      box(-2.182,.624,.51*s,.005,.017,.414,0xff7661);
    }
    box(-1.28,1.15,0,.008,.021,.55,0xff1c17);
    const remKupe=panelM4();
    // Bidang uji tepat di depan papan nama. Hanya digambar saat menjepret.
    const bidangNama=upload();
    canvas.ukurPapan=()=>{
      const g=canvas.sasaranFoto;
      if(!g||gl.isContextLost())return 0;
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const piksel=new Uint8Array(w*h*4);
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
        verts.push(g.x+1.01*a,.74+.21*b,g.z-g.s*.645,0,44,0);
      upload(bidangNama);
      const hitung=()=>{
        gl.clear(gl.COLOR_BUFFER_BIT);
        draw(bidangNama);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,piksel);
        let luas=0;
        for(let i=0;i<piksel.length;i+=4)luas+=piksel[i];
        return luas;
      };
      if(pakaiPijar)gl.bindFramebuffer(gl.FRAMEBUFFER,pijarLayar.fb);
      const semula=gl.getParameter(gl.COLOR_CLEAR_VALUE);
      gl.clearColor(0,0,0,1);
      gl.depthMask(false);
      try{
        const terlihat=hitung();
        gl.disable(gl.DEPTH_TEST);
        const penuh=hitung();
        return penuh?Math.min(1,terlihat/penuh):0;
      }finally{
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clearColor(...semula);
        if(pakaiPijar)gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
    };
    const pantulan=upload();
    // Satu buffer untuk kedua roda. Fase mengikuti waktu simulasi sehingga
    // memundurkan rekaman tidak meninggalkan percikan dari frame berikutnya.
    const percikan=upload();
    const garisAir=upload();
    // Tetes dalam volume periodik. Posisi ditentukan jam simulasi, termasuk saat mundur.
    const butirHujan=new Float32Array(3200*5);
    const garisAktif=new Float32Array(3200*12);
    let angkaHujan=1729;
    for(let j=0;j<butirHujan.length;j++){
      angkaHujan=(Math.imul(1664525,angkaHujan)+1013904223)>>>0;
      butirHujan[j]=angkaHujan/4294967296;
    }
    function hujanJalan(x,z,arah,laju,basah,waktu){
      let n=0;
      const padat=Math.floor(basah*(butirHujan.length/5));
      const ekor=Math.min(33.33,laju)*.012;
      // Integral hembusan angin dan turunannya menjaga arah garis sejalan
      // dengan gerak tetes, termasuk saat meninjau waktu yang sama.
      const anginX=1.45*waktu+(kotaBebas?1.6*sin(.78*waktu):0);
      const anginZ=-.61*waktu+(kotaBebas?1.1*sin(1.04*waktu):0);
      const dx=ekor*arah[0]-.047-(kotaBebas?.04*cos(.78*waktu):0);
      const dz=ekor*arah[2]+.019-(kotaBebas?.037*cos(1.04*waktu):0);
      const pasar=kotaBebas&&Math.abs(x)>68&&z> -10;
      for(let i=0;i<padat;i++){
        const j=i*5,r=butirHujan[j+3];
        const a=butirHujan[j]*32+anginX;
        const b=butirHujan[j+1]*32+anginZ;
        const u=a-32*Math.floor((a-x+16)/32);
        const v=b-32*Math.floor((b-z+16)/32);
        const mx=u-mataAktif[0],mz=v-mataAktif[2];
        if(mx*mx+mz*mz>256||mx*(x-mataAktif[0])+mz*(z-mataAktif[2])< -6)continue;
        const y=butirHujan[j+2]*9-waktu*(6.6+3.7*r);
        const h=y-9*Math.floor(y/9);
        if(h<.035)continue;
        // Tetes dekat berkas lampu menangkap lebih banyak cahaya.
        let terang=0;
        if(malam){
          const panjang=u-29*Math.max(-3,Math.min(3,Math.round(u/29)));
          const pendek=v+43-29*Math.max(0,Math.min(2,Math.round((v+43)/29)));
          let jarak2=Math.min(panjang*panjang+(Math.abs(v)-65.5)**2,
            pendek*pendek+(Math.abs(u)-105.5)**2);
          if(kotaBebas){
            const tengah=u-25-50*Math.max(-2,Math.min(1,Math.floor(u/50)));
            const dalam=u-5.6-50*Math.max(-1,Math.min(1,Math.round((u-5.6)/50)));
            jarak2=Math.min(jarak2,tengah*tengah+(Math.abs(v)-5.5)**2,
              dalam*dalam+(Math.abs(v)-(v>0&&u<30.6?23:30))**2,((u>8&&v>0?83:-67)-u)**2+(Math.abs(v)-54.5)**2);
          }
          if(jarak2<36)terang=1-Math.sqrt(jarak2)/6;
        }
        if(pasar&&h<4&&v>7&&v<45){
          const d=Math.abs(u)-90.6,j=v-11-15*Math.round((v-11)/15);
          if(d> -3.8&&d<1.3&&Math.abs(j)<3.8)continue;
          if(malam)terang=Math.max(terang,1-(d*d+j*j)/33);
        }
        const g=62+(.21+.26*butirHujan[j+4]+.31*terang)*Math.min(1,9-h);
        const hangat=kotaBebas?terang:0;
        garisAktif[n++]=u;garisAktif[n++]=h;garisAktif[n++]=v;
        garisAktif[n++]=1;garisAktif[n++]=g;garisAktif[n++]=hangat;
        garisAktif[n++]=u+dx;garisAktif[n++]=h+.22+.19*r;garisAktif[n++]=v+dz;
        garisAktif[n++]=0;garisAktif[n++]=g;garisAktif[n++]=hangat;
      }
      if(!n)return;
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      gl.depthMask(false);
      ikat(garisAir);
      gl.bufferData(gl.ARRAY_BUFFER,garisAktif.subarray(0,n),gl.STREAM_DRAW);
      gl.drawArrays(gl.LINES,0,n/6);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    function pusatTetes(i,j,waktu,basah){
      const x=(i%31+31)%31,z=(j%31+31)%31;
      const biji=(x*z+x*7+z*13+x*x+z*z)%31;
      const jam=waktu*1.73+biji/31,umur=(jam-Math.floor(jam))/1.73;
      if(umur>.16*basah)return;
      const a=i+.34+.32*((biji*7+z)%31)/31;
      const b=j+.34+.32*((biji*11+x)%31)/31;
      if(Math.abs(Math.max(Math.abs(a)-100,Math.abs(b)-60))>5.92)return;
      const r=(.016-umur*.046)*canvas.height;
      for(const s of [-1,1])
        verts.push(a+s*.41*umur,.013+umur*(.88-4.905*umur),b+.24*umur,r,42.5,-1);
    }
    function semprotBan(lokal,laju,basah,waktu,rem=0,setir=0){
      const kuat=basah*Math.min(1,(laju-3)/16);
      if(kuat<=0)return;
      const pemain=rem===0,hemat=canvas.dataset.hemat==="ya";
      // Perkiraan visual kelengkungan, dibatasi percepatan lateral satu g.
      const batas=9.81/(laju*laju);
      const lengkung=Math.max(-batas,Math.min(batas,Math.tan(setir*PI/6)/2.7));
      const jumlah=hemat?18:pemain?54:36;
      for(const s of [-1,1])for(let i=0;i<jumlah;i++){
        const depan=i>=36;
        const biji=i+(s>0?57:0);
        const siklus=(depan?.21:.36)+.06*sin(biji);
        const umur=(waktu+.017*biji)%siklus;
        const fase=umur/siklus;
        const tinggi=.04+umur*((depan?1.04:1.85)+.53*sin(biji*7)-4.905*umur);
        if(tinggi<.025)continue;
        const ekor=umur*laju*(.34+.075*cos(biji*5));
        const poros=pemain?sumbuKupe[depan?1:0]:-1.47;
        const sisi=s*((pemain?jarakRoda(poros):.795)+umur*((depan?1.68:1.02)+.69*cos(biji*3))+.086*sin(biji*11));
        // Putar posisi poros ke arah tangennya saat tetes terlepas.
        const sudut=-lengkung*ekor;
        const u=poros*cos(sudut)-sisi*sin(sudut)-ekor;
        const v=poros*sin(sudut)+sisi*cos(sudut)+.5*lengkung*ekor*ekor;
        const p=lokal(u,tinggi,v);
        const terang=kuat*Math.sin(PI*fase);
        const r=(.004+.006*cos(biji*13)**2)*terang;
        if(r>.0015)verts.push(...p,r*canvas.height,42+terang,rem);
      }
    }
    function gambarPercikan(){
      if(!verts.length)return;
      ikat(upload(percikan));
      gl.drawArrays(gl.POINTS,0,percikan.count);
    }
    // Satu buffer untuk semua mobil. Arah jejak mengikuti mata kamera,
    // termasuk ketika spion menggambar ulang jalan dari arah sebaliknya.
    function pantulLampu(f,jenis,basah){
      const [x,z,yaw]=f,dx=mataAktif[0]-x,dz=mataAktif[2]-z;
      const jauh=Math.hypot(dx,dz);
      if(jauh<2.3||jauh>76)return;
      const u=cos(yaw),v=sin(yaw),depan=dx*u+dz*v>0;
      const sudut=Math.abs(dx*u+dz*v)/jauh;
      const kuat=sudut*Math.min(1,(76-jauh)/24);
      if(kuat<.025)return;
      const utama=jenis==="utama";
      const sisi=jenis==="angkot"?.72:.56,ujung=utama?(depan?2.37:-2.39):(depan?2.18:-2.2);
      const rem=f[5]<(jenis==="angkot"||jenis==="sedan"?-.4:-.08);
      const tingkat=kuat*(depan?.77:rem?1.34:.69);
      for(const s of [-sisi,sisi]){
        const a=x+u*ujung-v*s,b=z+v*ujung+u*s;
        const rx=mataAktif[0]-a,rz=mataAktif[2]-b,d=Math.hypot(rx,rz);
        if(d<.2)continue;
        // Sebarkan cahaya di sekitar lensa. Bidang tetap di luar bodi.
        const radius=.42+.009*d;
        if(!pakaiPijar&&canvas.dataset.bloom!=="tidak")for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
          verts.push(a-rz*i*radius/d,.62+j*radius,b+rx*i*radius/d,
                     i,(depan?32:34)+tingkat,j);
        }
        if(basah<=0)continue;
        const panjang=Math.min(d*.86,1.4+3.9*d/(d+mataAktif[1]*3));
        for(const [i,j] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){
          const lebar=i*(.34+.43*j),t=j*panjang;
          verts.push(a+(rx*t-rz*lebar)/d,.043,b+(rz*t+rx*lebar)/d,
                     i,(depan?28:30)+tingkat*basah,j);
        }
      }
    }
    const jalur=upload();
    let kondisiKubus="",ukuranKubus=1;
    const lokasiSisi=Array(6).fill(null);
    let giliran=0;
    function rekamDistrik(x,z,basah,jalan=false){
      const sisi=jalan?128:Math.min(canvas.width,canvas.height)>=256?256:128;
      if(Math.min(canvas.width,canvas.height)<sisi||canvas.bahanSiap!==2)return false;
      const kondisi=[jalan?"jalan":[x,z],malam,senja,fajar,basah,sisi].join("/");
      // Saat berkendara perbarui paling banyak satu sisi per frame.
      // Setelah berhenti, simpan hasil sampai mobil berpindah lagi.
      const jarak=p=>p?Math.hypot(p[0]-x,p[1]-z):Infinity;
      const lengkap=kondisiKubus!==kondisi||jalan&&lokasiSisi.every(p=>jarak(p)>12);
      if(!lengkap){
        if(!jalan||lokasiSisi.every(p=>jarak(p)<1.25))return true;
        while(jarak(lokasiSisi[giliran])<1.25)giliran=(giliran+1)%6;
      }
      const mata=[x,1.12,z],bawah=mul(Y,-1);
      // Urutan +X, -X, +Y, -Y, +Z, -Z. Sumbu vertikal mengikuti konvensi samplerCube.
      const sisiKota=[[X,bawah],[mul(X,-1),bawah],[Y,Z],[bawah,mul(Z,-1)],[Z,bawah],[mul(Z,-1),bawah]];
      gl.activeTexture(gl.TEXTURE5);
      try{
        if(ukuranKubus!==sisi){alokasiKubus(sisi);ukuranKubus=sisi;}
        gl.texParameteri(kubus,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.viewport(0,0,sisi,sisi);
        for(const [i,[arah,atas]] of sisiKota.entries()){
          if(!lengkap&&i!==giliran)continue;
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
          kamera(mata,plus(mata,arah),1,-1,atas);
          gl.copyTexSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,0,0,0,0,sisi,sisi);
          lokasiSisi[i]=[x,z];
        }
        giliran=(giliran+1)%6;
        gl.generateMipmap(kubus);
        gl.texParameteri(kubus,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        kondisiKubus=kondisi;
        return true;
      }finally{
        gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      }
    }
    let lebarAir=0,tinggiAir=0;
    function rekamAir(mata,tujuan,skala,kendaraan){
      // Proyeksi sama dengan kamera utama. Ambil salinan kecil sebelum menggambar layar.
      const hemat=canvas.dataset.hemat==="ya";
      const rasio=Math.min(hemat?.375:.5,(hemat?320:512)/Math.max(canvas.width,canvas.height));
      const w=Math.max(1,Math.floor(canvas.width*rasio)),h=Math.max(1,Math.floor(canvas.height*rasio));
      canvas.ukuranPantulan=[w,h];
      const balik=([x,y,z])=>[x,-y,z];
      gl.viewport(0,0,w,h);
      try{
        kamera(balik(mata),balik(tujuan),skala);
        kendaraan();
        gl.activeTexture(gl.TEXTURE6);
        if(lebarAir!==w||tinggiAir!==h){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);
          lebarAir=w;tinggiAir=h;
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
      }finally{
        gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      }
    }
    // Model bersama untuk pejalan kaki di trotoar. Sumbu lokal X ke depan.
    function buatWarga(){
      const kulit=0xb97550,sepatu=0x21242c;
      const warna=[0xa04532,0x387373,0x45557a];
      const kepala=warna.map((_,i)=>{
        oval(.006,.08,0,.117,.153,.113,kulit,8);
        oval(-.022,.15,0,.137,.112,.126,0x282125,8);
        oval(.119,.068,0,.022,.027,.019,kulit,5);
        for(const s of [-1,1])oval(.111,.095,s*.043,.012,.009,.008,0x342522,5);
        if(i===1)oval(.086,.167,0,.15,.019,.132,0x263548,7);
        if(i===2)oval(-.119,.077,0,.072,.082,.082,0x282125,7);
        return upload();
      });
      const lengan=warna.map(baju=>{
        tube(zero,[.025,-.27,0],.076,baju,.054);
        tube([.025,-.27,0],[.07,-.49,0],.048,kulit,.037);
        oval(.07,-.49,0,.043,.061,.045,kulit,6);
        return upload();
      });
      const genggam=warna.map(baju=>{
        tube([0,1.31,.156],[.025,1.04,.216],.076,baju,.054);
        tube([.025,1.04,.216],[.23,1.25,.16],.048,kulit,.037);
        oval(.23,1.25,.16,.043,.061,.045,kulit,6);
        return upload();
      });
      const badan=warna.map((baju,i)=>{
        const lis=[0xe5b379,0xebdbc0,0x91a9d4][i];
        // Pinggang lebih ramping, bahu membulat dan kerah mengikuti leher.
        tube([0,.79,0],[0,1,0],.169,baju,.142,10);
        tube([0,1,0],[.014,1.29,0],.142,baju,.18,10);
        oval(.01,1.29,0,.159,.11,.23,baju,9);
        tube([0,1.34,0],[.02,1.51,0],.071,kulit,.065);
        tube([.01,1.365,0],[.014,1.411,0],.117,lis,.091,9);
        for(const arah of [-1,1]){
          oval(0,1.305,arah*.179,.084,.083,.081,baju,7);
          if(i===1)face([.112,1.395,0],[.104,1.39,.09*arah],[.187,1.28,.071*arah],null,lis);
        }
        if(i===2)for(const y of [1.13,1.18]){
          tube([.008,y,0],[.009,y+.021,0],.146+(y-1)*.13,lis,.149+(y-1)*.13,10);
        }
        oval(0,.823,0,.165,.087,.179,baju,8);
        // Tas selempang.
        tube([.087,1.36,.14],[.197,1.23,.043],.023,sepatu);
        tube([.197,1.23,.043],[.166,.94,-.14],.023,sepatu);
        tube([.087,1.36,.14],[-.111,1.341,.132],.023,sepatu);
        tube([-.111,1.341,.132],[-.154,1.06,-.096],.023,sepatu);
        tube([-.154,1.06,-.096],[.1,.91,-.19],.023,sepatu);
        box(.206,.93,-.147,.015,.052,.19,0x694a37);
        box(.216,.912,-.147,.009,.032,.038,0xb99765);
        box(.12,.9,-.147,.164,.17,.22,i===1?0x704b32:sepatu);
        return upload();
      });
      tube([0,0,0],[0,-.38,0],.094,0x30394c,.074);
      const paha=upload();
      tube([0,0,0],[0,-.36,0],.075,0x30394c,.053);
      oval(0,-.012,0,.078,.085,.076,0x30394c,7);
      oval(.04,-.38,0,.137,.062,.065,sepatu,6);
      oval(.04,-.425,0,.136,.018,.065,0x958d7e,7);
      const betis=upload();
      const payung=[0xc7832e,0x894455,0x287a75].map(warna=>{
        tube([.23,1.16,.16],[.07,2.02,.01],.014,sepatu);
        const titik=(a,r,y)=>[.07+r*cos(a),y,r*sin(a)];
        for(let i=0;i<12;i++){
          const a=i*PI/6,b=a+PI/6,k=.83+.17*cos(a);
          face([.07,2.04,0],titik(a,.39,1.96),titik(b,.39,1.96),null,warna,k);
          face(titik(a,.39,1.96),titik(a,.65,1.79),titik(b,.65,1.79),titik(b,.39,1.96),warna,k*.78);
        }
        return upload();
      });
      return {badan,kepala,lengan,genggam,paha,betis,payung,bayang:alas(.61,.32)};
    }
    function buatPedagang(){
      const kulit=0xb7734b;
      const badan=[0x457269,0xa54a32].map(baju=>{
        for(const s of [-1,1]){
          tube([0,.08,s*.11],[0,.88,s*.09],.087,0x303644,.11);
          oval(.05,.065,s*.11,.14,.06,.08,0x282428,6);
        }
        tube([0,.81,0],[.062,1.35,0],.165,baju,.203,8);
        box(.21,1.01,0,.063,.62,.32,0xdec699);
        tube([.07,1.29,0],[.11,1.51,0],.078,kulit);
        oval(.134,1.56,0,.12,.154,.114,kulit,8);
        oval(.11,1.65,0,.142,.09,.138,0x34303a,8);
        box(.23,1.643,0,.24,.019,.23,0x34303a);
        for(const s of [-1,1])tube([.05,1.33,s*.178],[.23,1.1,s*.205],.086,baju,.065);
        return upload();
      });
      // Titik putar lokal tepat di siku. Tangan menjangkau talenan.
      tube([0,0,0],[.31,0,0],.058,kulit,.037);
      oval(.33,0,0,.064,.047,.044,kulit,6);
      const lengan=upload();
      return {badan,lengan};
    }
    const pedagang=lapak.length?buatPedagang():null;
    const warga=kotaBebas?buatWarga():null;
    function buatPenjaga(batik=false){
      const kulit=0xaa6840;
      for(const s of [-1,1]){
        tube([0,.1,s*.092],[.39,.07,s*.118],.101,0x253542,.085,6);
        tube([.39,.07,s*.118],[.42,-.31,s*.127],.082,0x263340,.055,6);
        oval(.48,-.32,s*.13,.128,.043,.073,0x1d2730,6);
      }
      tube([0,.09,0],[.08,.58,0],.15,0x96482d,.205,8);
      tube([.08,.56,0],[.1,.73,0],.064,kulit);
      oval(.11,.82,0,.119,.149,.112,kulit,8);
      oval(.1,.927,0,.132,.071,.125,0x292623,8);
      for(const s of [-1,1])tube([.08,.55,.16*s],[.216,.27,.19*s],.082,0x96482d,.06);
      if(batik){
        tube([.216,.27,.19],[.49,.34,.2],.054,kulit,.035);
        oval(.51,.34,.2,.057,.04,.044,kulit,6);
        oval(.232,.84,0,.026,.027,.022,kulit,5);
        for(const a of [-1,1])oval(.217,.86,a*.045,.012,.009,.009,0x302327,5);
      }
      const badan=upload();
      if(batik){
        tube(zero,[.252,.079,0],.054,kulit,.035,7);
        oval(.273,.085,0,.054,.041,.039,kulit,7);
        tube([.193,.135,0],[.36,.101,0],.012,0x633520,.009,6);
        oval(.36,.101,0,.024,.022,.022,0xd69d4a,6);
        tube([.36,.101,0],[.414,.10,0],.009,0xe3b557,.004,5);
        return {badan,tangan:upload()};
      }
      tube(zero,[.27,0,0],.055,kulit,.039,6);
      oval(.28,0,0,.067,.044,.054,kulit,6);
      return {badan,tangan:upload()};
    }
    const penjaga=kampung?buatPenjaga():null;
    const pembatik=perajin.length?buatPenjaga(true):null;
    if(pembatik){
      box(0,-.035,0,.36,.07,.37,0x91582f);
      for(const s of [-1,1]){
        box(0,-.217,s*.14,.31,.30,.045,0x633520);
        box(.65,.145,s*.35,.044,1.024,.044,0xa36a38);
        box(.65,-.34,s*.35,.34,.05,.07,0x633520);
      }
      box(.65,.646,0,.055,.048,.8,0x925129);
      box(.638,.245,0,.016,.76,.656,0xe6c18a);
      for(const y of [.07,.27,.47])for(const z of [-.19,.03,.23]){
        for(let j=0;j<10;j++){
          const q=k=>[.629,y+.10*cos(k*tau/10),z+.10*sin(k*tau/10)];
          tube(q(j),q(j+1),.005,0x8b4728,.005,4);
        }
      }
      pembatik.alat=upload();
    }
    function buatKedai(){
      // Kedua orang berdiri berhadapan. Ruas lengan bawah berputar dari siku.
      const badan=[0x426982,0x307063].map((baju,i)=>{
        tube([0,.91,0],[.01,1.38,0],.148,baju,.182,9);
        oval(.01,1.36,0,.159,.094,.22,baju,8);
        tube([.01,1.38,0],[.04,1.55,0],.072,0xb97550,.067);
        if(i)box(.17,1.15,0,.054,.47,.29,0xd9af79);
        for(const s of [-1,1]){
          tube([.01,1.355,.184*s],[.16,1.195,.118*s],.078,baju,.059);
        }
        return upload();
      });
      tube(zero,[.284,0,0],.054,0xb97550,.034);
      oval(.296,0,0,.056,.049,.043,0xb97550,6);
      const tangan=upload();
      tube([0,-.063,0],[0,.066,0],.057,0xffecd1,.076,10);
      tube([0,.066,0],[0,.069,0],.067,0x482d21,.067,10);
      const cangkir=upload();
      tube([0,-.158,0],[0,-.025,0],.095,0xb87536,.074,10);
      tube([0,-.026,0],[0,-.009,0],.078,0x403831,.055,8);
      tube([-.065,-.12,0],[-.158,-.035,0],.036,0xb87536,.018,7);
      const teko=upload();
      const pesanan=[0x663729,0xc99455,0x995621].map((warna,i)=>{
        const cat=[0x258886,0xf5c35e,0xd75f39][i];
        tube([0,0,0],[0,.167,0],.069,cat,.087,20);
        tube([0,.04,0],[0,.108,0],.076,0x996043,.084,20);
        for(let j=0;j<16;j++){
          const p=(a,y)=>[(.073+y*.115)*cos(a),y,(.073+y*.115)*sin(a)];
          const a=j*tau/16,b=(j+.5)*tau/16;
          face(p(a,.074),p(b,.097),p(a+tau/16,.074),p(b,.051),j%2?0xf5c574:0xffead3);
        }
        tube([0,.167,0],[0,.173,0],.089,0xffead3,.089,12);
        tube([0,.173,0],[0,.175,0],.079,warna,.079,12);
        return upload();
      });
      tube([0,.173,0],[0,.185,0],.091,0xf4e6d7,.091,20);
      tube([0,.185,0],[0,.198,0],.085,0xede3d2,.077,20);
      oval(-.053,.198,0,.009,.002,.023,0x302819,8);
      return {badan,tangan,cangkir,teko,pesanan,tutup:upload(),uap:{buffer:gl.createBuffer()},kabut:new Float32Array(36*6)};
    }
    const kedai=kotaBebas?buatKedai():null;
    const gelas=nama=>kedai.pesanan[["Kopi tubruk","Kopi susu","Teh manis"].indexOf(nama)];
    function halusKedai(t){
      const a=Math.max(0,Math.min(1,t));
      return a*a*(3-2*a);
    }
    function uapKopi(p,t){
      if(canvas.dataset.irit==="ya"||Math.hypot(mataAktif[0]-p[0],mataAktif[2]-p[2])>15)return;
      const data=kedai.kabut;
      for(let i=0;i<36;i++){
        const s=i%2?1:-1,f=(t*.68+i/36)%1;
        const j=i*6;
        data[j]=p[0]+s*.027+f*.054*sin(t*2.6-7*f+s);
        data[j+1]=p[1]+.017+f*.33;
        data[j+2]=p[2]+.034*f*sin(10*f+s);
        data[j+3]=canvas.height*(.031+.086*f);
        data[j+4]=78+.19*sin(PI*f)*(1-f);
        data[j+5]=.52;
      }
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      gl.depthMask(false);
      ikat(kedai.uap);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
      gl.drawArrays(gl.POINTS,0,36);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    function gambarKedai(t){
      const minum=Math.max(0,sin(t*1.17))**2;
      const sajian=kotaBebas.sajian;
      const maju=sajian?halusKedai(sajian.t/1.1):0;
      const raih=sajian?maju*(1-halusKedai((sajian.t-1.1)/.5)):0;
      const angkat=.39*sin(PI*maju);
      let kopi;
      for(let i=0;i<2;i++){
        const s=i?-1:1,x=20.43-s*.506,z=i?24.07:24.31;
        draw(kedai.badan[i],[x,0,z],[s,0,0,0,1,0,0,0,s]);
        const lihat=(i?PI:0)+s*(.22+.19*sin(t*1.3+i)+i*.94*raih);
        draw(warga.kepala[i?1:2],[x+.04*s,1.52,z],[cos(lihat),0,sin(lihat),0,1,0,-sin(lihat),0,cos(lihat)]);
        for(const sisi of [-1,1]){
          const aktif=sisi===1;
          if(aktif&&i&&sajian&&sajian.t<1.6){
            const putar=1.54*raih;
            const transisi=halusKedai(Math.min(sajian.t,1.6-sajian.t)/.2);
            const h=-cos(putar),k=sin(putar),r=(.58+.28*sin(t*1.8))*(1-transisi)+angkat;
            draw(kedai.tangan,[x-.16,1.195,z+.118],
              [h*cos(r),sin(r),k*cos(r),-h*sin(r),cos(r),-k*sin(r),-k,0,h]);
            const asal=.58+.28*sin(t*1.8),angkatTeko=1-transisi;
            const miring=.47*Math.max(0,sin(t*1.8))*angkatTeko;
            draw(kedai.teko,[20.54+(x-.16-.296*cos(asal)-20.54)*angkatTeko,
              1.271+(.296*sin(asal)-.076)*angkatTeko,24.44-.252*angkatTeko],
              [cos(miring),sin(miring),0,-sin(miring),cos(miring),0,0,0,1]);
            continue;
          }
          const sudut=aktif?(i?.58+.28*sin(t*1.8):1.28*minum):.14;
          const a=cos(sudut),b=sin(sudut),u=x+s*.16,v=z+sisi*.118;
          draw(kedai.tangan,[u,1.195,v],[s*a,b,0,-s*b,a,0,0,0,s]);
          if(aktif&&!i){
            kopi=[u+.296*a,1.195+.296*b,v-.071];
            draw(kedai.cangkir,kopi);
          }
          if(aktif&&i){
            const r=.47*Math.max(0,sin(t*1.8));
            draw(kedai.teko,[u-.296*a,1.195+.296*b,v],[cos(r),sin(r),0,-sin(r),cos(r),0,0,0,1]);
          }
        }
      }
      if(sajian){
        const p=[20.776-.296*cos(1.54*maju),1.113+.296*sin(angkat),24.27+.296*sin(1.54*maju)];
        draw(gelas(sajian.nama),p);
        uapKopi(plus(p,[0,.175,0]),t+.47);
      }
      uapKopi(plus(kopi,[0,.069,0]),t);
    }
    const sepeda=buatBecak&&kotaBebas.becak?buatBecak():null;
    function gambarBecak(cermin){
      const {x,z,a,jarak,isyarat}=kotaBebas.becak;
      if((mataAktif[0]-x)**2+(mataAktif[2]-z)**2>72**2)return;
      const u=cos(a),v=sin(a);
      const titik=(p,y,s=0)=>[x+u*p-v*s,y+.012,z+v*p+u*s];
      const putar=r=>[u*cos(r),sin(r),v*cos(r),-u*sin(r),cos(r),-v*sin(r),-v,0,u];
      if(!cermin)teduh(x,z,a,true);
      const arah=putar(0),roda=putar(-jarak/.33);
      draw(sepeda.badan,titik(0,0),arah);
      draw(sepeda.depan,titik(.621,.33),roda);
      draw(sepeda.belakang,titik(-1.018,.33),roda);
      draw(sepeda.pengayuh,titik(0,0),arah);
      // Sudut lokal bahu dan siku menjaga panjang lengan saat memberi tanda.
      const tanda=isyarat*isyarat*(3-2*isyarat);
      const lihat=a-.91*Math.sin(tanda*PI*.66),h=cos(lihat),k=sin(lihat);
      draw(sepeda.kepala,titik(-.67,1.56),[h,0,k,0,1,0,-k,0,h]);
      const sendi=(mesh,p,yaw,pitch)=>{
        const c=cos(a+yaw),s=sin(a+yaw),m=cos(pitch),n=sin(pitch);
        draw(mesh,p,[c*m,n,s*m,-c*n,m,-s*n,-s,0,c]);
        return [c*m,n,s*m];
      };
      const bahu=titik(-.69,1.39,-.155);
      const siku=plus(bahu,mul(sendi(sepeda.lengan,bahu,-PI*(.25+.22*tanda),-1.076+.94*tanda),.239));
      sendi(sepeda.tangan,siku,.183-1.73*tanda,-.317+.48*tanda);
      // Dua ruas kaki bertemu di lutut. Fase pedal mengikuti jarak aktual.
      for(const s of [-1,1]){
        const fase=jarak*1.69,dx=.23+s*.135*cos(fase),dy=-.515-s*.135*sin(fase);
        const sudut=Math.atan2(dx,-dy)+Math.acos(Math.min(1,Math.hypot(dx,dy)/.76));
        const px=.38*sin(sudut),py=-.38*cos(sudut);
        draw(warga.paha,titik(-.83,.93,s*.103),putar(sudut));
        draw(warga.betis,titik(-.83+px,.93+py,s*.103),putar(Math.atan2(dx-px,py-dy)));
      }
    }
    const jalurWarga=[];
    if(warga){
      jalurWarga.push([24,25.38,0,12],[29,34.65,0,9],[-67,-23.35,0,5],[-69,-32.34,0,5]);
      for(const s of [-1,1]){
        for(const x of [-75,-25,25,75])jalurWarga.push([x,s*53.31,0]);
        // Selasar pasar di tepi dalam, hindari los dan bukaan simpang.
        for(const z of [-30,30])jalurWarga.push([s*93.26,z,PI/2]);
      }
    }
    const kejar=buatKameraKejar(data.polisi,b,h);
    function renderMobil(fokus,rombongan,mode,jejak,sensor,rotasi=0,gelapMalam=false,basah=0,rencana=null,sore=false,foto=null,waktu=0,instrumen=null,sinyal=null,pagi=false,bus=null,toleh=1.22) {
      canvas.hujanRuang=false;
      canvas.sasaranFoto=null;
      gl.uniform1i(uniform.film,0);
      gl.uniform1i(uniform.sebarAktif,canvas.dataset.sebar!=="tidak"&&canvas.dataset.hemat!=="ya");
      malam=gelapMalam;senja=sore&&!malam;fajar=pagi&&!malam&&!senja;
      if(!layar(false,!!studio&&!!foto)) return;
      gl.uniform1i(uniform.pantulanKota,0);
      gl.uniform1i(uniform.aspalBasah,0);
      canvas.spion=null;
      canvas.kacaDepan=null;
      gl.uniform1i(uniform.suasana,kotaBebas&&mode===4&&canvas.dataset.suasana==="ya"?1:0);
      canvas.kacaAngkot=null;
      canvas.isiPapan=null;
      canvas.ukuranPantulan=null;
      canvas.instrumen=null;
      const [x,z,yaw,,steer,gas,jarak]=fokus;
      const dir=[cos(yaw),0,sin(yaw)],left=[-sin(yaw),0,cos(yaw)];
      {
        gl.uniform4f(uniform.mobil,x,z,dir[0],dir[2]);
        gl.uniform2f(uniform.cuaca,basah,gas<-.08?1:0);
        gl.uniform1i(uniform.rinci,canvas.dataset.ringan!=="ya"&&foto&&!foto.kabin?1:0);
        gl.uniform1f(uniform.waktuLangit,waktu);
        if(kotaBebas)gl.uniform2f(uniform.hembus,waktu,
          canvas.dataset.irit==="ya"||canvas.dataset.ringan==="ya"?0:
          (.72+.44*basah)*(.86+.23*cos(.78*waktu)+.16*sin(1.04*waktu)));
      }
      const lokal=(u,h,s)=>plus(plus([x,h,z],mul(dir,u)),mul(left,s));
      const sudut=yaw+rotasi;
      if(foto||mode!==1||waktu===0)kejar.reset();
      const mata=(r,h)=>[x-r*cos(sudut),h,z-r*sin(sudut)];
      const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
      const tumpangan=mode===5&&!foto?rombongan.find(a=>a[1]===bus):null;
      const dalamKabin=foto?foto.kabin:mode===4;
      const ciprat=canvas.dataset.ciprat!=="tidak"&&basah>.01&&canvas.dataset.ringan!=="ya"&&!foto?.garasi&&!dalamKabin&&(foto||mode===1);
      gl.uniform1f(uniform.lajuAir,ciprat?fokus[3]:0);
      const axes=[...dir,...Y,...left];
      function kameraJalan(eye,aim,skala){
        if(canvas.dataset.pantul!=="tidak"&&basah>.01&&canvas.dataset.ringan!=="ya"&&canvas.dataset.irit!=="ya"){
          rekamAir(eye,aim,skala,()=>{
            gambarRombongan(true);
            if(!dalamKabin){
              draw(studio?studio.jauh:utama,[x,.012,z],axes);
              lampuBuritan(gas<-.08,[x,.012,z],axes);
              for(const u of sumbuKupe)for(const s of [-1,1])
                draw(banRingan,lokal(u,tinggiRoda,s*jarakRoda(u)),axes);
            }
          });
          gl.uniform2f(uniform.pikselLayar,1/canvas.width,1/canvas.height);
          gl.uniform1i(uniform.aspalBasah,1);
        }
        gl.uniform2f(uniform.ukuranFilm,1/canvas.width,1/canvas.height);
        gl.uniform1i(uniform.film,canvas.dataset.film==="ya"&&canvas.dataset.ringan!=="ya");
        kamera(eye,aim,skala);
        gl.uniform1i(uniform.aspalBasah,0);
      }
      const petaJalan=!!kotaBebas&&mode===1&&!foto?.garasi&&canvas.dataset.hemat!=="ya"&&
        canvas.dataset.irit!=="ya"&&canvas.dataset.pantul!=="tidak";
      const pakaiKubus=(petaJalan||foto?.garasi&&foto.ruko==null)&&!dalamKabin&&turunan&&
        canvas.dataset.ringan!=="ya"&&rekamDistrik(x,z,basah,petaJalan);
      canvas.catTersedia=!!pakaiKubus;
      if(tumpangan){
        const [u,w,a]=tumpangan[1],depan=[cos(a),0,sin(a)],luar=[sin(a),0,-cos(a)];
        const mataBus=plus([u,1.31,w],plus(mul(depan,-.59),mul(luar,.23)));
        const pandang=plus(mul(luar,6),mul(depan,toleh));
        kameraJalan(mataBus,plus(mataBus,pandang),1.43);
        if(basah>0){
          // Proyeksi sisi dalam karet jendela ke kanvas hujan.
          const arah=unit(pandang);
          const kanan=unit(cross(Y,arah));
          const proyeksi=(x,y)=>{
            const d=plus(mul(depan,x+.59),mul(luar,.64));
            // Saat menoleh, ujung kaca di belakang mata harus tetap di luar bingkai.
            const skala=1.43/Math.max(.1,dot(d,arah));
            return [480*(1+dot(d,kanan)*skala*canvas.height/canvas.width),270*(1-(y+.011-1.31)*skala)];
          };
          canvas.kacaAngkot=[[-2.01,-1.10],[-.96,.03],[.17,1.46]].map(([l,r])=>
            [proyeksi(l,1.022),proyeksi(r,1.022),proyeksi(r,1.61),proyeksi(l,1.61)]);
        }
        if(!jendelaAngkot)jendelaAngkot=buatJendelaAngkot();
        draw(jendelaAngkot,[u,.011,w],[...depan,...Y,...mul(luar,-1)]);
      }else if(dalamKabin){
        // Pada layar tegak tarik mata ke belakang dan ke tengah kabin.
        const rasio=canvas.width/canvas.height;
        const tegak=kotaBebas&&!foto?Math.min(1,Math.max(0,(1.13-rasio)/.66)):0;
        const arah=foto?foto.sudut:.053*tegak, tinggi=foto?-.62:.07-.64*tegak;
        const mundur=-.14-.29*tegak,samping=-.31+.177*tegak;
        const skala=1.42*(foto?foto.zoom:1)-.45*tegak;
        canvas.kacaDepan={arah,skala,kemiringan:(1.205-tinggi)/7.14,aspek:canvas.height/canvas.width};
        kameraJalan(lokal(mundur,1.205,samping),lokal(7.14*cos(arah)+mundur,tinggi,samping+7.14*sin(arah)),skala);
      }else if(foto?.sudutKota!=null){
        // Kamera tetap di balik kanstin dalam, bergerak menoleh mengikuti kupe.
        const i=foto.sudutKota,s=i<2?1:-1,t=i===0||i===3?-1:1;
        const mataTepi=[s*(a-9),1.32,t*(b-9)];
        const fokusTepi=[x,.98,z];
        kameraJalan(mataTepi,fokusTepi,Math.min(2.14,1.7*canvas.width/canvas.height));
      }else if(foto?.ruko!=null){
        // Pandangan dari trotoar. Jarak parkir dan posisi balap tetap.
        const u=foto.ruko,aspek=canvas.height/canvas.width;
        const papanAktif=foto.bacaPapan&&papanRuko.get(u);
        if(papanAktif){
          const tulisan=papanAktif.pusat;
          canvas.isiPapan=papanAktif.isi;
          const mata=plus(tulisan,[.38*sin(foto.sudut),.055,1.37]);
          kameraJalan(mata,tulisan,1.82*Math.min(foto.zoom,1.13)/Math.max(1,aspek*.62));
        }else kameraJalan([u+4*sin(foto.sudut),1.62,-65.8],[u,1.93,-71],1.17*foto.zoom/Math.max(1,aspek*.82));
      }else if(foto?.roda){
        const r=1.11*Math.max(1,canvas.height/canvas.width);
        kameraJalan(lokal(asM4+r*sin(foto.sudut),.49,-.915-r*cos(foto.sudut)),
          lokal(asM4,.35,-.915),2.22*foto.zoom);
      }else if(foto){
        const r=foto.jarak;
        const tinggiFoto=foto.pendopo?1.66:foto.etalase?1.3:foto.kuliner?1.1:.78;
        const bidik=Math.max(.78,tinggiFoto/Math.max(1,(foto.zoom||1)*1.25));
        const mataFoto=mata(r,studio?1.19+.13*(r-5.1):(foto.kuliner?2.35:1.24)+.32*(r-4));
        const pusatFoto=lokal(studio?.04:.12,studio?.712:bidik,0);
        const skalaFoto=(studio?2.26:1.96)*(foto.zoom||1);
        kameraJalan(mataFoto,pusatFoto,skalaFoto);
        if(foto.kuliner){
          // Uji kedua ujung kanopi dalam proyeksi kamera yang benar.
          const arah=unit(sub(pusatFoto,mataFoto)),kanan=unit(cross(Y,arah)),atas=cross(arah,kanan);
          canvas.sasaranFoto=kuliner.find(g=>{
            if(Math.hypot(x-g.x,z-g.z)>15||(g.z-mataFoto[2])*g.s<3)return false;
            return [-1.65,1.65].every(dx=>{
              const d=sub([g.x+dx,2.28,g.z-.91*g.s],mataFoto);
              const depan=dot(d,arah);
              return depan>1&&depan<25&&Math.abs(dot(d,kanan))*skalaFoto*canvas.height/canvas.width<.93*depan&&
                Math.abs(dot(d,atas))*skalaFoto<.92*depan;
            });
          })||null;
        }
      }
      else if(mode===0) kamera(mata(13,11),lokal(5,.4,0),1.54);
      else if(mode===1){
        const k=kejar.sampel(canvas.dataset.dinamis==="ya",waktu,sudut,x,z,fokus[3],kotaBebas?steer:null);
        const dekat=data.motor&&canvas.width>canvas.height*1.12;
        let jarak=dekat?5.95:7;
        // Saat berputar, jaga mata kamera di sisi dalam jemuran dan teras.
        const belakang=-sin(k.arah);
        if(kotaBebas&&Math.abs(belakang)>.01)for(const gang of kotaBebas.ruasGang){
          // Lebarkan jarak bertahap saat keluar dari celah antarrumah.
          const masuk=Math.min(1,(x-gang.barat)/6,(gang.timur-x)/6,7-Math.abs(z-gang.z));
          if(masuk<=0)continue;
          const ruang=(belakang<0?3.33:4.18)-Math.sign(belakang)*(z-gang.z);
          const aman=Math.min(jarak,Math.max(2.85,ruang/Math.abs(belakang)));
          jarak+=(aman-jarak)*masuk*masuk*(3-2*masuk);
        }
        // Jaga kedua tepi jalan tetap terlihat saat ponsel tegak.
        const batasLensa=Math.min(1,1.23*canvas.width/canvas.height);
        kameraJalan([x-jarak*cos(k.arah),k.tinggi-(dekat?1.02:0),z-jarak*sin(k.arah)],
          lokal(4,k.bidik+(dekat?.26:0),k.samping),k.skala*batasLensa);
      }
      else if(mode===2) kamera(mata(4,36),lokal(7,0,0),1.55);
      else if(mode===3){
        const jarakPandang=Math.max(130,204*canvas.height/canvas.width);
        kamera([0,jarakPandang,-jarakPandang*.48],[0,0,-8],1.52);
      }
      teduh(x,z,yaw,false,true);
      function gambarLampu(){
        if(malam&&canvas.dataset.ringan!=="ya"){
          if(canvas.dataset.volume==="ya"&&!dalamKabin)
            for(const s of [-.56,.56])kerucut(lokal(2.37,.606,s),[dir[0],-.051,dir[2]],8.8,.108,1.04,26,.104);
          pantulLampu(fokus,"utama",basah);
          for(const [,f,jenis] of rombongan){
            if(jenis!=="motor"&&(jenis==="angkot"||jenis==="sedan"||Math.hypot(f[0]-x,f[1]-z)>=2.75))
            {
              if(canvas.dataset.volume==="ya"&&Math.hypot(f[0]-x,f[1]-z)<38){
                const u=cos(f[2]),v=sin(f[2]);
                for(const s of [-.55,.55])kerucut([f[0]+2.18*u-v*s,.61,f[1]+2.18*v+u*s],[u,-.054,v],7.5,.12,.89,26,.075);
              }
              pantulLampu(f,jenis,basah);
            }
          }
          if(verts.length){
            gl.enable(gl.BLEND);
            gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
            gl.depthMask(false);
            draw(upload(pantulan));
            gl.depthMask(true);
            gl.disable(gl.BLEND);
          }
        }
      }
      function pembeliKios(pusat,s,jenis,cermin){
        // Berdiri di atas teras, menghadap meja. Telapak tetap menapak
        // ketika bahu mengangkat lengan untuk menunjuk barang.
        const u=pusat[0]-s*1.23,v=30+s*4.21,dasar=.093;
        const model=jenis%3,poros=[0,0,s,0,1,0,-s,0,0];
        const fase=waktu*1.43+jenis*2.7;
        const tunjuk=Math.max(0,sin(fase))**2;
        const lihat=s*PI/2-.38+.18*sin(fase*.7)+.22*tunjuk;
        if(!cermin&&canvas.dataset.kontak!=="tidak"){
          gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
          gl.depthMask(false);
          draw(warga.bayang,[u,.094,v],poros);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
        draw(warga.badan[model],[u,dasar,v],poros);
        draw(warga.kepala[model],[u,dasar+1.49,v+s*.02],
          [cos(lihat),0,sin(lihat),0,1,0,-sin(lihat),0,cos(lihat)]);
        for(const sisi of [-1,1]){
          const kaki=u-s*sisi*.089;
          draw(warga.paha,[kaki,dasar+.82,v],poros);
          draw(warga.betis,[kaki,dasar+.44,v],poros);
          const r=sisi<0?.18+1.03*tunjuk:.06+.04*sin(fase);
          draw(warga.lengan[model],[u-s*sisi*.19,dasar+1.31,v],
            [0,sin(r),s*cos(r),0,cos(r),-s*sin(r),-s,0,0]);
        }
      }
      function gambarRombongan(cermin=false){
        if(sepeda)gambarBecak(cermin);
        for(const {pusat:p,s,i} of perajin){
          const d2=(p[0]-x)**2+(p[2]-z)**2;
          if(d2>38*38)continue;
          const a=s*cos(.45),b=s*sin(.45),poros=[a,0,b,0,1,0,-b,0,a];
          draw(pembatik.alat,p,poros);
          if(canvas.dataset.rinciKota==="tidak"||canvas.dataset.ringan==="ya"||
             d2>(canvas.dataset.hemat==="ya"?12:24)**2)continue;
          draw(pembatik.badan,p,poros);
          // Putar lengan di siku sejajar normal kain. Ujung canting menelusuri lingkaran.
          const fase=waktu*1.62+i,r=fase-.75*sin(fase),u=cos(r),v=sin(r);
          draw(pembatik.tangan,plus(p,[.216*a+.19*b,.27,.216*b-.19*a]),
            [a,0,b,-b*v,u,a*v,-b*u,-v,a*u]);
        }
        if(warga&&canvas.dataset.rinciKota!=="tidak"&&canvas.dataset.ringan!=="ya"){
          const batas=canvas.dataset.hemat==="ya"?19:38;
          if(kedai&&(x-20.43)**2+(z-24.17)**2<batas*batas)gambarKedai(waktu);
          if(penjaga&&(x+84.5)**2+(z+21)**2<batas*batas){
            const p=[-84.5,.69,-21.04];
            draw(penjaga.badan,p,[0,0,-1,0,1,0,1,0,0]);
            for(const s of [-1,1]){
              const r=s<0?-.56:-.24+.49*sin(waktu*2.8);
              draw(penjaga.tangan,plus(p,[.19*s,.27,-.216]),[0,sin(r),-cos(r),0,cos(r),sin(r),1,0,0]);
            }
          }
          for(const {pusat,s,jenis,lampion} of lapak){
            if((pusat[0]-x)**2+(pusat[2]-z)**2>batas*batas)continue;
            if(lampion){
              // Hadap jalan, jangkau baki dari belakang meja, lalu angkat tangan.
              if(Math.abs(pusat[0]-x)>23||s*(z-pusat[2])>0)continue;
              if(jenis!==2&&jenis!==4&&canvas.dataset.hemat!=="ya"&&
                  (pusat[0]-x)**2+(pusat[2]-z)**2<18*18)pembeliKios(pusat,s,jenis,cermin);
              const fase=waktu*2.4+jenis*1.7;
              const p=plus(pusat,[.065*sin(fase*.5),0,0]);
              draw(pedagang.badan[jenis%2],p,[0,0,-s,0,1,0,s,0,0]);
              for(const sisi of [-1,1]){
                const r=sisi<0?-.47:-.16+.37*sin(fase);
                draw(pedagang.lengan,plus(p,[.205*s*sisi,1.1,-.23*s]),
                  [0,sin(r),-s*cos(r),0,cos(r),s*sin(r),s,0,0]);
              }
              continue;
            }
            draw(pedagang.badan[jenis%2],pusat,[s,0,0,0,1,0,0,0,s]);
            for(const sisi of [-1,1]){
              const ayun=sisi<0?-.19:-.18+.48*(.5+.5*sin(waktu*5+pusat[2]));
              const a=cos(ayun),b=sin(ayun);
              draw(pedagang.lengan,plus(pusat,[.23*s,1.1,.205*s*sisi]),
                [s*a,b,0,-s*b,a,0,0,0,s]);
            }
          }
          for(const [i,[px,pz,arahJalan,rentang=15]] of jalurWarga.entries()){
            // Bergerak bolak-balik hanya di antara dua simpang, tanpa menyeberang.
            const t=(waktu*(1.12+.09*(i%4))+i*13+(pz<0?19:5))%(4*rentang);
            const dekatUjung=Math.min(t,Math.abs(t-2*rentang),4*rentang-t);
            const lurus=rentang-Math.abs(t-2*rentang);
            const jarak=lurus-Math.sign(lurus)*Math.max(0,.5-dekatUjung)**2;
            const u=px+(arahJalan?0:jarak),v=pz+(arahJalan?jarak:0);
            if((u-x)**2+(v-z)**2>batas*batas)continue;
            const hadap=arahJalan+PI*(Math.min(1,Math.max(0,t-2*rentang+.5))+Math.max(0,t-4*rentang+.5)+Math.min(0,t-.5));
            const a=cos(hadap),b=sin(hadap),jenis=(i+(pz<0?1:0))%3;
            const poros=[a,0,b,0,1,0,-b,0,a];
            const fase=t*tau*Math.round(4*rentang/1.5)/(4*rentang);
            const langkah=Math.min(1,dekatUjung*2);
            const ayun=langkah*sin(fase);
            const dasar=.105-.056*ayun**2;
            if(!cermin&&canvas.dataset.kontak!=="tidak"){
              gl.enable(gl.BLEND);
              gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
              gl.depthMask(false);
              draw(warga.bayang,[u+(malam?0:.12),.072,v],poros);
              gl.depthMask(true);
              gl.disable(gl.BLEND);
            }
            draw(warga.badan[jenis],[u,dasar,v],poros);
            // Pandangan singkat ke mobil atau becak terdekat. Redam saat
            // kendaraan lewat di belakang agar kepala tidak menyentak.
            let arahMata=0,total=0;
            function lirik(dx,dz){
              const d=Math.max(.01,Math.hypot(dx,dz));
              const depan=(a*dx+b*dz)/d;
              const bobot=Math.max(0,Math.min(1,(10-d)/5,(depan+.85)*2))**2;
              arahMata+=bobot*(a*dz-b*dx)/d;
              total+=bobot;
            }
            lirik(x-u,z-v);
            const sep=kotaBebas.becak;
            if(sep)lirik(sep.x-u,sep.z-v);
            const toleh=hadap+arahMata/Math.max(1,total)+.052*sin(fase);
            const ca=cos(toleh),sa=sin(toleh);
            draw(warga.kepala[jenis],[u+.02*a,dasar+1.49,v+.02*b],[ca,0,sa,0,1,0,-sa,0,ca]);
            const miring=r=>[a*cos(r),sin(r),b*cos(r),-a*sin(r),cos(r),-b*sin(r),-b,0,a];
            draw(warga.lengan[jenis],[u+b*.19,dasar+1.31,v-a*.19],miring(.35*ayun));
            if(basah>.1){
              draw(warga.genggam[jenis],[u,dasar,v],poros);
              draw(warga.payung[jenis],[u,dasar,v],poros);
            }else draw(warga.lengan[jenis],[u-b*.19,dasar+1.31,v+a*.19],miring(-.35*ayun));
            for(const kaki of [-1,1]){
              const sudut=.38*kaki*ayun;
              const pinggul=[u-b*kaki*.089,dasar+.82,v+a*kaki*.089];
              draw(warga.paha,pinggul,miring(sudut));
              const lutut=plus(pinggul,[a*.38*sin(sudut),-.38*cos(sudut),b*.38*sin(sudut)]);
              draw(warga.betis,lutut,miring(sudut-.46*langkah*Math.max(0,kaki*cos(fase))));
            }
          }
        }
        if(sinyal){
          if(!pelican)pelican=buatPenyeberangan();
          const lokasi=[sinyal.x,0,sinyal.z];
          draw(pelican.rangka,lokasi);
          draw(sinyal.merah?pelican.merah:pelican.hijau,lokasi);
        }
        const sorotAktif=malam&&canvas.dataset.ringan!=="ya"&&rombongan.length>0;
        if(sorotAktif)gl.uniform1i(uniform.sorotArus,1);
        for(const [id,f,jenis] of rombongan){
          if(tumpangan&&id===tumpangan[0])continue;
          const [u,w,th]=f;
          // Sembunyikan bodi yang bertumpuk dengan mobil fokus. Semua posisi tetap ada di peta.
          if(jenis==="angkot"||jenis==="sedan"){
            if(!cermin)teduh(u,w,th,false,false,jenis==="angkot");
            const axes=[cos(th),0,sin(th),0,1,0,-sin(th),0,cos(th)];
            const bak=pikap&&jenis==="sedan"&&(id===2||id===4)?pikap[id/2-1]:null;
            draw(jenis==="angkot"?angkot:bak||lain[id%3],[u,.011,w],axes);
            if(jenis==="angkot"&&!cermin&&canvas.dataset.ringan!=="ya"&&Math.hypot(u-x,w-z)<34){
              if(!detailAngkot)detailAngkot=buatDetailAngkot();
              draw(detailAngkot,[u,.011,w],axes);
            }
            if(jenis==="angkot"&&(f[6]==="Ke halte"||f[6]==="Di halte")&&Math.floor(waktu*2.5)%2===0)
              draw(seinAngkot,[u,.011,w],axes);
            if(f[5]<-.4)draw(jenis==="angkot"?remAngkot:bak?remPikap:remSedan,[u,.011,w],axes);
            continue;
          }
          if(Math.hypot(u-x,w-z)<(jenis==="motor"?1.65:2.75)) continue;
          if(!cermin)teduh(u,w,th,jenis==="motor");
          if(jenis==="motor"){
            gambarMotor(f,f[6]);
            continue;
          }
          draw(lain[id%3],[u,.011,w],[cos(th),0,sin(th),0,1,0,-sin(th),0,cos(th)]);
        }
        if(sorotAktif)gl.uniform1i(uniform.sorotArus,0);
      }
      gambarRombongan();
      for(let j=1;j<jejak.length;j++){
        const [p,q]=jejak[j-1],[u,v]=jejak[j];
        const d=Math.hypot(u-p,v-q);
        if(d<.001)continue;
        const dx=(q-v)*.112/d,dz=(u-p)*.112/d;
        face([p+dx,.093,q+dz],[u+dx,.093,v+dz],[u-dx,.093,v-dz],[p-dx,.093,q-dz],0xffb33e);
      }
      if(sensor)for(let i=0;i<7;i++){
        const d=sensor[i]*40,theta=yaw+data.sudut[i];
        if(d<.001)continue;
        const end=[x+d*cos(theta),.159,z+d*sin(theta)];
        const k=d<8?0xff7647:0x51ffe2;
        tube([x,.159,z],end,.039,k,.066,4);
        tube(end,plus(end,[0,.41,0]),.116,k,.083,5);
      }
      // Prediksi pada saat keputusan, bukan jejak yang diambil dari masa depan.
      if(rencana){
        for(let i=1;i<rencana.jalur.length;i+=2){
          const [p,q]=rencana.jalur[i-1],[u,v]=rencana.jalur[i];
          if(Math.hypot(u-p,v-q)>.01)tube([p,.19,q],[u,.19,v],.085,0x51ffe2,.085,5);
        }
        if(rencana.titik){
          const [p,q]=rencana.titik;
          for(const s of [-1,1])tube([p-1,.25,q+s],[p+1,.25,q-s],.15,0xff7647,.15,6);
        }
      }
      if(verts.length) draw(upload(jalur));
      // Satu unggahan titik untuk seluruh kendaraan dekat. Lampu rem
      // mengikuti kendaraan asal setiap tetes, termasuk saat tinjau ulang.
      const airArus=canvas.dataset.ciprat!=="tidak"&&basah>.01&&canvas.dataset.ringan!=="ya"&&!foto?.garasi&&(foto||mode===1||mode===4);
      if(airArus){
        for(const [id,f,jenis] of rombongan){
          if((jenis!=="angkot"&&jenis!=="sedan")||f[3]<=3)continue;
          const [u,w,th,laju]=f;
          if(Math.hypot(u-mataAktif[0],w-mataAktif[2])>22)continue;
          const maju=cos(th),samping=sin(th);
          const sekitar=(a,h,b)=>[u+a*maju-b*samping,h,w+a*samping+b*maju];
          semprotBan(sekitar,laju,basah,waktu+.079*(id+1),f[5]<-.4?1:-1);
        }
      }
      if(ciprat)semprotBan(lokal,fokus[3],basah,waktu,0,steer);
      const tetes=canvas.dataset.tetes==="ya"&&basah>.02&&canvas.dataset.ringan!=="ya";
      if(tetes){
        const radius=canvas.dataset.hemat==="ya"?5:9;
        const ix=Math.floor(x),iz=Math.floor(z);
        for(let i=ix-radius;i<=ix+radius;i++)
          for(let j=iz-radius;j<=iz+radius;j++)pusatTetes(i,j,waktu,basah);
      }
      if(ciprat||airArus||tetes)gambarPercikan();
      if(dalamKabin&&kabin){
        gambarLampu();
        if(kotaBebas&&instrumen?.wiper){
          if(basah>.01&&canvas.dataset.hujan==="ya"&&canvas.dataset.hemat!=="ya"&&canvas.dataset.ringan!=="ya")
            hujanJalan(x,z,dir,fokus[3],basah,waktu);
          if(canvas.dataset.kaca==="ya"){
            if(!penyapu)penyapu=buatPenyapu();
            penyapu([x,0,z],axes,waktu,fokus[3],instrumen.wiper);
          }
        }
        draw(kabin,[x,0,z],axes);
        if(kotaBebas&&instrumen?.bawaan){
          const {nama,diambil}=instrumen.bawaan;
          const masuk=halusKedai((waktu-diambil)/.58);
          const letak=lokal(.682-.065*(1-masuk),.828+.055*(1-masuk),.256+.24*(1-masuk));
          const skala=axes.map(v=>v*.55);
          draw(gelas(nama),letak,skala);
          draw(kedai.tutup,letak,skala);
        }
        if(!navigasi)navigasi=buatNavigasi();
        canvas.instrumen=instrumen||{x,z,yaw,siap:true,pedal:0};
        navigasi([x,0,z],axes,canvas.instrumen);
        const putar=t=>[...dir,...plus(mul(Y,cos(t)),mul(left,sin(t))),
          ...sub(mul(left,cos(t)),mul(Y,sin(t)))];
        // Kolom miring ke arah mata pengemudi. Jarum tetap pada bidang instrumen.
        const miring=.42,belok=steer*2.34;
        const porosSetir=sub(mul(dir,cos(miring)),mul(Y,sin(miring)));
        const atasSetir=plus(mul(Y,cos(miring)),mul(dir,sin(miring)));
        draw(setirKabin,lokal(.414,.658,-.31),[...porosSetir,
          ...plus(mul(atasSetir,cos(belok)),mul(left,sin(belok))),
          ...sub(mul(left,cos(belok)),mul(atasSetir,sin(belok)))]);
        draw(jarum,lokal(.518,.889,-.449),putar(1.18-2.36*(kotaBebas?Math.abs(fokus[3]):fokus[3])/data.vmax));
        draw(jarum,lokal(.518,.889,-.171),putar(1.18-2.36*Math.max(0,gas)));
        const kmj=String(Math.min(999,Math.max(0,Math.round((kotaBebas?Math.abs(fokus[3]):fokus[3])*3.6))));
        for(let i=0;i<kmj.length;i++)
          draw(angkaKabin[kmj[i]],lokal(.519,.909,-.31+((kmj.length-1)/2-i)*.046),axes);
        // Spion memakai posisi kendaraan saat ini dan proyeksi horizontal terbalik.
        // Hindari penggambaran kota kedua di mode ringan dan layar sempit.
        const spionTerlihat=!foto||Math.abs(foto.sudut)<.42;
        if(canvas.dataset.ringan!=="ya"&&canvas.clientWidth>=560){
          if(!spionTerlihat)return;
          const w=Math.round(canvas.width*.27),h=Math.round(w*.245);
          const u=Math.round((canvas.width-w)/2),v=canvas.height-h-Math.round(60*canvas.width/canvas.clientWidth);
          canvas.spion=[(u-4)/canvas.width,(canvas.height-v-h-4)/canvas.height,
            (w+8)/canvas.width,(h+8)/canvas.height];
          gl.enable(gl.SCISSOR_TEST);
          try{
            gl.scissor(u-4,v-4,w+8,h+8);
            gl.clearColor(.04,.055,.065,0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.viewport(u,v,w,h);
            gl.scissor(u,v,w,h);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            kamera(lokal(-1.86,1.32,0),lokal(-15,.68,0),3.55,-h/w);
            gambarRombongan();
            gambarLampu();
          }finally{
            gl.disable(gl.SCISSOR_TEST);
            gl.viewport(0,0,canvas.width,canvas.height);
          }
        }
        return;
      }
      if(pakaiKubus)gl.uniform1i(uniform.pantulanKota,1);
      const catJalan=turunan&&canvas.dataset.ringan!=="ya"&&(foto?!foto.garasi:mode===1);
      const catLogam=catJalan||(pakaiKubus&&foto.metalik!==false);
      if(catLogam)gl.uniform1i(uniform.metalik,1);
      const jauh=studio&&!foto&&(mode===0||canvas.dataset.irit==="ya");
      draw(jauh?studio.jauh:utama,[x,.012,z],axes);
      if(studio?.lensa&&!jauh&&foto&&cos(rotasi)<.23){
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.depthMask(false);
        try{draw(studio.lensa,[x,.012,z],axes);}
        finally{gl.depthMask(true);gl.disable(gl.BLEND);}
      }
      if(catLogam)gl.uniform1i(uniform.metalik,0);
      // Batas foto mengikuti jarak kamera Kejar. Garasi tetap rinci saat zoom keluar.
      const lihatDetail=foto?(foto.garasi||foto.jarak<=7):mode===1;
      if(!studio&&lihatDetail&&!dalamKabin&&canvas.dataset.ringan!=="ya"){
        if(!aksesori)aksesori=aksesoriKupe();
        draw(aksesori,[x,.012,z],axes);
      }
      lampuBuritan(gas<-.08,[x,.012,z],axes);
      const roll=-jarak/(studio?.354:radiusBan);
      const sederhana=canvas.dataset.ringan==="ya"||(!foto&&(mode===2||mode===3))||
        jauh||(studio&&canvas.dataset.irit==="ya");
      for(const u of sumbuKupe) {
        const th=yaw+(u>0?steer*PI/6:0);
        const d=[cos(th),0,sin(th)];
        const w=[...plus(mul(d,cos(roll)),mul(Y,sin(roll))),
                 ...plus(mul(d,-sin(roll)),mul(Y,cos(roll))),-sin(th),0,cos(th)];
        const poros=[...d,...Y,-sin(th),0,cos(th)];
        for(const s of [-1,1]){
          const pusat=lokal(u,tinggiRoda,s*jarakRoda(u));
          draw(sederhana?banRingan:studio?studio.roda:banMobil,pusat,w);
          if(!sederhana)draw(studio?studio.kaliper:kaliper,pusat,poros);
          if(foto?.roda&&!sederhana&&u>0&&s<0){
            if(!detailBan)detailBan=buatDetailBan();
            draw(detailBan.putar,pusat,w);
            draw(detailBan.tetap,pusat,poros);
          }
        }
      }
      gambarLampu();
      if(!foto&&mode===1&&basah>.01&&canvas.dataset.hujan==="ya"&&
         canvas.dataset.ringan!=="ya"&&canvas.dataset.hemat!=="ya"){
        hujanJalan(x,z,dir,fokus[3],Math.min(1,basah),waktu);
        canvas.hujanRuang=true;
      }
    }
    return (...args)=>{
      pakaiPijar=false;
      try{
        renderMobil(...args);
        if(pakaiPijar)pijarLayar.gabung();
      }finally{
        if(pakaiPijar)gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
    };
  }


  // Motor sport dan pengendara. Titik putar di bidang kontak ban.
  const cat=data.motor?0x18dca1:0xff762e, ban=0x171c25, velg=0xf3aa42, baja=0xb1bed0;
  const radius=.325;
  const roda=(r,w,c)=>tube([0,0,-w],[0,0,w],r,c,r,24);
  roda(radius,.098,ban);roda(.242,.104,velg);roda(.211,.108,hitam);roda(.092,.115,baja);
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const a=tau*i/5;
    tube([.07*cos(a),.07*sin(a),.111*s],[.214*cos(a+.28),.214*sin(a+.28),.111*s],
         .018,i===0?cat:baja,.011,5);
  }
  const rodaUtuh=upload();
  // Hanya untuk kamera dekat Lab Motor. Roda arena tetap memakai mesh sederhana.
  function rodaSport(){
    const n=36;
    const titik=(i,r,z)=>[r*cos(i*tau/n),r*sin(i*tau/n),z];
    function bidang(r,z,ujung,sisi,warna,k){
      for(let i=0;i<n;i++){
        face(titik(i,r,z),titik(i+1,r,z),titik(i+1,ujung,sisi),titik(i,ujung,sisi),warna,k);
      }
    }
    roda(.052,.113,baja);
    bidang(.201,-.058,.201,.058,hitam,.85);
    for(const s of [-1,1]){
      // Penampang ban membulat dari tapak ke bibir pelek.
      bidang(radius,0,.316,s*.044,ban,1.18);
      bidang(.316,s*.044,.291,s*.076,ban,.94);
      bidang(.291,s*.076,.252,s*.081,ban,.8);
      bidang(.252,s*.081,.229,s*.062,ban,1.05);
      bidang(.229,s*.062,.219,s*.064,velg,1.13);
      bidang(.219,s*.064,.201,s*.058,0x374358,.92);
      bidang(.158,s*.089,.107,s*.089,baja,.86);
      bidang(.154,s*.09,.151,s*.09,0x647384,1);
      for(let i=0;i<6;i++){
        const j=i*6;
        for(const belok of [-1,1]){
          tube(titik(j,.047,s*.032),titik(j+belok*1.35,.209,s*.046),.018,0x475466,.009,5);
        }
        tube(titik(j,.048,s*.078),titik(j+1,.115,s*.084),.012,0x525967,.019,5);
        tube(titik(j,.119,s*.087),titik(j,.119,s*.094),.007,velg,.007,6);
        for(let k=0;k<3;k++){
          const a=j+2*k;
          tube(titik(a,.141,s*.089),titik(a,.141,s*.091),.005,hitam,.005,5);
        }
      }
    }
    return upload();
  }
  const rodaDekat=data.motor?null:rodaSport();
  for (const x of [-.7,.7]){
    for(const s of [-1,1]){
      tube([x,radius,.125*s],[x<0?0:.44,x<0?.43:1.04,.125*s],.043,x<0?baja:velg);
    }
  }
  tube([-.07,.3,-.23],[-.07,.3,.23],.2,ban);
  if(data.motor){
    tube([-.7,.51,-.245],[.03,.26,-.245],.091,baja,.053);
    tube([-.72,.52,-.245],[-.70,.51,-.245],.066,ban);
  }else{
    // Pipa, pelindung panas, dua pengikat dan ujung knalpot.
    const pipa=t=>[-.766+t,.544-.37*t,-.237];
    tube(pipa(.32),pipa(.88),.045,0x726860,.034,12);
    tube(pipa(.04),pipa(.405),.081,0x2d3947,.072,16);
    for(const t of [.048,.33]) tube(pipa(t),pipa(t+.026),.084,baja,.082,16);
    tube(pipa(0),pipa(.045),.06,0x747f8b,.081,16);
    tube(pipa(-.008),pipa(.002),.046,ban,.046,16);
    for(const s of [-1,1]){
      // Sepatbor depan mengitari ban, dengan ruang untuk putaran roda.
      const titik=(a,z,r)=>[.7+r*cos(a),radius+r*sin(a),z*s];
      for(let i=0;i<14;i++){
        const a=.8+.145*i,b=a+.145;
        face(titik(a,0,.367),titik(b,0,.367),titik(b,.086,.347),titik(a,.086,.347),cat,1.04);
        face(titik(a,.086,.347),titik(b,.086,.347),titik(b,.101,.31),titik(a,.101,.31),hitam);
      }
      tube([-.79,.619,.10*s],[-.24,.65,.13*s],.029,hitam);
      tube([-.45,.61,.114*s],[-.12,.435,.122*s],.017,baja);
      tube([-.54,.686,.11*s],[-.18,.44,.126*s],.018,cat);
    }
  }
  oval(.16,.62,0,.52,.32,.26,cat);
  oval(.48,.86,0,.29,.23,.25,cat);
  oval(.63,.85,0,.16,.093,.206,0xfffce9);
  oval(.45,1.02,0,.185,.19,.22,0x384e67);
  if(data.motor)tube([-.87,.94,0],[0,.64,0],.13,cat,.245);
  else{
    // Panel samping dan jok bertingkat.
    for(const s of [-1,1]){
      const panel=(a,b,c,d,warna,k=1)=>face(...[a,b,c,d].map(([x,y,z])=>[x,y,z*s]),warna,k);
      const ekor=[-.94,.996,.125], bawah=[-.89,.907,.125], tengah=[-.4,.855,.195];
      panel(ekor,[-.54,.956,.17],tengah,bawah,cat);
      panel(bawah,tengah,[-.17,.625,.18],[-.6,.795,.13],0x303c4b);
      panel(ekor,[-.54,.956,.17],[-.54,.956,0],[-.94,.996,0],cat,1.16);
      panel(bawah,[-.6,.795,.13],[-.6,.795,0],[-.89,.907,0],hitam);
      panel([-.92,.967,.131],[-.6,.934,.17],[-.52,.891,.187],[-.76,.925,.154],putih);
      const p=[.48,.871,.231], q=[.342,.483,.253], r=[.036,.373,.209];
      panel(p,[.605,.737,.18],q,[.132,.71,.278],cat,1.05);
      panel([.132,.71,.278],q,r,[.036,.632,.25],0x29374a);
      panel([.151,.698,.282],[.48,.867,.236],[.448,.802,.25],[.191,.665,.284],putih);
      panel([.218,.645,.287],[.425,.743,.257],[.375,.69,.274],[.197,.614,.283],hitam);
      tube([.24,.579,.264*s],[.357,.647,.269*s],.009,baja);
      tube([.235,.55,.264*s],[.342,.611,.269*s],.009,baja);
    }
    oval(-.689,.971,0,.187,.045,.142,hitam,16);
  }
  oval(-.29,.833,0,.47,.104,.199,hitam);
  if(data.motor)box(-.93,.968,0,.06,.079,.26,0xff2d21);
  else{
    box(-.93,.968,0,.06,.089,.28,0x1c2531);
    tube([-.89,.936,0],[-.873,.795,0],.034,hitam);
    for(const s of [-1,1]){
      tube([-.96,.953,0],[-.961,.996,s*.126],.016,0x9b1623,.022,6);
      box(-.875,.86,.185*s,.054,.04,.074,0xf2a600);
      tube([-.87,.86,.09*s],[-.87,.86,.17*s],.012,hitam);
      // Kaliper terpasang di garpu dan lengan ayun, terpisah dari putaran cakram.
      for(const x of [-.7,.7]){
        const dx=x>0?-.101:.101;
        box(x+dx,radius+.083,s*.11,.078,.092,.049,0xb12222);
        tube([x,radius,.126*s],[x+dx,radius+.081,.126*s],.017,0x455569);
        tube([x+dx,radius+.083,.133*s],[x+dx,radius+.083,.14*s],.016,baja);
      }
    }
  }
  box(-.87,.767,0,.05,.141,.245,ban);
  box(-.9,.775,0,.011,.038,.175,putih);
  tube([.37,1,-.39],[.37,1,.39],.025,baja);
  // Kaki, jaket balap, lengan, sarung tangan dan helm.
  for(const s of [-1,1]){
    tube([-.29,.94,s*.1],[.09,.675,s*.277],.142,hitam,.107);
    tube([.09,.675,s*.277],[-.22,.397,s*.262],.107,0x273145,.077);
    oval(-.155,.381,s*.268,.155,.08,.085,ban);
    tube([-.225,.486,s*.265],[-.16,.548,s*.265],.088,putih);
    tube([.39,1.02,s*.28],[.47,1.18,s*.415],.018,hitam);
    oval(.47,1.18,s*.415,.035,.06,.102,hitam);
  }
  const motor=upload();
  let lampuMotor;
  if(!data.motor){
    for(const s of [-1,1]){
      tube([-.974,.953,0],[-.974,.996,s*.126],.018,0xff1c17,.024,8);
      tube([-.988,.953,0],[-.988,.996,s*.113],.009,0xff7647,.009,6);
    }
    lampuMotor=upload();
  }
  tube([-.316,.921,0],[-.04,1.39,0],.18,0x163553,.25,12);
  tube([-.21,1.099,0],[-.163,1.178,0],.214,cat,.23,12);
  for(const s of [-1,1]) {
    tube([-.055,1.34,s*.2],[.083,1.075,s*.33],.11,putih,.079);
    tube([.083,1.075,s*.33],[.359,1.005,s*.34],.085,cat,.064);
    oval(.366,1.017,s*.34,.086,.07,.072,ban);
  }
  if(data.motor){
    oval(.071,1.585,0,.221,.237,.209,putih,16);
    oval(.085,1.602,0,.23,.22,.092,cat,16);
    oval(.169,1.572,0,.176,.138,.216,0x15273a,16);
  }else{
    const helm=(a,b)=>[.068+.183*cos(a)*cos(b),1.579+.193*sin(b),.161*sin(a)*cos(b)];
    for(let i=0;i<32;i++)for(let j=-6;j<6;j++){
      const a=tau*i/32,b=tau*(i+1)/32,u=j*PI/12,v=(j+1)*PI/12;
      const garis=i===15||i===16||i===0||i===31;
      const warna=j< -3?hitam:garis?cat:j===-2?0x273145:putih;
      face(helm(a,u),helm(b,u),helm(b,v),helm(a,v),warna,.91+.19*sin(u)+.08*sin(a));
    }
    oval(.16,1.578,0,.138,.086,.166,0x15273a,20);
    oval(.175,1.472,0,.115,.056,.133,putih,16);
    for(const s of [-1,1]){
      tube([.088,1.568,s*.149],[.088,1.568,s*.171],.035,hitam,.035,12);
      tube([.088,1.568,s*.17],[.088,1.568,s*.174],.019,baja,.019,10);
      oval(-.063,1.358,s*.202,.105,.102,.096,0x23364d);
      tube([.078,1.08,.33*s],[.129,1.063,.332*s],.088,hitam,.084);
    }
  }
  const rider=upload();
  oval(0,.019,0,1.23,.008,.39,0x30303c,16);
  const bayang=upload();
  const sensor=upload();
  if(data.motor) return garasiMobil();
  function gambarMotor([x,z,yaw,,lean],jarak,rodaAktif=rodaUtuh,rem=false){
    const o=[x,.02,z],dir=[cos(yaw),0,sin(yaw)],left=[-sin(yaw),0,cos(yaw)];
    const axes=angle=>[...dir,...plus(mul(Y,cos(angle)),mul(left,sin(angle))),
                       ...plus(mul(Y,-sin(angle)),mul(left,cos(angle)))];
    draw(bayang,o,axes(0));
    const roll=-jarak/radius;
    const vertikal=plus(mul(Y,cos(lean)),mul(left,sin(lean)));
    const rotasi=[...plus(mul(dir,cos(roll)),mul(vertikal,sin(roll))),
                  ...plus(mul(dir,-sin(roll)),mul(vertikal,cos(roll))),
                  ...cross(dir,vertikal)];
    for(const dx of [-.7,.7])
      draw(rodaAktif,plus(plus(o,mul(dir,dx)),mul(vertikal,radius)),rotasi);
    draw(motor,o,axes(lean));
    if(rem && lampuMotor)draw(lampuMotor,o,axes(lean));
    const angle=lean*1.12;
    const offset=ang=>mul(plus(mul(Y,cos(ang)),mul(left,sin(ang))),.92);
    draw(rider,plus(o,sub(offset(lean),offset(angle))),axes(angle));
  }
  return function render(pose,f,cam,rays,trial,index,jarak){
    if(!layar(cam?.ekspor)) return;
    const [x,z,yaw]=pose,dir=[cos(yaw),0,sin(yaw)],left=[-sin(yaw),0,cos(yaw)];
    const local=(a,b,c)=>plus(plus([x,b,z],mul(dir,a)),mul(left,c));
    const foto=typeof cam==="object"&&cam!==null;
    const eye=foto?local(cam.jarak*cos(cam.sudut),cam.tinggi,-cam.jarak*sin(cam.sudut)):
      cam===1?local(-7,27,0):cam===2?local(-2.1,1.43,-4.8):
      cam===3?local(-2.06,.96+1.35*Math.max(0,sin(pose[4])),-2.18):local(-4.9,2.39,0);
    const aim=foto?local(0,.86*cos(pose[4]),.86*sin(pose[4])):
      cam===1?local(5,0,0):cam===2?local(.53,.91,0):
      cam===3?local(-.19,.83*cos(pose[4]),.83*sin(pose[4])):local(3.6,.78,0);
    kamera(eye,aim,cam===1?1.35:1.86);
    teduh(x,z,yaw,true);
    gambarMotor(pose,jarak,cam===1?rodaUtuh:rodaDekat,f[6]<=-.005);
    if(rays || trial!==null){
      // Sensor milik frame pengambilan keputusan, tetap di titik sampelnya selama 0,1 s.
      for(let i=0;rays && i<7;i++){
        const d=f[8+i],a=f[2]+data.sudut[i];
        const end=[f[0]+d*cos(a),.115,f[1]+d*sin(a)];
        const c=d<8?0xff8a41:0x5cffe1;
        if(d>0)tube([f[0],.115,f[1]],end,.029,c,.045,4);
        tube(end,plus(end,[0,.27,0]),.088,c);
      }
      if(trial!==null) {
        const a=f[2]+data.sudut[index];
        const end=[f[0]+trial*cos(a),.22,f[1]+trial*sin(a)];
        if(trial>0)tube([f[0],.22,f[1]],end,.06,0xffcb22,.075,5);
        tube(end,plus(end,[0,.55,0]),.106,0xffcb22);
      }
      draw(upload(sensor));
    }
  };
}
