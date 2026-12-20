// Decoded, indexed triangle surfaces. Cache local BVHs across poses and instances.
import * as T from 'three';
const bounds=new WeakMap(), classifications=new WeakMap();
const vertices=t=>[t.a,t.b,t.c];
function tree(items){
 const box=new T.Box3();
 for(const s of items)box.union(s.box);
 if(items.length<=10)return {box,items};
 const size=box.getSize(new T.Vector3()),axis=size.x>size.z&&size.x>size.y?'x':size.y>size.z?'y':'z';
 items.sort((a,b)=>a.box.min[axis]+a.box.max[axis]-b.box.min[axis]-b.box.max[axis]);
 const half=items.length>>1;
 return {box,left:tree(items.slice(0,half)),right:tree(items.slice(half))};
}
function geometry(g){
 const p=g.attributes.position,index=g.index,version=p.version+':'+(index?.version??0);
 let b=bounds.get(g);
 if(b?.version===version)return b;
 const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i)),items=[];
 for(let i=0;i+2<(index?.count??p.count);i+=3){
  const tri=new T.Triangle(...[0,1,2].map(j=>points[index?index.getX(i+j):i+j]));
  if(tri.getArea()>1e-12)items.push({tri,box:new T.Box3().setFromPoints(vertices(tri))});
 }
 b={version,root:tree(items)};bounds.set(g,b);return b;
}
const ray=new T.Ray(),hit=new T.Vector3(),delta=new T.Vector3();
function crosses(a,b){
 for(const [edge,face] of [[a,b],[b,a]]){
  const pts=vertices(edge);
  for(let i=0;i<3;i++){
   const origin=pts[i],length=delta.subVectors(pts[(i+1)%3],origin).length();
   if(length<1e-10)continue;
   ray.set(origin,delta.divideScalar(length));
   if(ray.intersectTriangle(face.a,face.b,face.c,false,hit)&&hit.distanceToSquared(origin)<=length*length+1e-12)return true;
  }
 }
 return false;
}
function query(node,box,fn){
 if(!node.box.intersectsBox(box))return false;
 return node.items?node.items.some(s=>s.box.intersectsBox(box)&&fn(s.tri)):query(node.left,box,fn)||query(node.right,box,fn);
}
const matrix=new T.Matrix4(),box=new T.Box3(),tri=new T.Triangle(),tb=new T.Box3();
function contact(head,other){
 matrix.copy(head.matrix).invert().multiply(other.matrix);
 box.copy(head.box).applyMatrix4(new T.Matrix4().copy(other.matrix).invert());
 return query(other.root,box,t=>{
  tri.copy(t);for(const v of vertices(tri))v.applyMatrix4(matrix);
  tb.setFromPoints(vertices(tri));return query(head.root,tb,h=>crosses(h,tri));
 });
}
function classify(o,nav){
 if(classifications.has(o))return classifications.get(o);
 let owner,part,root=o;
 for(let p=o;p;p=p.parent){
  part??=p.userData.part_id;owner??=p.userData.entity_id;
  if(p.parent?.isScene)root=p;
 }
 const resident=owner?.startsWith('resident.'),diner=nav.activities.dinerGestures[owner];
 const head=part==='anim_head'||diner?.headParts.includes(part);
 const torso=resident&&!head&&(part==='anim_torso'||!part||diner&&/^pose_0[0-5]$/.test(part));
 // Weather, optical billboards and loose particles have no physical surface.
 const effect=/atmosphere|stage shadow|Steam rising|blossoms carried|Blossoms sweeping|event_blossom|Petals carried/i.test(root.name)
  ||['effect.paper_snow','effect.paper_rain'].includes(owner)||o.material?.isSpriteMaterial||o.material?.depthWrite===false&&o.material?.transparent&&!o.material?.isMeshStandardMaterial&&!resident&&!/stage|theatre|shadow play/i.test(root.name);
 const row={resident,owner,head,torso,skip:effect||resident&&!head&&!torso,name:owner??(o.name||root.name||o.geometry.type)};
 classifications.set(o,row);return row;
}
export function sampleContacts(ctx,nav,detail=null){
 const heads=[],others=[];
 ctx.scene.updateMatrixWorld(true);
 ctx.scene.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry.attributes.position)return;
  const type=classify(o,nav);if(type.skip||detail?.residentsOnly&&!type.resident)return;
  const {root}=geometry(o.geometry);
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   const m=o.isInstancedMesh?new T.Matrix4():o.matrixWorld;
   if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);}
   if(Math.abs(m.determinant())<1e-14)continue;
   const item={...type,matrix:m,root,box:root.box.clone().applyMatrix4(m)};
   if(type.head)heads.push(item);others.push(item);
  }
 });
 const pairs=new Set();
 for(const h of heads)for(const o of others){
  if(o.owner===h.owner||!o.box.intersectsBox(h.box))continue;
  const prop=/^(book|letter|umbrella|craft\.prop|prop\.|paper\.note)/.test(o.name);
  const key=o.resident?'body|'+[h.owner,o.owner].sort().join('|'):(prop?'prop|':'static|')+h.owner+'|'+o.name;
  const subset=o.resident&&detail?(o.head?detail.heads:detail.torsos):null;
  if((!pairs.has(key)||subset&&!subset.has(key))&&contact(h,o)){
   pairs.add(key);subset?.add(key);
  }
 }
 return pairs;
}
