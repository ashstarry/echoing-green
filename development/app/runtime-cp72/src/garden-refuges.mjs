import {navigationGraph} from './navigation.mjs';
import {createPavingSupport} from './foot-support.mjs';

const refuges=new WeakMap();
export function gardenRefuges(nav){
 if(refuges.has(nav))return refuges.get(nav);
 const home=nav.activities.foxRoaming.navNodes,paving=createPavingSupport(nav.activities.paving);
 const edges=navigationGraph(nav).edges,nodes=new Set(home);
 let frontier=home;
 // Include the two adjacent walking cells along the same supported garden
 // paving. Do not cross onto another level, bare terrain or a disconnected slab.
 for(let i=0;i<2;i++){
  const next=[];
  for(const n of frontier)for(const k of edges[n]){
   if(nodes.has(k))continue;
   const a=nav.nodes[n],b=nav.nodes[k];
   const supported=[.25,.5,.75,1].every(u=>{
    const z=paving?.heightAt(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u);
    return z!=null&&Math.abs(z-b[2])<.075;
   });
   if(supported){nodes.add(k);next.push(k);}
  }
  frontier=next;
 }
 const result=[...nodes];refuges.set(nav,result);return result;
}
