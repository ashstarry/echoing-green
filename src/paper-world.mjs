import {streetDistance} from './errand-distance.mjs';
import {recentParticipationPenalty,returnKindness} from './wish-memory.mjs';
import {moverBlocks} from './motion.mjs';
import {createInteraction,advanceInteraction,interactionStep,INTERACTION_RECIPES} from './interaction-sequence.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
export const PAPER_MODES=new Set(['paper_hang','paper_share','paper_read','paper_collect']);
export const PAPER_LIMIT=6;
const STATIONS=[{write:[-2.88,-0.539658493],hang:[-2.72,0.380341507],receive:[-2.24,1.04]},{write:[1.92,2.404341507],hang:[2.24,0.380341507],receive:[2.88,0.932341507]},{write:[3.04,0.012341507],hang:[1.44,-1.68],receive:[2.08,-1.827658493]}];
const ELIGIBLE=['resident.customer_one','resident.customer_two','resident.customer_three','resident.market_browser','resident.strolling_parent','resident.courier'];
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function ensurePaperWorld(s){s.paperWorld??={next:1,notes:[],jobs:[],eventId:null,pending:null};return s.paperWorld;}
function nearest(nav,p){const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)];return nav.nodes.map((q,i)=>({i,d:D(q,p)})).filter(x=>graph.components[x.i]===main).sort((a,b)=>a.d-b.d)[0].i;}
export function paperAnchor(nav,station,slot,scale=1.08){const p=nav.nodes[nearest(nav,STATIONS[station].hang)],dx=-.2347-p[0],dy=-.6956-p[1],d=Math.hypot(dx,dy),side=slot%2?1:-1;return[p[0]+dx/d*.23-dy/d*.14*side,p[1]+dy/d*.23+dx/d*.14*side,p[2]+1.06*scale];}
function unlock(s,job,e){const a=s.actors.find(a=>a.id===job.actor);if(!a||a.interactionLock!==job.id)return;delete a.interactionLock;delete a.interactionLook;delete a.interactionTask;delete a.interactionStand;if(e?.id===job.context.eventId)delete e.slots[a.id];a.path=[];a.reservation=null;a.target=null;a.taskRevision=-1;a.wait=.4;if(s.residentActions[a.id])s.residentActions[a.id].nextAt=s.time+1;}
function lock(s,job,e,targetName){const a=s.actors.find(a=>a.id===job.actor),node=job.context[targetName+'Node'];if(!a||node===undefined)return;a.interactionLock=job.id;a.interactionLook=(targetName==='destination'?job.context.look:job.context.writeLook).slice();a.interactionTask=interactionStep(job)?.action==='approach'?'stroll':'inspect';if(a.interactionTask==='stroll')delete a.interactionStand;e.slots[a.id]=node;a.reservation=node;a.localActionUntil=0;a.manualActivity=null;}
function startPaper(s,nav,e){
 const w=ensurePaperWorld(s);w.eventId=e.id;w.jobs=[];e.slotsAssigned=true;e.slots={};e.paperStarted=true;e.openRideLane=true;
 const used=new Set(),candidates=s.actors.filter(a=>ELIGIBLE.includes(a.id)&&a.mobile&&!a.manual&&!e.protectedIds?.includes(a.id)&&!s.residentActions[a.id]?.requested);
 if(['paper_read','paper_collect'].includes(e.kind)){
  const note=w.notes.filter(n=>n.location==='anchor').sort((a,b)=>b.created-a.created)[0];
  if(note&&candidates.length){const destinationNode=nearest(nav,STATIONS[note.station].hang),actor=candidates.sort((a,b)=>D(a.p,nav.nodes[destinationNode])-D(b.p,nav.nodes[destinationNode]))[0],context={eventId:e.id,pace:s.inputSession?.phase==='running'?1.18:1,writingNode:destinationNode,destinationNode,station:note.station,slot:note.slot,anchor:note.anchor.slice(),oldNote:note.id,occupied:true,writeLook:note.anchor.slice(),look:note.anchor.slice()};
   const job=createInteraction({id:e.id+':'+actor.id,recipe:e.kind==='paper_read'?'read_note':'collect_note',actor:actor.id,prop:note.id,context});w.jobs.push(job);actor.path=[];actor.wait=.1;actor.reservation=null;actor.taskRevision=-1;const r=s.residentActions[actor.id];r.action=null;r.queued=null;lock(s,job,e,'destination');
  }return;
 }
 const care=e.kind==='paper_share'?returnKindness(s,candidates):null;
 const count=e.kind==='paper_share'?Math.min(1,Math.floor(candidates.length/2)):Math.min(1,candidates.length);
 const routeLength=(a,b)=>{const route=pathTo(nav,a,b);return route.length?route.reduce((v,n,i)=>v+(i?D(nav.nodes[route[i-1]],nav.nodes[n]):0),0):Infinity;};
 // Choose a writer by the real path to the desk. A resident visible on
 // the other side of the station or the tree can be much farther on foot.
 const walk=streetDistance(s,nav);
 const approachCost=(a,n)=>walk(a,n)+recentParticipationPenalty(s,a.id);
 const occupied=p=>Object.entries(s.movers||{}).some(([id,m])=>['ride','creature_walk'].includes(nav.activities?.clips[id]?.motion)&&moverBlocks(p,m,nav.activities.clips[id],.24));
 const stations=STATIONS.map((c,station)=>{const write=nearest(nav,c.write),hang=nearest(nav,c.hang),receive=nearest(nav,c.receive);return{station,score:Math.min(...candidates.map(a=>approachCost(a,write)))+routeLength(write,hang)+s.actors.filter(a=>D(a.p,nav.nodes[hang])<.9).length+([write,hang,...(e.kind==='paper_share'?[receive]:[])].some(n=>occupied(nav.nodes[n]))?100:0)};}).sort((a,b)=>a.score-b.score).slice(0,count);
 for(const {station} of stations){
  const config=STATIONS[station],writingNode=nearest(nav,config.write),destinationNode=nearest(nav,config.hang);
  const actor=(care&&candidates.find(a=>a.id===care.to&&D(a.p,nav.nodes[writingNode])<6))||candidates.filter(a=>!used.has(a.id)).sort((a,b)=>approachCost(a,writingNode)-approachCost(b,writingNode))[0];if(!actor)continue;used.add(actor.id);
  const ids=w.notes.filter(n=>n.location==='anchor').map(n=>n.slot),options=[station*2,station*2+1],slot=options.find(x=>!ids.includes(x))??options.sort((a,b)=>(w.notes.find(n=>n.location==='anchor'&&n.slot===a)?.placedAt||0)-(w.notes.find(n=>n.location==='anchor'&&n.slot===b)?.placedAt||0))[0];
  const old=w.notes.find(n=>n.location==='anchor'&&n.slot===slot),id='paper-note-'+w.next++,anchor=paperAnchor(nav,station,slot,actor.scale),note={id,purpose:e.kind,author:actor.id,owner:actor.id,side:'left',location:'supply',stage:'blank',color:(w.next-2)%6,message:String(e.sourceText||'').slice(0,160),created:s.time,slot:null,anchor:null,station};
  w.notes.push(note);let recipient=null,recipientNode=null;
  if(e.kind==='paper_share'){recipient=(care&&actor.id===care.to&&candidates.find(a=>a.id===care.from&&!used.has(a.id)))||candidates.filter(a=>!used.has(a.id)).sort((a,b)=>D(a.p,nav.nodes[destinationNode])-D(b.p,nav.nodes[destinationNode]))[0];if(!recipient)continue;used.add(recipient.id);const p=nav.nodes[destinationNode];recipientNode=nearest(nav,config.receive);}
  if(care&&actor.id===care.to&&recipient?.id===care.from)e.returningKindness=true;
  const context={eventId:e.id,pace:s.inputSession?.phase==='running'?(e.kind==='paper_hang'?2.35:1.18):1,writingNode,destinationNode,station,slot,anchor,oldNote:old?.id||null,occupied:!!old,recipient:recipient?.id||null,writeLook:[nav.nodes[writingNode][0],nav.nodes[writingNode][1]-1,.9],look:recipient?nav.nodes[recipientNode].slice(0,3):anchor};
  w.jobs.push(createInteraction({id:e.id+':'+actor.id,recipe:recipient?'share_note':'hang_note',actor:actor.id,prop:id,context}));
  if(recipient){w.jobs.push(createInteraction({id:e.id+':'+recipient.id,recipe:'receive_note',actor:recipient.id,prop:id,context:{...context,writingNode:recipientNode,destinationNode:recipientNode,look:nav.nodes[destinationNode].slice(0,3),sender:actor.id,occupied:false}}));}
 }
 for(const j of w.jobs){const a=s.actors.find(a=>a.id===j.actor),r=s.residentActions[j.actor];a.path=[];a.wait=.1;a.reservation=null;a.taskRevision=-1;delete a.courtesyDestination;delete a.courtesyExpires;delete a.courtesyArrivedAt;if(r&&!r.requested){r.action=null;r.queued=null;r.cancelRemaining=0;}lock(s,j,e,j.recipe==='receive_note'?'destination':'writing');}
}
export function advancePaperWorld(s,nav,dt,startDeferred){
 const w=ensurePaperWorld(s);if(!s.sceneEvent&&w.pending&&startDeferred){const pending=w.pending;w.pending=null;startDeferred(pending);}const e=s.sceneEvent;
 if(e&&PAPER_MODES.has(e.kind)&&['gather','active'].includes(e.phase)&&!e.paperStarted)startPaper(s,nav,e);
 for(const job of w.jobs){
  if(job.status==='done'||job.status==='cancelled')continue;const note=w.notes.find(n=>n.id===job.prop),a=s.actors.find(a=>a.id===job.actor);
  const active=e?.id===job.context.eventId&&['gather','active'].includes(e.phase)&&!e.protectedIds?.includes(job.actor);
  if(!active){job.cancelClock=(job.cancelClock||0)+dt;job.cancelledPose='stow';if(job.cancelClock>=(e?.next?.wish ? .40 : 1.6)){for(const n of w.notes)if(n.owner===job.actor&&['supply','hand'].includes(n.location)){n.location=n.location==='supply'?'archived':'pocket';n.stage='folded';n.placedAt=s.time;}job.status='cancelled';unlock(s,job,e);}continue;}
  advanceInteraction(job,dt,{
   poseRate:s.inputSession?.phase==='running'&&s.inputSession.leadSettledAt==null&&s.inputSession.sceneId===e?.id?1.3:1,
   condition(key){if(key==='occupied')return job.context.occupied;if(key==='received')return note.owner===job.actor&&note.location==='hand';if(key==='recipient'){const r=w.jobs.find(j=>j.actor===job.context.recipient);const b=s.actors.find(x=>x.id===job.context.recipient);return r&&b&&b.node===r.context.destinationNode&&!b.path.length&&D(a.p,b.p)<1.2;}return false;},
   enter(step){lock(s,job,e,step.target||((job.step<4&&job.recipe!=='receive_note')?'writing':'destination'));},
   move(target){lock(s,job,e,target);},
   arrived(target){const goal=job.context[target+'Node'],partnerId=job.context.recipient||job.context.sender,other=w.jobs.find(j=>j.actor===partnerId),b=s.actors.find(a=>a.id===partnerId),partnerPoint=other?(other.step>=(other.recipe==='share_note'?5:1)&&b?.interactionStand?b.interactionStand:nav.nodes[other.context.destinationNode]):null,closeEnough=target!=='destination'||!partnerPoint||D(a.p,partnerPoint)<1.14;// Notes are written in hand. A reader can use either end of the
    // desk, but the actual handover still needs the two hands close.
    const desk=target==='writing'&&a.crowd?.goal===goal&&
      s.time-(a.crowd.goalProgressAt??s.time)>1&&Math.abs(a.p[2]-nav.nodes[goal][2])<.08;
    if((target==='writing'||['share_note','receive_note'].includes(job.recipe))&&D(a.p,nav.nodes[goal])<(desk?.58:.22)&&closeEnough){const actual=nearest(nav,a.p);job.context[target+'Node']=actual;a.node=actual;a.path=[];a.mode='idle';a.actualSpeed=0;a.speed=0;a.interactionStand=a.p.slice();e.slots[a.id]=actual;a.reservation=actual;return true;}return a.node===goal&&!a.path.length&&a.mode==='idle'&&D(a.p,nav.nodes[goal])<.08;},
   commit(step){
    if(step.action==='take'){note.location='hand';note.owner=job.actor;}
    if(step.action==='write')note.stage='written';
    if(step.action==='fold')note.stage='folded';
    if(step.action==='collect'){const old=w.notes.find(n=>n.id===job.context.oldNote);if(old){old.location='hand';old.owner=job.actor;old.side='right';old.slot=null;old.anchor=null;}}
    if(step.action==='stow'){const n=['receive_note','collect_note'].includes(job.recipe)?note:w.notes.find(n=>n.id===job.context.oldNote);if(n){n.location=['receive_note','collect_note'].includes(job.recipe)?'pocket':'archived';n.stage='folded';n.placedAt=s.time;}}
    if(step.action==='hang'){note.location='anchor';note.slot=job.context.slot;note.anchor=job.context.anchor.slice();note.stage='written';note.placedAt=s.time;}
    if(step.action==='offer'){note.owner=job.context.recipient;note.side='left';note.location='hand';note.placedAt=s.time;}
   },
   finish(){unlock(s,job,e);}
  });
 }
 if(e&&PAPER_MODES.has(e.kind)&&e.paperStarted&&w.jobs.every(j=>j.status!=='running')){if(e.phase==='gather'){e.phase='active';e.phaseAt=s.time;}if(e.phase==='active')e.until=Math.min(e.until,s.time+2.5);}
 // Keep a bounded physical display plus a small local history. Never remove an active prop.
 const active=new Set(w.jobs.filter(j=>j.status==='running').map(j=>j.prop));
 for(const owner of new Set(w.notes.filter(n=>n.location==='pocket').map(n=>n.owner))){const held=w.notes.filter(n=>n.owner===owner&&n.location==='pocket').sort((a,b)=>(b.placedAt||b.created)-(a.placedAt||a.created));for(const n of held.slice(1))if(!active.has(n.id))n.location='archived';}
 const history=w.notes.filter(n=>n.location==='archived').sort((a,b)=>b.created-a.created).slice(0,12);w.notes=w.notes.filter(n=>n.location!=='archived'||history.includes(n));
}
export function validatePaperWorld(s,nav){const w=ensurePaperWorld(s);if(!Number.isInteger(w.next)||w.next<1||!Array.isArray(w.notes)||w.notes.length>30||!Array.isArray(w.jobs)||w.jobs.length>8)throw Error('Invalid paper state');if(w.pending&&(!['hang','share','read','collect'].includes(w.pending.mode)||typeof w.pending.text!=='string'||w.pending.text.length>160))throw Error('Invalid deferred paper activity');const ids=new Set();for(const n of w.notes){if(ids.has(n.id)||typeof n.id!=='string'||typeof n.message!=='string'||n.message.length>160||!s.residents[n.owner]||!Number.isInteger(n.color)||n.color<0||n.color>5||n.location==='anchor'&&(!Number.isInteger(n.slot)||n.slot<0||n.slot>=PAPER_LIMIT||!n.anchor)||!['supply','hand','anchor','pocket','archived'].includes(n.location)||!Number.isFinite(n.created)||n.anchor&&(!Array.isArray(n.anchor)||n.anchor.length!==3||!n.anchor.every(Number.isFinite)))throw Error('Invalid paper note');ids.add(n.id);}if(w.notes.filter(n=>n.location==='anchor').length>PAPER_LIMIT||new Set(w.notes.filter(n=>n.location==='anchor').map(n=>n.slot)).size!==w.notes.filter(n=>n.location==='anchor').length)throw Error('Paper display occupancy is invalid');for(const j of w.jobs)if(!INTERACTION_RECIPES[j.recipe]||!Number.isInteger(j.step)||j.step<0||j.step>INTERACTION_RECIPES[j.recipe].length||!['running','done','cancelled'].includes(j.status)||!s.actors.some(a=>a.id===j.actor)||!Number.isInteger(j.context.destinationNode)||!Number.isInteger(j.context.writingNode)||!nav.nodes[j.context.destinationNode]||!nav.nodes[j.context.writingNode]||!Number.isFinite(j.clock))throw Error('Invalid paper interaction');}
