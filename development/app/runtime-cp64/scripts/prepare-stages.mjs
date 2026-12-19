import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createLanternView} from '../src/lantern-view.mjs';
import {liveSightlines,fixedStageObject} from '../src/live-sightlines.mjs';
import {routeZones,encodeZones} from '../src/theatre-routes.mjs';
import {Vector3} from 'three';

import {loadTownNavigation} from '../src/town-navigation.mjs';
import {theatreObstacles,theatreSightline,skyClearance} from '../src/set-piece-geometry.mjs';
import {prepareTheatre} from '../src/paper-theatre.mjs';
import {bonRoute} from '../src/bon-ring.mjs';
const assets=new URL('../public/assets/',import.meta.url);
const read=async name=>JSON.parse(await fs.readFile(new URL(name+'.json',assets)));
const hash=createHash('sha256').update(await fs.readFile(new URL('town.glb',assets))).digest('hex');
const fingerprint=createHash('sha256').update(hash);
for(const source of ['../public/assets/navigation.json','../public/assets/paving-support.json','../public/assets/runtime-registry.json',
 '../src/live-sightlines.mjs','../src/street-dressing.mjs','../src/lantern-view.mjs','../src/set-piece-geometry.mjs','../src/bon-ring.mjs','../src/theatre-routes.mjs','../src/foot-support.mjs','../src/paper-theatre.mjs','./offline-model.mjs','./prepare-stages.mjs']){
 fingerprint.update(await fs.readFile(new URL(source,import.meta.url)));
}
const signature=fingerprint.digest('hex');
const prior=await read('stage-sites').catch(()=>null);
if(prior?.signature===signature&&prior.hash===hash)console.log('Verified compiled stage sites.');
else await compile();
async function compile(){
const {model}=await import('./offline-model.mjs');
const nav=await loadTownNavigation(read,await read('runtime-registry'));
const {scene,camera,entities}=model(),tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
const side=camera.getWorldDirection(new Vector3()),normal=[-side.x,side.z],obs=theatreObstacles(scene,tree);
nav.theatreGround=obs.terrain.heightAt;nav.theatreClear=obs.clear;nav.plazaDisc=obs.disc;nav.plazaRing=obs.ring;
nav.theatreVisible=theatreSightline(scene,camera,entities.get('tree.lantern_tree'));
const theatre=await prepareTheatre(nav,tree,normal,()=>Promise.resolve()),bon=bonRoute(nav,tree);
const lamps=createLanternView({scene,entities,parts:new Map(),sockets:nav.activities.sockets});
for(const [key,setPiece] of [['restClear',null],['swungClear',{kind:'shadow',start:0,end:10,theatre:{garland:1,swing:-1}}]]){
 lamps.frame({time:2,setPiece});
 const sight=liveSightlines(scene,camera,new Set(),fixedStageObject);
 for(const {stage} of theatre)stage[key]=sight.screen(stage);
}
// Preserve the measured reference placements and keep geographically distinct
// alternatives for changing crowds, in original stable tie-break order.
const reference=[
 [-1.472,-2.544, .03490,3.2],[1.6,4.4,.03490,3.2],[-.16,3.568,.37461,3.7],
 [1.696,3.792,.20791,3.2],[.8,3.28,-.05234,3.2]
];
const buckets=new Map(),selected=new Set();
for(const row of theatre){
 const {stage,area}=row,[x,y]=stage.center;
 if(!stage.restClear&&!stage.swungClear)continue;
 if(reference.some(([a,b,n,w])=>Math.abs(x-a)<1e-5&&Math.abs(y-b)<1e-5&&Math.abs(n-stage.normal[0])<1e-5&&w===stage.width))selected.add(row);
 const key=[Math.floor(x/1.8),Math.floor(y/1.8),stage.width,stage.restClear].join('/');
 if(area.length>(buckets.get(key)?.area.length??0))buckets.set(key,row);
}
for(const row of buckets.values())selected.add(row);
const retained=theatre.filter(row=>selected.has(row));
for(const row of retained)row.ranges=encodeZones(routeZones(nav,row.stage));
const flightTest=skyClearance(scene,tree[2]),moon=nav.activities.objectCatalog['moon.paper_crescent'].position;
const flight=nav.nodes.map(p=>flightTest(p,[moon[0]-tree[0],moon[1]-tree[1]]));
await fs.writeFile(new URL('stage-sites.json',assets),JSON.stringify({version:1,signature,hash,normal,theatre:retained,bon,flight}));
console.log('Prepared',retained.length,'theatre sites and',bon.length,'Bon sites.');
}
