// The upstairs diners keep whole legs while they are on their feet (src/diner-legs.mjs): the authored clips shrink the
// thighs to slivers, the view rebuilds thigh and shin as a full-size chain from the hip to the foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {poseDinerLegs,stoodAmount,DINER_LIFT} from '../src/diner-legs.mjs';

const clips=JSON.parse(fs.readFileSync(new URL('../public/assets/diner-clips.json',import.meta.url),'utf8'));
function pose(id,frame){
 const parts=new Map();
 for(const [key,values] of Object.entries(frame.parts)){const o=new THREE.Object3D();o.matrixAutoUpdate=false;o.matrix.fromArray(values);parts.set(`${id}/${key}`,o);}
 return parts;
}
const at=(parts,id,key,p)=>new THREE.Vector3(...p).applyMatrix4(parts.get(`${id}/${key}`).matrix);
const axes=m=>[0,1,2].map(i=>Math.hypot(m.elements[i*4],m.elements[i*4+1],m.elements[i*4+2]));

test('Seated, the diner is exactly the authored pose: the leg rebuild does not touch it',()=>{
 for(const [id,d] of Object.entries(clips)){
  const frame=d.clips.exit.frames[0],parts=pose(id,frame),r=poseDinerLegs(parts,id);
  assert.equal(r.stood,0);
  for(const [key,values] of Object.entries(frame.parts))assert.deepEqual(parts.get(`${id}/${key}`).matrix.toArray(),values,key);
 }
});

test('On their feet the thighs and shins are full size and join hip, knee and foot in every frame of every clip',()=>{
 for(const [id,d] of Object.entries(clips))for(const [name,clip] of Object.entries(d.clips))clip.frames.forEach((frame,i)=>{
  const authored=pose(id,frame),parts=pose(id,frame),r=poseDinerLegs(parts,id),where=`${id} ${name} ${i}`;
  if(!r.stood)return;
  assert.ok(r.rise>=0&&r.rise<=DINER_LIFT+1e-9,where);
  for(const [thigh,shin,foot,x] of [['pose_16','pose_03','pose_18',-.10],['pose_17','pose_04','pose_19',.10]]){
   for(const key of [thigh,shin])for(const s of axes(parts.get(`${id}/${key}`).matrix))assert.ok(Math.abs(s-1)<1e-6,`${where} ${key} keeps its size`);
   // the authored feet are kept as they are
   assert.deepEqual(parts.get(`${id}/${foot}`).matrix.toArray(),authored.get(`${id}/${foot}`).matrix.toArray(),where);
   const hip=at(authored,id,'pose_01',[x,.622,0]);hip.y+=r.rise;
   const ankle=at(parts,id,foot,[x,.113,.31]);
   assert.ok(at(parts,id,thigh,[x,.622,0]).distanceTo(hip)<1e-6,`${where} thigh starts at the hip`);
   assert.ok(at(parts,id,thigh,[x,.622,.31]).distanceTo(at(parts,id,shin,[x,.622,.31]))<1e-6,`${where} knee is shared`);
   assert.ok(at(parts,id,shin,[x,.113,.31]).distanceTo(ankle)<2e-3,`${where} shin ends on the foot`);
   // knee in front of the line from hip to ankle, never folded backwards
   const knee=at(parts,id,thigh,[x,.622,.31]),mid=hip.clone().lerp(ankle,.5);assert.ok(knee.z>=mid.z-1e-6,`${where} knee bends forward`);
  }
  // the upper body moved up as one piece and by nothing else
  for(const key of ['pose_00','pose_01','pose_05','pose_10','pose_15']){const a=authored.get(`${id}/${key}`).matrix.elements,b=parts.get(`${id}/${key}`).matrix.elements;
   for(let k=0;k<16;k++)assert.ok(Math.abs(b[k]-a[k]-(k===13?r.rise:0))<1e-9,`${where} ${key}`);}
 });
});

test('Standing up and sitting down are continuous: no piece jumps between neighbouring frames',()=>{
 for(const [id,d] of Object.entries(clips))for(const [name,clip] of Object.entries(d.clips)){
  let last=null;
  clip.frames.forEach((frame,i)=>{const parts=pose(id,frame);poseDinerLegs(parts,id);
   const knees=['pose_16','pose_17'].map((k,j)=>at(parts,id,k,[j?.10:-.10,.622,.31])),head=at(parts,id,'pose_15',[0,1.1,0]);
   if(last){knees.forEach((k,j)=>assert.ok(k.distanceTo(last.knees[j])<.09,`${id} ${name} ${i} knee ${j} moved ${k.distanceTo(last.knees[j]).toFixed(3)}`));assert.ok(head.distanceTo(last.head)<.06,`${id} ${name} ${i} head moved ${head.distanceTo(last.head).toFixed(3)}`);}
   last={knees,head};});
 }
 const m=new THREE.Matrix4();assert.equal(stoodAmount(m),0);assert.equal(stoodAmount(m.makeScale(.13,.13,.13)),1);
});
