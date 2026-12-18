// Folding scenery on the existing walnut rails. All coordinates below are
// relative to the hinge. Motion is a function of the saved performance time.
import * as T from 'three';
import {scenesA} from './extra-repertoire.mjs';
import {scenesB} from './drama-scenes.mjs';
import {WING as W} from '../far-sea.mjs';
import {joint,paperKit,tau,clamp,ease} from './paper-props.mjs';

const golden='#ebb658',ivory='#ffe8b3',ink='#20304c',wood='#703c30',red='#c73422',pine='#18535a',ice='#b1d7dc';
const frac=x=>x-Math.floor(x);
function screenPrint(kind,track,raining=false){
 if(!globalThis.document?.createElement)return null;
 const c=document.createElement('canvas');if(!c.getContext)return null;
 c.width=1024;c.height=576;const g=c.getContext('2d');if(!g)return null;
 const [a,b,f]=raining?['#25365a','#7199a3','#244260']:({
 fair:['#131e46','#a4444c','#68394c'],firefly:['#132b49','#32767a','#14365b'],
 balloon:['#36789a','#ffa455','#447781'],mill:['#517799','#efa569','#4c6a64'],
 reef:['#327fa4','#0b2843','#2b7986'],band:['#491531','#af422d','#752245'],
 railsky:['#0e1b51','#81508b','#3a3162'],garden:['#467e8a','#f7c886','#49786a'],
 winter:['#563866','#e98768','#41476e'],planet:['#081340','#154d6a','#082440']})[kind];
 const sky=g.createLinearGradient(0,0,0,580);sky.addColorStop(0,a);sky.addColorStop(.85,b);
 g.fillStyle=sky;g.fillRect(0,0,1024,576);
 // Stationary print on the three panels. The foreground is freestanding.
 const night=['railsky','planet','fair','firefly','band'].includes(kind);
 for(let i=0;i<190;i++){
  const x=frac(i*.6181)*1024,y=frac(i*.3812+i*i*.00091)*498;
  if(raining||!night&&i>35)break;
  const r=i%9===0?4:1.6;
  g.fillStyle=i%2?'#fff2ca':'#f1c48a';g.globalAlpha=i%3?.8:.5;
  g.fillRect(x-r,y-1,2*r,2);g.fillRect(x-1,y-r*1.4,2,r*2.8);
 }
 g.globalAlpha=1;
 if(kind==='reef'){
  for(let j=0;j<9;j++){
   const x=j*121;g.fillStyle='rgba(132,234,212,.16)';
   g.beginPath();g.moveTo(x,0);g.lineTo(x+19,0);g.lineTo(x-107,576);g.lineTo(x-227,576);g.fill();
  }
  g.strokeStyle='#a7ece2';g.lineWidth=2;
  for(let j=0;j<39;j++){g.globalAlpha=.40+.22*Math.sin(j*8);g.beginPath();g.arc(56+911*frac(j*.733),462*frac(j*.412),4+8*frac(j*.316),0,tau);g.stroke();}
 }else if(kind==='band'){
  for(let i=0;i<26;i++){
   const x=41*i;g.fillStyle=i%2?'rgba(70,12,34,.3)':'rgba(252,139,67,.18)';g.fillRect(x,0,23,576);
   g.fillStyle='#ffdb89';g.beginPath();g.arc(x+12,17+72*Math.abs(Math.sin(i*.36)),6,0,tau);g.fill();
  }
  for(let j=0;j<3;j++){
   g.fillStyle='#631a37';g.strokeStyle='#f5b74d';g.lineWidth=6;
   g.beginPath();g.arc(170+j*341,-32,164,0,Math.PI);g.stroke();g.fill();
  }
 }else if(kind==='planet'){
  g.strokeStyle='#e1bd70';g.lineWidth=1.6;
  for(const r of [125,149,171,256,263,276]){
   g.beginPath();g.arc(512,310,r,0,tau);g.stroke();
  }
  for(let j=0;j<96;j++){
   const a=tau*j/96;g.beginPath();g.moveTo(512+260*Math.cos(a),310+260*Math.sin(a));
   g.lineTo(512+(j%4?270:282)*Math.cos(a),310+(j%4?270:282)*Math.sin(a));g.stroke();
  }
 }else{
  g.fillStyle=kind==='winter'?'#ffcd77':'#ffefbc';
  if(raining){
   // A second print inside the same folding frame. Overlapping washi
   // edges leave a thread of warm light between the hill and the clouds.
   for(let j=0;j<3;j++){
    g.fillStyle=['#2c4264','#385877','#56758b'][j];
    g.beginPath();g.moveTo(0,170-j*39);
    for(let i=0;i<=32;i++)g.lineTo(i*32,149-j*37+23*Math.cos(.27*i+j*1.78)+7*Math.sin(i*.98));
    g.lineTo(1024,0);g.lineTo(0,0);g.closePath();g.fill();
   }
   g.strokeStyle='#d9b885';g.lineWidth=4;g.globalAlpha=.82;
   g.beginPath();g.moveTo(156,212);g.lineTo(496,212);g.lineTo(638,216);g.stroke();g.globalAlpha=1;
  }else{
   g.beginPath();g.arc(kind==='railsky'?604:kind==='fair'?617:435,132,kind==='winter'?83:kind==='fair'?37:58,0,tau);g.fill();
  }
  for(let k=0;k<3;k++){
   g.fillStyle=[f,'#273e58','#1d3746'][k];g.globalAlpha=.68;
   g.beginPath();g.moveTo(0,576);
   for(let x=0;x<=1040;x+=32)g.lineTo(x,296+k*78+54*Math.cos(.015*x+k*4.5)+22*Math.sin(.029*x+k));
   g.lineTo(1024,576);g.fill();
  }
  g.strokeStyle=raining?'#aecbd4':'#ffe5ad';g.lineCap='round';g.globalAlpha=raining?.29:.56;
  for(let i=0;i<9;i++){g.lineWidth=4+2*(i%3);g.beginPath();const x=14+i*111,y=90+(i*71)%203;g.moveTo(x,y);g.lineTo(x+76+i%4*39,y);g.stroke();}
 }
 g.globalAlpha=.09;for(let i=0;i<4000;i++){
  g.fillStyle=i%2?'#fff9da':'#141527';g.fillRect(frac(i*.618)*1024,frac(i*i*.713)*576,2+i%5,1);
 }
 const tex=track(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;return tex;
}
function mountain(b,x,h,z,r,c,snow=false){
 const a=[x-r,0,z],p=[x-.1,h,z],d=[x+r,0,z],m=[x+.12,0,z+.08];
 b.tri(a,p,m,c,1.22);b.tri(p,d,m,c,.71);
 if(snow){
  b.tri([x-r*.39-.06,h*.61,z+.05],p,[x+.02,h*.63,z+.09],'#f6e6cf');
  b.tri([x+.02,h*.63,z+.09],p,[x+r*.35-.07,h*.65,z+.04],ice);
  b.tri([x-.34,h*.68,z+.07],[x+.06,h*.67,z+.13],[x-.38,h*.54,z+.1],ivory);
 }
}
function fir(b,x,z,h,c,snow=false){
 b.box(x,.17*h,z,.075,h*.34,.075,wood);
 for(let k=0;k<3;k++){
  const r=h*(.28-.05*k),y=h*(.13+k*.22),p=[x,y+h*.46,z+.025*k],m=[x,y,z+.095+.015*k];
  b.tri([x-r,y,z],p,m,c,1.12);b.tri([x+r,y,z],p,m,c,.6);
  if(snow)b.tri([x-r*.68,y+h*.16,z+.08],p,[x+r*.67,y+h*.16,z+.09],'#e5f3ee');
 }
}
function house(b,x,y,z,s,tone,roof){
 b.box(x,y+s*.29,z,.74*s,.58*s,.45*s,tone);
 b.tri([x-.44*s,y+.55*s,z+.23*s],[x,y+1.0*s,z+.22*s],[x+.44*s,y+.55*s,z+.23*s],roof);
 b.line(x-.52*s,y+.47*s,x,y+s,z+s*.235,.082*s,ivory);
 b.line(x,y+s,x+.52*s,y+.47*s,z+.235*s,.082*s,ivory);
 for(const i of [-1,1])b.box(x+i*.17*s,y+.32*s,z+.24*s,.16*s,.24*s,.035,'#ffc568');
}
// Inlays stay flat on the deck. Only the items above them fold up.
function floorInlay(parent,node,kind){
 const garden=kind==='garden',dark=kind==='planet';
 const c=({firefly:'#113359',balloon:'#527653',fair:'#512f44',band:'#462137',reef:'#0b3852',mill:'#207393'})[kind]||(garden?'#396553':dark?'#102746':kind==='winter'?'#738eab':'#194563');
 node(parent,b=>{
  const rim=(x,y,z,w,d,color)=>b.box(x,y,z,w,.024,d,color);
  const base=[[-1.72,.26],[1.72,.26],[3.60,2.35],[3.60,5.28],[-3.96,5.28],[-3.96,2.67]];
  for(let i=0;i<base.length;i++){
   const [x,z]=base[i],[u,v]=base[(i+1)%base.length];
   b.tri([0,.05,3.4],[x,.05,z],[u,.05,v],c,[.67,.79,.98,.87,.94,.75][i]);
  }
  for(const z of [5.08,5.21])rim(-.17,.063,z,7.70,.031,golden);
  for(let i=0;i<27;i++)rim(-3.80+i*.282,.064,5.15,.063,.039,ivory);
  if(dark){
   for(let j=0;j<3;j++)for(let i=0;i<64;i++){
    const a=tau*i/64,r=2.34+.36*j;
    rim(Math.cos(a)*r,.068,2.64+Math.sin(a)*r*.64,.033,.038,golden);
   }
  }
  if(garden)for(let j=0;j<7;j++){
   const u=.38+j*.62,v=u+.64;
   b.quad([-1.3,.064,u],[1.23,.064,u],[1.27,.064,v],[-1.36,.064,v],j%2?'#50784d':'#4e754b');
  }
 });
}
function express({root,node,stamp}){
 node(root,b=>{
  for(const [x,h,z,r,c] of [[-.75,3.48,.64,1.28,'#54467c'],[1.24,3.28,1.34,1.46,'#364772'],[-1.73,2.25,1.81,1.12,'#266172']])mountain(b,x,h,z,r,c,true);
  for(let i=0;i<8;i++)fir(b,-2.98+i*.82,2.35,.97+.50*(i%3),pine);
  for(let i=-2;i<3;i++){
   const x=i*1.45;
   for(let s=0;s<16;s++){
    const a=tau*s/32,q=tau*(s+1)/32;
    const u=x+.66*Math.cos(a),v=x+.66*Math.cos(q),y=.75+.64*Math.sin(a),w=.75+.64*Math.sin(q);
    b.quad([u,y,3.41],[u,1.64,3.41],[v,1.64,3.41],[v,w,3.41],i%2?'#b36445':'#955036');
    b.line(u,y,v,w,3.45,.066,golden);
   }
   for(const j of [-1,1])b.box(x+j*.69,.42,3.34,.13,.84,.17,'#af6746');
  }
  b.box(0,1.67,3.19,7.52,.15,.65,ink);b.box(0,1.72,3.53,7.58,.044,.044,ivory);
  for(let i=0;i<14;i++)b.box(-3.51+i*.54,1.86,3.58,.027,.35,.03,golden);
  b.line(-3.58,1.98,3.59,1.98,3.59,.035,golden);
  for(let i=0;i<14;i++)fir(b,-3.63+i*.531,4.81,.48+.87*(.53+.46*Math.cos(i*.49)),i%2?'#438687':'#225d63');
  for(const x of [-3.25,-1.72,.03,1.67,3.2]){
   b.box(x,2.06,3.63,.041,.73,.05,wood);b.disk(x,2.39,3.64,.10,ivory);
   b.box(x,2.5,3.65,.24,.05,.09,golden);
  }
 });
 const cars=node(root,b=>{
  for(let i=0;i<3;i++){
   const x=1.06-i*1.08;
   b.box(x,.4,0,.99,.52,.52,i===0?ink:red);
   b.box(x,.68,0,1.035,.10,.60,'#203148');
   b.box(x,.19,.277,1.02,.04,.05,golden);
   for(let j=-1;j<=1;j++)b.box(x+.286*j,.465,.28,.208,.214,.052,ivory);
   for(const dx of [-.33,.33]){b.disk(x+dx,.1,.274,.145,ink);b.disk(x+dx,.1,.30,.083,golden);}
  }
  b.box(1.35,.84,0,.15,.43,.16,wood);b.box(1.35,1.014,0,.27,.10,.22,ink);
  b.disk(1.58,.385,.16,.13,'#ffdc82');b.tri([1.6,.4,.14],[2.42,.09,.08],[2.42,.34,.05],golden,.65);
 });
 const smoke=node(root,b=>b.disk(0,0,0,.16,'#eee0cb',9),6);
 const streak=node(root,b=>b.box(0,0,0,.57,.038,.06,'#a9e2d4'),20);
 return t=>{
  const a=.69*t-1.85,dx=2.10*Math.sin(a);
  cars.position.set(dx,1.79+.016*Math.sin(t*14),3.07);
  for(let i=0;i<6;i++){
   const q=frac(t*.59+i/6);
   stamp(smoke,i,1.35+2.1*Math.sin(a-q*.98)-q*.37,2.86+q*1.66,3+.12*i,1.46*Math.sin(Math.PI*q)**.68);
  }
  for(let i=0;i<20;i++)stamp(streak,i,-3.42+6.83*frac(i*.43+t*(.12+.009*(i%4))),.18+.053*Math.sin(t*3+i),3.8+.116*(i%7),.4+.32*Math.sin(t*2+i));
 };
}
function village({root,node,stamp}){
 node(root,b=>{
  mountain(b,.12,3.8,.88,2.46,'#52659c',true);
  mountain(b,-1.6,2.52,1.9,1.52,'#475883',true);
  for(let i=0;i<12;i++)fir(b,-3.25+i*.59,2.61,1.08+.45*Math.cos(i*2.9),pine,true);
  for(let i=0;i<5;i++){const x=-2.72+i*1.33,s=i===2?1.66:1.15;house(b,x,0,3.76,s,wood,i%2?ink:red);}
  b.box(0,.08,4.15,7.22,.16,1.67,'#ccdced');
  for(let i=0;i<15;i++)b.box(-3.11+i*.435,.248,4.77,.05,.24,.06,wood);
  b.box(0,.315,4.77,6.4,.049,.037,wood);
  for(let i=0;i<6;i++)fir(b,-3.3+i*1.27,4.95,1.24+.47*Math.sin(i*5.73),'#387471',true);
  for(const x of [-3.36,3.36]){
   const y=3.72-.27*x;b.box(x,y/2,2.86,.103,y,.12,wood);b.box(x,y-.03,3.02,.49,.16,1.01,'#30334b');
   for(let j=1;j<7;j++)b.line(x-.11,.42*j,x+.11,.42*j,2.96,.057,golden);
  }
  for(let z of [2.64,3.61])b.line(-3.45,4.65,3.45,2.79,z,.045,ink);
 });
 const cabins=[red,'#e88f24'].map(col=>node(root,b=>{
  b.box(0,-.13,0,.048,.29,.055,ink);b.disk(0,0,.05,.084,golden);
  b.box(0,-.61,0,.94,.67,.48,col);b.box(0,-.27,0,.99,.11,.54,ink);
  b.box(0,-.92,0,.83,.07,.50,wood);
  for(const x of [-.207,.207])b.box(x,-.523,.249,.33,.306,.036,ivory);
  b.box(0,-.81,.257,.91,.038,.043,ivory);
 }));
 const snow=node(root,b=>b.disk(0,0,0,.056,'#fff5df',6),66);
 return t=>{
  cabins.forEach((c,i)=>{
   const x=(i?-1:1)*2.91*Math.cos(t*.645+.49);
   c.position.set(x,3.72-.27*x,2.64+i*.97);c.rotation.z=.057*Math.sin(t*2.3+i);
  });
  for(let i=0;i<66;i++){
   const q=frac(t*(.13+.035*Math.sin(i))+i*.63);
   stamp(snow,i,6.94*(frac(i*.38196)-.5)+.21*Math.sin(t+i),.06+4.75*(1-q),3.52+(i%7)*.244,(.94+i%4*.17)*Math.min(1,Math.sin(q*Math.PI)*4));
  }
 };
}
function orchard({root,node,stamp}){
 node(root,b=>{
  for(let i=0;i<4;i++)mountain(b,-1.62+1.09*i,1.72+.66*Math.sin(i),1.76,1.37,i%2?'#4c9379':'#346f67');
  for(const [x,h,z]of [[-2.25,2.54,2.6],[-.16,3.5,2.18],[2.09,2.44,2.72]])b.box(x,h/2,z,.083,h,.087,wood);
  for(let i=0;i<56;i++){
   const x=-3.55+7.1*frac(i*.618),z=3.68+(i%6)*.26;
   b.leaf(x,0,z,1.52+.51*Math.cos(5*i),.56+.46*frac(i*.73),.21,i%3?'#196362':'#6e983f');
  }
 });
 const wheels=[[-2.25,2.54,2.6,.84],[-.16,3.5,2.18,1.13],[2.09,2.44,2.72,.79]].map(([x,y,z,r],i)=>{
  const w=node(root,b=>{
   for(let j=0;j<6;j++){
    const a=tau*j/6,h=a+.62;
    const p=[r*Math.cos(a),r*Math.sin(a),.08],q=[.86*r*Math.cos(h),.86*r*Math.sin(h),0];
    b.tri([0,0,0],p,q,j%2?ivory:[red,'#da573c','#2f9bb5'][i]);
    b.tri([0,0,.01],q,[.54*r*Math.cos(h+.15),.54*r*Math.sin(h+.15),.12],i===2?pine:'#b75b34');
   }
   b.disk(0,0,.13,.14,golden);
  });w.position.set(x,y,z+.10);return w;
 });
 const flowers=Array.from({length:9},(_,i)=>{
  const g=joint(root,-3.32+.82*i,0,3.54+(i%3)*.51),h=.68+.83*frac(i*.416);
  node(g,b=>{b.line(0,0,0,h,0,.056,pine);b.leaf(0,h*.36,i*.003,i%2?.58:2.54,.53,.12,'#82b05c');});
  const petals=node(g,b=>{
   for(let j=0;j<7;j++)b.leaf(0,0,0,j/7*tau,.43,.151,[ivory,'#f6988a','#f05c58','#fed06f'][i%4]);
   b.disk(0,0,.072,.125,'#d89221');
  });petals.position.y=h;return {g,petals};
 });
 const dancers=[0,1].map(i=>{
  const g=joint(root);
  const pair=[-1,1].map(sign=>node(g,b=>{
   b.leaf(0,0,.015,sign<0?2.47:.67,.49,.18,i?ivory:'#ffbe36');
   b.leaf(0,0,.012,sign<0?3.60:-.46,.32,.112,i?'#c83949':'#f66e46');
   b.disk(.24*sign,.19,.06,.052,ink);
  }));
  return {g,pair};
 });
 const pollen=node(root,b=>b.leaf(0,0,0,.75,.19,.055,'#ffddaf'),28);
 return t=>{
  for(const [i,w]of wheels.entries())w.rotation.z=(i===1?1:-1)*(t*(1.65+i*.27)+.6*Math.sin(1.65*t+i));
  flowers.forEach(({g,petals},i)=>{
   const s=ease((t-.18*i)/.65);g.rotation.x=(1-s)*1.42;g.rotation.z=.24*Math.sin(t*2.35-i*.63);
   petals.scale.setScalar(.12+s*(.88+.15*Math.sin(t*1.89-i)));petals.rotation.z=.4*Math.sin(t*2-i);
  });
  for(const [i,b] of dancers.entries()){
   b.g.position.set((i?2.33:-2.68)*Math.sin(t*.83+i),2.62+.72*Math.sin(t*1.84+2*i),3.17+i*.52);
   b.g.rotation.z=.36*Math.cos(t*3+i);
   b.pair[0].rotation.y=.36+.7*Math.sin(t*13+i);b.pair[1].rotation.y=-b.pair[0].rotation.y;
  }
  for(let i=0;i<28;i++){
   const u=frac(t*(.19+.03*Math.cos(i))+i*.33);
   stamp(pollen,i,-3.6+7.1*u,1.55+1.8*frac(i*.781)+.72*Math.sin(i+t*2),3.16+frac(i*.218)*1.73,Math.sin(u*Math.PI)*1.2,i+t*3);
  }
 };
}
function orrery({root,node,stamp}){
 node(root,b=>{
  b.box(0,.17,3.5,4.5,.34,.9,ink);b.box(0,.36,3.5,4.69,.096,1.02,golden);
  b.box(0,1.41,3.24,.18,2.64,.24,'#a66a33');
  for(const x of [-2.75,-1.92,1.92,2.75]){
   const h=Math.abs(x)===2.75?1.41:1.04;b.box(x,h*.5,4.09,.14,h,.14,'#be8d4d');b.disk(x,h+.1,4.1,.19,golden);
  }
 });
 const center=joint(root,0,2.87,2.66);
 node(root,b=>{
  for(let i=0;i<2;i++)b.rim(0,2.87,2.55,2.3+i*.12,2.33+i*.12,.025,golden,60);
  for(let i=0;i<36;i++){
   const u=i*tau/36;b.line(2.33*Math.sin(u),2.87+2.33*Math.cos(u),2.56*Math.sin(u),2.87+2.56*Math.cos(u),2.58,.044,ivory);
  }
 });
 const sun=node(center,b=>{
  for(let i=0;i<18;i++)b.leaf(0,0,.64,i/18*tau,1+(i%2)*.21,.118,golden);
  b.disk(0,0,.69,.79,'#ffd366',24,.79,.20);b.rim(0,0,.835,.61,.61,.037,'#fff3bd');
 });
 const systems=[[1.53,.77,-.30,'#fa7951',.28],[2.25,1.36,.55,'#7bdfd8',.37],[3.12,1.3,-.27,'#ea9261',.49]].map(([a,h,angle,c,r],i)=>{
  const arm=joint(center);arm.rotation.z=angle;
  node(arm,b=>b.rim(0,0,.14+i*.09,a,h,.026,golden,64));
  const p=node(arm,b=>{b.disk(0,0,.02,r,c,18,r,.16);b.disk(-r*.28,r*.36,.19,r*.21,ivory,9);if(i===2)b.rim(0,0,.18,.73,.175,.067,ivory,40);});
  return {arm,p,a,h};
 });
 const clock=node(root,b=>{
  for(let i=0;i<26;i++)b.leaf(0,0,.0,i/26*tau,1.08,.12,'#ba8037');
  b.rim(0,0,.05,.76,.76,.14,golden);b.disk(0,0,.07,.16,ivory);
  for(let k=0;k<6;k++)b.line(0,0,.67*Math.cos(k*tau/6),.67*Math.sin(k*tau/6),.035,.069,golden);
 });clock.position.set(0,.80,4.38);
 const gears=[-1,1].map(i=>{
  const o=clock.clone();o.position.set(i*1.43,.72,4.42);o.scale.setScalar(.52);root.add(o);return o;
 });
 const sparks=node(root,b=>{b.leaf(0,0,0,0,.09,.034,ivory);b.leaf(0,0,0,Math.PI,.09,.034,ivory);b.leaf(0,0,0,Math.PI/2,.15,.038,ivory);b.leaf(0,0,0,-Math.PI/2,.15,.038,ivory);},22);
 return t=>{
  sun.rotation.z=t*.54;clock.rotation.z=-t*.86;for(const g of gears)g.rotation.z=t*1.65;
  systems.forEach(({p,a,h},i)=>{const w=t*(1.40-.33*i)+i*2;p.position.set(a*Math.cos(w),h*Math.sin(w),.51+.6*Math.sin(w));p.rotation.z=.18*Math.sin(2*w);});
  for(let i=0;i<22;i++)stamp(sparks,i,-3.2+6.4*frac(i*.618),1.24+frac(i*.53)*3.35,1.94+i%4*.2,.57+.46*Math.sin(t*2.3+i*2.9),t*.3+i);
 };
}
const plays={...scenesA,...scenesB,railsky:express,winter:village,garden:orchard,planet:orrery};
export function createDrawerScenes(drawer,track,paper){
 const cache=new Map();
 const mat=track(new T.MeshBasicMaterial({map:paper||null,vertexColors:true,side:T.DoubleSide,toneMapped:false}));
 let active=null;
 function frame(kind,pose){
  const build=Object.hasOwn(plays,kind)?plays[kind]:null;
  if(active&&active.kind!==kind){active.base.visible=false;active=null;}
  if(!build)return null;
  if(!cache.has(kind)){
   const kit=paperKit(track,mat,'effect.wing.'+kind);
   const base=joint(drawer,W.screen.cx,W.deck+.016,W.screen.hinge);
   const root=joint(base);
   floorInlay(base,kit.node,kind);
   root.name='Koyoi cut-paper stage '+kind;
   const update=build({root,...kit,mountain,fir,house});
   cache.set(kind,{root,base,update,kind,clear:screenPrint(kind,track)});
  }
  active=cache.get(kind);active.base.visible=true;
  const wet=pose.showers&&['mill','garden','fair','winter','firefly','balloon'].includes(kind);
  if(wet&&!Object.hasOwn(active,'overcast')){
   active.overcast=screenPrint(kind,track,true);
   const kit=paperKit(track,mat,'effect.wing.drizzle');
   active.drops=kit.node(active.root,b=>b.line(-.015,-.10,.015,.10,0,.023,'#bbd9e2'),47);
   active.drops.name='Rain in the wings';active.placeDrop=kit.stamp;
  }
  active.print=wet?active.overcast:active.clear;
  if(active.drops)active.drops.visible=!!wet;
  const up=pose.strips[0];
  active.root.visible=up>.001;
  // like a pop-up page: it stands up out of the deck and sinks back into it (tipping it over its front edge let the
  // tree tops and peaks swing out below the tray)
  active.root.rotation.x=(1-up)*.16;active.root.scale.y=Math.max(.012,up);
  if(active.root.visible){
   const t=Math.max(0,pose.age-3.24);
   const action=pose.accent??(.5+.5*Math.cos(t*3.33));
   active.update(t,action,pose.scoreTime);
   if(wet){
    // Two parallax layers. Drops taper at the waterline and enter
    // only after the frame has opened. The hinges hide them on exit.
    for(let i=0;i<47;i++){
     const n=frac(i*.418103),u=frac(t*(.55+.40*n)+i*.7221);
     active.placeDrop(active.drops,i,(frac(i*.61804)-.5)*6.58+.54*(.5-u),
      .08+(1-u)*4.89,i%3===0?4.43:1.61,
      (.70+.61*n)*ease(t/.37)*ease(u/.079)*ease((1-u)/.13));
    }
   }
  }
  return active;
 }
 return {frame,active:()=>active};
}
