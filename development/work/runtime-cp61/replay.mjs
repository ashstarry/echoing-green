import {readFile,writeFile} from 'node:fs/promises';
import {createWorld,step} from '../../app/runtime-cp61/src/simulation.mjs';
import {loadTownNavigation} from '../../app/runtime-cp61/src/town-navigation.mjs';
import {beginInput,activateInput,inputBusy} from '../../app/runtime-cp61/src/input-session.mjs';
import {queueIntent} from '../../app/runtime-cp61/src/life-plans.mjs';
import {actionAvailability,resolveActionItems} from '../../app/runtime-cp61/src/action-availability.mjs';
import {ensemblePose,rippleFactor} from '../../app/runtime-cp61/src/ensemble.mjs';
import {model} from '../../app/runtime-cp61/scripts/offline-model.mjs';
import {Vector3} from '../../app/runtime-cp61/node_modules/three/build/three.module.js';
import {giftPickupPose} from '../../app/runtime-cp61/src/train-journey.mjs';
import {passengerPose} from '../../app/runtime-cp61/src/passengers.mjs';
import {position} from '../../app/runtime-cp61/src/set-pieces.mjs';
import {makeRequest,makeSheetRequest,parseSheet} from '../../app/runtime-cp61/decision-api.mjs';
import {shows} from '../../app/runtime-cp61/src/sheet-v2.mjs';
import {answerFixture} from './fixture.mjs';
const read=async n=>JSON.parse(await readFile(new URL('../../app/runtime-cp61/public/assets/'+n+'.json',import.meta.url)));
const registry=await read('runtime-registry'),nav=await loadTownNavigation(read,registry);
const sites=await read('stage-sites');
Object.assign(nav,{stageCameraSide:sites.normal,theatreSites:sites.theatre,bonSites:sites.bon});
const people=registry.entities.filter(e=>e.kind==='resident');
const {camera}=model(),right=new Vector3(1,0,0).applyQuaternion(camera.quaternion);
const lampFractions=registry.entities.filter(e=>e.kind==='light').map(({position:[x,y]})=>(right.x*x-right.z*y+10)/20);
function locations(s){
 return people.map(e=>{
  const guest=s.eventGuests?.[e.id];if(guest?.active)return guest.p;
  if(e.id==='resident.station_traveler'&&s.passengers[e.id].phase!=='waiting')return giftPickupPose(s,nav.activities)?.root||passengerPose(s,nav.activities).root;
  const diner=s.diners[e.id];
  if(diner){
   const clip=nav.activities.diners[e.id].clips[['inside','dine'].includes(diner.phase)?'exit':diner.phase];
   const at=(clip.frames.length-1)*(diner.phase==='inside'?1:diner.phase==='dine'?0:Math.min(1,diner.clock/clip.duration));
   return clip.frames[Math.floor(at)].root.map((x,k)=>x+(clip.frames[Math.ceil(at)].root[k]-x)*(at%1));
  }
  return s.localWalkers?.[e.id]?.root||position(s,e.id)||e.position;
 });
}
const small=['tea','paper_note','homecoming','train'];
const rows=[];
for(const [age,seed] of [[0,62417],[120,62417],[400,90210]]){
 const base=createWorld(nav,seed);for(let t=0;t<age*20;t++)step(base,nav);
 const control=structuredClone(base);for(let t=0;t<120;t++)step(control,nav);
 for(const [show,def] of Object.entries(shows)){
  const s=structuredClone(base),text=show.replaceAll('_',' ');
  const current={day_phase:s.day_phase,weather:s.weather,light:s.light,breeze:s.breeze,train_at_station:s.train.mode==='dwell',traveler_available:!s.eventGuests?.['resident.station_traveler']?.active,passenger_phase:s.passengers['resident.station_traveler'].phase==='waiting'?'waiting':'riding'};
  const req=makeSheetRequest(text,current),scale=small.includes(show)?'two':show==='stillness'?'one':['music','play','spring'].includes(show)?'few':'town';
  const plan=parseSheet(answerFixture(req,{reading:show==='stillness'?'still':'request',show,place:def.place,scale,energy:'lively',mood:'joyful'}),req);
  const items=resolveActionItems(plan.items,nav.activities.objectCatalog);
  const row={show,age,scale,A:null,B:null,C:null,D:null};rows.push(row);
  const observers=new Set(),participants=new Set();
  try{
   for(const i of items){const check=actionAvailability(s,i);if(!check.available)throw Error(check.reason);}
   beginInput(s,[],{source:'words',listening:true});
   const res=queueIntent(s,items,{sourceText:text,quietResponse:true},nav.activities.objectCatalog);
   activateInput(s,items,res.receipt.id,{plan,sourceText:text});
   for(let tick=1;tick<=300;tick++){
    step(s,nav);
    const t=tick/20,poses=people.map(e=>ensemblePose(s,e.id,nav.activities.spaces));
    const lit=lampFractions.filter(x=>rippleFactor(s,x)>1.02);
    if(poses.filter(Boolean).length>=8)row.ensembleOnset??=t;
    if(lit.length>=8&&Math.max(...lit)-Math.min(...lit)>=.15)row.rippleOnset??=t;
    if(row.ensembleOnset!=null||row.rippleOnset!=null)row.A??=t;
    if(t<=6){
     for(const [i,p] of poses.entries())if(p?.mood==='watch'&&Math.abs(p.turn)>.05)observers.add(people[i].id);
     for(const w of [s.craftWorld,s.paperWorld,s.neighborhoodWorld])for(const j of w.jobs)if(j.status==='running'&&j.context?.eventId===s.inputSession.sceneId)participants.add(j.actor);
     if(show==='train')for(const j of s.intentRuntime.jobs)if(j.kind==='resident'&&j.requestId===res.receipt.id&&['running','done'].includes(j.status))participants.add(j.target);
     if(show==='train'&&!['idle','done'].includes(s.trainJourney.phase))participants.add('resident.station_traveler');
    }
    if(tick===120){
     const baseline=locations(control);
     row.B=locations(s).filter((p,i)=>Math.hypot(...p.slice(0,3).map((x,k)=>x-baseline[i][k]))>1).length;
     row.onlookers=[...observers];row.participants=[...participants];row.event=s.sceneEvent?.kind??null;
     row.executed=def.event?row.event===def.event:!row.error;
     row.D=[show,s.day_phase,s.weather,s.inputSession.staging.air,s.light,s.setPiece?.kind||'none',s.inputSession.sceneSheet.place];
     row.failedJobs=s.intentRuntime.jobs.filter(j=>j.requestId===res.receipt.id&&j.status==='failed').map(j=>j.reason);
    }
    if(!inputBusy(s))row.C??=t;
    if(t>=6&&row.C!==null)break;
   }
  }catch(e){row.error=e.message;}
  row.passA=row.A!==null&&row.A<=1;
  row.passB=small.includes(show)?participants.size>=2&&[...observers].filter(x=>!participants.has(x)).length>=2:scale==='one'?null:row.B>=(scale==='town'?8:3);
  row.passC=row.C!==null&&row.C<=12;
 }
}
const dir=new URL('../../../outputs/koyoi-2.0-kernel/k3/',import.meta.url);
const wireSize=(build,state={})=>{
 const request=build('hello',state);
 return {questions:Object.keys(request.questions).length,request_bytes:Buffer.byteLength(JSON.stringify(request))};
};
const wire={old:wireSize(makeRequest),oldWithSceneDirection:wireSize(makeRequest,{scene_direction:1}),
 v2:wireSize(makeSheetRequest),v2WithSelection:wireSize(makeSheetRequest,{selected_entity:'moon.paper_crescent'})};
const dry={};
for(const mode of ['old','v2']){
 try{
  const lines=(await readFile(new URL('dry-'+mode+'/results.jsonl',dir),'utf8')).trim().split('\n').map(JSON.parse);
  dry[mode]={sentences:new Set(lines.map(r=>r.id)).size,repetitions:new Set(lines.map(r=>r.repeat)).size,observations:lines.length,errors:lines.filter(r=>r.error).length};
 }catch(error){if(error.code!=='ENOENT')throw error;}
}
const passed=k=>rows.filter(r=>r[k]===true).length;
const totals={runs:rows.length,A:passed('passA'),B:passed('passB'),B_applicable:rows.filter(r=>r.passB!==null).length,C:passed('passC'),
 D:[0,120,400].map(age=>{const signatures=rows.filter(r=>r.age===age&&r.D).map(r=>r.D);
 return {age,full:new Set(signatures.map(d=>d.join('/'))).size,withoutShow:new Set(signatures.map(d=>d.slice(1).join('/'))).size};})};
await writeFile(new URL('results-k3a.json',dir),JSON.stringify({kind:'offline replay',wire,dry,totals,rows},null,2)+'\n');
