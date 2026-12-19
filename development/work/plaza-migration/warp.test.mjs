import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {plate,model,assets,read,rigidPoint,warpPoint,warpDirection,toThree,fromThree,floorPoint,stands,segmentOK} from './warp.mjs';
import {navigationGraph} from '../../app/runtime-cp61/src/navigation.mjs';
import {plazaDisc} from './measure.mjs';
import {glb,inspect} from './blender/verify.mjs';
const out=new URL('out/',import.meta.url);
const get=(name,dir=out)=>read(new URL(name+'.json',dir));
const draft=name=>get('assets/'+name),old=name=>get(name,assets);
const close=(a,b,tol=1e-8)=>assert(a.every((v,i)=>Math.abs(v-b[i])<=tol),a+' vs '+b);
const map=read(new URL('plate/walk_new/walkable.json',model));
test('overlapping boxes use first hit, pin wins, boundary is strict, direction excludes translation',()=>{
  const m={centre:[0,0],pin_radius:1,kx:2,ky:3,boxes:[1,2].map(n=>({x0:0,x1:3,y0:0,y1:3,shift:[n,n]}))};
  close(warpPoint([0,.5,4],m),[0,.5,4]);close(warpPoint([1,0,4],m),[2,1,4]);
  close(warpPoint([4,1,2],m),[8,3,2]);close(warpDirection([1,2,3],[4,1],m),[2,6,3]);
  close(warpDirection([1,2],[1,0],m),[1,2]);close(fromThree(toThree([4,-8,1])),[4,-8,1]);
  assert.throws(()=>rigidPoint('absent',[0,0],{...m,groups:[],roots:{}}));
});
test('all recorded roots replay; identity model and old GLB provide independent starting points',()=>{
  for(const [id,{from,to}] of Object.entries(plate.roots))close(rigidPoint(id,from),to,1e-4);
  const {logical}=inspect(glb(new URL('town.glb',assets)));
  const reg=draft('runtime-registry'),prior=old('runtime-registry');let checks=0;
  assert.equal(reg.entities.length,205);assert.equal(Object.keys(logical).length,701);
  for(const [i,e] of reg.entities.entries()){
    close(prior.entities[i].position,logical[e.id],1e-4);
    if(plate.roots[e.blender_object]){checks++;close(e.position.slice(0,2),plate.roots[e.blender_object].to,1e-4);}
  }
  assert.equal(checks,149);
  for(const part of old('action-inventory').parts)assert(part.id in logical);
});
test('ground failures independently reproduced for every old stand cell',()=>{
  const m=read(new URL('plate/walk_old/walkable.json',model));let pass=0,total=0;
  for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++)if(m.stand[j][i]==='1'){
    total++;const p=warpPoint([m.x0+(i+.5)*m.cell,m.y0+(j+.5)*m.cell]);
    if(stands(map,p))pass++;
  }
  assert.equal(total,18859);assert.equal(pass,17847);
  assert.equal(get('ground-check').failures.length,total-pass);
});
test('cell-edge radius includes diagonal obstacle faces and grid border',()=>{
  const m={x0:-.3,y0:-.3,nx:5,ny:5,cell:.08,stand:['11111','11111','11111','11111','11111']};
  close([plazaDisc(m,false).radius],[.2]);
  assert(!segmentOK({...m,stand:['11011','11011','11011','11011','11011']},[-.26,-.18],[.06,-.18]));
});
test('CP61 graph can look up every retained node; every derived edge stays on supported ground',()=>{
  const n=draft('navigation'),g=navigationGraph(n),audit=get('navigation-check');let count=0;
  n.nodes.forEach((p,i)=>{
    assert(stands(map,p));assert.equal(n.grid[p.slice(3).join(',')],i);
    close(p.slice(0,2),p.slice(3).map((v,k)=>n.origin[k]+n.step*v));
    for(const k of g.edges[i]){assert(g.edges[k].includes(i));assert(segmentOK(map,p,n.nodes[k]));count++;}
  });
  assert.equal(count/2,audit.after.edges);assert.equal(g.count,audit.after.components);
  for(const a of n.actors)assert.equal(g.components[a.entry.at(-1)],g.components[n.actors[0].entry.at(-1)]);
  for(const r of audit.edgeReplacements)for(let i=1;i<r.path.length;i++)assert(g.edges[r.path[i-1]].includes(r.path[i]));
});
test('fixed rigs keep their local transforms, sockets and world feet move with owner',()=>{
  const sockets=old('actor-sockets'),shifted=draft('actor-sockets');
  for(const [id,row] of Object.entries(sockets))for(const [side,h] of Object.entries(row.hands)){
    const hand=shifted[id].hands[side];assert.deepEqual(hand.root_local,h.root_local);
    if(h.world)close(hand.world.map((v,k)=>v-shifted[id].origin[k]),h.world.map((v,k)=>v-row.origin[k]));
  }
  const current=draft('diner-clips'),oldClips=old('diner-clips');
  for(const [id,d] of Object.entries(current))for(const [key,c] of Object.entries(d.clips))for(const [i,f] of c.frames.entries()){
    const base=oldClips[id].clips[key].frames[i];assert.deepEqual(f.parts,base.parts);
    close(f.root.slice(0,3).map((v,k)=>v-f.chair[k]),base.root.slice(0,3).map((v,k)=>v-base.chair[k]));
  }
});
test('all event entries reach their mapped portal; no new frame-to-frame teleport',()=>{
  const nav=draft('navigation');for(const r of Object.values(draft('event-trips'))){
    for(const p of [r.entry,...Object.values(r.paths??{})])close(p.at(-1).slice(0,2),nav.nodes[r.portal].slice(0,2));
    for(const fs of [r.outFrames,r.backFrames,...Object.values(r.outFramePaths??{}),...Object.values(r.backFramePaths??{})])
      for(let i=1;i<fs.length;i++)assert(Math.hypot(...fs[i].root.slice(0,3).map((v,k)=>v-fs[i-1].root[k]))<.065);
  }
});
test('closed rail follows the floor affine; boat polygon and bridge triangles move rigidly',()=>{
  const rail=draft('rail-path'),prior=old('rail-path');let length=0;
  for(const [i,p] of rail.points.entries()){
    close(p,floorPoint(prior.points[i]));const q=rail.points[(i+1)%rail.points.length];
    length+=Math.hypot(...q.map((v,k)=>v-p[k]));close([length],[rail.lengths[i+1]]);
  }
  assert(!rail.passed);assert(rail.length>prior.length);
  const water=plate.groups.find(g=>g.name==='water').shift;
  for(const name of ['local-support','motion-activities']){
    const points=d=>name==='local-support'?d.bridge.triangles.flat():d.boatRoute.pondPolygon;
    const before=points(old(name));points(draft(name)).forEach((p,i)=>close(p.slice(0,2),before[i].slice(0,2).map((v,k)=>v+water[k])));
  }
});
test('manifest hashes bind all class-b candidates and source fragments; generated modules parse',()=>{
  const m=get('manifest'),hash=url=>createHash('sha256').update(fs.readFileSync(url)).digest('hex');
  for(const [name,a] of Object.entries(m.assets)){
    assert.equal(hash(new URL(name,assets)),a.sourceSHA256);assert.equal(hash(new URL('assets/'+name,out)),a.outputSHA256);
    assert(a.worldPoints>0&&Number.isFinite(a.maxDisplacement));
  }
  for(const [name,s] of Object.entries(m.sourceCandidates)){
    const url=new URL('src/'+name,out);assert.equal(hash(url),s.outputSHA256);assert(s.count>0);
    execFileSync(process.execPath,['--check',fileURLToPath(url)]);
  }
});

test('operator verifier decodes a known CP61 paving triangle in its exported district',async()=>{
  const {checkWitnesses}=await import('./blender/witness.mjs');
  const file=fileURLToPath(new URL('town.glb',assets)),g=glb(file),n=inspect(g);
  const key='district/01_Plaza',node=g.nodes.find(o=>o.name===key);
  const expected={witnesses:{plaza:{batch:key,world:old('paving-support').triangles[0]}}};
  const decoder=fileURLToPath(new URL('../../node_modules/three/examples/jsm/libs/draco/gltf/',assets));
  await checkWitnesses(file,g,new Map([[key,node]]),n.world,expected,decoder);
});
