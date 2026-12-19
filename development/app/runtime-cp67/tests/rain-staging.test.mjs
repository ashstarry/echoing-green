import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../node_modules/three/build/three.module.js';
import {setup} from './support/audit-utils.mjs';
import {display} from './support/k2b-display.mjs';
import {runInput} from '../src/input-session.mjs';
import {applyDecision,step,serialize,restore} from '../src/simulation.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';
import {rainStroke,advanceParade} from '../src/rain-staging.mjs';
import {position} from '../src/set-pieces.mjs';

const {s:base,nav}=setup(),view=display(nav);
view.life.frame(base,.05);
function start(s,id){
 const trial=ACTION_LIBRARY.find(a=>a.id===id);
 const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,trial.decisions),trial.input);
}
test('No one opens a parasol in transit or while a neighbour is lifting',()=>{
 const p={parade:true,slots:['a','b','c'].map(id=>({id,at:1,place:[0,0]})),start:0,end:18};
 advanceParade(p,2,id=>id==='b'?[0,.06]:[2,0]);
 advanceParade(p,2.45,()=>[0,0]);
 assert.deepEqual(p.slots.map(h=>h.liftAt),[undefined,2,undefined]);
 advanceParade(p,2.55,()=>[0,0]);
 assert.equal(p.slots[0].liftAt,2.55);
 const h=p.slots[1];
 assert.equal(rainStroke(p,h,2,1).hand,0);
 assert.equal(rainStroke(p,h,2,1).fan,0);
 assert.ok(rainStroke(p,h,2.45,1).hand>.98);
 assert.ok(rainStroke(p,h,2.45,1).fan<.22);
 assert.equal(rainStroke(p,h,3.9,1).fan,1);
 assert.equal(rainStroke(p,h,17.99,1).fan,0);
 assert.equal(rainStroke(p,p.slots[2],6,2).hand,0);
});
test('Rain at four points in the town day opens distinct umbrellas on supported feet',()=>{
 for(const wait of [0,100,267,464]){
  let s=structuredClone(base);
  for(let i=0;i<wait;i++)step(s,nav);
  view.life.frame(s,.05);start(s,'rain');
  const seen=new Set();let last=-1,min=Infinity,stepMax=0,old=new Map();
  for(let i=0;i<385;i++){
   step(s,nav);const p=s.setPiece;
   if(p?.kind!=='bloom')continue;
   const age=s.time-p.start;
   for(const h of p.slots)if(h.liftAt!=null&&!seen.has(h.id)){
    assert(h.liftAt-last>.53);last=h.liftAt;seen.add(h.id);
    const at=position(s,h.id);assert(Math.hypot(h.place[0]-at[0],h.place[1]-at[1])<=.31);
   }
   if(i===71){const resumed=restore(serialize(s),nav);assert.deepEqual(resumed.setPiece,p);}
   if(i%2!==0||age<1.4)continue;
   view.life.frame(s,.1);
   const canopy=view.life.stage.live.get(p.id)?.bins.get('canopy');
   if(!canopy)continue;
   const active=p.slots.filter((h,j)=>rainStroke(p,h,age,j).hand>=.001);
   assert.equal(active.length,canopy.count);
   const frame=new Map();
   for(const [j,h]of active.entries()){
    const m=new T.Matrix4();canopy.getMatrixAt(j,m);
    const pos=new T.Vector3().setFromMatrixPosition(m),r=new T.Vector3().setFromMatrixScale(m).x;
    if(rainStroke(p,h,age,p.slots.indexOf(h)).fan<.97)continue;
    const prev=old.get(h.id);if(prev)stepMax=Math.max(stepMax,pos.distanceTo(prev.pos));
    for(const x of frame.values())min=Math.min(min,Math.hypot(pos.x-x.pos.x,pos.z-x.pos.z)-r-x.r);
    frame.set(h.id,{pos,r});
   }
   old=frame;
  }
  console.log('rain',wait,seen.size,min.toFixed(3),stepMax.toFixed(3));
  assert(seen.size>=5);assert(min>.005);assert(stepMax<.12);
 }
});
test('A whole crane lantern clears the top edge before the last half-second of flight',()=>{
 const s=structuredClone(base);view.life.frame(s,.05);start(s,'sky_lanterns');
 let peak=0,featured=0,departed=false;
 for(let i=0;i<480;i++){
  step(s,nav);const p=s.setPiece;if(!p||i%3!==0)continue;
  view.life.frame(s,.15);view.camera.updateMatrixWorld(true);
  const b=view.life.stage.live.get(p.id)?.bins.get('lantern');if(!b)continue;
  peak=Math.max(peak,b.count);
  const h=p.slots[11],age=s.time-p.start,flight=age-(h.releasedAt??h.at);
  if(peak===14&&b.count===14&&flight>5){
   const m=new T.Matrix4();b.getMatrixAt(11,m);featured=Math.max(featured,new T.Vector3().setFromMatrixScale(m).x/h.size);
  }
  if(age>=22.45&&age<23.03&&b.count>0){
   const m=new T.Matrix4();b.getMatrixAt(b.count-1,m);
   const center=new T.Vector3().setFromMatrixPosition(m).project(view.camera);
   if(center.y>1.01)departed=true;
  }
 }
 assert.equal(peak,14);assert(featured>2);assert(departed);
});

