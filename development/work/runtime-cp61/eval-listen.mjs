import {parseArgs} from 'node:util';
import {readFile,writeFile,mkdir,rename,readdir} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {makeRequest,makeSheetRequest,parsePlan,parseSheet,sendRequest,DEFAULT_STATE} from '../../app/runtime-cp61/decision-api.mjs';
import {shows,hash,localStaging} from '../../app/runtime-cp61/src/sheet-v2.mjs';
import {sceneSheet} from '../../app/runtime-cp61/src/scene-sheet.mjs';
import {prepareSpokenWish} from '../../app/runtime-cp61/src/wish-scenery.mjs';
import {legacyPiece,fallbackReply} from '../../app/runtime-cp61/src/set-pieces.mjs';
import {createWorld} from '../../app/runtime-cp61/src/simulation.mjs';
import {loadTownNavigation} from '../../app/runtime-cp61/src/town-navigation.mjs';
import {experienceContext} from '../../app/runtime-cp61/src/wish-memory.mjs';
import {bridgeObserverReady} from '../../app/runtime-cp61/src/wish-direction.mjs';
import {metrics,summary} from './metrics.mjs';
import {answerFixture} from './fixture.mjs';
const {values:v}=parseArgs({options:{recompile:{type:'string'},listen:{type:'string',default:'v2'},dry:{type:'boolean'},corpus:{type:'string'},out:{type:'string'},limit:{type:'string'},repeat:{type:'string',default:'1'}}});
if(!['old','v2'].includes(v.listen)||!v.recompile&&!v.corpus||!v.out||![1,2].includes(+v.repeat)||v.limit&&!(Number.isInteger(+v.limit)&&+v.limit>0))throw Error('Expected --listen old|v2 --corpus file --out folder [--limit N] [--repeat 2] [--dry]');
const dir=resolve(v.out),rawDir=join(dir,'raw');
const offline=!!v.recompile;
let manifest;
if(offline){
 if(v.listen!=='v2'||v.dry||v.corpus||v.limit)throw Error('Recompile takes a saved v2 directory and --out');
 const rel=relative(resolve(v.recompile),dir);
 if(!rel||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Use a separate output folder');
 manifest=(await readFile(join(v.recompile,'results.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 if(!manifest.length||manifest.some(r=>r.listen!=='v2'||r.dry))throw Error('Expected a live v2 run');
 await mkdir(dir,{recursive:true});
 const existing=await readdir(dir);
 if(existing.length&&!(await readFile(join(dir,'summary.md'),'utf8').catch(()=>'' )).startsWith('# v2 · offline recompile'))
  throw Error('Choose an empty or previously recompiled output directory');
}else await mkdir(rawDir,{recursive:true});
const lines=offline?[]:(await readFile(v.corpus,'utf8')).trimEnd().split(/\r?\n/).slice(0,v.limit?+v.limit:Infinity);
const key=offline||v.dry?null:process.env.OPENROUTER_API_KEY;
if(!offline&&!v.dry&&!key)throw Error('Reviewer credential unavailable');
const asset=async n=>JSON.parse(await readFile(new URL('../../app/runtime-cp61/public/assets/'+n+'.json',import.meta.url)));
const registry=await asset('runtime-registry'),nav=await loadTownNavigation(asset,registry),world=createWorld(nav);
const current={...DEFAULT_STATE,weather:world.weather,day_phase:world.day_phase,light:world.light,breeze:world.breeze,
 music:world.music,street:world.street,occasion:world.occasion,train_at_station:world.train.mode==='dwell',
 traveler_available:true,memory_count:0,paper_count:0,experience_context:experienceContext(world,nav),scene_direction:1,
 shore_ready:bridgeObserverReady(world,'resident.water_visitor'),shore_companion:bridgeObserverReady(world,'resident.water_companion')};
const atomic=async(path,value)=>{await writeFile(path+'.partial',value);await rename(path+'.partial',path);};
function fake(request,text){
 if(v.listen==='old'){
  const opts=hash(text)%4===0?{occasion:'market','scope:occasion':'yes',intent_status:'change'}:{intent_status:'no_change'};
  return answerFixture(request,opts);
 }
 const s=localStaging(text,current);
 return answerFixture(request,{show:s.show||'play',reading:s.reading,place:s.place,scale:s.scale,energy:s.energy,mood:s.mood,...Object.fromEntries(s.imagery.map(n=>['image:'+n,'yes']))});
}
function oldResult(raw,request,text){
 const modelPlan=parsePlan(raw,request),{plan}=prepareSpokenWish(modelPlan,world,text,null);
 const sheet=sceneSheet(plan,{...world,activities:nav.activities},text),precise=plan.items.some(i=>i.kind!=='macro'||['paper','craft','cloud','journey','neighborhood','train'].includes(i.target));
 const changes=Object.fromEntries(plan.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action]));
 const piece=legacyPiece(sheet,{text,fallback:fallbackReply(plan),weather:current.weather,mood:plan.resolution?.choice});
 const primary=plan.items.find(i=>i.kind==='macro'),macro=primary?.target;
 const localPlace=({craft:'restaurant',journey:'station',paper:'plaza',cloud:'garden'})[macro]||
  Object.entries({station:/station|tram|traveler/,garden:/garden|flower|fox/,pond:/water|fish|boat/,homes:/postman|porch/,terrace:/reader/,restaurant:/vendor|diner/}).find(([,pattern])=>pattern.test(sheet.focus.entityId))?.[0]||'plaza';
 const greeting=!piece&&plan.resolution?.choice==='greeting';
 const show=({sky:'sky_lanterns',bon:'bon_dance',shadow:'shadow_play',bloom:'umbrella_bloom'})[piece]||({festival:'fireworks',snow:'paper_snow',rain:'umbrella_bloom',quiet:'rest',lantern:'lantern_night',paper_hang:'paper_note',tea_service:'tea',supper:'market'})[sheet.kind]||(Object.hasOwn(shows,sheet.kind)?sheet.kind:changes.journey?'train':changes.day_phase==='dawn'?'morning':null);
 const reading=greeting?'greeting':precise?'one_thing':plan.status==='no_change'?'still':'request';
 const probabilities=plan.items.map(i=>raw.answers[i.field||i.target]?.probabilities?.[i.action]).filter(Number.isFinite);
 return {plan,sceneSheet:sheet,pieceKind:piece,reading,show,imagery:sheet.imagery,precise:precise&&!greeting,staged:!greeting&&!!(show||precise),confidence:probabilities.length?Math.min(...probabilities):null,signature:[show,changes.day_phase||'dusk',changes.weather||'clear','none',changes.light||'warm',piece||'none',shows[show]?.place||localPlace]};
}
const rows=[];
const inputs=manifest||Array.from({length:+v.repeat},(_,i)=>lines.map(line=>{
 const [id,text]=line.split('\t');return {id,text,repeat:i+1};
})).flat();
for(const {id,text,repeat} of inputs){
 if(!/^G\d\d-\d\d$/.test(id)||!text||!Number.isInteger(repeat)||repeat<1)throw Error('Invalid source row');
 let request,saved;
 if(offline){
  saved=JSON.parse(await readFile(join(v.recompile,'raw',id+'-'+repeat+'.json')));
  request=saved.request;
  if(JSON.parse(request.state).user_utterance!==text)throw Error('Mismatched saved utterance '+id);
 }else{
 request=(v.listen==='old'?makeRequest:makeSheetRequest)(text,current);
 const fingerprint=createHash('sha256').update(JSON.stringify([request,v.listen,!!v.dry,repeat])).digest('hex');
 const path=join(rawDir,id+'-'+repeat+'.json');
 try{saved=JSON.parse(await readFile(path));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(saved&&saved.fingerprint!==fingerprint)throw Error('Run configuration changed. Choose a new output folder.');
 if(!saved?.response||saved.error){
  const start=performance.now();
  try{const exchange=v.dry?{response:fake(request,text)}:await sendRequest(request,key);
   saved={fingerprint,request,...exchange,ms:v.dry?null:Math.round(performance.now()-start)};
   if(!v.dry&&(exchange.status<200||exchange.status>=300||!exchange.response))saved.error='Invalid response or HTTP '+exchange.status;
  }catch{saved={fingerprint,request,error:'Request failed',ms:Math.round(performance.now()-start)};}
  await atomic(path,JSON.stringify(saved));
 }
 }
 const row={id,text,group:id.slice(0,3),repeat,listen:v.listen,dry:!!v.dry,bytes:Buffer.byteLength(JSON.stringify(request)),ms:saved.ms,cost:saved.response?.usage?.cost??null};
 try{
  if(saved.error)throw Error();
  if(v.listen==='old')Object.assign(row,oldResult(saved.response,request,text));
  else{
   const plan=parseSheet(saved.response,request),s=plan.staging;
   Object.assign(row,{staging:s,items:plan.items,event:plan.event,pieceKind:plan.pieceKind,reading:s.reading,show:s.show,precise:!!s.precise.length,staged:!!s.precise.length||!!s.show&&s.show!=='stillness',imagery:s.imagery,confidence:s.confidence,source:s.source,signature:[s.show,s.sky,s.weather,s.air,s.glow,plan.pieceKind||'none',s.place]});
   if(s.source==='local')row.error='Invalid provider answers';
  }
 }catch{row.error=saved.error||'Invalid provider answers';}
 rows.push(row);
}
await atomic(join(dir,'results.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
await atomic(join(dir,'summary.md'),'# '+v.listen+(offline?' · offline recompile of older saved answers. Removed questions ignored. Revised sky prompt was not sent. Timing, request sizes and costs describe the original exchanges.':v.dry?' · deterministic fixture only':' · reviewer evaluation')+'\n\n'+summary(metrics(rows))+'\n');
console.log(rows.length+' observations, '+v.listen+(v.dry?' (dry)':''));
