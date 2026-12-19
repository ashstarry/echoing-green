import {readFile} from 'node:fs/promises';
import {fits} from '../runtime-cp61/metrics.mjs';
import {parseSheet} from '../../app/runtime-cp62/decision-api.mjs';
const dir='outputs/koyoi-2.0-kernel/k3/live-v2-k3b';
const rows=(await readFile(dir+'/results.jsonl','utf8')).trim().split('\n').map(JSON.parse);
const families={joyful:'fireworks bon_dance market play spring',tender:'reunion tea homecoming paper_note music',longing:'paper_note sky_lanterns train homecoming',playful:'play bon_dance shadow_play market',calm:'rest music paper_snow tea',wonder:'sky_lanterns shadow_play fireworks paper_snow'};
const inputs=await Promise.all(rows.map(async r=>{
 const {request,response}=JSON.parse(await readFile(dir+'/raw/'+r.id+'-1.json'));
 const p=parseSheet(response,request);
 return {r,s:p.staging,raw:response.answers.show};
}));
for(const cutoff of [.65,.67,.7,.75,.8,.85,.9])for(const affinity of [1.6,2,2.5,3,3.5,4,4.5,5,5.5,6,7,8,9,10,12,16,20,30,50]){
 let lantern=0,fit=0;const delta={};
 for(const {r,s,raw} of inputs){
  let show=s.show;
  if(!s.precise.length&&!s.guard.othersUnchanged&&['request','feeling','hostile','one_thing'].includes(s.reading)){
   const eligible=Object.entries(raw.probabilities).filter(([k])=>k!=='stillness');
   const p=raw.probabilities[raw.choice];
   const score=([k,v])=>v*(p<cutoff&&(raw.choice==='lantern_night'||p<.45)&&families[s.mood].split(' ').includes(k)?affinity:1);
   show=eligible.sort((a,b)=>score(b)-score(a))[0][0];
  }
  lantern+=show==='lantern_night';
  const pass=Number(fits({...r,show,precise:!!s.precise.length,reading:s.reading}));fit+=pass;
  delta[r.group]=(delta[r.group]||0)+pass-Number(fits(r));
 }
 if(lantern<=24&&Object.entries(delta).every(([k,v])=>k==='G11'||v>=-1))console.log({cutoff,affinity,lantern,fit,G11:delta.G11});
}
