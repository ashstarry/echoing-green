import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const vec=(x,y,z)=>new T.Vector3(x,y,z);
export const world=p=>vec(p[0],p[2],-p[1]);
export function beam(a,b,width){
 const d=b.clone().sub(a),g=new T.CylinderGeometry(width,width,d.length(),5);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),d.normalize()));
 const c=a.clone().lerp(b,.5);return g.translate(c.x,c.y,c.z);
}
function painted(parts){
 const geos=parts.map(([g,color])=>{
  const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();
  flat.deleteAttribute('uv');const c=new T.Color(color),colors=[];
  for(let i=0;i<flat.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
  flat.setAttribute('color',new T.Float32BufferAttribute(colors,3));return flat;
 });
 const g=mergeGeometries(geos);geos.forEach(p=>p.dispose());return g;
}
export function lanternGeometry(){
 const body=new T.CylinderGeometry(.70,.48,1.25,4).rotateY(Math.PI/4).translate(0,.625,0);
 const base=new T.CylinderGeometry(.49,.49,.055,4).rotateY(Math.PI/4);
 return painted([[body,'#ffbf68'],[base,'#62472f']]);
}
export function canopyGeometry(){
 const parts=[];
 for(let i=0;i<14;i++){
  const rim=j=>vec(Math.cos(j*Math.PI/7),-.33,Math.sin(j*Math.PI/7)),top=vec(0,0,0);
  const facet=new T.BufferGeometry().setFromPoints([top,rim(i+1),rim(i)]);facet.computeVertexNormals();
  parts.push([facet,i%2?'#e1d7c5':'#ffffff'],[beam(top,rim(i),.009),'#493b34']);
 }
 return painted(parts);
}
export function drumGeometry(){
 const parts=[[new T.CylinderGeometry(.33,.30,.35,16).translate(0,.7,0),'#944434']];
 for(const h of [.52,.88])parts.push([new T.CylinderGeometry(.335,.335,.04,16).translate(0,h,0),'#eed9ad']);
 for(const x of [-.22,.22])for(const z of [-.18,.18])parts.push([beam(vec(x,0,z),vec(x*.8,.55,z*.8),.038),'#75563b']);
 return painted(parts);
}
// Work in the curtain's axes, including the imported rotation and nonuniform scale.
export function screenFrame(root){
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),box=new T.Box3(),m=new T.Matrix4();
 root.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv,o.matrixWorld)));});
 const scale=root.getWorldScale(vec()),center=box.getCenter(vec()),size=box.getSize(vec()).multiply(scale);
 center.y=box.max.y-(box.max.y-box.min.y)*.035;center.z=box.max.z-(box.max.z-box.min.z)*.18;
 return {top:root.localToWorld(center),q:root.getWorldQuaternion(new T.Quaternion()),width:size.x*.96,height:size.y*.96,bounds:box};
}
export function roofAnchors(scene,crown,minY){
 const anchors=[];
 scene.traverse(o=>{
  if(!o.isMesh)return;
  let owner=o;while(owner&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside)/.test(owner.name))owner=owner.parent;
  if(!owner)return;
  if(!['WEB paper','WEB wood','WEB glass'].includes(o.material?.name))return;
  const attr=o.geometry.attributes.position,idx=o.geometry.index;if(!attr)return;
  o.updateWorldMatrix(true,false);const a=vec(),b=vec(),c=vec(),u=vec(),v=vec();let best=null,cost=Infinity;
  // The town batches each district. Sloping upper faces supply real eave vertices.
  for(let i=0;i<(idx?.count??attr.count);i+=3){
   [a,b,c].forEach((p,k)=>p.fromBufferAttribute(attr,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld));
   if(Math.min(a.y,b.y,c.y)<minY+.27)continue;
   const slope=Math.abs(u.subVectors(b,a).cross(v.subVectors(c,a)).normalize().y);
   if(slope<.4||slope>.994)continue;
   for(const p of [a,b,c]){const d=p.distanceToSquared(crown);if(d<cost){best=p.clone();cost=d;}}
  }
  if(best)anchors.push({owner,p:best,cost});
 });
 const chosen=[];for(const a of anchors.sort((a,b)=>a.cost-b.cost))if(chosen.every(b=>b.owner!==a.owner&&b.p.distanceTo(a.p)>1.5)){chosen.push(a);if(chosen.length===2)break;}
 return chosen.map(a=>a.p);
}
// Conservative roof surface boxes indexed in the native simulation axes. GLB roofs are
// merged into paper/wood/glass district primitives. Only elevated sloping or horizontal
// triangles can form the overhead envelope. Build once, on the first lantern wish.
export function skyClearance(scene,ground){
 const cells=new Map(),a=vec(),b=vec(),c=vec(),ab=vec(),ac=vec(),normal=vec();
 scene.traverse(o=>{
  if(!o.isMesh||!['WEB paper','WEB wood','WEB glass'].includes(o.material?.name))return;
  let district=o;while(district&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside)/.test(district.name))district=district.parent;
  if(!district)return;o.updateWorldMatrix(true,false);
  const g=o.geometry,idx=g.index,attr=g.attributes.position;
  for(let i=0;i<(idx?.count??attr.count);i+=3){
   [a,b,c].forEach((v,k)=>v.fromBufferAttribute(attr,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld));
   if(Math.min(a.y,b.y,c.y)<ground+1.55)continue;
   normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a)).normalize();if(Math.abs(normal.y)<.30)continue;
   const box=new T.Box3().setFromPoints([a,b,c]);for(let x=Math.floor(box.min.x);x<=box.max.x;x++)for(let z=Math.floor(box.min.z);z<=box.max.z;z++){
    const key=x+','+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(box);
   }
  }
 });
 return (p,wind)=>{
  const dx=wind[0],dz=-wind[1],l=Math.hypot(dx,dz)||1,point=world(p);
  // Expand the sampled column for the moving hand, body and the full lantern.
  for(let j=0;j<=16;j++){
   const x=point.x+dx/l*j*.065,z=point.z+dz/l*j*.065,y=point.y+1+j*.35,r=.62;
   for(let ix=Math.floor(x-r);ix<=x+r;ix++)for(let iz=Math.floor(z-r);iz<=z+r;iz++)for(const b of cells.get(ix+','+iz)||[]){
    if(b.max.y>=y-.4&&b.min.y<=y+1+j*.2&&b.min.x<=x+r&&b.max.x>=x-r&&b.min.z<=z+r&&b.max.z>=z-r)return false;
   }
  }return true;
 };
}
