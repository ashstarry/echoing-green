import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {linkage,foldedPose,canopy,stroke,poseCanopy,umbrellaPhase} from '../src/plates/folding-umbrella.mjs';
import {sculptResident} from '../src/plates/carved-residents.mjs';
import {smallProps} from '../src/small-props.mjs';

test('The roller rises, rib and stretcher lengths stay fixed, the pleat takes up the paper',()=>{
 for(const [R,D,N] of [[.676,.2,22],[.56,.27,20],[.36,.13,18],[1,.33,18]]){
  const m=linkage(R,D,N),w=[];
  let previousHeight=Infinity,previousRadius=-1;
  for(let f=0;f<=960;f++){
   const [rx,h,cx,cy,d]=foldedPose(m,stroke(f/960),w);
   assert(Math.abs(Math.hypot(m.L*rx,m.L*h)-m.L)<1e-7);
   assert(Math.abs(Math.hypot(m.A*rx,d-m.A*h)-m.B)<1e-7);
   assert(Math.abs(rx*cx*Math.cos(m.beta)+h*cy-m.c)<1e-7);
   assert(d<=previousHeight+1e-9);assert(rx>=previousRadius-1e-9);
   previousHeight=d;previousRadius=rx;
  }
  assert(Math.abs(w[0]*m.L-R)<1e-7);
  assert(Math.abs(w[1]*m.L-D)<1e-7);
  assert(umbrellaPhase('fold',0,2.1,0)===0);
 }
});
test('Handheld silhouette actually folds downward, has no missing intermediate state and returns exactly',()=>{
 const geom=canopy(.676,.109,-.091,'cinnabar',22);
 const m=new T.Mesh(geom,new T.MeshStandardMaterial());
 const attr=geom.getAttribute('position');
 const point=new T.Vector3(),g=new T.Box3();
 let saved;
 for(let t of [0,.2,.4,.6,.8,1,.63,.24,.05,0]){
  poseCanopy(m,t);g.makeEmpty();
  for(let i=0;i<attr.count;i++){
   m.getVertexPosition(i,point);assert(Number.isFinite(point.length()));g.expandByPoint(point);
  }
  if(t===0){assert(g.min.y<-.57);assert(g.max.x>.077&&g.max.x<.16);if(saved)assert(saved.equals(g));else saved=g.clone();}
  if(t===1){assert(g.max.x>.66);assert(g.min.y>-.32);}
  assert(m.geometry.attributes.position===attr);
 }
 geom.dispose();m.material.dispose();
});
test('Town umbrellas retain one batch, with separate poses and no reallocation',()=>{
 const g=canopy(1,0,-.33,'neutral',18),m=new T.InstancedMesh(g,new T.MeshStandardMaterial(),10);
 m.count=1;poseCanopy(m,0,0);const x=m.morphTexture;
 m.count=9;poseCanopy(m,1,8);
 assert.equal(m.count,9);assert.equal(x,m.morphTexture);assert.equal(x.image.height,10);
 const a=new T.Mesh(g,m.material),b=new T.Mesh(g,m.material);
 m.getMorphAt(0,a);m.getMorphAt(8,b);
 assert.notDeepEqual(a.morphTargetInfluences,b.morphTargetInfluences);
 assert(b.morphTargetInfluences.every(k=>Math.abs(k)<.000001));
 m.dispose();g.dispose();m.material.dispose();
});
test('The shared prop and unrelated props still construct and retire',()=>{
 const scene=new T.Scene(),kit=smallProps(scene);
 for(const key of ['umbrella','broom','leaf_basket','basket','cloth','parcel','teapot']){
  const v=kit.make(key);assert(v.children.length>0,key);
  if(key==='umbrella')assert.equal(v.userData.canopy.children[0].morphTargetInfluences.length,5);
  kit.disposeObject(v);
 }
});
test('Seated sockets have their own eye height and every carved surface has finite attributes',()=>{
 const placeholder=new T.BufferGeometry();placeholder.setAttribute('position',new T.BufferAttribute(new Float32Array(332*3),3));placeholder.setAttribute('color',new T.BufferAttribute(new Float32Array(332*3).fill(.2),3));
 const out=[];
 for(const [name,cut] of [['musician','cap'],['child_runner','knit'],['gardener','straw'],['elder','bun'],['quiet_reader','beret'],['customer_three','short']]){
  for(const finish of ['paper','figure paint','figure felt']){
   if(finish==='figure felt'&&['short','bun'].includes(cut))continue;
   const geo=sculptResident(name,'anim_head',placeholder,{name:'HD '+finish},[cut,'vest',0xc7865b]);
   assert(geo.index&&geo.index.count<9200,name);
   for(const attr of Object.values(geo.attributes))assert(attr.array.every(Number.isFinite));
   if(finish==='paper')out.push(geo.boundingBox.getCenter(new T.Vector3()).y);
   geo.dispose();
  }
 }
 assert(Math.abs(out[5]-out[0]-.03)<.0002);
});
