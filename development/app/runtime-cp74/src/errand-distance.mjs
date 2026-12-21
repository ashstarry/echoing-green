import {nearby} from './nav-nearby.mjs';
import {pathTo} from './navigation.mjs';

// Use a snapshot only to cast the errand. Actual motion and yielding
// still belong to the street controller. No path search per render frame.
export function streetDistance(s,nav){
 const result=new Map(),footprints=new Map();
 for(const b of s.actors){
  const cells=[];
  nearby(nav,b.p,.62,(n,p)=>{
   if(Math.abs(b.p[2]-p[2])<.85&&Math.hypot(b.p[0]-p[0],b.p[1]-p[1])<.56)cells.push(n);
  });
  if(cells.length)footprints.set(b,cells);
 }
 return (a,n)=>{
  const key=a.id+'/'+n;
  if(result.has(key))return result.get(key);
  const occupied=new Set();
  for(const [b,cells] of footprints)if(a!==b)for(const i of cells)occupied.add(i);
  occupied.delete(a.node);
  const open=pathTo(nav,a.node,n,occupied);
  const route=open.length?open:pathTo(nav,a.node,n,new Set(),occupied);
  let value=route.length?0:Infinity;
  for(let i=1;i<route.length;i++){
   const p=nav.nodes[route[i]],q=nav.nodes[route[i-1]];
   value+=Math.hypot(p[0]-q[0],p[1]-q[1]);
  }
  if(!open.length)value+=occupied.has(n)?4.5:2.4;
  result.set(key,value);
  return value;
 };
}
