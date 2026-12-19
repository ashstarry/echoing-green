import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import {theatreObstacles} from '../../app/runtime-cp64/src/set-piece-geometry.mjs';
import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp64/public/assets/'+n+'.json',import.meta.url)));
const tree=read('runtime-registry').entities.find(e=>e.id==='tree.lantern_tree').position;
const {disc}=theatreObstacles(model().scene,tree);let tried=0,pass=[];
for(const {center:[x,y,h],radius} of read('stage-sites').bon.filter(s=>s.radius>=1.4))for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
 const p=[x+i*.04,y+j*.04,h];tried++;if(disc(p,2.1))pass.push(p);
}
console.log({tried,pass});
