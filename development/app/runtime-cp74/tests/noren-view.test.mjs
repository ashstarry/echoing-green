import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {doorwayPose,createNorenView} from '../src/noren-view.mjs';

const asset=name=>JSON.parse(fs.readFileSync(new URL('../public/assets/'+name+'.json',import.meta.url)));
const clips=asset('diner-clips'),gestures=asset('diner-gestures');
const curtain='curtain.restaurant_upper_noren';
const ids=Object.keys(clips);
function setup(){
 const scene=new T.Scene(),parts=new Map(),entities=new Map(),rail=new T.Group();
 rail.position.set(-1.620974,3.82640,-4.587540);rail.rotation.y=37*Math.PI/180;
 rail.scale.set(1.04,.86,.8);scene.add(rail);entities.set(curtain,rail);
 const leaves=[-2.22,-1.55,-.875,0,.875,1.55,2.22].map((x,i)=>{
  const panel=new T.Group();panel.position.x=x;rail.add(panel);parts.set(curtain+'/panel_0'+i,panel);
  const cloth=new T.Mesh(new T.PlaneGeometry(.64,.91).translate(0,-.455,0));panel.add(cloth);return cloth;
 });
 for(const id of ids){
  const root=new T.Group();scene.add(root);entities.set(id,root);
  root.scale.set(.8,.86,1.04);
  for(const k of Object.keys(clips[id].clips.exit.frames[0].parts)){
   const node=new T.Object3D();node.matrixAutoUpdate=false;parts.set(id+'/'+k,node);root.add(node);
  }
 }
 const update=createNorenView({scene,entities,parts,gestures});
 function frame(id,phase,n,cmd){
  const c=clips[id].clips[phase],frame=c.frames[n],root=entities.get(id);
  const [x,y,z,yaw]=frame.root;root.position.set(x,z,-y);root.rotation.y=yaw;
  for(const [key,m]of Object.entries(frame.parts)){
   const node=parts.get(id+'/'+key);node.matrix.fromArray(m);node.matrixWorldNeedsUpdate=true;
  }
  update(id,{phase,clock:n*.05},cmd?{[curtain]:cmd}:{});
  scene.updateMatrixWorld();
 }
 return {scene,frame,parts,leaves};
}
test('The lintel is fixed. A single guest brushes two leaves and returns them to their exact rest shape',()=>{
 const {frame,leaves}=setup();
 const vertices=leaf=>leaf.geometry.attributes.position.array;
 const rest=leaves.map(l=>vertices(l).slice());
 for(const [i,id] of ids.entries()){
  const panel=i?4:0;
  frame(id,'exit',17);
  assert.deepEqual(vertices(leaves[panel]),rest[panel]);
  frame(id,'exit',60);
  for(const [j,l]of leaves.entries()){
   const a=vertices(l);
   if(j===panel||j===panel+1){
    assert.notDeepEqual(a,rest[j]);
    for(let k=0;k<a.length;k+=3)if(Math.abs(rest[j][k+1])<1e-5)
     assert.deepEqual([...a.slice(k,k+3)],[...rest[j].slice(k,k+3)]);
   }else assert.deepEqual(a,rest[j]);
  }
  const sample=vertices(leaves[panel]).slice();
  frame(id,'enter',31);frame(id,'exit',60);
  assert.deepEqual(vertices(leaves[panel]),sample,'same result after seeking');
  frame(id,'exit',96);assert.deepEqual(vertices(leaves[panel]),rest[panel]);
 }
});
test('Both ways through the curtain keep the original chair pose, foot support and reach to the moving edge',()=>{
 const {frame,parts,leaves}=setup();
 for(const [i,id]of ids.entries())for(const phase of ['exit','enter']){
  const meta=gestures[id].arms[phase==='exit'?'right':'left'];
  let last,close=0;
  clips[id].clips[phase].frames.forEach((f,n)=>{
   frame(id,phase,n);
   const part=k=>parts.get(id+'/'+k);
   if((phase==='exit'&&n===0)||(phase==='enter'&&n===96))
    for(const [k,m]of Object.entries(f.parts))assert.deepEqual(part(k).matrix.elements,m);
   const [x,y,z]=meta.hand;
   const hand=new T.Vector3(x,z,-y).applyMatrix4(part(meta.parts[0]).matrixWorld);
   if(last)assert(hand.distanceTo(last)<.15,'hand discontinuity '+[id,phase,n]);
   last=hand;
   const motion=doorwayPose({phase,clock:n*.05},i);
   assert(motion.open>=0&&motion.open<=1);
   if(motion.brush>.95){
    const l=leaves[i?4:0],a=l.geometry.attributes.position;
    let distance=Infinity;
    for(let v=0;v<a.count;v++)
     distance=Math.min(distance,new T.Vector3().fromBufferAttribute(a,v).applyMatrix4(l.matrixWorld).distanceTo(hand));
    if(distance<.064)close++;
   }
   const feet=['pose_18','pose_19'].map((key,j)=>new T.Vector3(j?.10:-.10,0,.31).applyMatrix4(part(key).matrix).y);
   assert(Math.min(...feet)<.015&&Math.min(...feet)>-.01,'foot support '+[id,phase,n]);
  });
  assert(close>=8,'hand follows the edge for several frames '+[id,phase,close]);
 }
});
test('An explicit open stays open through a crossing and close cannot shut a leaf on a guest',()=>{
 const {frame,leaves}=setup();
 const snapshot=()=>Array.from(leaves[0].geometry.attributes.position.array);
 const initial=snapshot();
 frame(ids[0],'exit',0,{action:'open',value:1});
 const held=snapshot();assert.notDeepEqual(held,initial);
 frame(ids[0],'exit',59,{action:'open',value:1});assert.deepEqual(snapshot(),held);
 frame(ids[0],'exit',59,{action:'close',value:0});assert.notDeepEqual(snapshot(),initial);
 frame(ids[0],'enter',96,{action:'close',value:0});assert.deepEqual(snapshot(),initial);
});
