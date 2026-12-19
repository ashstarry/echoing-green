import {Vector3,Box3} from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
import {theatreOffset} from '../../app/runtime-cp60/src/paper-theatre.mjs';
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function crosses(poly,point){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
function touch(poly,stage,radius){
 if(stage){
  const hw=stage.width/2+.70,back=-.96,front=stage.audienceDepth??4.5;
  const rect=[[-hw,back],[hw,back],[hw,front],[-hw,front]];
  if(poly.some(([x,y])=>Math.abs(x)<=hw&&y>=back&&y<=front)||rect.some(p=>crosses(poly,p)))return true;
  for(let i=0;i<poly.length;i++)for(let j=0;j<4;j++){
   const a=poly[i],b=poly[(i+1)%poly.length],c=rect[j],d=rect[(j+1)%4];
   if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return true;
  }
  return false;
 }
 if(crosses(poly,[0,0]))return true;
 return poly.some((a,i)=>{const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a[0]+u*dx,a[1]+u*dy)<radius;});
}
export function assemblyInside(root,piece){
 let hit=false;
 const stage=piece.theatre,radius=piece.ring+.75,v=new Vector3();
 const project=(x,z)=>stage?theatreOffset(stage,[x,-z]):[x-piece.drum[0],-z-piece.drum[1]];
 root.updateWorldMatrix(true,true);
 root.traverseVisible(o=>{
  if(hit||!o.isMesh)return;
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
  const box=new Box3().copy(g.boundingBox).applyMatrix4(o.matrixWorld),{min,max}=box;
  if(!touch([[min.x,min.z],[min.x,max.z],[max.x,max.z],[max.x,min.z]].map(([x,z])=>project(x,z)),stage,radius))return;
  const attr=g.attributes.position,points=Array.from({length:attr.count},(_,i)=>{v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);return project(v.x,v.z);});
  for(let i=0;i<(g.index?.count??attr.count);i+=3)if(touch([0,1,2].map(j=>points[g.index?g.index.getX(i+j):i+j]),stage,radius)){hit=true;break;}
 });
 return hit;
}
