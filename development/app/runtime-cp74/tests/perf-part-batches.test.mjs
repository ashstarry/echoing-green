import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPartBatches} from '../src/part-batches.mjs';

// A tiny resident: root (entity) -> torso -> head, plus a wardrobe garment with its own per-hex material and a held
// prop that belongs to another entity.
function resident(scene,id,paper,coat){
 const root=new THREE.Group();root.userData.entity_id=id;scene.add(root);
 const box=()=>{const g=new THREE.BoxGeometry(.2,.2,.2);g.clearGroups();g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.5),3));return g;};
 const torso=new THREE.Mesh(box(),paper);torso.name='anim_torso';root.add(torso);
 const head=new THREE.Mesh(box(),paper);head.name='anim_head';head.position.y=.3;torso.add(head);
 const sg=new THREE.BoxGeometry(.3,.05,.3);sg.clearGroups();const scarf=new THREE.Mesh(sg,coat);scarf.name='Folded short scarf';torso.add(scarf);
 const prop=new THREE.Group();prop.userData.entity_id=id.replace('resident','prop');torso.add(prop);
 const book=new THREE.Mesh(box(),paper);prop.add(book);
 return {root,torso,head,scarf,book};
}
function setup(){
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-5,5,5,-5,.1,50);camera.position.set(0,10,10);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 const paper=new THREE.MeshStandardMaterial({name:'WEB paper',vertexColors:true});
 const coats=['#b49ba9','#72959a','#728374'].map(c=>new THREE.MeshStandardMaterial({name:'Folded wardrobe paper',color:c,roughness:.98}));
 const people=coats.map((c,i)=>resident(scene,'resident.p'+i,paper,c));
 const entities=new Map();scene.traverse(o=>{if(o.userData.entity_id)entities.set(o.userData.entity_id,o);});
 return {scene,camera,paper,coats,people,entities};
}

test('Resident parts are drawn by a few batches that follow every pose and visibility change', () => {
 const {scene,camera,people,entities}=setup();
 const pb=createPartBatches({scene,entities,camera});
 // torso+head of three residents share one material; the three garments share one colour-only batch; props stay out
 assert.equal(pb.stats.batches,2);assert.equal(pb.stats.instances,9);
 assert.ok(!people[0].book.userData.perf2Batched,'held props of another entity keep their own draw');
 people[1].head.rotation.z=.4;people[2].root.position.x=2;people[0].scarf.visible=false;scene.updateMatrixWorld(true);pb.sync();
 for(const r of pb.records){const m=new THREE.Matrix4();r.b.getMatrixAt(r.id,m);
  const expect=new THREE.Matrix4().fromArray(Array.from(r.o.matrixWorld.elements,Math.fround));
  assert.ok(m.elements.every((v,i)=>v===expect.elements[i]),'instance matrix equals the part world matrix');
  assert.equal(r.b.getVisibleAt(r.id),r.o!==people[0].scarf);}
 // a hidden ancestor hides the part
 people[2].root.visible=false;pb.sync();assert.equal(pb.records.filter(r=>r.b.getVisibleAt(r.id)).length,5);
 // per-instance colour reproduces each garment's own colour
 const garments=pb.records.filter(r=>r.perColor);
 for(const r of garments){const c=new THREE.Color();r.b.getColorAt(r.id,c);const m=r.o.material.color;assert.deepEqual([c.r,c.g,c.b],[m.r,m.g,m.b].map(Math.fround),'float32, as the colour uniform is uploaded');assert.ok(r.b.material.color.equals(new THREE.Color(1,1,1)));}
});

test('Source parts hide from cameras only while the town frame is drawn; raycasts still reach them', () => {
 const {scene,camera,people,entities}=setup();
 const pb=createPartBatches({scene,entities,camera});
 const torso=people[0].torso,batch=pb.batches[0];
 assert.ok(torso.layers.test(camera.layers),'outside the frame the part is an ordinary mesh');
 assert.ok(!batch.layers.test(camera.layers),'and the batch is invisible');
 pb.begin();assert.ok(!torso.layers.test(camera.layers));assert.ok(batch.layers.test(camera.layers));pb.end();
 scene.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(new THREE.Vector3(0,5,0),new THREE.Vector3(0,-1,0));
 const hit=ray.intersectObject(scene,true)[0];assert.ok(hit&&!hit.object.isBatchedMesh,'picking hits the original part');
});

test('A part whose material or geometry is replaced leaves its batch and is drawn on its own', () => {
 const {scene,camera,people,entities}=setup();
 const pb=createPartBatches({scene,entities,camera});
 const head=people[1].head;head.material=new THREE.MeshBasicMaterial();scene.updateMatrixWorld(true);pb.sync();
 const r=pb.records.find(x=>x.o===head);assert.equal(r.live,false);assert.equal(r.b.getVisibleAt(r.id),false);
 pb.begin();assert.ok(head.layers.test(camera.layers),'the ejected part draws itself again');pb.end();
 assert.equal(pb.stats.ejectReasons.material,1);
});

test('A change made to every member alike is followed by the batch; a change to one member sends only it back', () => {
 const {scene,camera,people,entities,coats}=setup();
 const pb=createPartBatches({scene,entities,camera});
 for(const c of coats)c.emissiveIntensity=1.25;scene.updateMatrixWorld(true);pb.sync();
 assert.equal(pb.stats.ejected,0);const garments=pb.records.filter(r=>r.perColor);assert.equal(garments[0].b.material.emissiveIntensity,1.25,'the batch material follows');
 assert.ok(garments[0].b.material.color.equals(new THREE.Color(1,1,1)),'and keeps its white base for per-instance colour');
 coats[1].roughness=.5;pb.sync();
 assert.equal(pb.stats.ejected,1);assert.equal(garments.find(r=>r.o===people[1].scarf).live,false);assert.ok(garments.filter(r=>r.live).length===2);
});

test('An opening fade may restore the exact same coat without de-batching the rest of the performance',()=>{
 const {scene,camera,people,entities}=setup();
 const pb=createPartBatches({scene,entities,camera});
 const head=people[1].head,orig=head.material;
 const rec=pb.records.find(r=>r.o===head);
 scene.updateMatrixWorld(true);pb.sync();
 head.material=orig.clone();head.material.transparent=true;pb.sync();
 assert.equal(rec.live,false);
 head.material=orig;pb.sync();
 assert.equal(rec.live,true);assert.equal(rec.b.getVisibleAt(rec.id),true);
 assert.equal(pb.stats.rejoined,1);
 head.material=orig.clone();pb.sync();head.geometry=head.geometry.clone();
 head.material=orig;pb.sync();assert.equal(rec.live,false);
});

test('Two identical shaders keep their wood grain and woven cloth in separate batches',()=>{
 const {scene,camera,people,entities,coats}=setup();
 for(const [i,m] of coats.entries())m.name=i===0?'HD wood':'HD tailored coat';
 const pb=createPartBatches({scene,entities,camera});
 const wood=pb.records.find(r=>r.o===people[0].scarf);
 const cloth=pb.records.find(r=>r.o===people[1].scarf);
 assert.ok(cloth);
 assert.notEqual(wood?.b,cloth.b);
});
