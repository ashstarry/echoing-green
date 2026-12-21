import {residentPoint,seatedMove} from './fox-tail.mjs';
export const FOX_PHASE_LABELS={walk:'轻快地小跑',look:'抬头看看周围',sniff:'停下来认真闻一闻',rest:'安静歇一会',groom:'抬起前爪，低头舔一舔',stretch:'伸展前爪，舒展身体',greet:'合起前爪向街坊作揖',play:'开心地蹦两下',bow:'压低前身，准备向前扑',sit:'坐着四处张望',shake:'抖抖毛',wag:'朝街坊摇尾巴'};
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export function chooseMove(f,u,near,event,canSit=true){
 const choices=[['sniff',1.5,1],['groom',2.6,1],['stretch',2.35,1],['sit',2.55,1],['shake',1.45,1],['rest',3.9,.19],
  ['bow',1.25,near||event?1.6:1],['play',1.95,near||event?2.1:1],['greet',2.55,near?(event?4:2.6):0],['wag',1.7,near?1.7:0]];
 f.history??={};
 const weights=choices.map(([name,,w])=>f.lastMove===name||!canSit&&seatedMove(name)?0:w*(1+Math.min(12,f.cycle-(f.history[name]||0))**2*.08));
 let n=u*weights.reduce((a,b)=>a+b);
 const pick=choices.find((_,i)=>(n-=weights[i])<0);
 f.history[pick[0]]=f.cycle;return pick;
}
export function foxPose(s){
 const f=s.foxBehavior,m=s.movers?.['animal.garden_fox'];
 const pose={headPitch:0,headTurn:0,tail:0,front:0,back:0,lift:0,paw:0,groom:0,sit:0,beg:0,bob:0,lie:0,shake:0,crouch:0};
 if(!f||!m)return pose;
 const t=f.clock,phase=f.phase,held=s.animals==='rest'||s.setPiece?.kind==='sea'&&phase==='rest'||['rest','look','sniff'].includes(s.objectControls?.['animal.garden_fox']?.action);
 const k=ease(t/.42)*(held?1:ease((f.duration-t)/.42)),a=s.actors.find(a=>a.id===f.neighbor);
 const look=q=>{const d=Math.atan2(m.p[1]-q[1],m.p[0]-q[0])-m.yaw;return Math.max(-1.1,Math.min(1.1,Math.atan2(Math.sin(d),Math.cos(d))));};
 if(s.musicCircle?.phase==='listen'&&s.sceneEvent?.kind==='music'&&(f.suspended||phase==='walk'||phase==='look')){
  return {...pose,headPitch:-.12,headTurn:look([-2.47,-1.59]),tail:Math.sin(s.time*3.8)*.24};
 }
 if(f.suspended)return pose;
 if(phase==='walk'){
  if(f.goalMode==='pounce')pose.lift=.145*Math.sin(Math.PI*clamp(f.routeDistance/(f.route?.length||.64)))**2;
  return pose;
 }
 pose.tail=.14*Math.sin(t*3)*k;
 switch(phase){
  case 'sit':pose.sit=k;pose.headTurn=.84*Math.sin(t*2.7)*k;pose.headPitch=-.19*k;break;
  case 'greet':{
   const up=ease((t-.22)/.45)*ease((f.duration-t-.17)/.48);
   pose.sit=k;pose.beg=up;pose.bob=up*Math.sin((t-.58)*7.6);pose.paw=up*1.17;
   pose.headTurn=a?look(residentPoint(s,a))*k:0;
   pose.headPitch=-.23*k+.14*pose.bob;pose.tail=.52*Math.sin(t*7.7)*k;break;
  }
  case 'play':{
   const u=t/f.duration*2%1;
   pose.crouch=Math.sin(Math.PI*clamp(u/.3))**2*k;
   pose.lift=.20*Math.sin(Math.PI*clamp((u-.25)/.62))**2*k;
   pose.tail=.56*Math.sin(t*8)*k;pose.headPitch=-.23*k;break;
  }
  case 'groom':pose.sit=k;pose.groom=k;pose.paw=1.15*k;pose.headPitch=(.57+.15*Math.sin(9*t))*k;pose.headTurn=-.34*k;break;
  case 'bow':case 'stretch':pose.front=(phase==='bow'?.68:.58)*k;pose.back=-.16*k;pose.headPitch=.24*k;pose.tail=.48*Math.sin(7*t)*k;break;
  case 'shake':pose.shake=Math.sin(19*t)*k;pose.headTurn=.52*pose.shake;pose.tail=-.52*pose.shake;break;
  case 'rest':pose.lie=k;pose.headPitch=.28*k;pose.headTurn=.46*k;break;
  case 'wag':pose.headTurn=a?look(a.p)*k:0;pose.tail=.74*Math.sin(9*t)*k;pose.headPitch=-.24*k;break;
  case 'sniff':pose.headPitch=(.48+.09*Math.sin(8*t))*k;break;
  case 'look':pose.headTurn=.62*Math.sin(t*2.35)*k;break;
 }
 return pose;
}
