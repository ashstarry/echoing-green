// The rainy plaza. Choose endpoints before opening any umbrellas. All
// decisions use navigation distances, never a camera zoom or frame time.
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const avoid=new Set(['resident.cyclist','resident.kite_child','resident.water_companion','resident.musician']);
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const y=clamp(x);return y*y*(3-2*y);};

export function shelterPlaces(pool,nodes,nav,tree,variant){
 const choices=[];
 const lamps=Object.entries(nav.activities.objectCatalog)
  .filter(([k])=>k.startsWith('light.street_lantern')).map(([,item])=>item.position).filter(Boolean);
 // Leave space for the entire brim, even at a narrow diagonal across a
 // companion's shoulder. A shorter, local walk wins over crossing the plaza.
 for(const actor of pool){
  const a=actor.a;
  if(!a.mobile||avoid.has(a.id)||!nav.activities.sockets[a.id]?.hands?.right)continue;
  for(const node of nodes){
   const cost=actor.cost[node];
   if(!(cost>=.82&&cost<3.38))continue;
   const p=nav.nodes[node];
   const radius=distance(p,tree);
   if(radius<2.42||radius>6.2||lamps.some(at=>distance(at,p)<.78))continue;
   const u=.97815*p[0]+.20791*p[1],v=-.1418*p[0]+.6671*p[1]+.73135*(p[2]+1.18*a.scale);
   if(v < -1.76 || v>3.95)continue;
   const rank=Math.abs(cost-1.37)*1.17+.27*Math.abs(radius-3.67)+.055*Math.cos(node+variant*1.62);
   choices.push({actor,p,node,cost,u,v,rank});
  }
 }
 const best=[];
 for(let i=0;i<9;i++){
  let keep=null,least=Infinity;
  for(const o of choices){
   if(o.used||o.near<1.53||o.sight<1.035)continue;
   const penalty=2.4*Math.max(0,1.74-(o.sight??2))+.75*Math.max(0,2.13-(o.near??3));
   if(o.rank+penalty<least){keep=o;least=o.rank+penalty;}
  }
  if(!keep)break;
  best.push(keep);
  for(const o of choices){
   if(o.actor===keep.actor){o.used=true;continue;}
   o.near=Math.min(o.near??Infinity,distance(keep.p,o.p));
   o.sight=Math.min(o.sight??Infinity,Math.hypot(o.u-keep.u,(o.v-keep.v)*1.26));
  }
 }
 return best.map(({actor,cost,p,node})=>({actor,cost,h:{p,node,look:tree,canopy:true}}));
}

// One opening motion at a time, from the nearest freely accessible place
// across the street. A guest still walking to shelter can wait their turn.
// Starting and closing times live with the action for pause and restore.
export function advanceParade(p,age,position){
 if(!p.parade||p.close!=null||p.end-p.start-age<3.9)return;
 let last=-1;
 for(const h of p.slots)if(h.liftAt!=null)last=Math.max(last,h.liftAt);
 if(age-last<.54-1e-5)return;
 const next=p.slots.find(h=>{
  const a=position(h.id);
  return a&&h.liftAt==null&&age>=h.at&&distance(a,h.place)<.30;
 });
 if(next)next.liftAt=age;
}
export function rainStroke(p,h,age,i){
 const start=h.liftAt??(p.parade?Infinity:h.at),elapsed=age-start;
 const tail=(p.untilRain??p.end)-p.start-age;
 const remaining=tail-(p.slots.length-1-i)*.245;
 const out=p.close==null?1:ease((p.end-p.start-age)/.7);
 const hand=ease((elapsed+.15)/.6)*ease(remaining/.6)*out;
 const fan=ease((elapsed-.11)/1.53)*ease((remaining-.38)/1.36)*out;
 return {hand,fan,tip:ease((elapsed+.05)/.83)*ease((remaining-.11)/.89)*out};
}
