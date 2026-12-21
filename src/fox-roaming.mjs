import {LANTERN_CLEARANCE} from './lantern-clearance.mjs';
import {varied} from './cadence.mjs';
import {foxCurve,foxFloor,foxTurnArc,foxBackstep} from './fox-path.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
const heading=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])+Math.PI;
const offset=(p,yaw,d)=>[p[0]-d*Math.cos(yaw),p[1]-d*Math.sin(yaw)];

// The resident navigation mask alone misses thin posts. Reuse the
// sampled fixed scenery at fox body height. Index nearby samples once
// so testing a curve doesn't scan the entire town for every pose.
const fixed=new Map(),bin=.25;
for(let i=0;i<LANTERN_CLEARANCE.length;i+=4){
 const x=LANTERN_CLEARANCE[i],y=LANTERN_CLEARANCE[i+1];
 if(LANTERN_CLEARANCE[i+3]<.28||LANTERN_CLEARANCE[i+2]>.68)continue;
 for(let j=Math.floor((x-.62)/bin);j<=Math.floor((x+.62)/bin);j++)for(let k=Math.floor((y-.62)/bin);k<=Math.floor((y+.62)/bin);k++){
  const key=j+','+k;
  if(!fixed.has(key))fixed.set(key,[]);
  fixed.get(key).push(x,y);
 }
}
// Horizontal body capsule, from the head to the haunches. The flexible
// brush does not determine whether there is room for a step.
export function foxIntrusion({p,yaw}){
 const points=fixed.get(Math.floor(p[0]/bin)+','+Math.floor(p[1]/bin));
 if(!points)return 0;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 let depth=0;
 for(let i=0;i<points.length;i+=2){
  const dx=points[i]-p[0],dy=points[i+1]-p[1],u=dx*c+dy*s,v=dy*c-dx*s;
  if(Math.abs(v)>.19||u<-.61||u>.44)continue;
  const d=u-Math.max(-.42,Math.min(.25,u));
  depth+=Math.max(0,.19-Math.sqrt(d*d+v*v));
 }
 return depth;
}

// The centre can fit at the very edge of a walkable cell with no room
// for the shoulders or another step. Also check ahead and behind it.
function room(data,p,yaw){
 return foxFloor(data,offset(p,yaw,.48))!=null&&foxFloor(data,offset(p,yaw,-.48))!=null;
}
function openPad(data,p){
 return [[.36,0],[-.36,0],[0,.36],[0,-.36]].every(([dx,dy])=>foxFloor(data,[p[0]+dx,p[1]+dy])!=null);
}
function reverse(route){
 route.reverse=true;
 for(const pose of route.poses)pose.yaw-=Math.PI;
 return route;
}

// Use the same low, connected pedestrian paving as a walk to the guitarist.
// Keep ordinary destinations north of the cycle circuit, including its
// turning ends. A fox already on the far side may walk back out.
export function planRoam(data,m,f,clear){
 const recent=f.recentStops||[],span=varied([1.5,2.35],'animal.garden_fox',f.cycle);
 const options=[],south=data.roamSouth??-Infinity;
 // Keep everyday destinations on the garden side of the plaza. The
 // western approaches serve the restaurant queues and the guitarist.
 // A fox already visiting that side can work its way east in short legs.
 const garden=[3.1,1.15],west=Math.min(m.p[0],0);
 for(const p of data.nodes){
  const d=distance(p,m.p);if(d<.65||d>2.65||p[0]<west||p[1]<south+.45||!openPad(data,p))continue;
  const yaw=heading(m.p,p);
  let score=Math.abs(d-span)+angle(m.yaw,yaw)*.34+Math.max(0,distance(p,garden)-3)*.34;
  for(const q of recent)score+=Math.max(0,1.45-distance(p,q))*.65;
  options.push({p,d,yaw,score});
 }
 options.sort((a,b)=>a.score-b.score);
 for(const {p,yaw,d} of options.slice(0,40)){
  for(const off of [0,.75,-.75,1.5,-1.5])for(const handle of [d*.36,.62,.9]){
   const route=foxCurve(data,m.p,m.yaw,p,yaw+off,handle);
   if(!route||!route.poses.every(q=>q.p[1]>=Math.min(m.p[1],south)&&room(data,q.p,q.yaw))||!clear(route))continue;
   route.trot=route.length>1.8&&f.cycle%3!==0;
   return route;
  }
 }

 // Turn with the feet, favouring a clear next stride over a heading that
 // only points home. A 0.27-radius turn cannot always fit the retreat strip.
 let best=null,cost=Infinity;
 for(const back of [false,true])for(const radius of [.45,.34,.27,.23,.18,.14,.12])for(const side of [-1,1])for(const turn of [Math.PI,Math.PI/2]){
  const arc=foxTurnArc(data,m.p,m.yaw+(back?Math.PI:0),side,radius,turn);
  if(!arc)continue;
  if(back)reverse(arc);
  const end=arc.poses.at(-1),ahead=offset(end.p,end.yaw,.7);
  const score=angle(end.yaw,heading(end.p,garden))*.48+
   recent.slice(-3).reduce((n,q)=>n+Math.max(0,.7-distance(q,end.p))*2,0)+
   (openPad(data,end.p)?0:1)+(room(data,end.p,end.yaw)?0:2)+
   (openPad(data,ahead)?0:2)+(back?1:0)+Math.abs(radius-.27)+
   Math.max(0,south-end.p[1])*5;
  if(score>=cost||!clear(arc))continue;
  cost=score;best=arc;
 }
 if(best&&cost<3)return best;

 // Back out of a cul-de-sac in one supported curve. No in-place
 // rotation, sideways translation, or repeated 25-second cooldown.
 for(const {p,yaw} of options.filter(o=>o.d<=1.65).sort((a,b)=>a.d-b.d).slice(0,32)){
  for(const off of [0,.6,-.6,1.2,-1.2])for(const handle of [.27,.38,.62]){
   const route=foxCurve(data,m.p,m.yaw+Math.PI,p,yaw+off,handle);
   if(!route)continue;
   reverse(route);
   if(!clear(route))continue;
   route.maneuver='reverse_curve';
   return route;
  }
 }
 if(best)return best;
 const back=foxBackstep(data,m.p,m.yaw);
 if(back&&clear(back))return back;
 const forward=foxBackstep(data,m.p,m.yaw+Math.PI);
 if(!forward)return null;
 forward.reverse=false;
 for(const pose of forward.poses)pose.yaw-=Math.PI;
 return clear(forward)?forward:null;
}
