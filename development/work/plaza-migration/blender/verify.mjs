// Portable plain Node, even on an operator machine without Three or Draco.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {checkWitnesses} from './witness.mjs';
const load=f=>JSON.parse(fs.readFileSync(f));
export function glb(file){
  const b=fs.readFileSync(file);
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);assert.equal(b.toString('ascii',16,20),'JSON');
  const end=20+b.readUInt32LE(12);assert.equal(b.toString('ascii',end+4,end+8),'BIN\0');
  assert.equal(end+8+b.readUInt32LE(end),b.length);
  return JSON.parse(b.toString('utf8',20,end));
}
const mul=(a,b)=>Array.from({length:16},(_,i)=>[0,1,2,3].reduce((s,k)=>s+a[i%4+4*k]*b[4*Math.floor(i/4)+k],0));
function matrix(n){
  if(n.matrix)return n.matrix;
  const [x,y,z,w]=n.rotation??[0,0,0,1],[a,b,c]=n.scale??[1,1,1];
  return [(1-2*(y*y+z*z))*a,2*(x*y+w*z)*a,2*(x*z-w*y)*a,0,
    2*(x*y-w*z)*b,(1-2*(x*x+z*z))*b,2*(y*z+w*x)*b,0,
    2*(x*z+w*y)*c,2*(y*z-w*x)*c,(1-2*(x*x+y*y))*c,0,...(n.translation??[0,0,0]),1];
}
export function inspect(g){
  const logical={},parents={},batches=new Map(),world=new Map(),visited=new Set();
  function visit(i,parentMatrix,parentId){
    assert(!visited.has(i),'duplicate scene node');visited.add(i);
    const n=g.nodes[i],m=mul(parentMatrix,matrix(n)),e=n.extras??{};
    world.set(n,m);
    const key=e.entity_id??(e.part_id?e.owner_entity+'/'+e.part_id:null);
    if(key){assert(!(key in logical),key);logical[key]=[m[12],-m[14],m[13]];parents[key]=parentId;}
    if(e.batch_key){assert(!batches.has(e.batch_key));batches.set(e.batch_key,n);}
    for(const j of n.children??[])visit(j,m,key??parentId);
  }
  for(const i of g.scenes[g.scene??0].nodes)visit(i,matrix({}),null);
  return {logical,parents,batches,world};
}
const close=(a,b,eps,id)=>assert(a.length===b.length&&a.every((v,k)=>Number.isFinite(v)&&Math.abs(v-b[k])<=eps),id+': '+a+' vs '+b);
const sorted=o=>Object.keys(o).sort();
export async function verify(dir,baseline,plateFile,decoderDir){
  const data=f=>load(path.join(dir,f)),g=glb(path.join(dir,'town.glb')),n=inspect(g);
  const prev=inspect(glb(path.join(baseline,'town.glb'))),reg=data('runtime-registry.json');
  const source=data('source-check.json'),plate=load(plateFile);
  const ids=reg.entities.flatMap(e=>[e.id,...e.parts.map(p=>e.id+'/'+p.id)]).sort();
  assert.equal(reg.entities.length,205);assert.equal(ids.length,701);
  assert.deepEqual(ids,sorted(n.logical));assert.deepEqual(n.parents,prev.parents);
  assert.deepEqual(sorted(source.logical),ids);
  for(const id of ids)close(n.logical[id],source.logical[id],1e-4,id);
  for(const e of reg.entities){
    close(e.position,n.logical[e.id],1e-4,e.id);
    if(plate.roots[e.blender_object])close(e.position.slice(0,2),plate.roots[e.blender_object].to,1e-4,e.id);
  }
  assert.deepEqual(sorted(source.roots),sorted(plate.roots));
  for(const [k,r] of Object.entries(plate.roots))close(source.roots[k],r.to,1e-4,k);
  const catalog=load(path.join(baseline,'action-inventory.json'));
  assert.equal(catalog.parts.length,466);for(const p of catalog.parts)assert(p.id in n.logical,p.id);
  assert.deepEqual([...n.batches.keys()].sort(),sorted(source.bounds));
  assert(n.batches.size>0);assert(g.cameras.some(c=>c.type==='orthographic'));
  for(const [id,node] of n.batches){
    const bounds=source.bounds[id],lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
    for(const p of g.meshes[node.mesh].primitives){
      assert(p.extensions?.KHR_draco_mesh_compression);assert(p.attributes.COLOR_0!=null);
      const acc=g.accessors[p.attributes.POSITION];assert(acc.count>0);
      for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],acc.min[k]);hi[k]=Math.max(hi[k],acc.max[k]);}
    }
    const [a,b]=bounds;
    close(lo,[a[0],a[2],-b[1]],.001,id);close(hi,[b[0],b[2],-a[1]],.001,id);
  }
  await checkWitnesses(path.join(dir,'town.glb'),g,n.batches,n.world,source,decoderDir);
  assert.deepEqual([...Object.keys(source.witnesses),...source.rootsWithoutVisibleWitness].sort(),sorted(plate.roots));
  const rail=data('rail-path.json'),audit=data('rail-clearance-final.json');
  assert.equal(rail.points.length,240);assert.equal(rail.cars.length,2);
  assert.equal(audit.poses_per_car,1200);
  assert(audit.passed&&rail.passed&&audit.cars.every(c=>!c.issues.length),'Rail sweep failed; retain candidate for repair');
  assert.equal(data('weather-support.json').snow.length,160);
  assert.equal(data('weather-support.json').rain.length,100);
  assert(data('event-support.json').triangles.length>0);
  const shelter=data('activity-spaces.json');
  assert.equal(Object.keys(shelter.residents).length,32);
  assert(shelter.nodes.length>0&&shelter.nodes.every((s,i)=>s.node===i&&typeof s.covered==='boolean'&&typeof s.umbrellaClear==='boolean'));
  console.log('Verified 205 entities, 496 part pivots, 466 catalogue controls,',n.batches.size,'batch bounds and',sorted(source.roots).length,'recorded roots.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await verify(...process.argv.slice(2));
