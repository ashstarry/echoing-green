import fs from 'node:fs';
import {theatreObstacles} from '../../app/runtime-cp64/src/set-piece-geometry.mjs';
import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import {createPavingSupport} from '../../app/runtime-cp64/src/foot-support.mjs';
import {loadTownNavigation} from '../../app/runtime-cp64/src/town-navigation.mjs';
import {stageLayout} from '../../app/runtime-cp64/src/set-pieces.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp64/public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(read,read('runtime-registry')),tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
const {disc,terrain}=theatreObstacles(model().scene,tree),floor=createPavingSupport(nav.activities.paving),center=[2.36,-2.88,.654];
const misses=[];
for(const r of [.45,.9,1.6,2.1])for(let i=0;i<32;i++){
 const x=center[0]+r*Math.cos(i*Math.PI/16),y=center[1]+r*Math.sin(i*Math.PI/16),z=floor.heightAt(x,y)??terrain.heightAt(x,y);
 if(z==null||Math.abs(z-center[2])>=.12)misses.push([x,y,z]);
}
const data=read('stage-sites');nav.bonSites=data.bon;
const selected=stageLayout('bon',nav,nav.nodes.map((_,i)=>i),tree,data.normal,null);
console.log(JSON.stringify({disc:disc(center,2.1),misses,selected:{radius:selected.radius,center:selected.center,poles:selected.poles,slots:new Set(selected.nodes).size}}));
