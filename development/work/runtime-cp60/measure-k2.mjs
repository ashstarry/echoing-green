// CP56 offline paired measurement against frozen CP55 traces. Paths resolve relative to this file.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const out = fileURLToPath(new URL('../../../outputs/koyoi-2.0-kernel/k2f/',import.meta.url));
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || major === 22 && minor < 13) {
  const node = homedir()+'/.nvm/versions/node/v22.23.5/bin/node';
  assert(existsSync(node), 'Run with Node >=22.13');
  process.exit(spawnSync(node,[fileURLToPath(import.meta.url)],{stdio:'inherit',env:{
    PATH:process.env.PATH,HOME:homedir(),NODE_DISABLE_COMPILE_CACHE:'1',TMPDIR:out,npm_config_cache:out
  }}).status ?? 1);
}
const version=workerData?.version??60;
const app = new URL('../../../development/app/runtime-cp'+version+'/',import.meta.url);
const read = url => readFileSync(url,'utf8');
const json = url => JSON.parse(read(url));
const src = name => import(new URL('src/'+name+'.mjs',app));
const {step,applyDecision,DT} = await src('simulation');
const {beginInput,activateInput,runInput,inputBusy} = await src('input-session');
const {queueIntent,cancelIntentJobs,LIFE_PLANS} = await src('life-plans');
const {prepareSpokenWish,scopedWish,stageStrength,streetLampWave} = await src('wish-scenery');
const {actionAvailability,resolveActionItems} = await src('action-availability');
const {stimulateTown} = await src('town-response');
const {WISH_SUGGESTIONS} = await src('wish-suggestions');
const {quickWishItems} = await src('quick-wishes');
const {interactionStep}=await src('interaction-sequence');
const {FIREWORK_BURSTS,FIREWORK_FLIGHT} = await src('firework-score');
const {EVENT_TIMING} = await src('scene-events');
const {lanternDisplay} = await src('lantern-scene');
const {giftPickupPose}=await src('train-journey');
const {passengerPose} = await src('passengers');
const {createEventProps} = await src('event-props');
const {Scene,Matrix4,Vector3,Quaternion} = await import(new URL('node_modules/three/build/three.module.js',app));
const motionPose=version===60?(await src('living-motion')).motionPose:()=>null;
const {ensemblePose}=await src('ensemble');
const {warm:setup} = await import('./k2b-warm.mjs');
const scenarios=[], skipped=[];
for(const file of ['original-plans','holdout']){
  const rows=json(new URL('../../runtime-checkpoint-54/'+file+'.json',new URL('../../../outputs/koyoi-2.0-kernel/k2f/',import.meta.url)));
  for(const [index,row] of rows.entries()){
    const x={id:file+'-'+(index+1),source:'words',label:row.wish,plan:row.plan,recordId:row.id};
    if(row.plan.items.length) scenarios.push(x);
    else skipped.push({id:x.id,wish:x.label,reason:'Empty recorded plan'});
  }
}
for(const w of WISH_SUGGESTIONS)scenarios.push({id:'suggest-'+w.id,source:'suggestion',label:w.en,text:w.zh,items:w.items});
for(const [,id] of read(new URL('index.html',app)).matchAll(/data-wish="([^"]+)"/g))
  scenarios.push({id:'quick-'+id,label:id,source:'shortcut',items:quickWishItems(id)});
const macros=[
  ['rain','weather','rain'],['snow','weather','snow'],['clear','weather','clear'],
  ['fireworks','festival','fireworks'],['night market','occasion','market'],['lantern night','day_phase','night'],
  ['music gathering','street','gather'],['quiet/rest','occasion','quiet'],['reunion','occasion','reunion'],
  ['supper','occasion','supper'],['delivery','occasion','delivery'],['dawn','day_phase','dawn'],['night','day_phase','night']
];
for(const [label,target,action] of macros)scenarios.push({id:'macro-'+label.replace(/[ /]+/g,'-'),label,source:'menu',items:[{kind:'macro',target,action}]});
const states=[[62417,10],[62417,120],[90210,400]];
// The rider is attached to the GLB bicycle node. Reuse its authored local
// offset and orientation when applying life-view's yaw, pitch and bank.
function riderMount(){
  const glb=readFileSync(new URL('public/assets/town.glb',app));
  const {nodes}=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  const find=id=>nodes.find(n=>n.extras?.entity_id===id);
  const rider=find('resident.cyclist'),bike=find('bicycle.street_bicycle');
  assert(bike?.children.includes(nodes.indexOf(rider)));
  const mat=n=>n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(
    new Vector3(...n.translation||[0,0,0]),new Quaternion(...n.rotation||[0,0,0,1]),new Vector3(...n.scale||[1,1,1]));
  const baseQ=new Quaternion(),scale=new Vector3();
  mat(bike).decompose(new Vector3(),baseQ,scale);
  const offset=new Vector3().setFromMatrixPosition(mat(rider)).multiply(scale);
  return (m,baseYaw)=>{
    const v=offset.clone().applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),m.bank))
      .applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(0,0,-1),-m.pitch)).applyQuaternion(baseQ)
      .applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),m.yaw-baseYaw));
    return [m.p[0]+v.x,m.p[1]-v.z,m.p[2]+v.y];
  };
}
const mountedRoot=riderMount();
const people=json(new URL('public/assets/runtime-registry.json',app)).entities.filter(x=>x.kind==='resident');
const nm = reason=>'NOT MEASURED: '+reason;
const round = n => +n.toFixed(5);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const checks=[1,2,5,10,20,40];
const metricNames=['t_any','t_env','t_move1','t_move3','t_move8','t_first_arrival','t_effect','t_unlock','peak_n_moved','t_peak'];
function submit(s,x,catalog){
  const options={source:x.source,sourceText:x.text||''};
  let items=x.items,scenery=null;
  if(x.source==='words'){
    const revision=s.revision;
    beginInput(s,[],{source:'words',listening:true});
    const prepared=prepareSpokenWish(structuredClone(x.plan),s,x.label,null,scopedWish(x.label).keep);
    scenery=prepared.scenery;
    items=prepared.plan.items;
    Object.assign(options,{id:x.recordId,expectedRevision:revision,sourceText:x.label,preserveOthers:prepared.plan.resolution?.scopeGuard==='explicit-others-unchanged'});
  }
  items=resolveActionItems(items,catalog);
  const denied=items.map(i=>actionAvailability(s,i)).find(a=>!a.available);
  if(denied||!items.length)return {accepted:false,reason:denied?.reason||'Empty prepared plan',items};
  if(x.source==='menu'){
    const d=Object.fromEntries(items.map(i=>[i.target,i.action]));
    assert(runInput(s,items,()=>applyDecision(s,d)).accepted);
    cancelIntentJobs(s,Object.keys(d));
    stimulateTown(s,items,{id:'menu-'+s.revision});
  }else if(x.source==='words'){
    const result=queueIntent(s,items,options,catalog);
    assert(result.accepted);
    activateInput(s,items,result.receipt.id,{...options,scenery,greeting:x.plan.resolution?.choice==='greeting'});
    if(scenery)s.inputSession.scenery=scenery;
  }else assert(runInput(s,items,()=>queueIntent(s,items,options,catalog),{source:x.source}).accepted);
  return {accepted:true,items,scenery};
}
function dinerRoot(d,config){
  const clip=config.clips[['inside','dine'].includes(d.phase)?'exit':d.phase];
  const u=d.phase==='inside'?1:d.phase==='dine'?0:Math.min(1,d.clock/clip.duration);
  const idx=u*(clip.frames.length-1),i=Math.floor(idx),a=clip.frames[i].root,b=clip.frames[Math.ceil(idx)].root;
  return a.slice(0,3).map((v,k)=>v+(b[k]-v)*(idx-i));
}
function residentData(s,nav){
  const actors=new Map(s.actors.map(a=>[a.id,a]));
  return people.map(({id,position})=>{
    const a=actors.get(id),r=s.residentActions[id],g=s.eventGuests?.[id],w=s.localWalkers[id],p=s.passengers[id],d=s.diners[id];
    let root=a?.p||position;
    if(g?.active)root=g.p;
    else if(p)root=giftPickupPose(s,nav.activities)?.root??(p.phase!=='waiting'?passengerPose(s,nav.activities).root:root);
    else if(w)root=w.root;
    else if(d)root=dinerRoot(d,nav.activities.diners[id]);
    else if(id==='resident.cyclist')root=mountedRoot(s.movers['bicycle.street_bicycle'],nav.activities.origins['bicycle.street_bicycle'].yaw);
    const job=[s.craftWorld,s.paperWorld,s.neighborhoodWorld].flatMap(v=>v.jobs).find(j=>j.actor===id&&j.status==='running');
    const goal=JSON.stringify([s.residents[id]?.activity,a?.task,a?.target,a?.reservation,a?.responseDestination,
      s.sceneEvent?.slots?.[id],a?.manualActivity,r?.action,r?.queued,g?.active?g.phase:null,w?.goal,p?.phase,d?.phase,
      job?.recipe,job?.step,s.intentRuntime.jobs.filter(j=>j.kind==='resident'&&j.target===id&&!['done','failed','cancelled'].includes(j.status)).map(j=>[j.action,j.step]),id==='resident.cyclist'?s.movers['bicycle.street_bicycle'].tripState:null]);
    const motion=motionPose(s,id,nav.activities.spaces);
    const visibleMotion=motion&&[motion.gaze,motion.weightShift,motion.dip,motion.sway,motion.armSwing,motion.bodyYaw,motion.pre,motion.holdStep];
    return {pose:JSON.stringify([visibleMotion,ensemblePose(s,id,nav.activities.spaces),r?.clock,r?.cancelRemaining,s.residents[id]?.lookYaw,s.residents[id]?.gesture,s.residents[id]?.umbrellaOpen]),p:root.slice(0,3),goal,action:r?.action,task:a?.task};
  });
}
function display(){
  const scene=new Scene(), props=createEventProps(scene);
  return {tick:s=>props.frame(s,DT),sign:()=>scene.getObjectByName('market_bread_sign').visible,
    flags:()=>scene.getObjectByName('market_paper_pennants').visible};
}
function snapshot(s,nav,view){
  const e=s.sceneEvent,style=s.inputSession?.scenery?.style,stage=stageStrength(s);
  const props=[...s.craftWorld.props,...s.neighborhoodWorld.props,...s.paperWorld.notes];
  const hands=props.filter(p=>p.location==='hand').map(p=>p.id+'@'+p.owner);
  const age=s.time-s.festivalStarted,stop=s.festivalStop===null?Infinity:s.festivalStop-s.festivalStarted;
  const bursts=s.festivalUntil>s.time?FIREWORK_BURSTS.filter(at=>at-FIREWORK_FLIGHT<=stop&&age>=at&&age<at+3.8).length:0;
  const env={weather:s.weather,rain:s.eventWeather.rain,snow:s.eventWeather.snow,cover:s.eventWeather.cover,
    day_phase:s.day_phase,light:s.light,breeze:s.breeze,windSpeed:s.windSpeed,sceneKind:e?.kind??null,scenePhase:e?.phase??null,
    fireworks:s.festivalUntil>s.time,bursts,lantern:lanternDisplay(s),lampWave:streetLampWave(s,0),dayWeights:JSON.stringify(s.dayWeights),
    sign:view.sign(),flags:view.flags(),stage,cloth:['festivalCloth','salute','kitchen'].includes(style)?stage:0,
    props:JSON.stringify(props.map(p=>[p.id,p.location,p.owner,p.stage,p.open,p.unfold])),
    window:s.neighborhoodWorld.window,bloom:s.neighborhoodWorld.bloom,steamer:s.craftWorld.steamer,
    localRain:s.localCloud.rain,cloud:JSON.stringify(s.localCloud.center),trainPolicy:s.trainPolicy,train:JSON.stringify(s.train)};
  const feed=s.residentActions['resident.water_visitor'];
  return {env,residents:residentData(s,nav),hands,
    food:s.weather!=='rain'&&feed.action==='feed_pond'&&feed.clock>1&&feed.clock<7.5,
    pairWalking:s.craftWorld.pair?.kind==='company'&&s.craftWorld.pair.ids.every(id=>{
      const a=s.actors.find(a=>a.id===id);
      const job=s.craftWorld.jobs.find(j=>j.actor===id);
      return interactionStep(job)?.action==='pair_walk'&&a?.actualSpeed>0;
    }),foxGreeting:s.foxBehavior.phase==='greet'&&s.foxBehavior.clock>.65,
    musicListen:s.musicCircle?.phase==='listen',reunion:!!e?.conversations?.length,quietSlot:e?.kind==='quiet'&&e.ready>0};
}
// A named physical cue per case, requiring a difference from the equal-time control.
function effectProbe(x,applied){
  const d=Object.fromEntries(applied.items.map(i=>[i.target,i.action]));
  const field=(k,threshold=0)=>[k+' > '+threshold,(s,v,c)=>v.env[k]>threshold&&v.env[k]!==c.env[k]];
  if(d.weather==='snow'||d.weather==='rain')return field(d.weather,.1);
  if(d.festival==='fireworks')return field('bursts');
  if(['market','supper'].includes(d.occasion))return field('sign');
  if(d.day_phase==='night')return field('lantern');
  if(d.day_phase==='dawn')return ['dawn blend starts',(s,v,c)=>s.dayWeights.dawn>0&&v.env.dayWeights!==c.env.dayWeights];
  if(d.neighborhood==='spring')return field('bloom');
  if(d.neighborhood==='homecoming')return field('window');
  if(d.craft==='tea'||d.craft==='snack')return field('steamer');
  if(d.cloud==='wander')return field('localRain',.1);
  if(d.neighborhood||d.paper||d.journey||['umbrella','leaves','remember','laundry'].includes(d.craft))
    return ['prop enters a resident hand',(s,v,c)=>v.hands.some(k=>!c.hands.includes(k))];
  if(applied.scenery)return ['wish scenery '+applied.scenery.style+' starts',field('stage')[1]];
  if(d.craft==='company')return ['both paired walkers moving',(s,v,c)=>v.pairWalking&&!c.pairWalking];
  if(d['animal.garden_fox'])return ['fox greeting paw raised',(s,v,c)=>s.foxBehavior.command==='greet'&&v.foxGreeting&&!c.foxGreeting];
  if(d.street==='gather')return ['music circle listening',(s,v,c)=>v.musicListen&&!c.musicListen];
  if(d.occasion==='reunion')return ['first reunion conversation',(s,v,c)=>v.reunion&&!c.reunion];
  if(d.weather==='clear')return ['precipitation reduced relative to control',(s,v,c)=>v.env.rain<c.env.rain||v.env.snow<c.env.snow];
  if(d.occasion==='quiet')return ['first resident holds quiet slot',(s,v,c)=>v.quietSlot&&!c.quietSlot];
  if(d.occasion==='delivery')return ['postman starts delivery activity',(s,v,c)=>v.residents[postIndex].task==='mail'&&c.residents[postIndex].task!=='mail'];
  const item=applied.items.find(i=>i.kind==='resident');
  if(item?.action==='feed_pond')return ['pond crumbs visible',(s,v,c)=>v.food&&!c.food];
  if(item)return [item.target+' performs '+item.action,(s,v,c)=>s.residentActions[item.target]?.action===item.action&&c.residents[people.findIndex(x=>x.id===item.target)].action!==item.action];
  throw Error('Missing effect probe '+x.id);
}
const postIndex=people.findIndex(p=>p.id==='resident.postman');
function arrival(s,nav){
  const e=s.sceneEvent;
  if(!e||!['gather','active'].includes(e.phase))return null;
  for(const w of [s.paperWorld,s.craftWorld,s.neighborhoodWorld])if(w.eventId===e.id){
    const j=w.jobs.find(j=>!j.context.fixed&&j.history.some(h=>h==='approach'||h==='carry'));
    if(j)return {actor:j.actor,recipe:j.recipe,proof:'completed travel step'};
  }
  for(const [id,n] of Object.entries(e.slots)){
    const a=s.actors.find(a=>a.id===id),g=s.eventGuests[id],p=g?.active?g.p:a?.p;
    if(p&&Math.hypot(p[0]-nav.nodes[n][0],p[1]-nav.nodes[n][1])<.18&&
      (g?.active?g.phase==='hold':a.reservation===n&&!a.path.length))return {actor:id,node:n,proof:'holds assigned slot'};
  }
  return null;
}
function makeRun(x,initial,nav,controls,seed,warm){
  const s=structuredClone(initial),view=display();
  view.tick(s);
  assert.deepEqual(snapshot(s,nav,view),controls[0]);
  const applied=submit(s,x,nav.activities.objectCatalog);
  const m={id:x.id,seed,preRun:warm,applied,n_moved:{},n_changed:{},n_reacting:{},besides_lead:{},timeline:[]};
  if(!applied.accepted){
    const reason=nm('input unavailable at this initial state: '+applied.reason);
    for(const k of [...metricNames,'first_env_fields','effect','top5','timeline'])m[k]=reason;
    for(const t of checks)m.n_moved[t]=m.n_changed[t]=reason;
    return m;
  }
  const [effect,test]=effectProbe(x,applied);
  m.n_arrived={};m.walkCastOutsideGuard=0;
 m.samples=[];m.effect=effect;m.peak_n_moved=0;m.t_peak=0;
  const travel=people.map(({id})=>({id,path_length:0,moving_seconds:0,max_control_distance:0}));
  let previous=null,phaseKey=null;
  for(let i=0;i<=720;i++){
    const t=i/4,c=controls[i];
    if(i)for(let j=0;j<5;j++){step(s,nav);view.tick(s);}
    const v=snapshot(s,nav,view);
    // Controls never receive an input. The session is already a full-state difference.
    if(s.inputSession)m.t_any??=t;
    const diff=Object.keys(v.env).filter(k=>v.env[k]!==c.env[k]);
    if(diff.length&&m.t_env==null){
      m.t_env=t;m.first_env_fields=diff;
      m.first_env_evidence=Object.fromEntries(diff.map(k=>[k,{wish:v.env[k],control:c.env[k]}]));
    }
    let moved=0,small=0,changed=0,reacting=0,others=0;
    v.residents.forEach(({p,goal},k)=>{
      const delta=dist(p,c.residents[k].p),r=travel[k];
      assert(Number.isFinite(delta));
      r.max_control_distance=Math.max(r.max_control_distance,delta);
      if(delta>1e-8||goal!==c.residents[k].goal||v.residents[k].pose!==c.residents[k].pose){reacting++;if(people[k].id!==applied.items[0]?.target)others++;}
      if(delta>.25)small++;
      if(delta>1)moved++;
      if(goal!==c.residents[k].goal)changed++;
      if(previous){const length=dist(p,previous[k].p);if(length>1e-8){r.path_length+=length;r.moving_seconds+=.25;}}
    });
    previous=v.residents;
    const cue=s.cueSheet;
    if(cue){const walkers=cue.cast.filter(c=>c.slot);
      if(x.plan?.resolution?.scopeGuard==='explicit-others-unchanged')m.walkCastOutsideGuard=Math.max(m.walkCastOutsideGuard,walkers.filter(c=>c.id!==applied.items[0]?.target).length);
      m.signature=cue.signature;m.castSize=walkers.length;m.pool=cue.pool;
      if(!m.assigned)m.assigned=walkers.map(c=>({id:c.id,slot:c.slot,pathLength:c.pathLength}));
      m.longest=Math.max(0,...walkers.map(c=>c.pathLength));
      m.n_arrived[t]=walkers.filter(c=>{const p=v.residents[people.findIndex(r=>r.id===c.id)].p;return Math.hypot(p[0]-c.slot.x,p[1]-c.slot.y)<=.5;}).length;
    }
    if(version===55&&t===8){
      const slots=Object.entries(s.sceneEvent?.slots||{});
      m.legacySlotsAt8=slots.length;
      m.legacyArrivedAt8=slots.filter(([id,node])=>{
        const root=v.residents[people.findIndex(r=>r.id===id)]?.p,target=nav.nodes[node];
        return root&&target&&Math.hypot(root[0]-target[0],root[1]-target[1])<=.5;
      }).length;
    }
    if(small)m.t_move1??=t;
    if(moved>=3)m.t_move3??=t;
    if(moved>=8)m.t_move8??=t;
    if(moved>m.peak_n_moved){m.peak_n_moved=moved;m.t_peak=t;}
    if(checks.includes(t)){m.n_reacting[t]=reacting;m.besides_lead[t]=others;m.n_moved[t]=moved;m.n_changed[t]=changed;}
    const e=s.sceneEvent,key=e?e.id+'/'+e.phase:null;
    if(key&&key!==phaseKey)m.timeline.push({id:e.id,kind:e.kind,phase:e.phase,t,entered:round(e.phaseAt-warm)});
    phaseKey=key;
    if(!m.arrival){const a=arrival(s,nav);if(a){m.arrival=a;m.t_first_arrival=t;}}
    const effectOn=!!test(s,v,c);
    if(m.t_effect===undefined&&effectOn)m.t_effect=t;
    m.samples.push([small,moved,changed,Number(effectOn),Number(inputBusy(s)),reacting]);
    if(!inputBusy(s))m.t_unlock??=t;
    m.duration=t;
    if(t>=90&&!inputBusy(s))break;
  }
  const active=m.timeline.find(p=>p.phase==='active'&&p.kind===s.inputSession.expectedSceneKind);
  const close=m.timeline.find(p=>p.id===active?.id&&p.phase==='closing');
  if(active&&close){
    m.activeEnd=close.entered;
    const moved=m.samples.filter((_,index)=>index/4<=m.activeEnd+1e-8).map(row=>row[1]);
    m.t_full=moved.findIndex(n=>n>=.9*Math.max(...moved))/4;
  }
  m.unlock_tick_time=(s.inputSession.unlockedAt??s.inputSession.ended)==null?nm('session still busy at sample cap'):round((s.inputSession.unlockedAt??s.inputSession.ended)-warm);
  m.outcome=s.inputSession.outcome||s.inputSession.phase;
  m.jobs=s.intentRuntime.jobs.filter(j=>s.inputSession.requestIds.includes(j.requestId)).map(j=>({target:j.target,status:j.status,reason:j.reason}));
  const formatPath=r=>({...r,path_length:round(r.path_length),max_control_distance:round(r.max_control_distance),mean_moving_speed:r.moving_seconds?round(r.path_length/r.moving_seconds):nm('no moving intervals')});
  m.top5_by_control_separation=travel.slice().sort((a,b)=>b.max_control_distance-a.max_control_distance).slice(0,5).map(formatPath);
  m.top5=travel.sort((a,b)=>b.path_length-a.path_length).slice(0,5).map(formatPath);
  for(const k of metricNames)if(m[k]===undefined)m[k]=nm('no qualifying sample through '+m.duration+' s');
  if(!m.first_env_fields)m.first_env_fields=m.t_env;
  return m;
}
const {objectCatalog:awaitCatalog}=await src('object-actions');
function stateRuns([seed,warm]){
  // Hashes independently recorded from CP54's audit-utils.setup(seed, warm).
  const initialHashes={10:'ed1ea6e4cbbffde4527e094db529a1a2dc14b0b102913712562acc602680783b',120:'4139b21cc9455b2b6a23d658c5eb09c79e3778b64ec343c979050e0aeb05dedb',400:'fb62a4d415f9795fc00ef7ac771a8bc4864f803026a8de6bd186b626d38b1bd5'};
  const {s,nav}=setup(seed,warm);
  nav.activities.objectCatalog=(awaitCatalog)(json(new URL('public/assets/runtime-registry.json',app)));
  const initialSha256=createHash('sha256').update(JSON.stringify(s)).digest('hex');
  assert.equal(initialSha256,initialHashes[warm],'paired initial state differs from CP54');
  const control=structuredClone(s),view=display(),frames=[];
  for(let i=0;i<=720;i++){
    if(i)for(let j=0;j<5;j++){step(control,nav);view.tick(control);}
    else view.tick(control);
    frames.push(snapshot(control,nav,view));
  }
  const replay=structuredClone(s), replayView=display();
  for(let i=0;i<frames.length;i++){
    if(i)for(let j=0;j<5;j++){step(replay,nav);replayView.tick(replay);}
    else replayView.tick(replay);
    assert.deepEqual(snapshot(replay,nav,replayView),frames[i]);
  }
  const rows=[];
  for(const x of scenarios){
    rows.push(makeRun(x,s,nav,frames,seed,warm));
    if(rows.length%10===0)console.log('CP'+version,'pre-run',warm,'s:',rows.length,'/',scenarios.length);
  }
  return {runs:rows,control:{seed,preRun:warm,initialSha256,sampleCount:frames.length,
    seconds:180,replayVerified:true,projectionSha256:createHash('sha256').update(JSON.stringify(frames)).digest('hex')}};
}
if(!isMainThread)parentPort.postMessage(stateRuns(workerData.state));
else{
  // The audit utility resolves local public assets relative to development/.
  process.chdir(fileURLToPath(new URL('../../',app)));
  const replayVersion=version=>Promise.all(states.map(state=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{version,state}});
    w.once('message',resolve);w.once('error',reject);
  })));
  const [prior,groups]=await Promise.all([replayVersion(55),replayVersion(60)]);
  const runs=groups.flatMap(g=>g.runs);
  const archive=json(new URL('../k1/results-k1.json',new URL('../../../outputs/koyoi-2.0-kernel/k2f/',import.meta.url)));
  assert.deepEqual(archive.scenarios,scenarios);
  assert.deepEqual(archive.controls.map(c=>c.initialSha256),groups.map(g=>g.control.initialSha256));
  const baseline=prior.flatMap(g=>g.runs).map((r,i)=>{
    const saved=archive.runs[i];assert.equal(r.id,saved.id);assert.equal(r.applied.accepted,saved.applied.accepted);
    if(!r.applied.accepted)return {id:r.id,preRun:r.preRun,accepted:false};
    assert.deepEqual(r.samples,saved.samples,'CP55 differs from archived K1 replay');
    return {id:r.id,preRun:r.preRun,n_moved:r.n_moved,t_peak:r.t_peak,t_full:r.t_full,activeEnd:r.activeEnd,t_unlock:r.t_unlock,n_reacting:r.n_reacting,besides_lead:r.besides_lead,legacySlotsAt8:r.legacySlotsAt8,legacyArrivedAt8:r.legacyArrivedAt8};
  });
  await import('../../../development/work/runtime-cp60/legacy-projections.mjs');
  const motion=json(new URL('projections.json',new URL('../../../outputs/koyoi-2.0-kernel/k2f/',import.meta.url)));
  writeFileSync(out+'results-k2.json',JSON.stringify({motion,cp55Controls:prior.map(g=>g.control),cp55:baseline,sampleColumns:['n_over_0.25','n_over_1','n_changed','effect_on','input_busy','n_reacting'],sampleTime:'array index / 4 seconds after acceptance',node:process.version,step:DT,sample:.25,states,controls:groups.map(g=>g.control),residentCount:people.length,skipped,scenarios,runs},null,2).replace(/\[\n\s+(\d+),\n\s+(\d+),\n\s+(\d+),\n\s+([01]),\n\s+([01])\n\s+\]/g,'[$1,$2,$3,$4,$5]')+'\n');

  
}

