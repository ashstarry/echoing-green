import * as T from 'three';
import {Paper} from './paper-mesh.mjs';
import {tau,ink,oat,dye,hash,tint,rings,lathe,finished,bead,clothGrid,blossom,seated,pigment,form,thread,milk} from './figure-workshop.mjs';
const {sin,cos,abs,max}=Math;

// The veranda rig uses seated bind-space meshes and the existing 20 rigid
// pose matrices. The hip, knee, ankle and cuff centres below are the same
// joints as the walking and tea-service clips. No extra animated objects.

const palette=[
 {coat:'#587e78',flap:'#466e6b',edge:'#26474e',belt:'#5c4236',sash:'#c69556',legs:'#47576a',hair:'#3c2a2a',sole:'#3a2926',boot:'#5f3c2b'},
 {coat:'#b5483b',flap:'#923439',edge:'#702535',belt:'#58313a',sash:'#d89a4f',legs:'#4b5763',hair:'#34252b',sole:'#311e24',boot:'#673934'}
].map(p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,dye(v)])));

function turned(m,rows,n=12){lathe(m,rows,n);return finished(m);}
function between(m,rows,from,to){
 const a=new T.Vector3(...from),axis=new T.Vector3(...to).sub(a).normalize();
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis);
 const g=turned(m,rows,11);g.applyQuaternion(q).translate(...from);
 return g;
}
function sleeve(m,part,guest,c){
 const left=part<=8,side=left?-1:1,forward=left===!!guest;
 const h=[side*(forward?.16:.18),forward?.90:.73,forward?.535:.12];
 const e=[side*.22,forward?.84:.78,forward?.185:.06];
 const s=[side*.18,.91,forward?.055:.01];
 const which=(part-6)%3;
 if(which===0){
  const skin=pigment('upper_diner_'+guest);
  bead(m,...h,.047,.046,.053,skin,9,6);
  bead(m,h[0]-side*.034,h[1]+.012,h[2]+.008,.024,.026,.027,tint(skin,.89),7,4);
  return finished(m);
 }
 const a=which===1?e:s,b=which===1?h:e;
 const L=Math.hypot(...a.map((v,i)=>v-b[i]));
 const under=tint(c.flap,.73),lit=tint(c.coat,1.12);
 if(which===2)return between(m,[
  [.003,-.064,c.flap],[.05,-.048,c.coat],[.076,-.02,lit],
  [.083,.018,lit],[.086,L*.52,c.coat],[.081,L*.88,c.coat],
  [.078,L+.012,c.flap],[.056,L+.04,c.flap],[.003,L+.052,under]
 ],a,b);
 // A turned-back band on the sleeve, with a hint of the linen undershirt.
 const stop=forward?L-.025:L-.015;
 return between(m,[
  [.003,-.035,under],[.061,-.015,c.coat],[.073,0,c.coat],[.074,stop*.52,c.coat],
  [.077,stop*.73,lit],[.078,stop*.795,c.edge],[.078,stop*.82,c.edge],
  [.076,stop*.85,c.sash],[.076,stop*.92,c.flap],[.073,stop,c.flap],
  [.051,stop+.001,under],[.05,stop+.007,milk],[.004,stop+.009,under]
 ],a,b);
}
const jacket=[
 [.005,.588,.007,.005,.4],[.16,.598,.009,.138,.52],[.195,.624,.012,.150,.84],
 [.204,.653,.014,.157,1.04],[.202,.666,.012,.153,.93],
 [.187,.76,.008,.145,.94],[.191,.845,.005,.139,1.03],
 [.192,.883,.002,.131,1.08],[.18,.91,.002,.123,1.1],
 [.136,.949,.005,.108,1.13],[.093,.965,.01,.091,.77],[.01,.97,.01,.008,.57]
];
const curve=x=>Math.sign(x)*Math.pow(abs(x),.85);
function linen(m,c){
 rings(m,18,jacket.length,(j,t)=>{
  const [r,h,z,d,v]=jacket[j];
  const limit=Math.max(0,(.75-h)*7);
  const pleat=.004*Math.cos(7*t+.3)*limit;
  const w=.95+.098*cos(t+.1)+.046*sin(t*5+.9)+.075*limit*sin(7*t);
  return [curve(sin(t))*(r+pleat), h+limit*(.008*sin(2*t)-.008*cos(t)), z+(d+pleat)*curve(cos(t)),tint(j<3?c.flap:c.coat,w*v)];
 });
 // Cut the two collar ribbons to the actual curved chest surface.
 function chest(x,y){
  let j=1;while(j<jacket.length-1&&jacket[j][1]<y)j++;
  const p=jacket[j-1],q=jacket[j],t=(y-p[1])/(q[1]-p[1]);
  const at=k=>p[k]+(q[k]-p[k])*t;
  return at(2)+at(3)*Math.pow(max(.015,1-(abs(x)/at(0))**(2/.85)),.85/2);
 }
 const stroke=(from,to,y0,y1,w,raise,color)=>{
  clothGrid(m,3,9,(u,v)=>{
   const y=y1+(y0-y1)*v,x=to+(from-to)*v+w*(2*u-1);
   return [x,y,chest(x,y)+raise,tint(color,.86+.14*sin(u*Math.PI))];
  });
 };
 stroke(.07,-.049,.954,.808,.028,.004,c.edge);
 stroke(.065,-.028,.954,.832,.016,.006,milk);
 stroke(-.074,.091,.951,.767,.029,.010,c.edge);
 stroke(-.061,.104,.955,.773,.012,.014,milk);
 stroke(-.078,.088,.955,.771,.005,.016,c.sash);
 // The sash runs round the back as well, where it catches the shop light.
 const band=[[.691,.199,.156,c.edge],[.703,.208,.164,c.belt],[.731,.201,.16,c.belt],[.737,.2,.16,c.sash],[.748,.199,.158,c.sash],[.755,.199,.158,c.edge],[.769,.196,.155,c.belt],[.778,.189,.151,c.flap]];
 rings(m,18,band.length,(j,t)=>{
  const [y,r,d,k]=band[j];return [r*curve(sin(t)),y+.008*sin(t+.4),.013+d*curve(cos(t)),tint(k,.89+.11*cos(t))];
 });
 return finished(m);
}
function lowerBody(m,part,c){
 if(part===1)return turned(m,[[.003,.574,c.edge],[.109,.578,c.legs,.083],[.144,.599,c.legs,.108],[.154,.646,c.legs,.122],[.127,.682,c.belt,.108],[.002,.689,c.belt]],14);
 const x=[3,16,18].includes(part)?-.1:.1;
 const dark=tint(c.legs,.57),light=tint(c.legs,1.14);
 if(part===16||part===17){
  // Under the haori the upper trouser legs meet, then ease apart above
  // the knees. A full curved knee remains under each moving cuff.
  return turned(m,[
   [.004,-.057,dark],[.078,-.04,dark,.075],[.104,.004,c.legs,.092],
   [.102,.055,c.legs,.088],[.095,.162,light,.083],[.087,.254,c.legs,.075],
   [.082,.282,light,.074],[.075,.309,c.legs,.07],[.062,.346,c.legs,.056],
   [.04,.365,c.legs,.038],[.002,.377,dark]
  ],12).rotateX(Math.PI/2).translate(x,.622,0);
 }
 if(part===3||part===4){
  return turned(m,[
   [.003,.071,dark],[.057,.081,dark],[.066,.107,dark],[.068,.133,c.legs],
   [.067,.149,light],[.059,.156,dark],[.061,.172,c.legs],
   [.065,.29,c.legs],[.073,.425,light],[.072,.553,c.legs],[.07,.607,c.legs],
   [.058,.642,light],[.036,.66,c.legs],[.003,.67,dark]
  ],12).translate(x,0,.31);
 }
 const b=c.boot,edge=c.sole;
 return turned(m,[
  [.002,.003,edge,.004,.377],[.058,.003,edge,.111,.38],[.068,.012,edge,.124,.381],
  [.069,.026,tint(b,.73),.125,.382],[.069,.031,tint(thread,.48),.125,.382],
  [.067,.038,edge,.122,.38],[.067,.062,b,.123,.38],[.061,.081,tint(b,1.28),.112,.37],
  [.055,.087,b,.09,.348],[.055,.111,b,.061,.32],[.055,.12,edge,.059,.319],
  [.04,.129,b,.04,.316],[.002,.131,edge,.002,.316]
 ],14).translate(x,0,0);
}
function diningHead(m,name,n,guest,c,face){
 // Same painted cheeks and carved locks as the street cast. The faces
 // angle slightly up to stay readable beneath the roof at a three-quarter view.
 const yScale=.898,z0=.017;
 const orient=g=>g.scale(1.014,yScale,.961).translate(0,-.113,0).rotateX(-.188).translate(0,1.10,z0);
 const {depth,y}=form(name);
 if(n===12||n===13){
  const x=(n===12?-1:1)*(.053+(hash(name)%3-1)*.002),h=y+.136,z=depth(x,h);
  bead(m,x,h,z-.001,.0155,.017,.0094,ink,10,5);
  bead(m,x-.004,h+.006,z+.006,.0035,.0037,.0027,oat,6,3);
  return orient(m.finish());
 }
 if(n===15)return orient(face(name,guest?'bob':'short',c.sash));
 // A small ivory plum blossom in a swept bob, a second guest in a
 // dark tied headband. Each takes the place of the original shiny cap.
 if(guest){
  const x=-.129,h=.213,z=.078;
  bead(m,-.052,.235,-.093,.071,.065,.068,c.hair,13,8);
  for(let i=0;i<5;i++){
   const a=i*tau/5;
   bead(m,x+.024*cos(a),h+.024*sin(a),z+.014*cos(a)-.012*sin(a),.019,.02,.014,i%2===0?milk:dye('#f7c287'),8,4);
  }
  bead(m,x-.007,h+.002,z+.01,.013,.014,.012,c.sash,8,4);
 }else{
  // A soft, knotted work scarf. The upper rim turns back into the hair.
  const rows=[[.169,.146,c.edge],[.181,.162,c.edge],[.197,.163,c.coat],
   [.2,.162,thread],[.207,.157,c.edge],[.214,.139,c.hair]];
  rings(m,28,rows.length,(j,t)=>{
   const [h,r,k]=rows[j],v=sin(t-.36);
   return [r*sin(t),h-.012*v,.002+r*cos(t),tint(k,.97+.08*sin(t*3))];
  });
  bead(m,-.132,.184,-.081,.049,.03,.035,c.edge,9,5);
  bead(m,-.137,.154,-.103,.02,.051,.019,c.coat,8,4);
 }
 return orient(finished(m));
}
export function upstairs(name,part,face){
 if(!/^pose_\d\d$/.test(part))return null;
 const guest=Number(name.endsWith('_1')),n=+part.slice(-2),m=new Paper(),c=palette[guest];
 if(n===0)return turned(m,[[.003,.92,c.edge],[.059,.939,pigment(name)],[.062,1,pigment(name)],[.003,1.03,pigment(name)]]);
 if(n===2){
  bead(m,.063,.741,.173,.021,.024,.01,c.sash,10,5);
  bead(m,.063,.741,.183,.009,.01,.005,milk,7,4);
  return m.finish();
 }
 if(n===5)return linen(m,c);
 if(n===1||n===3||n===4||n>=16&&n<=19)return lowerBody(m,n,c);
 if(n>=6&&n<=11)return sleeve(m,n,guest,c);
 if(n>=12&&n<=15)return diningHead(m,name,n,guest,c,face);
 return null;
}
