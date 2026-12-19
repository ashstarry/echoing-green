import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import * as T from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
import {SHOW_SKIES} from '../../app/runtime-cp64/src/sky-grade.mjs';
const {scene}=model(),directions=Object.entries(SHOW_SKIES).map(([k,v])=>[k,new T.Vector3(...(v.dir??[-8,16,7])).normalize()]);
const boxes=directions.map(([k,z])=>{const x=new T.Vector3(0,1,0).cross(z).normalize();return {k,z,x,y:z.clone().cross(x),half:[0,0]};});
let maxRadius=0,snowSamples=0,snowOutside=0;
scene.traverseVisible(o=>{
 if(!o.isMesh)return;
 let owner=o;while(owner&&!owner.userData.entity_id)owner=owner.parent;
 const id=owner?.userData.entity_id||'';
 if(/^(moon|star|bird|weather)\./.test(id))return;
 const snow=['WEB paper','WEB wood'].includes(o.material.name)&&!/^(resident|animal|fish|tram|bicycle|boat|kite|letter|book|umbrella)\./.test(id);
 const p=new T.Vector3(),attr=o.geometry.attributes.position;
 for(let i=0;i<attr.count;i++){
 p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
 maxRadius=Math.max(maxRadius,p.length());
 if(snow){snowSamples++;if(Math.abs(p.x)>14.6||Math.abs(p.z)>14.6)snowOutside++;}
 for(const b of boxes){b.half[0]=Math.max(b.half[0],Math.abs(p.dot(b.x)));b.half[1]=Math.max(b.half[1],Math.abs(p.dot(b.y)));}
 }
});
console.log(JSON.stringify({maxRadius,snowSamples,snowOutside,shadowHalf:Object.fromEntries(boxes.map(b=>[b.k,b.half]))},null,2));
