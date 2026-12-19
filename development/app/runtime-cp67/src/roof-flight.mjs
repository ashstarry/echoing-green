// The two western birds come in together, settle on the blue canopy
// and lift off into their own flight paths. Coordinates are town Z-up.
// Heights are sampled from the station roof, not a screen-space offset.
export const SWALLOWS=['bird.paper_bird_0','bird.paper_bird_1'];
const eaves=[[-5.90,-6.14,2.828],[-4.80,-6.14,2.782]];
export const ARRIVAL=3.10;
export const LEAVING=7.55;
export const ROOF_PASS=12.25;
const soft=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
export function settleAboveStation(s,id,m,pose,dt){
 const i=SWALLOWS.indexOf(id);if(i<0)return;
 const q=s.inputSession;
 const active=q?.moment==='eaves'&&q.phase==='running'&&!s.objectControls?.[id];
 if(!active&&!m.roofPass)return;
 const age=active?s.time-q.activeAt:-1;
 const start=age-.52*i,end=age-LEAVING-(1-i)*.49;
 const u=active?soft(start/3.95)*(1-soft(end/3.92)):Math.max(0,m.roofPass.u-dt*.5);
 if(u<=0&&!m.roofPass)return;
 const resting=soft((u-.924)/.076);
 const arch=4*u*(1-u),at=eaves[i];
 const returning=active?end>-.4:true;
 const heading=returning?2.26:-.98;
 const greet=soft((start-3.74)/.78)*(1-soft((end+.76)/.78));
 const face=i? -2.90:.18;
 // Follow the tangent, turn to the other bird, then look skyward.
 const look=heading+turn(face-heading)*greet;
 const goal=pose.yaw+turn(look-pose.yaw)*soft(u/.20);
 pose.yaw=m.yaw+Math.max(-2.86*dt,Math.min(2.86*dt,turn(goal-m.yaw)));
 for(let k=0;k<3;k++)pose.p[k]+=(at[k]-pose.p[k])*u;
 pose.p[0]+=arch*(i?.57:-.45);
 pose.p[1]-=arch*(returning?.42:.15);
 pose.p[2]+=arch*(returning?1.95:1.36);
 pose.pitch=(1-u)*pose.pitch+arch*(returning?.24:-.165)+resting*.09*Math.sin(start*3.6);
 pose.bank=(1-u)*pose.bank+arch*(i?.28:-.21);
 if(u<=0&&Math.abs(turn(goal-pose.yaw))<.001)delete m.roofPass;
 else m.roofPass={u,resting};
 m.intent=resting>.96?'perch':returning?'lift':'alight';
}
