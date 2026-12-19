import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const app=new URL('../../app/runtime-cp64/',import.meta.url),operator=new URL('operator-export-01/',import.meta.url),candidate=new URL('out-p2/assets/',import.meta.url);
const read=(dir,n)=>JSON.parse(fs.readFileSync(new URL(n+'.json',dir)));
const assets=new URL('public/assets/',app),r=read(assets,'runtime-registry'),rail=read(assets,'rail-path'),n=read(assets,'navigation');
for(const name of ['town.glb','runtime-registry.json','rail-path.json','activity-spaces.json','weather-support.json','event-support.json']){
 const hash=dir=>createHash('sha256').update(fs.readFileSync(new URL(name,dir))).digest('hex');
 assert.equal(hash(operator),hash(assets));
}
assert.equal(n.nodes.length,read(operator,'activity-spaces').nodes.length);
const predicted=read(candidate,'runtime-registry').entities,points=read(candidate,'rail-path').points;
const gap=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
assert(r.entities.every(e=>gap(e.position,predicted.find(p=>p.id===e.id).position)<1e-4));
assert(rail.points.every((p,i)=>gap(p,points[i])<1e-4));
console.log('All six authoritative files match the operator. All registry origins and rail points match predictions.');
