// Follow the ordinary swim clip, bending it through the two gaps beside
// the lotus lamps. The left duck waits for the right one to lead. The
// clip keeps its time, including across a save or pause.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const turn=r=>Math.atan2(Math.sin(r),Math.cos(r));
export const POND_PASS=9.2;
export function bridgeSwim(s,id,m,pose,dt){
 const q=s.inputSession,lead=id==='animal.duck_1';
 if(!lead&&id!=='animal.duck_0')return;
 const active=q?.moment==='duckCall'&&q.phase==='running'&&!s.objectControls?.[id]&&
  (!s.boatJourney||s.boatJourney.phase==='moored');
 if(!active&&!m.bridgePass)return;
 const t=active?s.time-q.activeAt-(lead?0:.67):-1;
 const u=smooth(t/3.08)*(1-smooth((t-5.28)/3.12));
 if(u<=0&&!m.bridgePass)return;
 const offset=m.bridgePass??{x:0,y:0,u:0};
 // Stay on the viewer's side of the arch, in the channel between the
 // lamps. The little front strokes are out of phase with each other.
 const shore=smooth((u-.45)/.55);
 const x=lead?8.32:7.56;
 const y=lead?-1.06:-.91;
 const easeOut=Math.max(0,1-2.1*dt);
 const dx=active?(x-pose.p[0]+.122*Math.sin(t*1.72)*shore)*u:offset.x*easeOut;
 const dy=active?(y-pose.p[1]+.074*Math.cos(t*2.45)*shore)*u:offset.y*easeOut;
 const k=active?u:offset.u*easeOut;
 pose.p[0]+=dx;pose.p[1]+=dy;
 const vx=pose.p[0]-m.p[0],vy=pose.p[1]-m.p[1];
 const near=smooth((k-.88)/.12);
 const facing=Math.atan2(vy,vx)+Math.PI;
 const look=facing+turn((lead?-2.81:-2.98)+.36*Math.sin(t*2.5)-facing)*near;
 const goal=pose.yaw+turn(look-pose.yaw)*smooth(k/.18);
 pose.yaw=m.yaw+Math.max(-dt*2.95,Math.min(dt*2.95,turn(goal-m.yaw)));
 pose.pitch+=.085*near*Math.sin(t*4.7);
 pose.bank+=.094*k*Math.sin(t*3.54);
 m.feeding=near>.65&&Math.cos(t*5)>.06;
 m.intent=near>.65?'dabble':'paddle';
 // Do not release the steering before the normal clip catches up.
 if(k<=.001&&Math.hypot(dx,dy)<.002&&Math.abs(turn(goal-pose.yaw))<.003)delete m.bridgePass;
 else m.bridgePass={x:dx,y:dy,u:k};
}
