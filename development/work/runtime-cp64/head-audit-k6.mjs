// Run once per mode and reference age. Results are per resident/obstacle pair per sample.
import fs from 'node:fs';
import {browserTown} from '../../app/runtime-cp64/tests/support/browser-town.mjs';
import {sampleContacts} from '../../app/runtime-cp64/scripts/head-contacts.mjs';
import {shows,compileStaging} from '../../app/runtime-cp64/src/sheet-v2.mjs';
import {beginInput,activateInput} from '../../app/runtime-cp64/src/input-session.mjs';
import {queueIntent} from '../../app/runtime-cp64/src/life-plans.mjs';
import {resolveActionItems,showFollowOns} from '../../app/runtime-cp64/src/action-availability.mjs';
import {step} from '../../app/runtime-cp64/src/simulation.mjs';
const split=process.argv.includes('--split');
const [mode,num,only]=process.argv.slice(2).filter(a=>a!=='--split'),age=Number(num);
const destination=new URL('../../../outputs/koyoi-2.0-kernel/k6/contacts-'+mode+'-'+age+(only?'-'+only:'')+'.json',import.meta.url);
const original=split?JSON.parse(fs.readFileSync(destination)):null;
const seed=age===400?90210:62417;
const reference=await browserTown(age,seed,false),base=reference.s;
// Start both options from exactly the same unmodified K5 reference save.
const {ctx,nav}=mode==='on'?await browserTown(0,seed,true):reference;
const rows=[];
for(const show of [...Object.keys(shows),'idle']){
 if(only&&only!==show)continue;
 const s=structuredClone(base),def=shows[show];ctx.life.frame(s,0);
 if(def){
  const plan=compileStaging({show,...def.defaults,place:def.place,energy:'gentle',mood:'tender',scale:'town',lead:'anyone_nearby',reading:'wish',source:'model',imagery:[],precise:[],guard:{}},{train_at_station:s.train.mode==='dwell'});
  beginInput(s,[],{listening:true});
  const {items}=showFollowOns(s,resolveActionItems(plan.items,nav.activities.objectCatalog),plan);
  const result=items.length?queueIntent(s,items,{quietResponse:true},nav.activities.objectCatalog):null;
  if(result?.accepted===false)throw Error(show+' rejected');
  activateInput(s,items,result?.receipt?.id,{plan});
 }
 const recorded=original?.find(x=>x.show===show);
 const windows=Object.entries(recorded?.contacts??{}).filter(([k])=>k.startsWith('body|')).map(([,v])=>v);
 const row={show,headPairs:0,torsoPairs:0,pieces:{},samples:0,contacts:{},cast:0,finished:false,bodyFrames:0,staticFrames:0};rows.push(row);
 for(let i=0;i<=(def?1200:2400);i++){
  if(i)for(let j=0;j<5;j++){step(s,nav);ctx.life.frame(s,.05);}
  else ctx.life.frame(s,0);
  const piece=s.setPiece;
  if(piece&&!row.pieces[piece.kind])row.pieces[piece.kind]={center:piece.theatre?.center??piece.drum??null,ring:piece.ring,deck:piece.sea?.deck?.length};
  row.cast=Math.max(row.cast,Object.keys(s.sceneEvent?.slots??{}).length);
  const detail={heads:new Set(),torsos:new Set(),residentsOnly:split};
  let pairs=[];
  if(!split||windows.some(w=>w.first<=i/4&&i/4<=w.last)){
   pairs=[...sampleContacts(ctx,nav,detail)];
   row.headPairs+=detail.heads.size;row.torsoPairs+=detail.torsos.size;
  }else ctx.scene.updateMatrixWorld(true);
  row.bodyFrames+=Number(pairs.some(k=>k.startsWith('body|')));
  row.staticFrames+=Number(pairs.some(k=>k.startsWith('static|')));
  for(const key of pairs){const r=row.contacts[key]??={samples:0,first:i/4,last:0};r.samples++;r.last=i/4;}
  row.samples++;
  if(def&&s.inputSession.phase==='done'){row.finished=true;break;}
 }
 if(!def)row.finished=true;
 console.log(mode,age,show,row.samples,row.finished);
 if(split){
  if(recorded.samples!==row.samples||recorded.bodyFrames!==row.bodyFrames||Object.keys(row.contacts).length!==windows.length||
   Object.entries(row.contacts).some(([key,v])=>v.samples!==recorded.contacts[key]?.samples))throw Error('Contact replay differs in '+show);
  Object.assign(recorded,{headPairs:row.headPairs,torsoPairs:row.torsoPairs});
 }
 fs.writeFileSync(destination,JSON.stringify(original??rows));
}
