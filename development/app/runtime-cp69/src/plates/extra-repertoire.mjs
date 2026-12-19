// Mechanics for the east drawer. Coordinates are measured from its back hinge.
// Only the selected scene is built. The clock is the town's clock throughout.
import {joint,clamp,ease,tau} from './paper-props.mjs';
const red='#bc3026',coral='#f36a4a',amber='#ecab4b',gold='#ffe29b',ivory='#fff0ce',
 ink='#182841',blue='#315185',teal='#267774',pine='#124a51',rose='#ee9388',wood='#83402a',brass='#bd8042';
const frac=x=>x-Math.floor(x);
const wave=(t,s=1,a=0)=>Math.sin(t*s+a);
const rnd=i=>frac(Math.sin(i*113.73+548.9)*43758.5453);
function gem(b,x,y,z,r,c){
 b.disk(x,y,z,r,c,9,r,.022);
 b.disk(x-.17*r,y+.22*r,z+.027,.34*r,ivory,7);
}
function flare(b,x,y,z,r,c){
 for(let k=0;k<4;k++)b.leaf(x,y,z,k*tau/4,r*(k%2?1.34:.88),r*.21,c);
}
function tent(b,x,z,h,color){
 b.box(x,h*.34,z,1.19,h*.65,.76,wood);
 b.box(x,h*.36,z+.394,1.07,h*.46,.036,'#ffbc5d');
 for(let i=0;i<8;i++){
  const a=x-.76+i*.19,c=i%2?ivory:color;
  b.tri([a,h*.79,z+.5],[a+.19,h*.79,z+.5],[x,h*1.49,z],c);
  b.box(a+.095,h*.736,z+.5,.19,.12,.064,c);
  b.disk(a+.095,h*.665,z+.526,.095,c,10);
  if(i%2)b.disk(a,h*.34,z+.452,.086,i%3?coral:teal);
 }
 b.box(x,h*.21,z+.44,1.31,.068,.16,gold);
 b.line(x,h*1.44,x,h*1.82,z,.028,wood);
 b.tri([x,h*1.81,z],[x,h*1.51,z],[x+.34,h*1.68,z],color);
}
function fair({root,node,stamp}){
 const hub=joint(root,-.25,2.84,2.78);
 node(root,b=>{
  for(const s of [-1,1]){
   b.line(-.25,2.84,-.25+s*1.15,0,3.04,.157,red);
   b.line(-.25,2.84,-.25+s*1.15,0,3.053,.038,gold);
   b.box(-.25+s*1.15,.16,3.08,.48,.32,.35,ink);
  }
  b.box(-.25,.24,3.25,2.61,.14,.63,brass);
  tent(b,-2.54,4.1,.97,red);tent(b,2.32,4.1,1.06,teal);
  // A row of open stalls visible behind the moving spokes.
  for(let i=-4;i<=4;i++){
   const x=i*.68,h=.50+.27*rnd(i+9);
   b.box(x,h*.5,1.91,.62,h,.36,i%2?'#693155':'#273656');
   b.box(x,h+.051,1.91,.705,.096,.49,red);
   for(const dx of [-.17,0,.17])b.box(x+dx,h*.57,2.103,.098,.229,.03,i%2?gold:amber);
  }
  for(let i=0;i<19;i++){
   const x=-3.5+i*.388,y=.94+.13*Math.cos(.7*i);
   b.disk(x,y,2.128,.076,ivory,9,.103);
   b.line(x,y+.115,x+.386,.94+.13*Math.cos(.7*(i+1))+.115,2.128,.017,gold);
  }
  // Two loops of flags in front of the ticket booth.
  for(const x of [-3.42,-1.38,.82,3.20])b.box(x,.71,4.90,.05,1.42,.056,brass);
  for(let i=0;i<30;i++){
   const x=-3.43+i*.221,y=1.36-.34*Math.sin(i%10*Math.PI/10),v=1.36-.34*Math.sin((i+1)%10*Math.PI/10);
   b.line(x,y,x+.223,v,4.92,.02,ivory);
   b.tri([x,y,4.924],[x+.206,v,4.924],[x+.13,y-.228,4.93],[gold,red,blue,rose][i%4]);
  }
 });
 const rotor=joint(hub);
 node(rotor,b=>{
  for(const r of [1.88,2.03])b.rim(0,0,0,r,r,.056,ivory,60);
  b.rim(0,0,.02,.67,.67,.112,red,36);
  for(let i=0;i<10;i++){
   const a=tau*i/10;
   b.line(0,0,2.10*Math.cos(a),2.10*Math.sin(a),0,.045,gold);
   for(const s of [-1,1])b.line(.68*Math.cos(a),.68*Math.sin(a),1.87*Math.cos(a+s*.31),1.87*Math.sin(a+s*.31),0,.026,coral);
   b.leaf(0,0,.12,a,.65,.114,i%2?gold:coral);
  }
 });
 node(hub,b=>{b.disk(0,0,.402,.30,amber,18);flare(b,0,0,.433,.234,ivory);});
 const cars=Array.from({length:10},(_,i)=>{
  const col=[red,teal,'#b54b77','#d18a30',blue][i%5];
  const a=tau*i/10,pivot=joint(rotor,2.07*Math.cos(a),2.07*Math.sin(a),.20);
  node(pivot,b=>{
   b.box(0,-.13,0,.042,.27,.034,ink);
   b.box(0,-.395,0,.57,.48,.31,col);
   b.box(0,-.31,.168,.466,.188,.041,gold);
   b.box(0,-.31,.20,.03,.199,.025,wood);
   b.box(0,-.155,0,.637,.088,.38,col);
   b.box(0,-.53,.175,.55,.045,.027,ivory);
   gem(b,0,.0,.033,.068,gold);
  });return pivot;
 });
 const bulbs=node(rotor,b=>b.disk(0,0,0,.069,gold,8),40);
 const marquee=node(root,b=>b.box(0,0,0,.12,.13,.083,ivory),12);
 return (t,action)=>{
  const a=t*.48+.077*wave(t,1.12);rotor.rotation.z=a;
  cars.forEach((c,i)=>c.rotation.z=-a+.079*wave(t,2.89,i*.64));
  for(let i=0;i<40;i++){
   const h=tau*i/40;stamp(bulbs,i,1.963*Math.cos(h),1.963*Math.sin(h),.056,.6+.6*ease(wave(t,3.48,-i*.65))+.72*action);
  }
  for(let i=0;i<12;i++)stamp(marquee,i,-1.33+i*.201,.55,3.67,.32+.74*ease(wave(t,4.13,-i*.65))+.17*action);
 };
}
function silkBalloon(b,col){
 const bands=[[.24,-.99],[.52,-.60],[.84,-.12],[.88,.32],[.72,.70],[.43,.923],[.05,1.034]],n=16;
 const pt=(i,j)=>[bands[j][0]*Math.cos(i*tau/n),bands[j][1],bands[j][0]*Math.sin(i*tau/n)];
 for(let i=0;i<n;i++){
  for(let j=0;j<bands.length-1;j++)
   b.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),i%2?ivory:col,(.79+.25*Math.sin(i*tau/n+.83))*(.7+j*.105));
  b.tri(pt(i,3),pt(i+1,3),[(pt(i,3)[0]+pt(i+1,3)[0])*.515,.035,(pt(i,3)[2]+pt(i+1,3)[2])*.515],i%2?gold:brass);
 }
 b.box(0,-1,0,.46,.088,.39,wood);
 for(const x of [-.19,.19])b.line(x,-.93,x*.80,-1.43,.03,.026,ink);
 b.box(0,-1.53,0,.46,.30,.39,'#a75930');b.box(0,-1.408,0,.51,.077,.435,gold);
 b.disk(0,-1.28,0,.091,amber,9,.16);
}
function balloon({root,node,stamp,house,mountain,fir}){
 node(root,b=>{
  mountain(b,-.78,2.2,1.29,1.86,'#3e7677',true);mountain(b,1.65,1.48,1.62,1.15,'#518d70');
  for(let i=0;i<21;i++){
   const x=-3.28+i*.319;
   fir(b,x,2.48+.36*Math.sin(i*.34),.47+1.19*rnd(i+7),i%2?'#205859':'#487857');
  }
  for(let j=0;j<6;j++){
   const z=2.58+j*.39,u=Math.sin(.6*j)*.46;
   b.quad([u,.076,z],[u+.35,.076,z],[u+.41,.076,z+.393],[u+.07,.076,z+.393],ivory);
  }
  for(let i=0;i<7;i++){
   const x=-2.97+.98*i;
   house(b,x,.08,3.65+.34*Math.cos(i),.87+.16*Math.cos(2*i),i%2?'#90442d':'#af6843',i%2?ink:red);
  }
  for(let i=0;i<14;i++)b.disk(-3.45+i*.484,.08,4.63,.45,i%2?pine:teal,11,.38+.24*rnd(i));
 });
 const flight=[red,teal,'#e59629'].map((color,i)=>{
  const g=node(root,b=>silkBalloon(b,color));g.scale.setScalar([1.07,.78,.56][i]);return g;
 });
 const cloud=node(root,b=>{
  b.disk(0,0,.01,.72,ivory,14,.16);b.disk(-.22,.08,0,.32,'#fff9d7',12,.27);
  b.disk(.19,.065,.0,.23,'#fff9d7',10,.19);
 },7);
 const letters=node(root,b=>{
  b.box(0,0,0,.37,.24,.04,'#fff4cd');
  for(const u of [-1,1])b.line(u*.178,.108,0,-.04,.03,.016,brass);
  b.disk(0,-.056,.043,.041,red,8);
 },9);
 return (t,action)=>{
  flight.forEach((g,i)=>{
   g.position.set([-.47,1.92,-2.22][i]+.55*wave(t,.55,i*.86),[3.55,2.8,2.3][i]+.71*wave(t,.83+i*.09,i*2-.57)+.15*action,2.44+i*.4);
   g.rotation.z=.105*wave(t,.81,i);g.rotation.y=.3*t+i*.45;
  });
  for(let i=0;i<7;i++){
   const p=frac(t*(.063+i*.004)+i*.27);
   stamp(cloud,i,-3.46+6.94*p,.95+1.7*rnd(i)+.21*wave(t,1.05,i),3.79+i*.063,.82*Math.sin(Math.PI*p));
  }
  for(let i=0;i<9;i++){
   const p=frac(t*.227+i/9);
   stamp(letters,i,-3.28+6.65*p,1.13+2.28*Math.sin(Math.PI*p)+.23*wave(t,2.8,i),4.69,Math.sin(Math.PI*p)*1.41,.43*wave(t,2.7,i));
  }
 };
}
function firefly({root,node,stamp}){
 node(root,b=>{
  for(let i=0;i<4;i++){
   const x=i%2?-2.69:2.71,y=2.82+.29*i,z=2.35+.26*i;
   b.line(x,0,x+(i%2?.27:-.34),y,z,.161,wood);
   for(let j=0;j<10;j++){
    const a=j*tau/10;
    b.disk(x+.73*Math.cos(a),y+.51*Math.sin(a),z+.04*j,.63,['#26524d','#346858','#517354'][j%3],9,.54);
   }
  }
  for(const dir of [-1,1]){
   for(let j=0;j<7;j++){
    const x=dir*(2.37+j*.17);
    b.disk(x,.27,3.73,.41,j%2?'#303d49':'#405451',9,.39+.21*rnd(j));
   }
   b.box(dir*2.53,.29,3.31,.14,.58,.68,wood);
   for(let j=0;j<8;j++)b.leaf(dir*(2.25+rnd(j)),.22,4.49,1.13+.88*rnd(j),.42+.51*rnd(j+3),.11,j%2?pine:teal);
   for(let j=0;j<6;j++)b.disk(dir*(.54+.42*j),.15,.95+.24*Math.cos(j),.615,j%2?teal:pine,8,.72+.28*Math.sin(j));
  }
  // Lacquer drum bridge with a visible gap above the river.
  const y=x=>.41+1.06*(1-x*x/7.5);
  for(let i=0;i<30;i++){
   const x=-2.70+i*.18,u=x+.18;
   b.quad([x,y(x),3.59],[u,y(u),3.59],[u,y(u)-.21,3.60],[x,y(x)-.21,3.60],i%2?red:'#a32d21');
   b.quad([x,y(x),3.59],[u,y(u),3.59],[u,y(u),2.96],[x,y(x),2.96],wood);
   for(const z of [2.96,3.62]){
    b.line(x,.60+y(x),u,.60+y(u),z,.067,red);
    if(i%3===0){b.box(x,y(x)+.31,z,.064,.69,.065,red);b.disk(x,y(x)+.67,z,.06,gold,9);}
   }
   b.line(x,y(x)-.16,u,y(u)-.16,3.64,.031,amber);
  }
  for(let i=0;i<26;i++){
   const x=(i%2?1:-1)*(1.66+1.94*rnd(i));
   b.leaf(x,.06,4.65,.88+1.68*rnd(i*13),.34+.62*rnd(i+4),.082,i%3?pine:teal);
   if(i%4===0)b.disk(x,.57,4.72,.112,gold,8,.147);
  }
  for(const x of [-1.86,1.86]){
   b.box(x,1.85,3.72,.077,1.78,.075,wood);
   b.disk(x,2.68,3.73,.208,amber,10,.28);b.disk(x,2.68,3.77,.136,ivory,10,.234);
   b.box(x,2.97,3.73,.29,.07,.21,ink);
  }
 });
 const willow=node(root,b=>{
  b.line(0,0,.10,-1.47,0,.021,teal);
  for(let i=0;i<11;i++)b.leaf(.007*i,-.12*i,.021,i%2?-1.14:-1.99,.257,.048,i%2?'#83a262':'#559b75');
 },15);
 const lights=node(root,b=>{b.disk(0,0,0,.126,'#be8e38',10);b.disk(0,0,.025,.083,'#f8cf57',10);b.disk(0,0,.05,.046,'#ffffd8',8);},52);
 const reflections=node(root,b=>b.disk(0,0,0,.17,'#e9d68b',8,.027),23);
 return (t,action)=>{
  for(let i=0;i<15;i++)stamp(willow,i,(i%2?1:-1)*(1.53+1.77*rnd(i)),3.78+.49*rnd(i+3),3.38+i*.044,.65+.58*rnd(i+6),.24*wave(t,1.58,i*.48));
  const join=ease((wave(t,.65,-1.4)+.15)*1.65);
  for(let i=0;i<52;i++){
   const a=t*.91+i*.73,p=rnd(i);
   const x=(1-join)*(6.1*p-3.08+.38*Math.sin(a))+join*2.48*Math.sin(a);
   const y=(1-join)*(.56+3.04*rnd(i+6)+.39*wave(t,1.7,i))+join*(2.79+.71*Math.sin(2*a)+.21*wave(t,2,i));
   const k=.18+.77*Math.pow(.5+.5*wave(t,2.22+i%5*.19,7*i),2)+.15*action;
   stamp(lights,i,x,y,3.68+.95*rnd(i+12),k);
   if(i<23)stamp(reflections,i,x*.83,.11+.04*wave(t,3,i),3.72+1.44*rnd(i+6),k);
  }
 };
}
export const scenesA={fair,balloon,firefly};
