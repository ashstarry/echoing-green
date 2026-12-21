import assert from 'node:assert/strict';
import test from 'node:test';
import {setup} from './support/audit-utils.mjs';
import {applyDecision,step,serialize,restore,captureControls,restoreControls} from '../src/simulation.mjs';
import {legacyPiece as choosePiece,plainGreeting,opening,durations} from '../src/set-pieces.mjs';
import {runInput,inputBusy,abortInput} from '../src/input-session.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';

const {s:base,nav}=setup(),tick=(s,n,view=viewer)=>{for(let i=0;i<n;i++){step(s,nav);if(s.setPiece?.kind==='shadow')view.life.frame(s,.05);}};
// Install the shipped camera and GLB obstacle queries, as the page does.
const {display}=await import('./support/k2b-display.mjs');
const viewer=display(nav);viewer.life.frame(base,0);
function wish(s,id,guard=false){
 const trial=ACTION_LIBRARY.find(a=>a.id===id),items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,trial.decisions),{...trial.input,preserveOthers:guard});
}
test('Director rotation, imagery, weather, literal fallback and preservation',()=>{
 const sheet={kind:'reunion',scale:'town',guard:{},energy:'lively',imagery:[]};
 assert.equal(choosePiece(sheet),null);assert.equal(choosePiece(sheet,{rotation:1}),'bon');
 for(const weather of ['snow','rain'])assert.equal(choosePiece({...sheet,imagery:['dance']},{weather}),null);
 assert.equal(choosePiece({...sheet,kind:'lantern',energy:'gentle'},{rotation:1}),'sky');
 assert.equal(choosePiece({...sheet,imagery:['river']},{rotation:1}),'shadow');
 for(const text of ['42','a walking mountain','let a dragon eat the moon'])assert.equal(choosePiece(sheet,{fallback:true,text}),'shadow');
 assert(plainGreeting('Hello, little town.'));assert.equal(choosePiece(sheet,{fallback:true,text:'Hello, little town.'}),null);
});
for(const [id,kind] of [['sky_lanterns','sky'],['bon_dance','bon'],['rain','bloom'],['shadow_play','shadow']]){
 test(kind+' has repeatable cues, a resumable clock, timely handoff, guarded and finite ownership',()=>{
  const s=structuredClone(base),other=structuredClone(base),undo=captureControls(s);
  for(const x of [s,other]){viewer.life.frame(x,.05);wish(x,id);tick(x,22);}
  assert.equal(s.setPiece.kind,kind);assert.deepEqual(s.cueSheet,other.cueSheet);
  const p=s.setPiece,items=p.slots;
  if(kind==='sky')assert(items.length>=6&&items.length<=16);
  if(kind==='bloom'){assert(items.length>=8&&items.length<=10);assert(items.every(h=>opening(p,h,p.start+3)===1));}
  for(let j=1;j<items.length;j++)assert(Math.abs(items[j].size-items[j-1].size)>=.08*Math.max(items[j].size,items[j-1].size));
  if(kind==='bon')assert(p.drummer&&p.dancers.length&&p.dancers.length<=20);
  if(kind==='shadow'){
   assert(p.cells.length>=1&&p.cells.length<=3);
   assert(p.theatre.freeAudience>=14&&nav.theatreVisible(p.theatre));
   assert(nav.theatreClear(p.theatre));
   for(const id of p.audience){
    const seat=s.cueSheet.cast.find(c=>c.id===id).slot,n=p.theatre.normal;
    const depth=(seat.x-p.theatre.center[0])*n[0]+(seat.y-p.theatre.center[1])*n[1];
    assert(depth>=1.5&&depth<=4.5);
   }
  }
  const resumed=restore(serialize(s),nav);tick(resumed,50);tick(s,50);assert.deepEqual(resumed.setPiece,s.setPiece);assert.deepEqual(resumed.actors,s.actors);
  resumed.paused=true;const paused=serialize(resumed);tick(resumed,4);assert.equal(serialize(resumed),paused);
  restoreControls(resumed,undo);assert(!resumed.setPiece);
  tick(s,88);assert(inputBusy(s));assert.throws(()=>wish(s,kind==='shadow'?'rain':'shadow_play'),/上一句/);
  assert.equal(s.setPiece.id,p.id);abortInput(s);assert.equal(s.retiringPiece.id,p.id);assert(inputBusy(s));
  tick(s,40);assert(!s.retiringPiece);assert(!inputBusy(s));assert.notEqual(s.setPiece?.id,p.id);
  if(kind==='shadow'){
   tick(other,100);assert(other.setPiece.riseAge+.6<=6.5);
   tick(other,Math.ceil((other.setPiece.end-other.time)*20)+1);
  }else if(kind==='bon'){
   // Formation waits for its cast and the authored bicycle stop.
   tick(other,130);
   assert(Number.isFinite(other.setPiece.walkAt));
   assert(other.setPiece.end-other.setPiece.start<=durations.bon+30);
   // Guests first follow their authored entry. The last arrival may extend
   // the hold to complete its half turn, inside the existing retirement budget.
   const deadline=other.setPiece.start+durations.bon+30;
   while(other.setPiece&&other.time<=deadline)tick(other,1);
  }else tick(other,Math.ceil((durations[kind]+1)*20));
  assert(!other.setPiece);
  const guarded=structuredClone(base);wish(guarded,id,true);tick(guarded,30);assert(!guarded.setPiece);
 });
}

test('Stage resources dispose on retire and manual camera takeover lasts for the play',async()=>{
 const {display}=await import('./support/k2b-display.mjs');
 const ctx=display(nav),s=structuredClone(base);ctx.life.frame(s,.05);wish(s,'shadow_play');tick(s,60,ctx);
 ctx.life.frame(s,.05);assert(ctx.camera.zoom<=2.6&&ctx.camera.zoom*3.7/(ctx.camera.right-ctx.camera.left)>=.30);
 const r=ctx.life.stage.live.get(s.setPiece.id);
 const released=new Set();for(const obj of r.resources)obj.addEventListener('dispose',()=>released.add(obj));
 ctx.controls.dispatchEvent({type:'start'});ctx.camera.zoom=1.17;tick(s,50,ctx);ctx.life.frame(s,.05);assert.equal(ctx.camera.zoom,1.17);
 // The audience may still be arriving at the old fixed 16.5 s cutoff.
 assert(s.setPiece.end<=s.setPiece.start+durations.shadow+8);
 const deadline=s.setPiece.start+durations.shadow+8;
 tick(s,Math.ceil((deadline-s.time)*20)+1,ctx);ctx.life.frame(s,.05);assert.equal(ctx.life.stage.live.size,0);assert.equal(released.size,r.resources.size);assert.equal(r.root.parent,null);assert.equal(ctx.camera.zoom,1.17);
});

test('A plaza with no supported footprint falls back to a lantern release',()=>{
 const {s,nav:blocked}=setup();blocked.stageCameraSide=nav.stageCameraSide;
 blocked.theatreClear=()=>false;
 wish(s,'shadow_play');for(let i=0;i<21;i++)step(s,blocked);
 assert.equal(s.inputSession.theatreFallback,'sky');assert.equal(s.setPiece.kind,'sky');assert(s.setPiece.slots.length);
});
