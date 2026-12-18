import * as T from 'three';
import {createPavingSupport} from './foot-support.mjs';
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
 // Faceted washi with dyed lips, a luminous waist and a folded crane on
 // the front. One reusable opaque mesh, including the inner ember and ink.
 const parts=[],N=10,profile=[
  [0,.34,'#923e1f'],[.058,.365,'#e2782e'],[.18,.412,'#ffb34e'],
  [.42,.474,'#ffd486'],[.98,.554,'#ffb45f'],[1.172,.542,'#be4c27'],[1.22,.515]
 ];
 for(let j=1;j<profile.length;j++){
  const [h,r,col]=profile[j-1],[height,radius]=profile[j];
  const wrap=new T.CylinderGeometry(radius,r,height-h,N,1,true,Math.PI/N);
  parts.push([wrap.translate(0,.5*(height+h),0),col]);
 }
 for(const [y,r,col] of [[.03,.335,'#ffdb8f'],[1.159,.517,'#f49540'],[1.21,.479,'#b64d22']])
  parts.push([new T.CylinderGeometry(r,r,.012,N,1,false,Math.PI/N).translate(0,y,0),col]);
 // Fold lines follow the paper taper. The emblem faces the default lens.
 for(let i=0;i<N;i++){
  const a=Math.PI*(2*i+1)/N;
  const at=j=>vec((profile[j][1]+.003)*Math.sin(a),profile[j][0],(profile[j][1]+.003)*Math.cos(a));
  for(let j=2;j<5;j++)parts.push([beam(at(j),at(j+1),.007),'#be693a']);
 }
 const onPaper=([x,y])=>vec(x,y,(.474+(y-.42)*(.08/.56))*Math.cos(Math.PI/N)+.009);
 for(const tri of [[[-.28,.67],[0,.68],[.06,.55]],[[.05,.55],[-.13,.88],[.116,.683]],[[.04,.568],[.20,.82],[.13,.65]],[[.16,.755],[.20,.82],[.30,.735]]]){
  const geom=new T.BufferGeometry().setFromPoints(tri.map(onPaper));geom.computeVertexNormals();
  parts.push([geom,'#9d3d25']);
 }
 return painted(parts);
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
// A town drum that a person can stand over: a round-bellied barrel of staves, tacked hide, a tied cord, a low cradle.
export const DRUM_SKIN=.735;
export function drumGeometry(){
 const top=DRUM_SKIN,tall=.43,mid=top-tall/2,parts=[],N=18;
 const girth=k=>.318+.058*(1-(2*k-1)**2);
 for(let i=0;i<N;i++){
  const a=2*Math.PI*(i+.04)/N,w=2*Math.PI*.92/N,pts=[];
  for(let k=0;k<=5;k++)pts.push(new T.Vector2(girth(k/5),top-tall+tall*k/5));
  parts.push([new T.LatheGeometry(pts,1,a,w),['#8e3527','#9c3d2b','#7f2d22'][i%3]]);
 }
 parts.push([new T.CylinderGeometry(.318,.318,tall-.02,18).translate(0,mid,0),'#4c1d18']);
 for(const y of [top-.012,top-tall+.012])parts.push([new T.CylinderGeometry(.332,.332,.036,24).translate(0,y,0),'#e6d3aa']);
 parts.push([new T.CylinderGeometry(.326,.326,.006,24).translate(0,top+.009,0),'#f1e4c6']);
 parts.push([new T.RingGeometry(.150,.168,28).rotateX(-Math.PI/2).translate(0,top+.0145,0),'#7a3a2c']);
 for(let i=0;i<24;i++)for(const y of [top-.052,top-tall+.052]){const a=2*Math.PI*i/24;parts.push([new T.BoxGeometry(.022,.022,.018).rotateY(a).translate(.334*Math.sin(a),y,.334*Math.cos(a)),'#d9a63f']);}
 parts.push([new T.TorusGeometry(.379,.013,5,28).rotateX(Math.PI/2).translate(0,mid,0),'#d8b36a']);
 // the cradle: two crossed pairs of legs and the rails the barrel rests on
 for(const x of [-.25,.25]){parts.push([beam(vec(x,0,-.27),vec(x*.92,top-tall+.05,.17),.032),'#6d4a30'],[beam(vec(x,0,.27),vec(x*.92,top-tall+.05,-.17),.032),'#7d5738']);}
 for(const z of [-.16,.16])parts.push([beam(vec(-.29,.235,z),vec(.29,.235,z),.026),'#8a6240']);
 return painted(parts);
}
// Keep view-dependent occlusion on the GLB side of the simulation boundary.
export function theatreSightline(scene,camera,tree){
 const direction=camera.getWorldDirection(vec()).negate(),ray=new T.Ray();
 const right=vec(direction.z,0,-direction.x).normalize(),vertical=direction.clone().cross(right);
 const bins=new Map(),origin=tree.getWorldPosition(vec()),cell=.5;
 // Index the actual static triangles in the camera plane. The ray test below
 // is two-sided and its distance is measured along the normalized view ray.
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh)return;
  let owner=o;while(owner&&!owner.userData.entity_id&&!isDistrict(owner))owner=owner.parent;
  if(!owner||/^(resident|animal|fish|bird|kite|bicycle|tram|tether|boat)\./.test(owner.userData.entity_id||''))return;
  const g=o.geometry,idx=g.index,attr=g.attributes.position;
  o.updateWorldMatrix(true,false);
  const points=Array.from({length:attr.count},(_,i)=>vec().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
  for(let i=0;i<(idx?.count??attr.count);i+=3){
   const tri=[0,1,2].map(j=>points[idx?idx.getX(i+j):i+j]);
   if(tri.every(p=>p.distanceToSquared(origin)>16**2))continue;
   const xs=tri.map(v=>v.dot(right)/cell),ys=tri.map(v=>v.dot(vertical)/cell);
   for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++)for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++){
    const key=x+','+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(tri);
   }
  }
 });
 const hit=vec();
 return stage=>{
  const center=world(stage.center);
  for(let i=0;i<7;i++)for(let j=0;j<4;j++){
   const p=center.clone().addScaledVector(vec(stage.right[0],0,-stage.right[1]),(i/6-.5)*stage.width);p.y+=.44+j/3*stage.height;
   ray.set(p,direction);
   const key=Math.floor(p.dot(right)/cell)+','+Math.floor(p.dot(vertical)/cell);
   for(const tri of bins.get(key)||[])if(ray.intersectTriangle(...tri,false,hit)&&hit.distanceToSquared(p)<=64)return false;
  }
  return true;
 };
}
function isDistrict(node){return (node.userData.name||node.name).startsWith('district/');}
// Resolve the actual static obstacles in the plaza when a footprint extends
// beyond the eroded pedestrian graph. Test triangles in stage-local axes.
export function theatreObstacles(scene,tree){
 const triangles=[],ground=[],radius=Infinity;
 const origin=world(tree);
 scene.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh)return;
  let owner=o;
  while(owner&&!owner.userData.entity_id&&!isDistrict(owner))owner=owner.parent;
  if(!owner||/^(resident|animal|fish|bird|bicycle|tether|kite|tram)[.]/.test(owner.userData.entity_id||''))return;
  const g=o.geometry,attr=g.attributes.position,idx=g.index;
  o.updateWorldMatrix(true,false);
  const points=Array.from({length:attr.count},(_,i)=>vec().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
  for(let i=0;i<(idx?.count??attr.count);i+=3){
   const [a,b,c]=[0,1,2].map(j=>points[idx?idx.getX(i+j):i+j]);
   const bounds=new T.Box3().setFromPoints([a,b,c]);
   if(/Terrain/.test(o.name)||/Terrain/.test(owner.name)){
    if(bounds.distanceToPoint(origin)<radius&&bounds.max.y<=origin.y+.05&&bounds.min.y>=origin.y-.4)
     ground.push([a,b,c].map(v=>[v.x,-v.z,v.y]));
   }
   if(bounds.max.y<origin.y-.17||bounds.min.y>origin.y+2.1||bounds.distanceToPoint(origin)>radius)continue;
   triangles.push({a,b,c,bounds,crown:owner.userData.entity_id==='tree.lantern_tree'});
  }
 });
 const terrain=createPavingSupport({triangles:ground});
 const tiles=new Map();
 for(const t of triangles){
  for(let x=Math.floor(t.bounds.min.x);x<=Math.floor(t.bounds.max.x);x++)
   for(let z=Math.floor(t.bounds.min.z);z<=Math.floor(t.bounds.max.z);z++){
    const key=x+','+z;if(!tiles.has(key))tiles.set(key,[]);tiles.get(key).push(t);
   }
 }
 const clear=stage=>{
  const center=world(stage.center),h=stage.height+.51,half=stage.width/2+.1;
  // The lid and foot braces occupy the broad bottom strip. Above them
  // only the curtain, cedar frame and two pivoting hatch leaves rise.
  const frame=new T.Box3(vec(-half,.034,-.052),vec(half,h,.052));
  const crownFrame=frame.clone().expandByScalar(.1);
  const hatch=new T.Box3(vec(-half,.034,-.36),vec(half,.37,.36));
  const broad=new T.Box3(center.clone().add(vec(-half-.35,.034,-half-.35)),center.clone().add(vec(half+.35,h,half+.35)));
  const angle=-Math.atan2(stage.normal[0],-stage.normal[1]),axis=vec(0,1,0),tri=new T.Triangle();
  const seen=new Set();
  for(let x=Math.floor(broad.min.x);x<=broad.max.x;x++)for(let z=Math.floor(broad.min.z);z<=broad.max.z;z++)
  for(const item of tiles.get(x+','+z)||[]){
   if(seen.has(item))continue;seen.add(item);
   if(!broad.intersectsBox(item.bounds))continue;
   for(const k of ['a','b','c'])tri[k].copy(item[k]).sub(center).applyAxisAngle(axis,angle);
   if((item.crown?crownFrame:frame).intersectsTriangle(tri)||hatch.intersectsTriangle(tri))return false;
  }
  return true;
 };
 // Clip each potential obstruction to the occupied height interval, then
 // test the projected polygon against the disc, including its interior.
 function disc(center,radius){
  const floor=center[2],x=center[0],z=-center[1];
  for(const t of triangles){
   if(t.bounds.max.y<=floor+.045||t.bounds.min.y>=floor+1.6||
    t.bounds.max.x<x-radius||t.bounds.min.x>x+radius||t.bounds.max.z<z-radius||t.bounds.min.z>z+radius)continue;
   let polygon=[t.a,t.b,t.c];
   for(const [edge,sign] of [[floor+.045,1],[floor+1.6,-1]]){
    const clipped=[];
    for(let i=0;i<polygon.length;i++){
     const a=polygon[i],b=polygon[(i+1)%polygon.length],da=(a.y-edge)*sign,db=(b.y-edge)*sign;
     if(da>=0)clipped.push(a);
     if((da>=0)!==(db>=0))clipped.push(a.clone().lerp(b,da/(da-db)));
    }
    polygon=clipped;
   }
   let inside=false;
   for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b.x-a.x,dz=b.z-a.z;
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    if(Math.hypot(a.x+u*dx-x,a.z+u*dz-z)<radius)return false;
    if((a.z>z)!==(b.z>z)&&x<a.x+(z-a.z)*dx/dz)inside=!inside;
   }
   if(inside)return false;
  }
  return true;
 }
 // VF4: the same clipped test for a ring band (inner..outer) around a centre, so the dancers' band around the lantern
 // tree may enclose the tree, its bench ring and the musician while it stays clear of everything else.
 function ring(center,inner,outer){
  const floor=center[2],x=center[0],z=-center[1];
  for(const t of triangles){
   if(t.bounds.max.y<=floor+.045||t.bounds.min.y>=floor+1.6||
    t.bounds.max.x<x-outer||t.bounds.min.x>x+outer||t.bounds.max.z<z-outer||t.bounds.min.z>z+outer)continue;
   let polygon=[t.a,t.b,t.c];
   for(const [edge,sign] of [[floor+.045,1],[floor+1.6,-1]]){
    const clipped=[];
    for(let i=0;i<polygon.length;i++){
     const a=polygon[i],b=polygon[(i+1)%polygon.length],da=(a.y-edge)*sign,db=(b.y-edge)*sign;
     if(da>=0)clipped.push(a);
     if((da>=0)!==(db>=0))clipped.push(a.clone().lerp(b,da/(da-db)));
    }
    polygon=clipped;
   }
   if(!polygon.length)continue;
   let near=Infinity,far=0,inside=false;
   for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b.x-a.x,dz=b.z-a.z;
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    near=Math.min(near,Math.hypot(a.x+u*dx-x,a.z+u*dz-z));far=Math.max(far,Math.hypot(a.x-x,a.z-z));
    if((a.z>z)!==(b.z>z)&&x<a.x+(z-a.z)*dx/dz)inside=!inside;
   }
   if(inside)near=0;
   if(near<outer&&far>inner)return false;
  }
  return true;
 }
 return {clear,terrain,disc,ring};
}
export function theatreFrame(stage){
 const {width,height}=stage,parts=[],cedar='#493022';
 const block=(x,y,z,w,h,d,color)=>parts.push([new T.BoxGeometry(w,h,d).translate(x,y,z),color]);
 for(const sign of [-1,1]){
  const x=sign*(width/2+.035),floor=stage.feet[(sign+1)/2]-stage.center[2],top=.44+height+.07;
  block(x,(top+floor)/2,0,.07,top-floor,.09,cedar);
  block(x,floor+.032,0,.075,.064,.58,cedar);
  block(x-sign*.04,floor+.025,0,.20,.05,.075,cedar);
 }
 for(const y of [.405,.475+height])block(0,y,0,width+.14,.07,.085,cedar);
 block(0,.195,0,width,.39,.035,'#34395c');
 return painted(parts);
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
  let district=o;while(district&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside|20_DETAIL)/.test(district.name))district=district.parent;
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
