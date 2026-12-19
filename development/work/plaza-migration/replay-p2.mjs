import {readFile,writeFile} from 'node:fs/promises';
const version=Number(process.argv[2]);if(![63,64].includes(version))throw Error('Specify checkpoint 63 or 64');
const app=new URL('../../app/runtime-cp'+version+'/',import.meta.url);
const load=path=>import(new URL(path,app));
const {createWorld,step}=await load('src/simulation.mjs');
const {loadTownNavigation}=await load('src/town-navigation.mjs');
const {beginInput,activateInput,inputBusy}=await load('src/input-session.mjs');
const {queueIntent}=await load('src/life-plans.mjs');
const {actionAvailability,resolveActionItems}=await load('src/action-availability.mjs');
const {ensemblePose,rippleFactor}=await load('src/ensemble.mjs');
const {model}=await load('scripts/offline-model.mjs');
const {Vector3}=await load('node_modules/three/build/three.module.js');
const {giftPickupPose}=await load('src/train-journey.mjs');
const {passengerPose}=await load('src/passengers.mjs');
const {position}=await load('src/set-pieces.mjs');
const {makeRequest,makeSheetRequest,parseSheet}=await load('decision-api.mjs');
const {shows}=await load('src/sheet-v2.mjs');
import {answerFixture} from '../runtime-cp61/fixture.mjs';
const read=async n=>JSON.parse(await readFile(new URL('public/assets/'+n+'.json',app)));
const registry=await read('runtime-registry'),nav=await loadTownNavigation(read,registry);
const sites=await read('stage-sites');
Object.assign(nav,{stageCameraSide:sites.normal,theatreSites:sites.theatre,bonSites:sites.bon});
const {skyClearance}=await load('src/set-piece-geometry.mjs');
const {scene,camera}=model();
const offGrid=skyClearance(scene,nav.activities.objectCatalog['tree.lantern_tree'].position[2]);
nav.clearFlight=(p,wind)=>sites.flight[nav.nodes.indexOf(p)]??offGrid(p,wind);
const people=registry.entities.filter(e=>e.kind==='resident');
const right=new Vector3(1,0,0).applyQuaternion(camera.quaternion);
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
const {navigationGraph,pathTo}=await load('src/navigation.mjs');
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
  if(plan.staging.show!==show)throw Error(show+" became "+plan.staging.show);
  const row={show,age,scale,A:null,B:null,C:null,D:null};rows.push(row);
  const observers=new Set(),participants=new Set();
  try{
   for(const i of items){const check=actionAvailability(s,i);if(!check.available)throw Error(check.reason);}
   beginInput(s,[],{source:'words',listening:true});
   const res=queueIntent(s,items,{sourceText:text,continueInput:true,plan,quietResponse:true},nav.activities.objectCatalog);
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
     const baseline=locations(control),origins=locations(base),requested=locations(s);
     const displacement=(p,q)=>+Math.hypot(...p.slice(0,3).map((v,k)=>v-q[k])).toFixed(4);
     row.travel=Object.fromEntries(people.map((e,i)=>[e.id,[displacement(origins[i],baseline[i]),displacement(origins[i],requested[i])]]));
     row.piece=s.setPiece?.kind; row.ring=s.setPiece?.ring; row.dancers=s.setPiece?.dancers?.length; row.poles=s.setPiece?.poles?.length;const slots={...s.sceneEvent?.slots};
     for(const c of s.cueSheet?.cast??[])if(c.slot&&Number.isInteger(c.node))slots[c.id]=c.node;
     row.slots=Object.entries(slots).map(([id,n])=>{
      const a=base.actors.find(a=>a.id===id),start=base.eventGuests?.[id]&&!a?.mobile?nav.activities.eventTrips[id].portal:a?.node;
      const path=start==null?[]:pathTo(nav,start,n);
      return {id,n,start,reachable:!!path.length,distance:path.length?path.slice(1).reduce((sum,n,i)=>sum+Math.hypot(nav.nodes[n][0]-nav.nodes[path[i]][0],nav.nodes[n][1]-nav.nodes[path[i]][1]),0):null};
     });row.displacements=locations(s).map((p,i)=>[people[i].id,+Math.hypot(...p.slice(0,3).map((x,k)=>x-baseline[i][k])).toFixed(4)]);row.B=locations(s).filter((p,i)=>Math.hypot(...p.slice(0,3).map((x,k)=>x-baseline[i][k]))>1).length;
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
await writeFile(new URL('rows-'+version+'-p2.json',import.meta.url),JSON.stringify(rows));