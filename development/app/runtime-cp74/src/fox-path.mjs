export const GARDEN_RETREAT=[5.15,1.859153327,0.624];
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const grids=new WeakMap();
export function foxFloor(data,p){
 let cached=grids.get(data);
 if(!cached){
  const origin=data.origin||data.nodes[0]||[0,0],cells=new Map();
  // Invert the nine-cell query once, retaining the original nearest-node tie order.
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const n of data.nodes){
   const x=Math.round((n[0]-origin[0])/.16)-dx,y=Math.round((n[1]-origin[1])/.16)-dy;
   let column=cells.get(x);if(!column)cells.set(x,column=new Map());
   let list=column.get(y);if(!list)column.set(y,list=[]);
   list.push(n);
  }
  cached={origin,cells};grids.set(data,cached);
 }
 const {origin,cells}=cached;
 const x=Math.round((p[0]-origin[0])/.16),y=Math.round((p[1]-origin[1])/.16);
 let best=null,limit=.135*.135;
 for(const n of cells.get(x)?.get(y)??[]){
  const dx=p[0]-n[0],dy=p[1]-n[1],d=dx*dx+dy*dy;
  if(d<limit){best=n;limit=d;}
 }
 if(best)return best[2];
 if(p[0]>=4.0&&p[0]<=5.16&&p[1]>=1.639153327&&p[1]<=2.059153327)return .624;return null;}

export function foxPathPose(path,d){const poses=path.poses;let i=1;while(i<poses.length-1&&poses[i].d<d)i++;const a=poses[i-1],b=poses[i],u=Math.max(0,Math.min(1,(d-a.d)/(b.d-a.d||1)));return{p:a.p.map((v,k)=>v+(b.p[k]-v)*u),yaw:a.yaw+angle(a.yaw,b.yaw)*u,curvature:Math.abs(angle(a.yaw,b.yaw))/Math.max(.001,b.d-a.d)};}
