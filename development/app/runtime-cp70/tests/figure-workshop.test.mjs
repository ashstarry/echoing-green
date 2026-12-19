import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {dressResident} from '../src/plates/paper-residents.mjs';

const raw=readFileSync(new URL('../public/plates/actors-hd.glb',import.meta.url));
const model=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString());
const json=key=>JSON.parse(readFileSync(new URL('../public/assets/'+key+'.json',import.meta.url)));

// Exercise the part routing of every actual resident batch. Geometry here
// is generated in joint space, so this uses the shipped accessor counts
// with a flat test dye. The browser supplies the real Draco colours.
const cast=new Map();
for(const node of model.nodes){
 const key=node.extras?.batch_key;if(!key?.includes('/resident.'))continue;
 const [,id,part]=key.split('/');
 const batches=cast.get(id)||new Map();cast.set(id,batches);
 for(const prim of model.meshes[node.mesh].primitives){
  const name=model.materials[prim.material].name;
  const n=model.accessors[prim.attributes.POSITION].count,g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(.24),3));
  const geo=dressResident(key,g,{name});
  assert.notEqual(geo,g,key);
  batches.set(part+'/'+name,geo);
 }
}
function shape(id,k){
 const match=[...cast.get(id)].find(([label])=>label.startsWith(k+'/'));
 assert(match,id+' '+k);return match[1];
}
test('All resident variants fit their existing batches, stay within the prior triangle count and have finite geometry',()=>{
 assert.equal(cast.size,32);
 let triangles=0,count=0;
 for(const [id,meshes]of cast)for(const [part,g]of meshes){
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),id+part);
  assert(g.index.count>0&&g.index.count%3===0);
  assert(g.index.array.every(i=>i<g.attributes.position.count));
  assert(g.boundingSphere.radius<1.05,id+part);
  triangles+=g.index.count/3;count++;
 }
 assert.equal(count,455);
 assert(triangles<264404);
});
test('The two diners have independent hair, fixed soles and rounded knees that meet in the bind pose',()=>{
 const ids=['resident.upper_diner_0','resident.upper_diner_1'];
 for(const id of ids){
  const torso=shape(id,'pose_05').boundingBox;
  assert(torso.max.x<.22&&torso.min.x>-.22&&torso.min.y>.56);
  assert(shape(id,'pose_14').boundingBox.max.y<1.30);
  for(const [i,x]of [[0,-.10],[1,.10]]){
   const thigh=shape(id,'pose_1'+(6+i)),shin=shape(id,'pose_0'+(3+i)),shoe=shape(id,'pose_1'+(8+i));
   for(const g of [thigh,shin])assert(g.boundingBox.containsPoint(new T.Vector3(x,.622,.31)));
   assert(Math.abs(shoe.boundingBox.min.y-.003)<.0001);
   assert(shoe.boundingBox.intersectsBox(shin.boundingBox));
  }
  const gestures=json('diner-gestures')[id].arms;
  for(const {parts,hand:[x,z,h]}of Object.values(gestures)){
   assert(shape(id,parts[0]).boundingBox.containsPoint(new T.Vector3(x,h,-z)));
  }
 }
 assert.notEqual(shape(ids[0],'pose_14').index.count,shape(ids[1],'pose_14').index.count);
});
test('Reader, station guests and cyclist retain the sitting and travel sockets',()=>{
 for(const who of ['quiet_reader','elder','listener','waiting_passenger','waiting_passenger_2']){
  for(const side of ['left','right']){
   const id='resident.'+who;
   assert(shape(id,'event_hip_'+side).boundingBox.max.z>.23);
   assert(shape(id,'event_knee_'+side).boundingBox.min.y<-.32);
   assert(Math.abs(shape(id,'event_ankle_'+side).boundingBox.min.y+.08)<.0001);
  }
 }
 const road=shape('resident.cyclist','anim_leg_left').boundingBox;
 assert(road.containsPoint(new T.Vector3(-.17,-.405,.22)));
 const stop=shape('resident.cyclist','stop_shoe').boundingBox;
 assert(stop.containsPoint(new T.Vector3(.27,-.115,.05)));
 assert(shape('resident.kite_child','anim_arm_left').boundingBox.containsPoint(new T.Vector3(-.08,.35,.105)));
});

