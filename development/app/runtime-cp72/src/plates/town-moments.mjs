import * as T from 'three';
import {ease,card,tau} from './paper-props.mjs';
import {momentLevel} from '../season-moments.mjs';
import {FIREWORK_BURSTS} from '../firework-score.mjs';

const frac=x=>x-Math.floor(x);
const rnd=i=>frac(43758.545*Math.sin(i*17.631+165.8));
const curve=x=>Math.max(0,Math.sin(Math.PI*Math.max(0,Math.min(1,x))));
const noop=()=>{};
const pos=new T.Object3D();
function paint(o,i,x,y,z,size,rx,ry,rz,sy=1,sx=1){
 pos.position.set(x,y,z);pos.rotation.set(rx,ry,rz);
 pos.scale.set(size*sx,size*sy,size);pos.updateMatrix();o.setMatrixAt(i,pos.matrix);
 if(i===o.count-1)o.instanceMatrix.needsUpdate=true;
}
function batch(group,n,draw,opts={}){
 const b=card();draw(b);const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,...opts});
 const o=new T.InstancedMesh(b.geometry(),mat,n);o.instanceMatrix.setUsage(T.DynamicDrawUsage);
 o.frustumCulled=false;o.castShadow=false;o.userData.runtime_effect_id='effect.'+group.name;group.add(o);return o;
}
const tint=(mesh,i,c)=>mesh.setColorAt(i,new T.Color(c));
const soft={transparent:true,depthWrite:false,opacity:.75};

function rainbow(g){
 const swatches=['#f07558','#faab57','#ffe09a','#7edfb8','#85b9ec','#aa98e9'];
 // Six bevelled strips are revealed along the bridge, from the pond to the willow.
 const b=card(),n=72;
 const point=(u,j)=>{
  const a=Math.PI*(.97-.94*u),r=1-j*.028;
  return [8.18+3.72*r*Math.cos(a),.445+4.27*r*Math.sin(a),-.96+.83*u-.03*j];
 };
 for(let i=0;i<n;i++)for(const [j,c]of swatches.entries()){
  b.quad(point(i/n,j),point((i+1)/n,j),point((i+1)/n,j+.94),point(i/n,j+.94),c,.89+.09*Math.sin(i*.48));
 }
 const band=new T.Mesh(b.geometry(),new T.MeshBasicMaterial({...soft,vertexColors:true,side:T.DoubleSide,toneMapped:false}));
 band.userData.runtime_effect_id='effect.pond_rainbow';g.add(band);
 const drops=batch(g,27,b=>{b.leaf(0,0,0,1.57,.135,.047,'#fffad0');b.leaf(0,0,0,-1.57,.13,.046,'#c0efed');},soft);
 return (a,w)=>{
  const begin=ease((a-8.42)/2.62),end=ease((a-1.25)/3.4);
  band.geometry.setDrawRange(Math.floor(n*begin)*36,Math.max(0,Math.floor(n*end)-Math.floor(n*begin))*36);
  band.material.opacity=.59*w*ease((a-1.19)/.56)*(1-ease((a-9)/2.1));
  for(let i=0;i<drops.count;i++){
   const u=frac(i*.611+a*.126),[x,y,z]=point(u,3);
   const k=w*ease((end-u)*10)*ease((u-begin)*11)*(.56+.46*Math.cos(4.21*a+3*i));
   paint(drops,i,x,y+.36*Math.sin(4*a+i),z+.18,.84*Math.max(0,k),0,0,i+a*.4);
  }
 };
}
function ribbons(g){
 const o=batch(g,114,b=>{
  b.quad([-.038,0,0],[.038,0,0],[.039,.187,.016],[-.039,.181,.016],'#fffdfb');
  b.tri([.039,.187,.016],[-.039,.181,.016],[.008,.26,-.013],'#edccb6');
 });
 const colors=['#f3aa41','#ffe8a0','#db4835','#7edfc9','#eb738b','#fff4d9'];
 for(let i=0;i<o.count;i++)tint(o,i,colors[i%colors.length]);
 return (a,w,s)=>{
  const t=s.time-(s.festivalStarted??s.inputSession.activeAt);
  for(let i=0;i<o.count;i++){
   const sign=i%2?-1:1,start=i%4<2?0:2;
   let u=(t-(FIREWORK_BURSTS[start]??.5)-.3*rnd(i))/4.34;
   if(u>1.2)u=(t-(FIREWORK_BURSTS[start+4]??8.5)-.3*rnd(i))/4.34;
   const k=curve(u)*w;
   if(!k){paint(o,i,0,0,0,0,0,0,0);continue;}
   const x=sign*(4.8-(1.18+rnd(3*i)*6)*ease(u))+.26*Math.sin(t*5+i);
   const y=.66+(1-u)*(1.22+(7+7.4*rnd(i))*u);
   paint(o,i,x,y,-3+rnd(i*5)*4.75+.73*Math.cos(3*u+i),Math.min(1,4*k)*(1.06+.74*rnd(i+1)),t*3+i,i+t*2,t*4+i);
  }
 };
}
function maple(g){
 const o=batch(g,103,b=>{
  for(const i of [-2,-1,0,1,2])b.leaf(0,0,0,Math.PI/2+i*.686,.26-.049*Math.abs(i),.061,'#fff5ee');
  b.line(0,-.12,0,.01,0,.019,'#97521d');
 });
 for(let i=0;i<o.count;i++)tint(o,i,['#c64125','#ff9528','#ffbc44','#bf4024','#e44721'][i%5]);
 return (t,w)=>{
  for(let i=0;i<o.count;i++){
   const u=(t-i*.106)/5.47,a=i*17+t*2.34;
   const k=w*ease(u*5)*(1-ease((u-.85)/.37)),f=Math.min(1,Math.max(0,u));
   const x=-9+12*rnd(i)+f*7.2+1.36*Math.cos(a*.54),z=-5+8.5*rnd(1+i*3)+1.69*Math.sin(f*6.2+i);
   paint(o,i,x,.75+(1-f)*(5.1+1.5*rnd(i+1))+.26*Math.sin(a)*curve(f),z,k*(1.06+1.18*rnd(2*i)),-.60+2.17*f+.79*Math.sin(a)*curve(f),.79*Math.cos(a*.63),.79*a);
  }
 };
}
function steam(g){
 // Vary the phase of the three streams. Keep the counter visible through them.
 const o=batch(g,38,b=>{b.disk(0,0,0,.22,'#fff5db',12,.16);},{...soft,opacity:.23});
 return (a,w)=>{
  for(let i=0;i<o.count;i++){
   const strand=i%3,f=frac(i*.244+.41*a+.14*strand),d=(strand-1)*1.86;
   const x=-.4+d*.8-.69*f+.18*Math.sin(f*6+a*1.9+strand);
   const z=-3.98-d*.60+.23*f;
   paint(o,i,x,1.28+f*(1.93+.31*Math.sin(.94*a+i)),z,
    w*ease((a-1-.53*strand)/1.3)*curve(f)**.66*(.84+.86*f),-.74,0,Math.sin(a*1.74+f*8));
  }
 };
}
function meteors(g){
 const tails=batch(g,126,b=>{
  b.disk(0,0,0,.073,'#fee5a1',8,.076);
  for(let i=0;i<4;i++)b.leaf(0,0,.02,i*Math.PI/2,i%2?.192:.146,.028,'#fff7db');
 },soft);
 return (t,w)=>{
  for(let i=0;i<tails.count;i++){
   const j=Math.floor(i/18),k=i%18,u=(t-.58-j*1.63-k*.059)/2.19;
   const x=11-20*u+1.08*Math.cos(j),z=-2.56+1.31*Math.cos(j);
   const y=8.96-3.35*u+1.21*Math.sin(Math.PI*u)-1.06*rnd(1+j);
   paint(tails,i,x,y,z,Math.min(1,curve(u)*2)*w*(k===0?2.35:1.1-k/18),-.74,0,k===0?t+j:.21,k===0?1:.39,k===0?1:5.6);
  }
 };
}
function motes(g){
 const mail=g.name==='letter';
 const lights=batch(g,mail?25:45,b=>{
  b.disk(0,0,0,.062,'#ffbc48',7);b.disk(0,0,.012,.046,'#fffaad',7);
 },{...soft,blending:T.AdditiveBlending,opacity:.93});
 return (t,w)=>{
  const level=w*ease((t-(mail?3.6:.72))/1.62);
  for(let i=0;i<lights.count;i++){
   const a=i*1.464+t*(.59+.29*rnd(i)),q=frac(t*.23+i*.141),k=.32+.82*Math.pow(.5+.5*Math.sin(i*4+t*2.73),2);
   let x=8.47+2.68*Math.sin(a)+.5*Math.cos(i),z=1+1.5*Math.cos(a+i)+.54*Math.sin(t*.86+i),y=1.15+.38*Math.cos(1.24*a)+1.1*rnd(i+7);
   if(mail){
    x=-.2+(1.2+q*2.17)*Math.cos(a)-q*q*3.1;
    z=.67+(1.38+q*1.38)*Math.sin(a);y=1.37+2.96*q+.13*Math.cos(i);
   }
   paint(lights,i,x,y,z,level*k*(mail?2.12*curve(q):2.35),-.74,0,0);
  }
 };
}
function windBells(g){
 // The ends are the crowns of the two existing lantern posts. A brass
 // extension rises from each cap and pays out a linen line over the bridge.
 const start=new T.Vector3(4.86,2.26,-2.25),end=new T.Vector3(9.94,2.26,-.33);
 const posts=batch(g,2,b=>{b.box(0,.65,0,.055,1.30,.055,'#6a4627');b.disk(0,1.34,0,.085,'#da9b56');});
 const cord=batch(g,26,b=>b.box(0,0,0,1,.023,.023,'#825633'));
 const glasses=batch(g,6,b=>{
  b.line(0,.03,0,-.20,.01,.017,'#7c5333');
  for(let i=0;i<10;i++){
   const a=i*tau/10,v=(i+1)*tau/10;
   const edge=(u,y,r)=>[r*Math.sin(u),y,r*Math.cos(u)];
   b.tri([0,-.19,0],edge(a,-.286,.141),edge(v,-.286,.141),'#f9f6db',.95+.11*Math.sin(a));
   b.quad(edge(a,-.286,.141),edge(v,-.286,.141),edge(v,-.441,.19),edge(a,-.441,.19),'#8bc4bd',.88+.25*Math.sin(a));
   b.quad(edge(a,-.441,.19),edge(v,-.441,.19),edge(v,-.466,.20),edge(a,-.466,.20),'#fff4cd');
  }
  b.line(0,-.44,0,-.62,.012,.015,'#8d523b');b.disk(0,-.48,.04,.059,'#efb156',9);
 },{...soft,opacity:.87});
 const slips=batch(g,6,b=>{
  b.quad([-.097,0,0],[.097,0,0],[.111,-.52,.025],[-.103,-.50,.025],'#fffaff');
  b.line(-.088,-.423,.094,-.43,.04,.036,'#fffefa',.6);
 });
 ['#d64535','#ffcd7e','#466dab','#e46042','#6cb6ab','#f3dfbf'].forEach((c,i)=>tint(slips,i,c));
 const shine=batch(g,25,b=>b.rim(0,0,0,.15,.062,.015,'#c0ede6',14),{...soft,opacity:.61});
 const step=new T.Vector3(),a0=new T.Vector3(),a1=new T.Vector3(),rot=new T.Quaternion(),axis=new T.Vector3(1,0,0);
 return (t,w)=>{
  const u=ease((t-.18)/1.52)*w;
  const path=(point,x)=>{point.copy(start).lerp(end,x);point.y+=u*(1.34-.40*Math.sin(Math.PI*x));return point;};
  for(const [i,v]of [start,end].entries())paint(posts,i,v.x,v.y,v.z,1,0,0,0,u);
  for(let i=0;i<cord.count;i++){
   path(a0,i/cord.count);path(a1,(i+1)/cord.count);
   step.subVectors(a1,a0);const width=step.length();
   rot.setFromUnitVectors(axis,step.normalize());
   pos.position.lerpVectors(a0,a1,.5);pos.scale.set(width+.008,u,u);pos.quaternion.copy(rot);pos.updateMatrix();
   cord.setMatrixAt(i,pos.matrix);
  }
  cord.instanceMatrix.needsUpdate=true;
  const puff=t=>Math.exp(-Math.pow((t-1.82)/.62,2))+Math.exp(-Math.pow((t-7.46)/.60,2));
  for(let i=0;i<6;i++){
   const x=(i+.52)/6,k=ease((t-.51-i*.117)/.48)*w;
   path(a0,x);
   const lean=.135+.213*Math.sin(3.45*t-x*3.6)+puff(t-.3*x)*.32;
   paint(glasses,i,a0.x,a0.y,a0.z,k,0,0,lean*.62);
   paint(slips,i,a0.x+.62*Math.sin(lean*.62)*k,a0.y-.62*Math.cos(lean*.62)*k,a0.z,k,-.52,.35*Math.sin(t*4+i),lean+.19*Math.sin(t*4-x*3));
  }
  for(let i=0;i<shine.count;i++){
   const x=frac(i*.724+t*.24);
   paint(shine,i,5.86+x*4.18,.667,.30+2.22*rnd(i),curve(x)*.95*w,-Math.PI/2,0,.089*i);
  }
 };
}
function feeding(g){
 const circles=batch(g,6,b=>b.rim(0,0,0,1,.86,.033,'#ffe6a6',28),{...soft,opacity:.77});
 const splash=batch(g,16,b=>b.leaf(0,0,0,1.47,.086,.034,'#fff6cc'),soft);
 return (age,w,s)=>{
  const feeding=s.pondFeeding;
  const t=s.time-(feeding?.started??Infinity);
  if(!(t>=0)||s.time>=feeding.until){circles.visible=splash.visible=false;return;}
  circles.visible=splash.visible=true;
  const [x,y]=feeding.target,k=w*ease(t/.24)*ease((feeding.until-s.time)/.74);
  for(let i=0;i<6;i++){
   const a=i*2.4,u=frac(t*.71+i/6);
   paint(circles,i,x+.24*Math.cos(a),.65,-y+.17*Math.sin(a),k*(.04+u*.57),-Math.PI/2,0,a,1,1);
  }
  for(let i=0;i<16;i++){
   const a=i*2.4,u=frac(t*.93+i*.354),r=.16+.25*u;
   paint(splash,i,x+Math.cos(a)*r,.66+.24*curve(u),-y+Math.sin(a)*r,k*curve(u),.22,.1,a);
  }
 };
}
// The wake follows the moving body. New rings open at the beak on a
// dip, with the tail leaving a smaller trail when the duck glides home.
function paddling(g){
 const rings=batch(g,6,b=>b.rim(0,0,0,1,.83,.038,'#fff0bc',24),{...soft,opacity:.62});
 const drops=batch(g,12,b=>b.leaf(0,0,0,1.24,.070,.030,'#e5f2ff'),soft);
 return (age,w,s)=>{
  for(let i=0;i<2;i++){
   const m=s.movers?.['animal.duck_'+i],p=m?.p||[0,0],u=m?.bridgePass?.u||0;
   const t=age-(i?0:.67),taste=ease((u-.72)/.26),a=m?.yaw||0;
   const k=w*ease(t/.48)*ease((8.5-t)/.85);
   const bx=p[0]-.23*Math.cos(a),bz=-p[1]+.23*Math.sin(a);
   for(let j=0;j<3;j++){
    const v=frac(t*.75+j/3),off=.28*(1+v)*(1-taste);
    paint(rings,i*3+j,p[0]+off*Math.cos(a),.65,-p[1]-off*Math.sin(a),k*(.09+.47*v),-Math.PI/2,0,a);
   }
   for(let j=0;j<6;j++){
    const d=1.047*j+.36*t,v=frac(t*1.8+j*.27),r=.07+v*.24;
    paint(drops,i*6+j,bx+r*Math.cos(d),.67+.22*curve(v),bz+r*Math.sin(d),taste*k*curve(v),.27,.18,d);
   }
  }
 };
}
function passingShower(g){
 const drops=batch(g,86,b=>b.line(-.021,-.109,.021,.109,0,.0135,'#c1eafa'),{...soft,opacity:.78});
 const rings=batch(g,18,b=>b.rim(0,0,0,1,.75,.074,'#c9e6f6',14),{...soft,opacity:.57});
 return (age,w,s)=>{
  const world=s.craftWorld,pair=world?.pair;
  const visible=world?.eventId===s.inputSession?.sceneId&&pair?.lane&&s.weather!=='rain';
  const giver=visible&&world.jobs.find(j=>j.recipe==='umbrella_lender');
  const k=giver?w*ease((age-.35)/1.04)*(1-ease((pair.rainEnd!=null?s.time-pair.rainEnd:0)/1.36)):0;
  drops.visible=rings.visible=k>.001;
  if(!drops.visible)return;
  const [x,y,z]=pair.lane,cover=world.props.find(p=>p.id===giver.prop)?.open;
  const walkers=pair.ids.map(id=>s.actors.find(a=>a.id===id)).filter(Boolean);
  for(let i=0;i<86;i++){
   const t=age*(1.04+.27*rnd(i+8))+rnd(i+43);
   const u=frac(t),f=Math.min(1,u/.74),a=rnd(i+19+Math.floor(t)*17)*tau,r=Math.sqrt(rnd(i+31));
   const dx=r*Math.sin(a)*2.56,dy=r*Math.cos(a)*2.19;
   const px=x+dx-.5*f+.35,pz=-y+dy;
   const m=walkers.some(b=>Math.abs(b.p[0]-px)<.58&&Math.abs(b.p[1]+pz)<.58);
   const h=m?(cover?1.54:1.22):.045;
   const amount=k*ease(f/.12)*ease((1-f)/.19)*(.74+.49*rnd(i));
   paint(drops,i,px,z+h+(3.82-h)*(1-f),pz,amount,0,0,.045);
   if(i<18)paint(rings,i,px,z+.019,pz,m?0:k*ease((u-.72)/.26)*.18*ease((1-u)/.085),-Math.PI/2,0,0);
  }
 };
}
const makers={drizzle:passingShower,duckCall:paddling,ripples:feeding,coolAir:windBells,rainbow,celebration:ribbons,maple,supper:steam,comets:meteors,stillWater:motes,letter:motes};
export function createMoments(scene){
 const cache=new Map();
 let last=null;
 function frame(s){
  const q=s.inputSession,level=momentLevel(q,s.time),key=q?.moment;
  if(!level||!Object.hasOwn(makers,key)){
   if(last)last.root.visible=false;
   last=null;return;
  }
  if(!cache.has(key)){
   const root=new T.Group();root.name=key;root.visible=false;
   const draw=makers[key](root)||noop;cache.set(key,{root,draw});scene.add(root);
  }
  const next=cache.get(key);
  if(last&&last!==next)last.root.visible=false;
  next.root.visible=true;last=next;next.draw(s.time-q.activeAt,level,s);
 }
 return {frame,active:()=>last?.root.name||null};
}
