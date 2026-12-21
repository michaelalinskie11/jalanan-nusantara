"use strict";
// Seed tinggi di luar keluaran skenario() yang dibatasi hingga satu miliar.
const {uji}=require("./arus.cjs");
const fs=require("node:fs");
const hasil=[];
for(const mode of ["dry","wet","storm"]){
  for(let i=0;i<=100;i++){
    const seed=i===0?0:3100520000+i;
    const lap=campur=>uji(undefined,mode,seed,true,"lintasan",undefined,null,campur);
    hasil.push({mode,seed,dasar:lap(false),campur:lap(true)});
  }
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(hasil)+"\n",{flag:"wx"});
for(const mode of ["dry","wet","storm"]){
  const rows=hasil.filter(r=>r.mode===mode);
  for(const k of ["dasar","campur"]){
    const status={};
    for(const r of rows.slice(1))status[r[k].status]=(status[r[k].status]||0)+1;
    console.log(mode,k,"demo",rows[0][k].status,"uji",status);
  }
}
