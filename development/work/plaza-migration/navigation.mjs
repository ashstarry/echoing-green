import {warpPoint,stands,cells,segmentOK} from './warp.mjs';
import {navigationGraph} from '../../app/runtime-cp61/src/navigation.mjs';

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function nearest(p,points){
  let distance=Infinity,indices=[];
  points.forEach((q,i)=>{
    const d=dist(p,q);
    if(d<distance-1e-8){indices=[i];distance=d;}
    else if(Math.abs(d-distance)<1e-8)indices.push(i);
  });
  return {indices,distance};
}
function summary(nav){
  const {edges,components,count}=navigationGraph(nav);
  const sizes=new Array(count).fill(0);
  components.forEach(i=>sizes[i]++);
  return {nodes:edges.length,edges:edges.reduce((s,r)=>s+r.length,0)/2,components:count,
    sizes,largestShare:Math.max(...sizes)/edges.length};
}
export function buildNavigation(old,map,moveActor,heightAt){
  const graph=navigationGraph(old),warped=old.nodes.map(p=>warpPoint(p));
  const validCells=cells(map),badNodes=[],badEdges=[],snaps=[];
  const snapped=warped.map((p,id)=>{
    if(stands(map,p))return p;
    const {indices,distance}=nearest(p,validCells);
    const targets=indices.map(i=>validCells[i]);
    const applied=indices.length===1&&distance<=map.cell*Math.SQRT2;
    badNodes.push({id,p:p.slice(0,2),targets,distance,applied});
    return applied?[...targets[0],...p.slice(2)]:p;
  });
  graph.edges.forEach((row,a)=>row.forEach(b=>{
    if(a<b&&!segmentOK(map,warped[a],warped[b]))badEdges.push([a,b]);
  }));
  const valid=new Set(warped.map((p,i)=>stands(map,p)?i:null).filter(i=>i!=null));
  const rejected=new Set(badEdges.map(e=>e.join(','))),sizes=[];
  const remaining=new Set(valid);
  for(const origin of valid){
    if(!remaining.delete(origin))continue;
    let size=0;const frontier=[origin];
    while(frontier.length){
      const a=frontier.pop();size++;
      for(const b of graph.edges[a]){
        if(rejected.has([Math.min(a,b),Math.max(a,b)].join(',')))continue;
        if(remaining.delete(b))frontier.push(b);
      }
    }
    sizes.push(size);
  }
  const raw={validNodes:valid.size,components:sizes.length,sizes,largestShare:Math.max(...sizes)/valid.size};
  // Rebuild CP61's physical 0.16 lattice. Several old IDs can share a new cell.
  const nav={...structuredClone(old),nodes:[],grid:{},revision:'plaza-p1-candidate',field_radius:0,
    scope:'Stand-mask and sampled edges only. Legacy body-envelope radius and per-node support-disc certification require new mesh tests.'};
  const groups=new Map(),keys=[];
  snapped.forEach((p,id)=>{
    const ij=p.slice(0,2).map((v,k)=>Math.round((v-old.origin[k])/old.step));
    const candidates=[];
    for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
      const x=ij[0]+dx,y=ij[1]+dy;
      const q=[old.origin[0]+x*old.step,old.origin[1]+y*old.step,p[2],x,y];
      if(stands(map,q))candidates.push(q);
    }
    const {indices,distance}=nearest(p,candidates);
    if(!stands(map,p)||indices.length!==1||distance>old.step||!segmentOK(map,p,candidates[indices[0]])){
      snaps.push({id,reason:'unsupported, tied, separated or farther than one lattice step',nearest:candidates[indices[0]]??null});
      return;
    }
    const q=candidates[indices[0]],key=q.slice(3).join(',');
    if(groups.has(key)&&Math.abs(groups.get(key)[2]-q[2])>.025){snaps.push({id,reason:'height conflict'});return;}
    if(!groups.has(key))groups.set(key,q);
    keys[id]=key;
  });
  // Insert only supported lattice cells between endpoints of a previously authored edge.
  // Fill its grid-aligned bounding rectangle so diagonal connections retain both side gates.
  const infill=[];
  graph.edges.forEach((row,id)=>row.forEach(other=>{
    if(other<=id)return;
    const a=groups.get(keys[id]),b=groups.get(keys[other]);
    if(!a||!b||!segmentOK(map,a,b))return;
    for(let x=Math.min(a[3],b[3]);x<=Math.max(a[3],b[3]);x++)
      for(let y=Math.min(a[4],b[4]);y<=Math.max(a[4],b[4]);y++){
        const key=x+','+y;if(groups.has(key))continue;
        const px=old.origin[0]+x*old.step,py=old.origin[1]+y*old.step,z=heightAt(px,py);
        const q=[px,py,z,x,y];
        if(z==null||Math.max(Math.abs(z-a[2]),Math.abs(z-b[2]))>.09||
            !segmentOK(map,a,q)||!segmentOK(map,q,b))continue;
        groups.set(key,q);infill.push({id,other,key});
      }
  }));
  function index(){
    nav.nodes=[...groups.values()];nav.grid=Object.fromEntries(nav.nodes.map((q,i)=>[q.slice(3).join(','),i]));
  }
  index();
  const deleted=[];
  // Removing a lattice cell can only delete edges. Recalculate diagonal corner gates afterward.
  const trial=navigationGraph({...nav});
  for(const [a,row] of trial.edges.entries())for(const b of row){
    if(a>=b||segmentOK(map,nav.nodes[a],nav.nodes[b]))continue;
    const ka=nav.nodes[a].slice(3).join(','),kb=nav.nodes[b].slice(3).join(',');
    if(groups.has(ka)&&groups.delete(kb))deleted.push({ka,kb});
  }
  index();
  nav.size=[0,1].map(k=>1+Math.max(...nav.nodes.map(p=>p[3+k])));
  const low=[0,1].map(k=>Math.min(0,...nav.nodes.map(p=>p[3+k])));
  const remap=old.nodes.map((_,i)=>nav.grid[keys[i]]??null);
  nav.origin=nav.origin.map((v,i)=>v+low[i]*nav.step);
  nav.size=nav.size.map((v,i)=>v-low[i]);
  nav.grid={};nav.nodes.forEach((q,i)=>{q[3]-=low[0];q[4]-=low[1];nav.grid[q.slice(3).join(',')]=i;});
  const final=navigationGraph(nav);
  for(const [i,row] of final.edges.entries())for(const j of row)
    if(!segmentOK(map,nav.nodes[i],nav.nodes[j]))throw Error('Unsafe reconstructed edge');
  const before=summary(old),after=summary(nav);
  const main=after.sizes.indexOf(Math.max(...after.sizes)),oldMain=before.sizes.indexOf(Math.max(...before.sizes));
  const homes=[];
  for(const a of nav.actors){
    const id=a.entry.at(-1)??a.nearest?.[0],mapped=remap[id];
    a.position=moveActor(a.id,a.position);
    homes.push({resident:a.id,oldNode:id,newNode:mapped,before:graph.components[id]??null,after:final.components[mapped]??null,
      changed:mapped==null||((graph.components[id]===oldMain)!==(final.components[mapped]===main))});
    a.entry=a.entry.every(i=>remap[i]!=null)?a.entry.map(i=>remap[i]):[];
    a.nearest=nav.nodes.map((q,i)=>[dist(q,a.position),i]).sort((a,b)=>a[0]-b[0]).slice(0,20).map(p=>p[1]);
  }
  return {nav,remap,audit:{before,raw,after,homes,badNodes,badEdges,snaps,deleted,infill,remap,
    unresolved:remap.flatMap((n,i)=>n==null?[i]:[])}};
}
