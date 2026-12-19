// Keep folded-paper canopies clear of the live foliage and lamp geometry.
import {Box3,Vector3} from 'three';
export function canopyObstacles(parts,entities){
 const objects=[parts.get('tree.lantern_tree/foliage'),...[...entities].filter(([id])=>/^light\.(street_lantern|hanging_light)/.test(id)).map(([,o])=>o)].filter(Boolean);
 const boxes=[];
 for(const o of objects)o.traverse(c=>{
  if(!c.isMesh)return;
  const g=c.geometry,attr=g.attributes.position,index=g.index;
  c.updateWorldMatrix(true,false);
  const points=Array.from({length:attr.count},(_,i)=>new Vector3().fromBufferAttribute(attr,i).applyMatrix4(c.matrixWorld));
  for(let i=0;i<(index?.count??attr.count);i+=3)boxes.push(new Box3().setFromPoints([0,1,2].map(k=>points[index?index.getX(i+k):i+k])));
 });
 const bins=new Map();
 for(const b of boxes)for(let x=Math.floor(b.min.x);x<=b.max.x;x++)for(let z=Math.floor(b.min.z);z<=b.max.z;z++){
  const key=x+','+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(b);
 }
 return function clear(p,radius,depth){
  const test=new Box3(new Vector3(p.x-radius,p.y-depth-.02,p.z-radius),new Vector3(p.x+radius,p.y+.02,p.z+radius));
  for(let x=Math.floor(test.min.x);x<=test.max.x;x++)for(let z=Math.floor(test.min.z);z<=test.max.z;z++)
   if(bins.get(x+','+z)?.some(b=>b.intersectsBox(test)))return false;
  return true;
 };
}
