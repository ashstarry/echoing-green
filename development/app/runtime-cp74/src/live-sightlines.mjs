// Orthographic probes start at the subject and run back to the camera plane.
// Build the broad phase once per site search, after all presentation passes.
import * as T from 'three';
const triangleCache=new WeakMap();
const v=()=>new T.Vector3();
// Immutable geometry acceleration, shared by all poses and instances.
function triangles(g){
 const attr=g.attributes.position,idx=g.index;
 const vertices=Array.from({length:attr.count},(_,i)=>v().fromBufferAttribute(attr,i));
 const faces=[];
 for(let i=0;i<(idx?.count??attr.count);i+=3){
  const tri=[0,1,2].map(j=>vertices[idx?idx.getX(i+j):i+j]);
  faces.push({tri,box:new T.Box3().setFromPoints(tri)});
 }
 function build(items){
  const box=new T.Box3();for(const item of items)box.union(item.box);
  if(items.length<=24)return {box,items};
  const size=box.getSize(v()),axis=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z';
  items.sort((a,b)=>a.box.min[axis]+a.box.max[axis]-b.box.min[axis]-b.box.max[axis]);
  const half=items.length>>1;return {box,left:build(items.slice(0,half)),right:build(items.slice(half))};
 }
 return build(faces);
}
export function liveSightlines(scene,camera,ignore=new Set(),include=null){
 scene.updateMatrixWorld(true);
 camera.updateWorldMatrix(true,false);
 const direction=camera.getWorldDirection(v()).negate();
 const right=v().setFromMatrixColumn(camera.matrixWorld,0).normalize();
 const vertical=v().crossVectors(direction,right).normalize();
 const cameraDepth=camera.getWorldPosition(v()).dot(direction);
 const broad=[],bins=new Map(),matrix=new T.Matrix4(),pose=new T.Matrix4();
 const ray=new T.Raycaster();
 ray.params.Line.threshold=.06;
 const point=v(),corner=v(),proxy=new T.Mesh();
 scene.traverseVisible(o=>{
  if(include&&!include(o))return;
  if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite)||!camera.layers.test(o.layers))return;
  for(let parent=o;parent;parent=parent.parent)if(ignore.has(parent))return;
  const materials=Array.isArray(o.material)?o.material:[o.material];
  if(materials.every(m=>!m.visible||m.transparent&&m.opacity<=.001))return;
  // Fullscreen backgrounds have no physical vertex position.
  if(o.renderOrder<0&&materials.every(m=>!m.depthTest))return;
  // A plate quad is a picture of the town on the camera's image plane, not a wall standing in the square.
  if(o.userData.plate)return;
  const g=o.geometry;
  if(!g.boundingBox||o.isLine)g.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   matrix.copy(o.matrixWorld);
   if(o.isInstancedMesh){o.getMatrixAt(i,pose);matrix.multiply(pose);}
   const box=g.boundingBox.clone().applyMatrix4(matrix);
   if(box.isEmpty())continue;
   const entry={o,g,matrix:matrix.clone(),id:o.isInstancedMesh?i:null,box};
   const cylinder=g.type==='CylinderGeometry',localBox=g.boundingBox;
   if(cylinder||o.userData.sightPole){
    const a=v().set(0,localBox.min.y,0).applyMatrix4(matrix);
    const b=v().set(0,localBox.max.y,0).applyMatrix4(matrix);
    const scale=v().setFromMatrixScale(matrix);
    const thickness=Math.max(scale.x*localBox.max.x,scale.z*localBox.max.z);
    if(o.userData.sightPole||thickness<=.06&&a.distanceTo(b)>thickness*6)entry.axis=[a,b];
   }
   if(o.isLine||entry.axis)box.expandByScalar(.06);
   const hx=(box.max.x-box.min.x)*.5,hy=(box.max.y-box.min.y)*.5,hz=(box.max.z-box.min.z)*.5;
   corner.set(box.min.x+hx,box.min.y+hy,box.min.z+hz);
   const u=corner.dot(right),w=corner.dot(vertical);
   const du=hx*Math.abs(right.x)+hy*Math.abs(right.y)+hz*Math.abs(right.z);
   const dw=hx*Math.abs(vertical.x)+hy*Math.abs(vertical.y)+hz*Math.abs(vertical.z);
   const x0=u-du,y0=w-dw,x1=u+du,y1=w+dw;
   if((x1-x0)*(y1-y0)>64){broad.push(entry);continue;}
   for(let x=Math.floor(x0);x<=x1;x++)for(let y=Math.floor(y0);y<=y1;y++){
    const key=x+','+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(entry);
   }
  }
 });
 const localRay=new T.Ray(),inverse=new T.Matrix4();
 function queryLarge(e,p){
  let index=triangleCache.get(e.g);
  if(!index){index=triangles(e.g);triangleCache.set(e.g,index);}
  localRay.copy(ray.ray).applyMatrix4(inverse.copy(e.matrix).invert());
  function hit(node){
   if(!localRay.intersectsBox(node.box))return false;
   if(!node.items)return hit(node.left)||hit(node.right);
   for(const item of node.items){
    if(!localRay.intersectTriangle(...item.tri,false,corner))continue;
    corner.applyMatrix4(e.matrix);
    if(corner.distanceToSquared(p)>.000001&&corner.dot(direction)<cameraDepth)return true;
   }
   return false;
  }
  return hit(index);
 }
 function blocker(p,exempt){
  ray.set(p,direction);ray.camera=camera;ray.far=cameraDepth-p.dot(direction);ray.near=.001;
  const local=bins.get(Math.floor(p.dot(right))+','+Math.floor(p.dot(vertical)));
  const count=local?.length??0;
  for(let i=0;i<count+broad.length;i++){
   const e=i<count?local[i]:broad[i-count];
   if(!ray.ray.intersectsBox(e.box)||exempt?.(e.o))continue;
   const {o}=e;
   if(e.axis&&ray.ray.distanceSqToSegment(...e.axis)<.06**2)return e;
   if(!o.isInstancedMesh&&o.isMesh&&e.g.attributes.position.count>1200&&!o.isSkinnedMesh){
    if(queryLarge(e,p))return e;continue;
   }
   const mesh=o.isInstancedMesh?proxy:o;
   if(mesh===proxy){proxy.geometry=e.g;proxy.material=o.material;proxy.matrixWorld.copy(e.matrix);}
   const hits=[];
   ray.ray.origin.copy(p).addScaledVector(direction,ray.far);ray.ray.direction.copy(direction).negate();
   mesh.raycast(ray,hits);
   ray.ray.set(p,direction);if(hits.length)return e;
  }
  return null;
 }
 function screen(stage,all=false,exempt){
  const {center:c,width,height}=stage;
  let clear=0;
  for(let i=0;i<9;i++)for(let j=0;j<6;j++){
   const y=-.15+j/5*(height+.51+.30);
   point.set(c[0],c[2]+y,-c[1]).addScaledVector(stage.right?corner.set(stage.right[0],0,-stage.right[1]):right,(i/8-.5)*(width+.52));
   // The bottom margin is projected onto the floor, forward of the hatch.
   if(y<0)point.addScaledVector(direction,(-y+.045)/direction.y);
   const hit=blocker(point,exempt);if(Array.isArray(all)&&hit)all.push([i,j,hit.o.name,hit.o.userData.runtime_effect_id,hit.id]);
   if(!hit)clear++;else if(!all)return false;
  }
  return all?clear:true;
 }
 return {screen,blocker};
}

// Only rigid scenery, the crown, and the permanent street ropes and
// supports can rule out a site before the town's live poses are known.
export function fixedStageObject(o){
 if(o.userData.sightPole||o.userData.runtime_effect_id?.startsWith('effect.lantern_evening_garland_'))return true;
 for(let n=o;n;n=n.parent){
  if(n.userData.entity_id)return n.userData.entity_id==='tree.lantern_tree';
  if((n.userData.name||n.name).startsWith('district/'))return true;
 }
 return false;
}
