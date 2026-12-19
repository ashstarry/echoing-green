// Discrete broad torso and sole probes on the exported scene. Report all flagged poses.
import fs from 'node:fs';
for(const cp of [63,64]){
 const app=new URL('../../app/runtime-cp'+cp+'/',import.meta.url);
 const {model}=await import(new URL('scripts/offline-model.mjs',app));
 const T=await import(new URL('node_modules/three/build/three.module.js',app));
 const read=n=>JSON.parse(fs.readFileSync(new URL('public/assets/'+n+'.json',app)));
 const {scene}=model(),bins=new Map();
 scene.traverse(o=>{
 if(!o.isMesh)return;let owner=o;while(owner&&!owner.userData.entity_id)owner=owner.parent;
 if(owner&&/^(resident|animal|bird|tram|boat|bicycle|kite|book|letter|umbrella|fish|tether|weather)\./.test(owner.userData.entity_id))return;
 const attr=o.geometry.attributes.position,idx=o.geometry.index,pts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
 for(let i=0;i<(idx?.count??attr.count);i+=3){
 const tri=new T.Triangle(...[0,1,2].map(j=>pts[idx?idx.getX(i+j):i+j])),box=new T.Box3().setFromPoints([tri.a,tri.b,tri.c]);if(box.max.y<.3||box.min.y>6)continue;
 const row={tri,box};for(let x=Math.floor(box.min.x);x<=box.max.x;x++)for(let z=Math.floor(box.min.z);z<=box.max.z;z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(row);}
 }
 });
 const ray=new T.Ray(),hit=new T.Vector3(),stats={};
 function probe(name,f){
 const r=stats[name]??={frames:0,nearSole:0,torsoOverlap:0},[x,y,h,yaw]=f.root;
 r.frames++;const torso=new T.Box3(new T.Vector3(x-.11,h+.34,-y-.11),new T.Vector3(x+.11,h+.76,-y+.11));
 let overlap=false;
 for(let i=Math.floor(x-.11);i<=x+.11;i++)for(let j=Math.floor(-y-.11);j<=-y+.11;j++)for(const {tri,box}of bins.get(i+','+j)||[])if(torso.intersectsBox(box)&&torso.intersectsTriangle(tri))overlap=true;
 r.torsoOverlap+=+overlap;
 let supported=false;
 for(const [fx,fy,fz]of Object.values(f.feet)){
 let hits=0;
 for(const dx of [-.045,.045])for(const dy of [-.075,.045]){
 const u=fx+dx*Math.cos(yaw)-dy*Math.sin(yaw),v=-fy-dx*Math.sin(yaw)-dy*Math.cos(yaw);
 ray.origin.set(u,fz+.075,v);ray.direction.set(0,-1,0);
 if((bins.get(Math.floor(u)+','+Math.floor(v))||[]).some(({tri})=>ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit)&&hit.y>=fz-.085))hits++;
 }
 supported||=hits===4;
 }
 r.nearSole+=+supported;
 }
 for(const [id,row] of Object.entries(read('local-routes')))for(const c of Object.values(row.clips))for(const f of c.frames.filter((_,i)=>i%4===0))probe(id,f);
 for(const [id,row]of Object.entries(read('event-trips')))if(/water_|station_traveler|waiting_passenger/.test(id))for(const f of [...row.outFrames,...row.backFrames].filter((_,i)=>i%4===0))probe(id,f);
 console.log(cp,JSON.stringify(stats));
}
