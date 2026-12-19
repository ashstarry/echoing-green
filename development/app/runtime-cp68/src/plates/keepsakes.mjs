// CP68 "keepsakes": the town remembers. Whoever visits from the side stage leaves one small paper ornament on the
// lantern tree: a fish, a carriage, a ringed planet. One kind, one branch, so the tree fills up slowly and never
// repeats itself. Derived from the saved wish memory (bookDrawer), so a restored town still wears its tree; nothing in
// the simulation knows about this file.
import * as T from 'three';
import {batch,put,done,sparks,spark,facing,crossingTimes,noise as R} from './crossings.mjs';
import {seaPieces} from '../far-sea.mjs';
import {ease,tau} from './paper-props.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)),span=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k;
// order around the front of the crown, left to right, chosen so that neighbours differ in colour and shape
export const keepsakeKinds=['mill','railsky','garden','planet','reef','fair','winter','balloon','band','gull','firefly','sea'];
export const TREE={x:-.13,z:.60,r:1.42};
// Twelve places on the side of the crown that faces the visitor (u across, v towards them, in crown radii), each
// ornament tied with a short cord to a twig that stands just above the blossoms.
const twigs={mill:[-1.0,.27],railsky:[-.60,.62],garden:[-.50,-.12],planet:[-.06,.30],reef:[.02,.93],fair:[.46,.60],winter:[.40,-.22],balloon:[.94,.30],band:[-.12,-.56],gull:[.88,-.34],firefly:[-.72,-.60],sea:[-.99,-.27]};
export function branch(kind){
 const w=twigs[kind];if(!w)return null;const i=keepsakeKinds.indexOf(kind),d=Math.min(1,Math.hypot(...w));
 // the crown seen from the fixed camera: 12 degrees east of south
 const x=TREE.x+TREE.r*(w[0]*.978+w[1]*.208),z=TREE.z+TREE.r*(w[1]*.80*.978-w[0]*.208);
 return {x,z,y:3.06+.42*Math.sqrt(1-d*d)+.40,drop:.07,phase:i*1.7};
}
// Which ornaments the tree should wear now: kind -> true. The visitor still on stage has not left its own yet.
export function kept(s){
 const used=s.wishMemory?.drawer?.used||{};return keepsakeKinds.filter(k=>used[k]!=null);
}
const ball=(b,r,y,n,m,ink)=>{for(let i=0;i<n;i++)for(let k=0;k<m;k++){const q=(u,v)=>[r*Math.sin(v)*Math.sin(u),y+r*Math.cos(v),r*Math.sin(v)*Math.cos(u)],u=i*tau/n,w=(i+1)*tau/n,v=k*Math.PI/m,z=(k+1)*Math.PI/m;b.quad(q(u,v),q(u,z),q(w,z),q(w,v),ink(i,k),.9+.1*((i+k)%2));}};
// Every ornament hangs from y=0 and is about .34 tall; x/y is its face.
const shapes={
 mill(b){const tips=[[0,.20],[.13,.155],[.205,.045],[.12,-.035]],dips=[[.04,.09],[.072,.06],[.068,0],[.014,-.044]];
  for(const s of [1,-1])for(const z of [1,-1])for(let i=0;i<4;i++){const c=[0,-.2,.03*z],p=(v)=>[s*v[0]*1.15,v[1]*1.15-.2,0],from=i?dips[i-1]:[0,.012];b.tri(c,p(from),p(tips[i]),'#d8402a',s>0?1.08:.86);b.tri(c,p(tips[i]),p(dips[i]),'#ee7a35',s>0?1:.8);}
  b.box(0,-.30,0,.014,.12,.014,'#8a3a24');},
 railsky(b){b.box(0,-.2,0,.40,.17,.17,'#1f3d70');b.box(0,-.105,0,.42,.022,.19,'#b98a45');b.box(0,-.075,0,.34,.04,.13,'#2a4a86');b.box(0,-.29,0,.41,.02,.18,'#b98a45');
  for(const x of [-.12,.12])for(const z of [-.085,.085])b.disk(x,-.315,z,.036,'#3a2c24',10,.036,.01*Math.sign(z));b.box(0,-.028,0,.012,.055,.012,'#b98a45');},
 garden(b){const fan=(c,e,ink,k)=>{for(let i=0;i<e.length-1;i++)for(const s of [1,-1])b.tri([0,c,.0],[s*e[i][0],e[i][1],.055],[s*e[i+1][0],e[i+1][1],.055],ink,k*(s>0?1:.82));};
  fan(-.16,[[.03,-.06],[.13,.02],[.22,.0],[.23,-.08],[.17,-.15],[.06,-.18]],'#4f8fb8',1.08);fan(-.18,[[.05,-.19],[.15,-.20],[.16,-.27],[.10,-.32],[.03,-.28]],'#e9b04a',1);b.box(0,-.17,.012,.022,.20,.022,'#3d2a22');},
 planet(b){ball(b,.125,-.2,12,7,(i,k)=>k===3?'#f2d9a6':'#c9603a');for(let i=0;i<24;i++){const u=i*tau/24,w=(i+1)*tau/24,q=(r,a)=>[r*Math.cos(a),-.2-.52*r*Math.sin(a)+.22*r*Math.cos(a),r*Math.sin(a)*.82];b.quad(q(.17,u),q(.225,u),q(.225,w),q(.17,w),'#d9b878',1.02);}},
 reef(b){const n=[.21,-.2,0],t=[.02,-.10,0],d=[.02,-.29,0],j=[-.12,-.2,0];for(const z of [1,-1]){const m=[.05,-.2,.06*z];for(const [a,c,e,k] of [[n,t,m,1.12],[n,m,d,.84],[t,j,m,1],[m,j,d,.74]])b.tri(a,c,e,k>1?'#f2703f':'#e8573a',k);}
  b.tri([-.11,-.2,0],[-.24,-.11,.01],[-.19,-.2,.02],'#ffc35e',1);b.tri([-.11,-.2,0],[-.19,-.2,.02],[-.24,-.29,.01],'#ffc35e',.8);b.tri([.05,-.11,0],[-.06,-.045,0],[-.07,-.13,0],'#ffc35e',.95);for(const z of [1,-1])b.disk(.125,-.185,.040*z,.016,'#2c2422',8,.016,.004*z);},
 fair(b){const ink=['#e2503d','#f4b63f','#4f9bb8','#f3e7cd','#7a5aa0','#5aa37a'];b.rim(0,-.2,0,.135,.135,.014,'#d9b878',24);b.disk(0,-.2,.02,.03,'#d8402a',10);for(let i=0;i<6;i++){const a=i*tau/6+.26,x=.135*Math.cos(a),y=-.2+.135*Math.sin(a);b.line(0,-.2,x,y,.004,.010,'#d9b878');b.box(x,y-.028,0,.062,.052,.062,ink[i]);b.box(x,y+.004,0,.072,.012,.072,'#f3e7cd');}},
 winter(b){for(let i=0;i<6;i++){const a=i*tau/6,p=(r,d)=>[r*Math.cos(a)-d*Math.sin(a),-.2+r*Math.sin(a)+d*Math.cos(a)];for(const z of [1,-1]){const c=[0,-.2,.03*z];b.tri(c,[...p(.07,.026),0],[...p(.185,0),0],'#eef4fb',1.06);b.tri(c,[...p(.185,0),0],[...p(.07,-.026),0],'#c3d8ee',.95);}
  for(const s of [1,-1]){const m=p(.105,0),e=p(.145,.052*s);b.line(m[0],m[1],e[0],e[1],.004,.020,'#eef4fb');}}},
 balloon(b){const prof=[[0,-.03],[.085,-.045],[.135,-.10],[.14,-.155],[.10,-.215],[.045,-.262]];for(let i=0;i<12;i++){const a=i*tau/12,c=(i+1)*tau/12;for(let j=0;j<5;j++){const [r0,y0]=prof[j],[r1,y1]=prof[j+1];b.quad([r0*Math.sin(a),y0,r0*Math.cos(a)],[r1*Math.sin(a),y1,r1*Math.cos(a)],[r1*Math.sin(c),y1,r1*Math.cos(c)],[r0*Math.sin(c),y0,r0*Math.cos(c)],i%2?'#f4e3bf':'#d23c22',1);}}
  for(const s of [-.03,.03])b.box(s,-.295,0,.007,.06,.007,'#6b4426');b.box(0,-.34,0,.085,.055,.085,'#8a5a2c');},
 band(b){b.disk(-.045,-.315,.0,.062,'#e9b04a',14,.048,.022);b.disk(-.045,-.315,-.001,.062,'#c98a30',14,.048,-.022);b.box(.012,-.18,0,.020,.28,.020,'#e9b04a');b.tri([.02,-.045,.004],[.02,-.145,.004],[.135,-.165,.004],'#f2c65e',1.05);b.tri([.02,-.045,-.004],[.02,-.145,-.004],[.135,-.165,-.004],'#c98a30',.9);},
 gull(b){for(const s of [1,-1]){b.quad([0,-.17,.06],[0,-.17,-.05],[s*.13,-.115,-.04],[s*.13,-.115,.045],'#fbf6ea',s>0?1.05:.86);b.tri([s*.13,-.115,.045],[s*.13,-.115,-.04],[s*.27,-.17,-.06],'#dfe3e4',s>0?1:.82);b.tri([s*.215,-.146,-.012],[s*.27,-.17,-.06],[s*.205,-.142,-.047],'#39414d',1);}
  b.tri([0,-.17,.15],[.03,-.19,0],[-.03,-.19,0],'#fbf6ea',1);b.tri([0,-.23,.02],[.03,-.19,0],[0,-.17,.15],'#d7dcde',.9);b.tri([0,-.23,.02],[0,-.17,.15],[-.03,-.19,0],'#d7dcde',.75);b.tri([0,-.18,.14],[.0,-.165,.14],[0,-.18,.19],'#eaa64a',1);b.box(0,-.085,0,.008,.17,.008,'#b98a45');},
 // the whale of the far sea: a folded blue back, a cream belly, its tail in the air and a little paper spout
 sea(b){const up=[[.20,-.215],[.165,-.135],[.06,-.105],[-.06,-.15],[-.15,-.20]],lo=[[.19,-.25],[.10,-.295],[-.02,-.285],[-.11,-.245]];
  for(const z of [1,-1]){const m=[.05,-.205,.085*z],c=[.07,-.245,.07*z];for(let i=0;i<4;i++)b.tri([...up[i],0],[...up[i+1],0],m,'#3f86b8',(z>0?1.08:.86)-.07*i);b.tri([.20,-.215,0],m,[.19,-.25,0],'#3a7aaa',.92);b.tri([-.15,-.20,0],[-.11,-.245,0],m,'#3a7aaa',.8);
   const all=[[.19,-.25],...lo.slice(1)];for(let i=0;i<3;i++)b.tri([...all[i],0],[...all[i+1],0],c,'#f1e6cf',1-.07*i);b.tri(m,c,[.19,-.25,0],'#f1e6cf',1.02);b.tri(m,[-.11,-.245,0],c,'#e6d9bf',.9);
   b.tri([.02,-.235,.08*z],[-.055,-.30,.13*z],[.07,-.255,.08*z],'#2f6794',z>0?1.05:.85);b.disk(.135,-.205,.052*z,.011,'#1d2430',8,.011,.004*z);}
  for(const z of [1,-1]){b.tri([-.13,-.195,0],[-.13,-.235,0],[-.195,-.135,0],'#3f86b8',1);b.tri([-.185,-.15,0],[-.275,-.085,.05*z],[-.205,-.105,0],'#4b93c4',z>0?1.1:.84);}
  for(const x of [-.034,.034])b.tri([.06,-.112,0],[.06+x,-.035,0],[.06+x*1.9,-.066,0],'#dbeef7',1.05);},
 firefly(b){for(const y of [-.07,-.32]){b.box(0,y,0,.15,.022,.15,'#7d5738');}for(const x of [-.064,.064])for(const z of [-.064,.064])b.box(x,-.195,z,.013,.24,.013,'#7d5738');b.box(0,-.035,0,.06,.05,.06,'#6d4a30');}
};
const lights={
 railsky(b){for(const z of [-.088,.088])for(let j=0;j<4;j++)b.box(-.135+j*.09,-.195,z,.058,.075,.008,'#ffbe57');},
 firefly(b){b.box(0,-.195,0,.104,.21,.104,'#ffc04e');},
 fair(b){for(let i=0;i<12;i++){const a=i*tau/12;b.box(.135*Math.cos(a),-.2+.135*Math.sin(a),.012,.014,.014,.014,'#ffd98a');}}
};
export function createKeepsakes(scene,{camera}={}){
 const stage=new T.Group();stage.name='keepsakes';stage.visible=false;stage.userData.plateLate=true;scene.add(stage);
 // a soft shade on the blossoms just behind each ornament, so that it sits on the tree instead of floating over it
 const cv=document.createElement('canvas');cv.width=cv.height=64;{const c=cv.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(40,18,34,.62)');g.addColorStop(.45,'rgba(40,18,34,.34)');g.addColorStop(1,'rgba(40,18,34,0)');c.fillStyle=g;c.fillRect(0,0,64,64);}
 const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,toneMapped:false}),keepsakeKinds.length);
 shade.frustumCulled=false;shade.count=0;shade.renderOrder=3;stage.add(shade);const spot=new T.Object3D(),back=new T.Vector3();
 const shadow=(x,y,z,size)=>{if(!(size>.02))return;back.set(0,0,-.20).applyQuaternion(facing);spot.position.set(x+back.x+.05,y+back.y-.02,z+back.z);spot.quaternion.copy(facing);spot.scale.setScalar(size);spot.updateMatrix();shade.setMatrixAt(shade.count++,spot.matrix);};
 const cord=batch(stage,keepsakeKinds.length,b=>{b.box(0,-.5,0,.016,1,.016,'#b5563f');}),knot=batch(stage,keepsakeKinds.length,b=>{b.box(0,-.01,0,.05,.04,.05,'#c9432f');b.tri([0,0,.03],[-.07,-.05,.03],[-.035,-.085,.03],'#c9432f',.95);b.tri([0,0,.03],[.035,-.085,.03],[.07,-.05,.03],'#c9432f',.85);});
 const motes=sparks(stage,90),made=new Map(),since=new Map();let clock=null;
 const get=k=>{if(!made.has(k))made.set(k,{body:batch(stage,1,shapes[k]),...(lights[k]?{lamp:batch(stage,1,lights[k],{glow:true})}:{})});return made.get(k);};
 function frame(s){
  const list=kept(s);
  // the town went back (undo, another save): forget what it has not seen yet
  if(clock!=null&&s.time<clock-1)since.clear();const first=clock==null||s.time<clock-1;clock=s.time;
  cord.count=knot.count=motes.count=shade.count=0;for(const o of made.values()){o.body.count=0;if(o.lamp)o.lamp.count=0;}
  if(!list.length){stage.visible=false;return;}
  stage.visible=true;if(camera)camera.getWorldQuaternion(facing);
  const pieces=seaPieces(s),night=1-(s.dayWeights?.day||0)-.5*(s.dayWeights?.dawn||0),wind=.6+.9*(s.windSpeed||0);
  for(const k of list){
   const visit=pieces.find(p=>p.sea?.variant===k),times=visit&&crossingTimes(visit),b=branch(k);
   // its visitor is still about: the ornament sets out as they turn for home
   const due=times?(visit.close!=null?Math.min(times.home-1.6,visit.close):times.home-1.6):0;
   const had=since.has(k);
   if(!had){if(times&&s.time<due)continue;if(!times&&s.inputSession?.accent?.sea?.variant===k&&s.time<s.inputSession.accent.start+3)continue;since.set(k,first&&!times?-1e3:s.time);}
   const age=s.time-since.get(k),fly=clamp(age/2.6),q=ease(fly),settle=Math.exp(-Math.max(0,age-2.6)*.55);
   // carried in a long arc from the drawer's doorway to its own branch
   const swing=(.055*Math.sin(1.15*s.time*wind**.5+b.phase)+.03*Math.sin(2.3*s.time+b.phase*2))*wind*1.6+(age>2.6?.55*settle*Math.sin((age-2.6)*4.1):0);
   const hx=b.x+b.drop*Math.sin(swing),hy=b.y-b.drop*Math.cos(swing),hz=b.z+.4*b.drop*swing;
   const x=mix(15.8,hx,q),y=mix(2.0,hy,q)+2.6*Math.sin(Math.PI*q)*(1-q*.35),z=mix(-1.3,hz,q)+1.1*Math.sin(Math.PI*q);
   const size=(1.34+.8*Math.sin(Math.PI*Math.min(1,fly)))*span(0,.12,fly||(age>2.6?1:0)),turn=.21+.30*Math.sin(.31*s.time+b.phase)+(1-q)*5;
   const o=get(k);put(o.body,x,y,z,size,-.42,turn,swing,'#ffffff',.86);shadow(x,y-.2*size,z,size*.62*q);if(o.lamp)put(o.lamp,x,y,z,size,-.42,turn,swing,'#ffffff',.50+.30*night);
   if(k==='firefly')spark(motes,x,y-.2*size,z,1.15,'#ffc04e',.34*night*(.8+.2*Math.sin(2.1*s.time)));
   if(q<1){
    // a warm breath of light carries it, and leaves a short trail along the way it came
    const carry=span(0,.10,fly)*(1-span(.90,1,fly));spark(motes,x,y-.2*size,z,2.5,'#ffbe62',.42*carry);spark(motes,x,y-.2*size,z,1.1,'#ffe2a6',.40*carry);
    for(let j=1;j<22;j++){const f=fly-.013*j;if(f<=0)break;const e=ease(f),w=1-j/22;spark(motes,mix(15.8,hx,e)+.14*(R(j*3)-.5),mix(2.0,hy,e)+2.6*Math.sin(Math.PI*e)*(1-e*.35)-.2*size-.5*(1-w)*R(j*7),mix(-1.3,hz,e)+1.1*Math.sin(Math.PI*e),.20+.30*w*R(j*5+1),'#ffd98a',.95*w*carry);}
   }
   else{
    const n=cord.count;put(cord,b.x,b.y,b.z,1,0,0,swing);if(cord.count>n){const m=new T.Matrix4();cord.getMatrixAt(n,m);m.multiply(new T.Matrix4().makeScale(1,b.drop,1));cord.setMatrixAt(n,m);}
    put(knot,b.x,b.y,b.z,1,0,.21+(b.x-TREE.x)*.5,0);
    const pop=age-2.6;if(pop<1.5)for(let j=0;j<12;j++){const a=j*tau/12+R(j)*2,r=.65*ease(pop/1.1)*(.6+.6*R(j*3));spark(motes,x+r*Math.cos(a),y-.15+r*Math.sin(a)-.28*pop*pop,z+.1,.26,'#ffd98a',.85*(1-ease(pop/1.5)));}
   }
  }
  for(const o of [cord,knot,motes,shade])done(o);for(const o of made.values()){done(o.body);if(o.lamp)done(o.lamp);}
 }
 return {frame,stage,has:()=>[...since.keys()],at:k=>{const b=branch(k);return [b.x,b.y-b.drop,b.z];}};
}
