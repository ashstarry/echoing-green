import {readFile,writeFile} from 'node:fs/promises';
const version=64;
const app=new URL('../../app/runtime-cp'+version+'/',import.meta.url);
const load=path=>import(new URL(path,app));
const {createWorld,step,serialize,restore}=await load('src/simulation.mjs');
const {loadTownNavigation}=await load('src/town-navigation.mjs');
const {beginInput,activateInput}=await load('src/input-session.mjs');
const {queueIntent}=await load('src/life-plans.mjs');
const {resolveActionItems}=await load('src/action-availability.mjs');
const {model}=await load('scripts/offline-model.mjs');
const {makeSheetRequest,parseSheet}=await load('decision-api.mjs');
const {shows}=await load('src/sheet-v2.mjs');
import {answerFixture} from '../runtime-cp61/fixture.mjs';
const read=async n=>JSON.parse(await readFile(new URL('public/assets/'+n+'.json',app)));
const registry=await read('runtime-registry'),nav=await loadTownNavigation(read,registry);
const sites=await read('stage-sites');
Object.assign(nav,{stageCameraSide:sites.normal,theatreSites:sites.theatre,bonSites:sites.bon});
const {skyClearance}=await load('src/set-piece-geometry.mjs');
const {scene}=model();
const offGrid=skyClearance(scene,nav.activities.objectCatalog['tree.lantern_tree'].position[2]);
nav.clearFlight=(p,wind)=>sites.flight[nav.nodes.indexOf(p)]??offGrid(p,wind);
const small=['tea','paper_note','homecoming','train'];
const rows=[];
const full=process.argv.includes('--full');
const selectedAge=process.env.K5_TOWN_AGE;
const label=process.argv[2]||'after';
const output=new URL('./saves-'+label+'-p3.json',import.meta.url);

for(const [age,seed] of [[0,62417],[120,62417],[400,90210]]){
 if(selectedAge&&Number(selectedAge)!==age)continue;
 const base=createWorld(nav,seed);for(let t=0;t<age*20;t++)step(base,nav);

 for(const [show,def] of Object.entries(shows)){
  if(!['market','umbrella_bloom','shadow_play','bon_dance','sky_lanterns','far_sea'].includes(show))continue;
  const s=structuredClone(base),text=show.replaceAll('_',' ');
  const current={day_phase:s.day_phase,weather:s.weather,light:s.light,breeze:s.breeze,train_at_station:s.train.mode==='dwell',traveler_available:!s.eventGuests?.['resident.station_traveler']?.active,passenger_phase:s.passengers['resident.station_traveler'].phase==='waiting'?'waiting':'riding'};
  const req=makeSheetRequest(text,current),scale=small.includes(show)?'two':show==='stillness'?'one':['music','play','spring'].includes(show)?'few':'town';
  const plan=parseSheet(answerFixture(req,{reading:show==='stillness'?'still':'request',show,place:def.place,scale,energy:'lively',mood:'joyful'}),req);
  const items=resolveActionItems(plan.items,nav.activities.objectCatalog);
  if(plan.staging.show!==show)throw Error(show+" became "+plan.staging.show);
   beginInput(s,[],{source:'words',listening:true});
   const res=queueIntent(s,items,{sourceText:text,continueInput:true,plan,quietResponse:true},nav.activities.objectCatalog);
   activateInput(s,items,res.receipt.id,{plan,sourceText:text});

   const checkpoints=[];
   let loaded, samples=0, error=null,replayed=0;
   const diff=(a,b,p='')=>{
    if(Object.is(a,b))return null;
    if(a&&b&&typeof a==='object'&&typeof b==='object'){
     for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
      const bad=diff(a[k],b[k],p+'.'+k);if(bad)return bad;
     }
     return null;
    }
    return [p,a,b];
   };
   let tick=0;
   try{
    for(;tick<=2400;tick++){
     if(tick%10===0){
      const raw=serialize(s);
      if(loaded && serialize(loaded)!==raw){
       const mismatch=diff(JSON.parse(raw),JSON.parse(serialize(loaded)));
       if(mismatch)throw Error(JSON.stringify(mismatch));
      }
      if(full)checkpoints.push(raw);
      loaded=restore(raw,nav);samples++;
      if(tick>=200&&(!s.sceneEvent||s.sceneEvent.id!==s.inputSession?.sceneId)&&s.inputSession?.phase==='done'&&!s.setPiece&&!s.retiringPiece&&!Object.values(s.eventGuests).some(g=>g.active&&g.eventId===s.inputSession.sceneId))break;
     }
     step(s,nav);step(loaded,nav);
    }
    if(tick>2400)throw Error('Guests did not complete return');
    if(full){
     const end=JSON.parse(serialize(s));
     for(const raw of checkpoints){
      const branch=restore(raw,nav);
      while(branch.tick<s.tick)step(branch,nav);
      const mismatch=diff(end,JSON.parse(serialize(branch)));
      if(mismatch)throw Error('End state differs for checkpoint '+replayed+': '+JSON.stringify(mismatch));
      replayed++;
     }
    }
   }catch(e){error=e.message;}
   const row={age,show,tick,samples,replayed,error,phase:s.inputSession?.phase,remaining:Object.values(s.eventGuests).filter(g=>g.active).map(g=>[g.id,g.phase,g.eventId,g.entryClock,g.blocked]),showEvent:s.inputSession?.sceneId};rows.push(row);if(error)console.log(row);
   await writeFile(output,JSON.stringify(rows,null,2));
 }
}
