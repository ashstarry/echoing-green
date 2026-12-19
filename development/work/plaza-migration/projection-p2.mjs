import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import {Vector3} from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
const {scene}=model(),skip=/^(resident\.|animal\.|fish\.|bird\.|tram\.|bicycle\.|boat\.|weather\.|moon\.|star\.|kite\.|letter\.|book\.|umbrella\.)/;
let total=0,outside=0,north=[Infinity,-Infinity],east=[Infinity,-Infinity],meshes=new Set();
scene.traverse(o=>{
 if(!o.isMesh||!['WEB paper','WEB wood'].includes(o.material?.name))return;
 for(let p=o;p;p=p.parent)if(!p.visible||skip.test(p.userData.entity_id||''))return;
 const v=new Vector3(),attr=o.geometry.attributes.position;
 for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);total++;
 east=[Math.min(east[0],v.x),Math.max(east[1],v.x)];north=[Math.min(north[0],-v.z),Math.max(north[1],-v.z)];
 if(Math.abs(v.x)>13||Math.abs(v.z)>13){outside++;meshes.add(o.name);}
 }
});
console.log(JSON.stringify({total,outside,east,north,meshes:[...meshes]}));
