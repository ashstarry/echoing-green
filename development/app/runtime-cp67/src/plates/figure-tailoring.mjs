import * as T from 'three';
import {Paper} from './paper-mesh.mjs';
import {tau,bronze,dye,hash,tint,rings,lathe,finished,bead,clothGrid,blossom,seated,lower,isChild,pigment,sourceColor,thread,milk} from './figure-workshop.mjs';
const {sin,cos,max}=Math;
const ruby=dye("#b04336");

// Fit each resident's existing garment to a flared, softly carved silhouette.
// A band, its topstitching and any pockets share the mesh of their owner.
function swatch(g,n,fallback){
 const a=g.attributes.color;
 const counts=new Map();
 for(let i=0;i<a.count;i++){
  const key=a.getX(i)*65536+a.getY(i)*256+a.getZ(i);
  let item=counts.get(key);if(item)item.n++;else counts.set(key,{i,n:1});
 }
 for(const e of counts.values())if(n.includes(e.n))return sourceColor(g,e.i);
 return fallback;
}
// Turned tubing with a soft shoulder and an overlapping, bound cuff. The hand
// anchor is measured in the local space of the corresponding animation joint.
function tube(m,a,b,rows,n=10){
 const origin=new T.Vector3(...a),ax=new T.Vector3(...b).sub(origin);
 const length=ax.length(),rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),ax.normalize());
 rings(m,n,rows.length,(j,t)=>{
  const [r,h,c,d=r]=rows[j],v=new T.Vector3(r*sin(t),h*length,d*cos(t)).applyQuaternion(rot).add(origin);
  return [v.x,v.y,v.z,c];
 });
}
function upper(m,a,b,col,r=.076){
 tube(m,a,b,[
  [.002,-.36,tint(col,.66)],[r*.69,-.28,col],[r*.934,-.13,tint(col,1.08)],
  [r,.08,tint(col,1.16)],[r*.982,.38,col],[r*.9,.78,col],
  [r*.914,.945,tint(col,1.06)],[r*.882,.992,tint(col,.84)],[r*.866,1.025,tint(col,.67)],
  [r*.80,1.067,tint(col,.85)],[r*.53,1.213,tint(col,.74)],[.002,1.30,tint(col,.54)]
 ],12);
}
function forearm(m,a,b,name,col,accent,sign,r=.067){
 const inside=tint(col,.52),c=col.clone().lerp(accent,.19),trim=accent.clone().lerp(milk,.21);
 const shirt=name.startsWith('vendor_')||name.includes('gardener');
 const binding=shirt?milk:c;
 tube(m,a,b,[
  [.002,-.27,inside],[r*.66,-.18,inside],[r*.818,0,inside],[r*.916,.155,col],[r,.27,col],[r*.90,.61,col],
  [r*.99,.654,inside],[r*1.035,.70,binding],[r*1.02,.77,binding],[r,.795,trim],
  [r*.967,.82,inside],[r*.72,.85,inside],[r*.71,.885,milk],[.002,.91,inside]
 ],10);
 const skin=pigment(name),size=name==='musician'?.041:.052;
 bead(m,...b,size,size*1.08,size*.91,skin,9,5);
 bead(m,b[0]+sign*size*.61,b[1]+.007,b[2]+size*.49,.021,.029,.02,tint(skin,.95),7,4);
}
function sleeves(name,part,g,accent){
 const m=new Paper(),side=part.endsWith('left')?-1:1;
 const shape=g.attributes.position.count,elbow=[side*.05,-.17,.015];
 const col=swatch(g,[334,668,448,144],sourceColor(g));
 if(name==='musician'){
  const joint=side<0?[-.08,-.130,.165]:[.07,-.020,.145];
  const hand=side<0?[.15,-.21,.385]:[.31,.01,.335];
  upper(m,[-.05*side,.04,-.015],joint,col,.070);
  forearm(m,joint,hand,name,col,accent,-side,.058);
 }else if(name==='cyclist'){
  const e=[side*.063,-.205,.115];
  upper(m,[0,0,0],e,col,.071);
  forearm(m,e,[side*.03,-.315,.335],name,col,accent,-side,.057);
 }else if(name==='kite_child'&&side<0){
  const e=[-.102,.178,.064];
  upper(m,[.055,.028,.004],e,col,.065);
  forearm(m,e,[-.08,.35,.105],name,col,accent,-side,.056);
 }else if(shape===334)upper(m,[-side*.025,.01,0],elbow,col,.079);
 else if(shape===924){
  const hand=seated.has(name)?[-side*.07,-.12,.19]:[-side*.01,-.16,.09];
  forearm(m,[0,0,0],hand,name,col,accent,-side);
 }else return null;
 return finished(m);
}
function pant(m,a,b,c,r=.074){
 const mid=tint(c,1.09),shadow=tint(c,.75);
 tube(m,a,b,[
  [.003,-.20,shadow],[r*.74,-.135,c],[r*.935,-.04,c],[r,.27,mid],
  [r*.965,.63,c],[r*.928,.84,c],[r,.91,mid],[r*.964,1,c],[r*.73,1.15,c],[.005,1.20,shadow]
 ],11);
}
function lowerLeg(m,a,b,c,r=.072){
 const light=tint(c,1.17),fold=tint(c,.63);
 tube(m,a,b,[
  [.002,-.205,fold],[r*.68,-.16,c],[r*.93,-.06,c],[r,.18,light],
  [r*.941,.42,c],[r*.86,.70,c],[r*.89,.79,fold],[r*.976,.82,light],
  [r*.977,.91,c],[r*.93,.944,fold],[r*.78,.966,fold],[r*.75,1.02,c],[.002,1.065,fold]
 ],11);
}
function footwear(m,name,part,g){
 const c=sourceColor(g).lerp(dye('#75422a'),.31),sole=tint(c,.42),edge=dye('#a06a3d');
 const calf=name.includes('gardener')||name.includes('vendor');
 const strap=isChild(name)||['porch_resident','assistant_gardener','listener','water_visitor'].includes(name);
 lathe(m,[
  [.003,-.09,sole,.003,.061],[.061,-.089,sole,.114,.064],[.07,-.082,sole,.125,.064],
  [.071,-.072,sole,.125,.064],[.071,-.068,edge,.125,.064],[.07,-.063,sole,.124,.064],
  [.068,-.052,c,.124,.063],[.066,-.038,tint(c,1.19),.12,.061],
  [.059,-.024,tint(c,1.14),.094,.046],[.058,-.017,c,.079,.025],
  [.059,.002,c,.064,.009],[.054,calf?.044:.013,c,.06,.007],[.04,calf?.048:.016,sole,.045,.007]
 ],12);
 clothGrid(m,8,2,(u,v)=>{
  const a=(u-.5)*2.48,x=.068*sin(a),y=-.07+.053*cos(a),z=.077+v*.032+.01*cos(a);
  return [-x,y,z,strap?tint(c,1.55):tint(c,.67)];
 });
 if(strap)bead(m,.039,-.026,.102,.012,.009,.011,bronze,6,3);
 else for(let i=0;i<2;i++)bead(m,0,-.013-i*.006,.062+i*.022,.031,.004,.004,tint(milk,.48),6,3);
 const g2=finished(m);
 if(name==='cyclist'){
  const parked=part==='stop_shoe';
  return g2.scale(.845,.694,.874).translate(parked?.27:-.17,parked?-.09:-.380,.164-(parked?.17:0));
 }
 if(part.startsWith('event_'))g2.scale(.9285,1,1).translate(0,.01,0);
 if(part.startsWith('tap_'))g2.scale(.9285,1,1).translate(0,.089,.06);
 return g2;
}
function seatedLegs(m,name,origin,g){
 const blue=swatch(g,[668,1336],dye('#415179'));
 if(name==='musician')for(const x of [-.1,.1]){
  pant(m,[x,origin+.43,0],[x,origin+.43,.235],blue,.071);
  lowerLeg(m,[x,origin+.43,.235],[x,origin+.106,.235],blue,.061);
 }
 if(name==='cyclist'){
  pant(m,[-.12,.444,.001],[-.25,.216,.299],blue,.069);
  lowerLeg(m,[-.25,.216,.299],[-.27,.135,.23],blue,.061);
 }
}
function tailoring(name,part,g,style,finish){
 const m=new Paper(),kind=style[1],accent=dye(style[2]),seed=hash(name),low=lower(name);
 const origin=part==='anim_torso'?-.54:0;
 const sit=seated.has(name),child=isChild(name),felt=finish==='HD figure felt';
 const cloth=swatch(g,[240,242],dye('#697995'));
 const contrast=swatch(g,[624,712,496,481],accent);
 const border=tint(cloth,.56),binding=cloth.clone().lerp(accent,.3);
 const glint=accent.clone().lerp(milk,.38);
 const clasp=seed%2?bronze:dye('#ce9b56');
 const bottom=sit?.386:child?.455:.435;
 const wide=kind==='shawl'||kind==='apron'?.208:child?.195:.198;
 const height=low+origin;
 const profile=[
  [.016,bottom-.005,.004],[wide-.032,bottom,.0],[wide-.008,bottom+.008,.0],
  [wide,bottom+.024,.0],[wide-.001,bottom+.031,.0],[wide-.002,bottom+.05,.0],
  [.179,.612+low,.008],[.165,.698+low,.008],[.183,.774+low,.008],
  [.195,.826+low,.005],[.179,.863+low,.004],[.13,.903+low,.004],[.065,.938+low,.004],[.01,.949+low,0]
 ];
 const radius=h=>{
  h+=low;
  let j=1;while(j<profile.length-1&&profile[j][1]<h)j++;
  const p=profile[j-1],n=profile[j],v=(h-p[1])/(n[1]-p[1]);
  return p[0]+(n[0]-p[0])*v;
 };
 // Sew shallow front panels directly to the garment. Vary their colour along
 // the curved surface and edges, without a separate mesh for each seam.
 function wrap(a,b,h,top,offset,color,nu=10,nv=6){
  clothGrid(m,nu,nv,(u,v,i,j)=>{
   const t=(typeof a==='function'?a(v):a)*(1-u)+(typeof b==='function'?b(v):b)*u;
   const y=h+(top-h)*v,r=radius(y)+offset;
   const col=typeof color==='function'?color(u,v,i,j):color;
   return [r*sin(t),height+y,.008+(r*.898)*cos(t),col];
  });
 }
 function stitch(angle,h,hh,thread){
  wrap(angle,angle+.036,h,hh,.011,thread,1,3);
 }
 function knob(angle,h,tone=clasp){
  const r=radius(h)+.009,x=r*sin(angle),z=.008+r*.90*cos(angle);
  bead(m,x,h+height,z,.016,.017,.012,tint(cloth,.37),8,4);
  bead(m,x,h+.002+height,z+.009,.011,.011,.006,tone,7,3);
 }
 if(felt){
  const scarf=sourceColor(g).lerp(accent,.36);
  if(kind==='shawl'){
   const hem=tint(scarf,.58);
   rings(m,24,8,(j,t)=>{
    const [r,y,k]=[[.163,.766,hem],[.206,.785,hem],[.211,.797,glint],[.211,.808,scarf],[.210,.845,scarf],[.185,.905,scarf],[.149,.939,tint(scarf,1.1)],[.069,.959,hem]][j];
    return [r*sin(t),y+origin-.038*max(0,cos(t-.31))+.011*cos(t*2),r*cos(t),tint(k,.95+.084*cos(7*t))];
   });
   lathe(m,[[.128,origin+.906,tint(scarf,.84)],[.136,origin+.914,scarf],[.117,origin+.934,glint],[.07,origin+.938,scarf]],18);
   blossom(m,.075,.815+origin,.199,.029,name==='elder'?ruby:milk,clasp);
  }else{
   const edge=tint(scarf,.67);
   rings(m,22,9,(j,t)=>{
    const [r,y,k]=[[.116,.853,edge],[.168,.856,edge],[.181,.875,scarf],[.169,.895,scarf],[.167,.90,edge],[.173,.918,scarf],[.153,.951,tint(scarf,1.12)],[.132,.956,scarf],[.075,.944,edge]][j];
    return [r*sin(t),height+y-(.038+.009*sin(t))*cos(t)+.01*sin(2*t+j*.47),.008+r*cos(t),tint(k,.96+.06*sin(t*9))];
   });
   const lean=(seed%2?1:-1);
   wrap(v=>lean*.43-.195+.11*v,v=>lean*.43+.195+.11*v,.675,.856,.018,
     (u,v,i,j)=>j===0?edge:j===1||j===3?glint:scarf,6,10);
   for(let k=0;k<5;k++){
    let a=lean*.43-.18+k*.078;wrap(a,a+.048,.65+.005*(k%2),.677,.019,scarf,1,1);
   }
  }
  return finished(m);
 }
 rings(m,22,profile.length,(j,t)=>{
  const [r,y,z]=profile[j],fold=max(0,.695-y);
  const pleat=fold*.026*sin(8*t+.63),rad=r+pleat;
  const c=j<3?border:j===3?binding:j===4?glint:cloth;
  const val=.93+.081*cos(t)+.09*cos(5*t+.77)*fold*4+.04*sin(2*t+seed%9)-.1*(j===7);
  return [rad*sin(t),y+origin+.023*fold*sin(t*3+seed),z+.896*rad*cos(t),tint(c,val)];
 });
 lathe(m,[[.063,.902+height,border],[.07,.92+height,binding],[.061,.944+height,pigment(name)],[.06,1.014+height,pigment(name)],[.006,1.035+height,tint(pigment(name),.71)]],12);
 // The neck of the coat turns inward under the chin.
 if(!['scarf','shawl'].includes(kind)){
  lathe(m,[[.124,height+.888,border],[.132,height+.899,binding],[.121,height+.918,binding],[.106,height+.925,glint],[.088,height+.929,border]],18);
 }
 if(kind==='vest'){
  for(let side of [-1,1]){
   const inner=v=>side*(.036+.55*v**4);
   wrap(side>0?inner:-2.99,side>0?2.99:inner,.595,.902,.012,
    (u,v,i,j)=>j===0||i===(side<0?11:0)?tint(contrast,.59):tint(contrast,.93+.078*cos(u*20)),11,10);
   wrap(side>0?inner:v=>inner(v)-.053,side>0?v=>inner(v)+.053:inner,.607,.901,.017,glint,1,11);
  }
  wrap(.27,.91,.658,.742,.021,tint(contrast,.78),5,3);
  wrap(.27,.91,.735,.748,.023,glint,5,1);
  for(let i=0;i<3;i++)knob(.006,.635+.064*i);
 }else if(kind==='apron'){
  const cream=contrast.clone().lerp(milk,.15);
  wrap(-1.18,1.18,.478,.702,.014,(u,v,i,j)=>j===1?cream:tint(contrast,.78+.16*cos(u*19)),14,8);
  wrap(v=>-.79+.22*v,v=>.79-.22*v,.673,.81,.015,cream,8,5);
  for(let sign of [-1,1])wrap(sign*.47-.062,sign*.47+.062,.781,.906,.018,contrast,2,5);
  wrap(-1.26,1.26,.652,.686,.022,tint(contrast,.59),14,2);
  const pocket=tint(contrast,.40);
  wrap(-.51,.51,.545,.634,.021,pocket,8,4);
  wrap(-.51,.51,.62,.634,.025,cream,8,1);
  for(let side of [-1,1])wrap(.471*side,.471*side+.023,.564,.611,.024,cream,1,2);
  // Tools peek over the bound edge of each work apron.
  if(name==='gardener'||name==='vendor_flower'||name==='assistant_gardener'){
   const bloom=name==='vendor_flower'?ruby:dye('#ce825a');
   m.block([-.048,height+.667,.176],[.006,.078,.006],dye('#576537'));
   blossom(m,-.048,.705+height,.170,.023,bloom,milk);
   bead(m,-.035,.672+height,.177,.011,.015,.006,dye('#597544'),7,3);
  }else{
   for(let j=0;j<2;j++)m.block([-.04+j*.026,height+.662,.175],[.013,.083-j*.024,.013],j?bronze:milk);
  }
 }else{
  wrap(-.075,.026,.50,.883,.007,border,2,10);
  stitch(.034,.515,.859,binding);
  for(let i=0;i<3;i++)knob(-.014,.555+.092*i);
  if(kind==='bag'){
   wrap(v=>1.32-2.60*v,v=>1.53-2.6*v,.58,.902,.016,(u,v,i)=>i===0?glint:contrast,3,16);
   wrap(v=>1.48+3.53*v,v=>1.69+3.53*v,.58,.902,.016,contrast,3,20);
   wrap(-1.28,-1.067,.894,.927,.018,contrast,3,3);
   wrap(.782,1.978,.504,.668,.054,tint(contrast,.73),9,7);
   for(const side of [.782,1.978]){
    clothGrid(m,3,5,(u,v)=>{
     const y=.504+v*.164,r=radius(y)+.054*u;
     return [r*sin(side),height+y,.008+r*.898*cos(side),tint(contrast,.58)];
    });
   }
   wrap(.765,1.999,.59,.664,.061,contrast,9,4);
   wrap(.765,1.999,.586,.596,.063,glint,9,1);
   bead(m,.226,.594+height,.056,.016,.017,.015,bronze,8,4);
   wrap(-1.025,-.49,.63,.697,.014,tint(cloth,.74),4,3);
   wrap(-1.025,-.49,.697,.709,.015,glint,4,1);
  }else if(!sit&&name!=='musician'){
   wrap(-1.00,-.38,.528,.61,.013,tint(cloth,.84),5,3);
   wrap(-1.0,-.38,.605,.617,.014,binding,5,1);
  }
 }
 const hemY=bottom+.043-low;
 for(let j=0;j<19;j++){
  const t=tau*j/19,r=radius(hemY)+.003;
  const raised=hemY+.004*sin(3*t+seed);
  clothGrid(m,1,1,(u,v)=>[r*sin(t+.119*u),height+raised+.006*v,.003+.899*r*cos(t+.119*u),binding]);
 }
 if(child||/vendor|gardener/.test(name)){
  const a=.86,h=height+.565,r=radius(.565)+.018;
  for(let j=0;j<3;j++){
   const angle=a+j*.065;
   bead(m,r*sin(angle),h+.01*j,.008+r*.90*cos(angle),.006,.008,.006,glint,5,3);
  }
 }
 seatedLegs(m,name,origin,g);
 return finished(m);
}
export function tailor(name,part,g,material,style){
 const finish=material.name;
 if(part==='body'||part==='anim_torso'){
  if(finish==='HD figure felt'||finish==='HD figure paint')return tailoring(name,part,g,style,finish);
  return null;
 }
 const m=new Paper(),c=sourceColor(g);
 if(/^anim_(arm|elbow)_/.test(part))return sleeves(name,part,g,dye(style[2]));
 if(/^(anim_ankle|event_ankle|tap_foot)_/.test(part)||part==='stop_shoe'||name==='cyclist'&&part==='anim_leg_left')return footwear(m,name,part,g);
 if(part.startsWith('anim_leg_'))pant(m,[0,0,0],[0,-.20,0],c,.075);
 else if(part.startsWith('anim_knee_'))lowerLeg(m,[0,0,0],[0,-.18,0],c);
 else if(part.startsWith('event_hip_'))pant(m,[0,0,0],[0,0,.235],c,.071);
 else if(part.startsWith('event_knee_'))lowerLeg(m,[0,0,0],[0,-.33,0],c,.062);
 else if(part==='stop_shin')lowerLeg(m,[.25,.125,.299],[.27,-.065,.051],c,.06);
 else if(part==='stop_thigh')pant(m,[.12,.444,.001],[.25,.125,.299],c,.067);
 else return null;
 return finished(m);
}
