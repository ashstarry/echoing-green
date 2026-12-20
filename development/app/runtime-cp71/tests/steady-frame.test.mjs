import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OrthographicCamera,Vector3,EventDispatcher} from 'three';
import {createCameraFence} from '../src/plates/camera-fence.mjs';
import {layoutSky} from '../src/sky-layout.mjs';
import {TAPE_LINES,tapeAct} from '../src/tape-lines.mjs';
import {createWishRotation} from '../src/wish-suggestions.mjs';
import {nextLine} from '../src/second-line.mjs';
import {advanceInput,INPUT_EXIT_SECONDS,inputBusy} from '../src/input-session.mjs';
import {setup} from './support/audit-utils.mjs';
import {BOW_DURATION} from '../src/ensemble.mjs';

const manifest=JSON.parse(readFileSync(new URL('../public/plates/manifest.json',import.meta.url)));
const rect=manifest.sets.BG.hi.rect_units, [l,r,b,t]=rect;
const right=new Vector3(...manifest.camera.right_three).normalize();
const up=new Vector3(...manifest.camera.up_three).normalize();

test('Every pan keeps the corners in the painted box, preserving the lens centre and the camera angle',()=>{
 const c=new OrthographicCamera(-15,15,10,-8);
 c.position.fromArray(manifest.camera.forward_three).multiplyScalar(-52);c.lookAt(0,0,0);
 const controls=Object.assign(new EventDispatcher(),{target:new Vector3(),_panOffset:new Vector3()});
 const distance=c.position.clone(),q=c.quaternion.clone();
 const guard=createCameraFence(c,controls,rect);
 for(const [w,h] of [[30,18],[40,18],[30,23],[52,18],[70,18],[30,39]]){
  Object.assign(c,guard.fit({left:-w/2,right:w/2,bottom:-8,top:h-8}));
  for(const z of [1,1.01,2.5,4,1])for(const [x,y] of [[-128,8],[2,-12],[130,137],[-120,-70]]){
   c.zoom=z;
   const offset=right.clone().multiplyScalar(x).addScaledVector(up,y);
   controls.target.add(offset);c.position.add(offset);controls._panOffset.copy(offset);
   controls.dispatchEvent({type:'change'});
   for(const [axis,a,e,L,H] of [[right,c.left,c.right,l,r],[up,c.bottom,c.top,b,t]]){
    const center=(a+e)/2+axis.dot(c.position),half=(e-a)/(2*c.zoom);
    if(half*2<H-L-.56)assert(center-half>L+.27&&center+half<H-.27);
    else assert(Math.abs(center-(L+H)*.5)<1e-4);
   }
   assert(c.position.clone().sub(controls.target).distanceTo(distance)<1e-6);
   assert(c.quaternion.equals(q));
   const p=c.position.clone();guard.contain();assert(c.position.distanceTo(p)<1e-6);
  }
 }
});
test('The edge removes outward inertia without eating parallel movement',()=>{
 const c=new OrthographicCamera(-15,15,10,-8);c.position.set(0,0,40);
 const controls=Object.assign(new EventDispatcher(),{target:new Vector3(),_panOffset:new Vector3(-2,.1,0)});
 const guard=createCameraFence(c,controls,rect);
 controls.target.x=c.position.x=-110;guard.contain();
 assert.equal(controls._panOffset.x,0);assert.equal(controls._panOffset.y,.1);
 const x=c.position.x;c.position.x+=.15;controls.target.x+=.15;guard.contain();
 assert.equal(c.position.x,x+.15);
});
test('The workshop has no automatic idle or post-show lift, including the old warmup',()=>{
 const source=readFileSync(new URL('../src/plates/plate-egg.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(source,/setInterval|setTimeout|peekLift|PEEK_UP|\.animate\(|sessionStorage/);
 assert.equal(source.match(/plates\.setLift\(/g).length,1);
 assert.match(source,/is-near/);
});
test('The sun and moon aim inside the frame, away from the page controls',()=>{
 for(const [w,h] of [[1440,900],[1280,720],[1664,936],[1750,750],[1920,1080]]){
  const H=Math.max(18.06,29.903/(w/h)),W=H*w/h;
  const f={left:-W/2,right:W/2,bottom:-8.52,top:H-8.52};
  const controls={x0:f.right-220*W/w,x1:f.right,y0:f.top-58*H/h,y1:f.top};
  const sky=layoutSky(f,[controls]),m=sky['moon.paper_crescent'];
  assert(m&&m.x>0);
  assert((f.right-m.x)/W>.072);
  assert(m.y+.76*m.scale<controls.y0||m.x+.6*m.scale<controls.x0);
 }
});
test('An automatic turn and a spin share the same deck without repeats until exhausted',()=>{
 for(let seed=0;seed<20;seed++){
  const roll=createWishRotation(0,{entries:TAPE_LINES,period:100,random:()=>seed/20});
  const unique=new Set();
  for(let i=0;i<TAPE_LINES.length;i++){
   const id=roll.current().id;assert(!unique.has(id));unique.add(id);
   if((seed+i)%3===0)roll.reroll(100*(i+1));else roll.tick(100*(i+1));
  }
  assert.equal(unique.size,TAPE_LINES.length);
 }
});
test('A reply uses up its actual activity and the finished wish does not come straight back',()=>{
 const roll=createWishRotation(0,{entries:TAPE_LINES,period:100});
 assert.equal(roll.current().id,'sea');
 roll.finished('sea',nextLine({from:'far_sea'}),20);
 assert.equal(roll.current().act,'spring');
 roll.finished('spring',null,40);
 const used=new Set(['sea','spring']);
 for(let i=0;i<TAPE_LINES.length-2;i++){
  const id=roll.current().id;assert(!used.has(id));used.add(id);roll.tick(140+100*i);
 }
 assert.equal(tapeAct({items:[{target:'animal.garden_fox'}]}),'fox');
 assert.equal(tapeAct({expectedSceneKind:'festival'}),'festival');
});
test('The next turn starts right after the last pose; a still-visible stage cannot be interrupted',()=>{
 const {s,nav}=setup();const start=s.time;
 const q=s.inputSession={id:'show',phase:'closing',closingAt:start,items:[]};
 assert(INPUT_EXIT_SECONDS>=BOW_DURATION&&INPUT_EXIT_SECONDS<=1.65);
 s.time=start+BOW_DURATION-.01;advanceInput(s,nav);assert(inputBusy(s));
 s.setPiece={id:q.id,kind:'bon',end:s.time+2};
 s.time=start+2;advanceInput(s,nav);assert(inputBusy(s));
 delete s.setPiece;advanceInput(s,nav);assert(!inputBusy(s));
});

test('The last handoff ends at the tree bench, even when the lane to the restaurant is busy',async()=>{
 const {browserTown}=await import('./support/browser-town.mjs');
 const {actionAvailability}=await import('../src/action-availability.mjs');
 const {queueIntent,step,runInput}=await import('./support/audit-utils.mjs');
 const {s,nav}=await browserTown(7+(90210%17),90210);
 const line=TAPE_LINES.find(t=>t.id==='parcel'),item=line.items[0];
 for(let i=0;i<7200&&!actionAvailability(s,item).available;i++)step(s,nav);
 assert(actionAvailability(s,item).available);
 runInput(s,line.items,()=>queueIntent(s,line.items,{source:'suggestion'},nav.activities.objectCatalog),{source:'suggestion',sourceText:line.en});
 for(let i=0;i<1400&&inputBusy(s);i++)step(s,nav);
 assert(!inputBusy(s));assert.equal(s.craftWorld.delivery.phase,'delivered');
 const gift=s.craftWorld.props.find(p=>p.id===s.craftWorld.delivery.prop);
 assert.equal(gift.location,'placed');assert(gift.anchor[1]<0);
});
