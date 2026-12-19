// Conservative test of the moving drawer against strips of the fixed cabinet's upper slab.
// Uses posed triangles, including the folded panels. Light projections and shadow planes have no thickness.
import {display} from '../../app/runtime-cp64/tests/support/production-view.mjs';
import {setup} from '../../app/runtime-cp64/tests/support/audit-utils.mjs';
import * as T from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
import {createFarSeaView} from '../../app/runtime-cp64/src/far-sea-view.mjs';
import {cabinetEast,cabinetOutline,slotCeiling} from '../../app/runtime-cp64/src/cabinet-outline.mjs';
const {scene,camera,art}=display(setup().nav),view=createFarSeaView({scene,camera}),piece={start:0,end:24,kind:'sea',sea:{fish:3,boats:2}};
const boxes=[];
for(let z=-6;z<3;z+=.1){
 const east=Math.max(cabinetEast(z),cabinetEast(z+.1),...cabinetOutline.filter(p=>p[1]>z&&p[1]<z+.1).map(p=>p[0]));
 boxes.push(new T.Box3(new T.Vector3(1,slotCeiling,z),new T.Vector3(east,10,z+.1)));
}
const geomBox=new T.Box3(),tri=new T.Triangle(),contacts=new Map();
const plants=[];
scene.traverseVisible(o=>{
 if(!o.isMesh||!o.name.includes('20_DETAIL'))return;
 const g=o.geometry,attr=g.attributes.position,ix=g.index;
 const pts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
 for(let i=0;i<ix.count;i+=3){
  const t=new T.Triangle(...[0,1,2].map(k=>pts[ix.getX(i+k)]));
  const box=new T.Box3().setFromPoints([t.a,t.b,t.c]);
  if(box.max.x>=12&&box.min.z<1.8&&box.max.z>-5.4)plants.push({box,name:o.name});
 }
});
// A posed triangle overlapping a detail-triangle AABB is conservatively
// flagged even if it misses the triangle itself.
const gardenEnvelope=new T.Box3();for(const detail of plants)gardenEnvelope.union(detail.box);
const fixed=[];
art.base.updateMatrixWorld(true);
art.base.traverse(o=>{
 if(!o.isMesh)return;
 const g=o.geometry,attr=g.attributes.position,ix=g.index;
 const pts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
 for(let i=0;i<ix.count;i+=3){
  const vertices=[0,1,2].map(k=>pts[ix.getX(i+k)]);
  const [a,b,c]=vertices,normal=b.clone().sub(a).cross(c.clone().sub(a));
  if(normal.lengthSq()<1e-20)continue;
  const box=new T.Box3().setFromPoints(vertices);
  if(box.max.x>=2&&box.max.z>=-6&&box.min.z<=2)fixed.push({vertices,box,normal,name:o.name});
 }
});
function edges([a,b,c]){return [b.clone().sub(a),c.clone().sub(b),a.clone().sub(c)];}
function touches(a,b){
 const ea=edges(a),eb=edges(b.vertices),na=ea[0].clone().cross(ea[1]);
 if(na.lengthSq()<1e-20)return false;
 const axes=[na,b.normal,...ea.flatMap(u=>eb.map(v=>u.clone().cross(v)))];
 // Extra in-plane separating axes handle coplanar triangles.
 if(na.clone().normalize().cross(b.normal.clone().normalize()).lengthSq()<1e-12)
  for(const e of [...ea,...eb])axes.push(na.clone().cross(e));
 for(const axis of axes){
  if(axis.lengthSq()<1e-20)continue;
  axis.normalize();const u=a.map(v=>axis.dot(v)),v=b.vertices.map(p=>axis.dot(p));
  if(Math.min(...u)>Math.max(...v)+1e-8||Math.min(...v)>Math.max(...u)+1e-8)return false;
 }
 return true;
}
let frames=0;
for(let i=0;i<=480;i++){
 view.frame({time:i/20,setPiece:piece});const rig=view.rig();if(!rig?.root.visible)continue;frames++;
 rig.drawer.traverseVisible(o=>{
  if(!o.isMesh||o.material.isShaderMaterial||o.layers.mask!==1)return;
  const g=o.geometry,ix=g.index,xyz=g.attributes.position;
  if(!g.boundingBox)g.computeBoundingBox();
  geomBox.copy(g.boundingBox).applyMatrix4(o.matrixWorld);const nearby=boxes.filter(b=>b.intersectsBox(geomBox));const details=gardenEnvelope.intersectsBox(geomBox)?plants.filter(t=>t.box.intersectsBox(geomBox)):[];
  const shell=fixed.filter(t=>t.box.intersectsBox(geomBox));if(!nearby.length&&!details.length&&!shell.length)return;
  const pts=Array.from({length:xyz.count},(_,k)=>new T.Vector3().fromBufferAttribute(xyz,k).applyMatrix4(o.matrixWorld));
  for(let j=0;j<(ix?.count??xyz.count);j+=3){
   const [a,b,c]=[0,1,2].map(k=>pts[ix?ix.getX(j+k):j+k]);tri.set(a,b,c);
   const crossing=shell.find(t=>t.box.intersectsTriangle(tri)&&touches([a,b,c],t));
   const detail=details.find(d=>d.box.intersectsTriangle(tri));
   if(crossing||detail||nearby.some(box=>box.intersectsTriangle(tri))){const key=(crossing?.name??detail?.name??'cabinet')+'/'+(o.userData.runtime_effect_id||o.name);let row=contacts.get(key);if(!row)contacts.set(key,row={first:i/20,last:i/20,point:a.toArray()});row.last=i/20;break;}
  }
 });
}
console.log(JSON.stringify({frames,detailBoxes:plants.length,contacts:Object.fromEntries(contacts)},null,2));if(contacts.size)process.exitCode=1;
