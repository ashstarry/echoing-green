import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {project,assets,model,plate,read,plus,floorPoint,warpPoint,rootShift,segmentOK} from './warp.mjs';
import {buildNavigation} from './navigation.mjs';
import {measureMaps,plazaDisc} from './measure.mjs';
import {navigationGraph,pathTo} from '../../app/runtime-cp61/src/navigation.mjs';
import {createPavingSupport} from '../../app/runtime-cp61/src/foot-support.mjs';
import {sourceCandidates} from './source-anchors.mjs';
const out=new URL('out/',import.meta.url);
fs.mkdirSync(new URL('assets/',out),{recursive:true});
const load=n=>read(new URL(n+'.json',assets));
const hash=url=>createHash('sha256').update(fs.readFileSync(url)).digest('hex');
const write=(n,data)=>fs.writeFileSync(new URL(n,out),JSON.stringify(data)+'\n');
const registry=load('runtime-registry'),rows=new Map(registry.entities.map(e=>[e.id,e]));
const skeleton=new URL('skeleton/scene_tree.json',model);
const parents=new Map(read(skeleton).objects.map(o=>[o.name,o.parent]));
function entityShift(id){
  const row=rows.get(id);
  if(!row)throw Error('Unknown entity '+id);
  if(row.parent_entity)return entityShift(row.parent_entity);
  let name=row.blender_object;
  while(!rootShift(name)&&parents.get(name))name=parents.get(name);
  if(!rootShift(name)&&!parents.has(name))throw Error('Unresolved root '+name);
  return rootShift(name)??[0,0];
}
const district=name=>plate.groups.find(g=>g.name===name).shift;
const water=district('water'),tea=district('tea+hill'),west=district('west');
const manifest={status:'Offline candidates. Unresolved references and clearance gates block assembly.',inputs:{},assets:{}};
for(const key of ['locked/plate-map.json','plate/walk_old/walkable.json','plate/walk_new/walkable.json','skeleton/scene_tree.json'])manifest.inputs[key]=hash(new URL(key,model));
let stat;
function begin(name){
  stat={sourceSHA256:hash(new URL(name+'.json',assets)),worldPoints:0,maxDisplacement:0,unmapped:[]};
  manifest.assets[name+'.json']=stat;
}
function track(p,q){
  stat.worldPoints++;
  stat.maxDisplacement=Math.max(stat.maxDisplacement,Math.hypot(p[0]-q[0],p[1]-q[1]));
  return q;
}
const move=(p,d)=>track(p,d?plus(p,d):warpPoint(p));
const actor=(id,p)=>move(p,entityShift(id));
function asset(name,transform){
  begin(name);const d=load(name);transform(d);save(name,d);
}
function save(name,d){
  const path='assets/'+name+'.json';write(path,d);stat.outputSHA256=hash(new URL(path,out));
}
const oldMap=read(new URL('plate/walk_old/walkable.json',model)),map=read(new URL('plate/walk_new/walkable.json',model));
const measure=measureMaps(oldMap,map);
measure.oldDisc=plazaDisc(oldMap,false);measure.newDisc=plazaDisc(map,true);
measure.oldFreeDisc=plazaDisc({...oldMap,stand:oldMap.free},false);
measure.newFreeDisc=plazaDisc({...map,stand:map.free},true);
write('ground-check.json',measure);
begin('navigation');
const oldNav=load('navigation');
const paving=createPavingSupport({triangles:load('paving-support').triangles.map(t=>t.map(p=>floorPoint(p)))});
const {nav,remap,audit}=buildNavigation(oldNav,map,actor,paving.heightAt);
for(const [i,n] of remap.entries())if(n!=null)track(oldNav.nodes[i],nav.nodes[n]);
stat.unmapped=audit.unresolved.map(id=>({id,reason:'no accepted physical lattice mapping; see navigation-check'}));
save('navigation',nav);
audit.edgeReplacements=audit.badEdges.map(([a,b])=>{
  const i=remap[a],j=remap[b];
  return {a,b,path:i==null||j==null?[]:pathTo(nav,i,j)};
});
const componentTransfer=new Map();
for(const [id,n] of remap.entries()){
  const before=navigationGraph(oldNav).components[id],after=n==null?'omitted':navigationGraph(nav).components[n];
  const key=before+' -> '+after;componentTransfer.set(key,(componentTransfer.get(key)??0)+1);
}
audit.componentTransfer=Object.fromEntries(componentTransfer);
const spaces=load('activity-spaces');
audit.vendorApproaches=Object.fromEntries(['bread','flower','lamp'].map(role=>{
  const id='resident.vendor_'+role,position=spaces.residents[id].position;
  const targets=[position,plus(position,entityShift(id))].map(p=>plus(p,[.6,-.8]));
  const picks=[oldNav,nav].map((g,k)=>{
    const [x,y]=targets[k];
    const n=g.nodes.reduce((i,p,j)=>Math.hypot(p[0]-x,p[1]-y)<Math.hypot(g.nodes[i][0]-x,g.nodes[i][1]-y)?j:i,0);
    return {target:targets[k],nearest:n,component:navigationGraph(g).components[n]};
  });
  return [id,picks];
}));
write('navigation-check.json',audit);
asset('runtime-registry',r=>{
  for(const e of r.entities){
    e.position=actor(e.id,e.position);
    for(const a of e.anchors)if(a.position)a.position=actor(e.id,a.position);
  }
  const routes=r.paths.existing_local_routes;
  for(const [name,path] of Object.entries(routes))routes[name]=path.map(p=>move(p,name==='stall_approach'?null:tea));
  for(const a of r.anchors){
    const owner=r.entities.find(e=>e.anchors.includes(a.id));
    if(owner)a.position=actor(owner.id,a.position);
    else if(routes[a.role])a.position=[...routes[a.role][a.id.endsWith('_start')?0:routes[a.role].length-1]];
    else a.position=move(a.position,a.id.startsWith('station_seat')?district('station'):null);
    a.static_local_route_checked=false;
  }
  r.entity_count=r.entities.length;r.parts_count=r.entities.reduce((n,e)=>n+e.parts.length,0);
});
asset('actor-sockets',d=>{for(const [id,row] of Object.entries(d)){
  row.origin=actor(id,row.origin);for(const h of Object.values(row.hands))if(h.world)h.world=actor(id,h.world);
}});
asset('boarding-config',d=>{d.home=actor(d.actor,d.home);});
asset('local-support',d=>{
  d.bridge.origin=move(d.bridge.origin,water);
  d.bridge.triangles=d.bridge.triangles.map(t=>t.map(p=>move(p,water)));
});
asset('paving-support',d=>{d.triangles=d.triangles.map(t=>t.map(p=>track(p,floorPoint(p))));});
asset('diner-clips',d=>{for(const row of Object.values(d))for(const c of Object.values(row.clips))
  for(const f of c.frames){f.root=move(f.root,tea);f.chair=move(f.chair,tea);}});
function frame(f,d){
  const p=f.root,q=move(p,d);
  const delta=[q[0]-p[0],q[1]-p[1]];
  f.root=q;
  for(const side of Object.keys(f.feet))f.feet[side]=move(f.feet[side],delta);
}
asset('local-routes',d=>{for(const [id,row] of Object.entries(d)){
  const shift=id.endsWith('porch_resident')?west:tea;
  for(const a of Object.values(row.anchors))a.root=move(a.root,shift);
  for(const c of Object.values(row.clips)){for(const f of c.frames)frame(f,shift);c.authoring_status='translated; new support review pending';}
}});
asset('event-trips',d=>{for(const [id,r] of Object.entries(d)){
  r.home=actor(id,r.home);
  const old=r.portal;r.portal=remap[old];
  // Keep the approach on its actual rigid home structure until it reaches ground.
  // Interpolate displacement along the remaining authored route to the snapped portal.
  // This avoids tearing a planted step where the box rule has a discontinuity.
  function transfer(path){
    const last=path.at(-1);
    const target=nav.nodes[r.portal]??warpPoint(last);
    const end=target.slice(0,2).map((v,k)=>v-last[k]),start=entityShift(id);
    const lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(...path[i].slice(0,3).map((v,k)=>v-path[i-1][k])));
    const hold=lengths[Math.min(path.length-2,Math.max(0,path.findLastIndex(p=>p[2]>.70)))];
    return p=>{
      let best=Infinity,at=0;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],d=path[i].slice(0,3).map((v,k)=>v-a[k]);
        const len=lengths[i]-lengths[i-1];
        const t=Math.max(0,Math.min(1,d.reduce((sum,v,k)=>sum+v*(p[k]-a[k]),0)/(len*len||1)));
        const gap=Math.hypot(...d.map((v,k)=>p[k]-a[k]-t*v));
        if(gap<best){at=lengths[i-1]+t*len;best=gap;}
      }
      const u=Math.max(0,Math.min(1,(at-hold)/(lengths.at(-1)-hold||1)));
      return start.map((v,k)=>v+(end[k]-v)*u);
    };
  }
  function migrate(path,outFrames,backFrames){
    const shift=transfer(path);
    for(const frames of [outFrames,backFrames])for(const f of frames)frame(f,shift(f.root));
    return path.map(p=>move(p,shift(p)));
  }
  r.entry=migrate(r.entry,r.outFrames,r.backFrames);
  for(const [key,path] of Object.entries(r.paths??{}))r.paths[key]=migrate(path,r.outFramePaths[key],r.backFramePaths[key]);
  if(r.portal==null)stat.unmapped.push({id,portal:old,reason:'old portal lacks accepted lattice replacement'});
}});
asset('rail-path',d=>{
  const old=[...d.lengths];d.points=d.points.map(p=>track(p,floorPoint(p)));d.lengths=[0];
  for(const [i,p] of d.points.entries()){
    const q=d.points[(i+1)%d.points.length];d.lengths.push(d.lengths.at(-1)+Math.hypot(...q.map((v,k)=>v-p[k])));
  }
  d.length=d.lengths.at(-1);for(const c of d.cars){
    const i=old.indexOf(c.start_distance);if(i<0)throw Error('Off-sample rail start');c.start_distance=d.lengths[i];delete c.initial_nearest_distance;
  }
  d.passed=false;d.poses_per_car=0;d.scope='Affine centreline only; remote car sweeps pending.';
});
asset('motion-activities',d=>{
  for(const [id,o] of Object.entries(d.origins))o.p=actor(id,o.p);
  for(const [id,c] of Object.entries(d.clips)){
    const delta=entityShift(id);
    if(id==='bicycle.street_bicycle'){
      // A lane crosses district boundaries. Keep it continuous using the paving affine,
      // translated so sample zero agrees with the moved bicycle.
      const start=c.samples[0],a=floorPoint(start),offset=delta.map((v,k)=>v+start[k]-a[k]);
      c.samples=c.samples.map(p=>{const q=plus(floorPoint(p),offset);q[3]=Math.atan2(plate.ky*Math.sin(p[3]),plate.kx*Math.cos(p[3]));return track(p,q);});
      c.length=c.samples.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-c.samples[i][0],p[1]-c.samples[i][1]),0);
    }else c.samples=c.samples.map(p=>move(p,delta));
  }
  const f=d.foxRoaming,ids=f.navNodes,orig=f.nodes;
  const keep=ids.map((n,i)=>remap[n]==null?null:i).filter(i=>i!=null);
  const ix=new Map(keep.map((k,i)=>[k,i]));
  f.navNodes=keep.map(i=>remap[ids[i]]);
  f.nodes=keep.map((k,i)=>track(orig[k],[...nav.nodes[f.navNodes[i]].slice(0,2),orig[k][2]]));
  f.edges=keep.map((k,i)=>f.edges[k].filter(j=>ix.has(j)&&segmentOK(map,f.nodes[i],f.nodes[ix.get(j)])).map(j=>ix.get(j)));
  for(const [i,n] of ids.entries())if(!ix.has(i))stat.unmapped.push({foxNode:i,navNode:n,reason:'unresolved ground node'});
  f.scope='Candidate graph; repeat fox body and height tests.';
  const b=d.boatRoute;b.home=move(b.home,water);
  for(const k of ['path','pondPolygon','floatNodes'])b[k]=b[k].map(p=>move(p,water));
  for(const x of b.floating)x.p=actor(x.id,x.p);
  b.checkedPoses=0;b.scope='Rigid pond candidate; sweep hull and oars against new banks.';
});
manifest.sourceCandidates=sourceCandidates(out);
write('manifest.json',manifest);
console.log(JSON.stringify({stand:[measure.passed,measure.total],discs:[measure.oldDisc,measure.newDisc],
  roots:[measure.roots,measure.rootMaxError],nav:[audit.before,audit.after],unresolved:audit.unresolved.length,
  invalid:[audit.badNodes.length,audit.badEdges.length],homes:audit.homes.filter(h=>h.changed)},null,2));
