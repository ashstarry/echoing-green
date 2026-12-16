import {sculptResident} from './carved-residents.mjs';
import * as THREE from 'three';
import {Paper} from './paper-mesh.mjs';

// Leave the rest skeleton, body scale and limb sockets in their authored places.
// All trims are folded into the existing mesh for the body part they follow.
const fabric = {
  assistant_gardener:['beret','apron',0xbab398], gardener:['straw','apron',0x92a074],
  child_listener:['knit','scarf',0xdbaa51], child_runner:['knit','scarf',0xe9cb8c],
  garden_child:['straw','scarf',0xe1a869], kite_child:['cap','vest',0xe6ab6f],
  child_parent:['short','vest',0xbca77b], strolling_parent:['bob','shawl',0x6f928b],
  courier:['cap','bag',0xba8354], postman:['cap','bag',0xc39965],
  customer_one:['beret','scarf',0xe9b49a], customer_two:['cap','vest',0xb8ab8c],
  customer_three:['short','scarf',0x78a4a1], market_browser:['beret','bag',0xbd8b66],
  elder:['bun','shawl',0xcead80], listener:['bob','shawl',0xe3b27d],
  musician:['cap','scarf',0xc88b53], porch_resident:['short','vest',0xbca979],
  quiet_reader:['beret','scarf',0x759095], returning_resident:['short','scarf',0xf2cb9b],
  station_attendant:['cap','vest',0x7d9fa4], station_traveler:['straw','bag',0x926b51],
  vendor_bread:['cap','apron',0xe2d0a7], vendor_flower:['short','apron',0xdbbd87],
  vendor_lamp:['cap','apron',0xc9a36d], waiting_passenger:['cap','scarf',0xe3bd8c],
  waiting_passenger_2:['beret','vest',0x81a79d], water_companion:['knit','scarf',0xceac8d],
  water_visitor:['beret','shawl',0xe6bf86], cyclist:['cap','coat',0xddc18a]
};
const color=hex=>new THREE.Color(hex);
const linen=color(0xf6dfb4), shadow=color(0x493335), copper=color(0xbc8047);
const tau=Math.PI*2;
const around=(radius,y,t)=>[Math.sin(t)*radius,y,Math.cos(t)*radius];

function ribbon(mesh,radius,y,height,dye,span=tau,center=0){
  const n=Math.max(4,Math.ceil(20*span/tau));
  for(let i=0;i<n;i++){
    const t=center+span*(i/n-.5),u=t+span/n;
    const a=around(radius,y,t),b=around(radius,y,u);
    const c=around(radius-.002,y+height,u),d=around(radius-.002,y+height,t);
    mesh.quad(a,b,c,d,dye.clone().multiplyScalar(.90+.08*Math.cos(t*3)));
  }
}
function rosette(mesh,x,y,z,dye,size){
  const center=[x,y,z];
  for(let n=0;n<5;n++){
    const p=n*tau/5;
    const tip=[x+size*Math.sin(p),y+size*Math.cos(p),z+.006];
    const wing=sign=>[x+size*.70*Math.sin(p+sign*.49),y+size*.70*Math.cos(p+sign*.49),z+.013];
    mesh.face(center,wing(1),tip,dye);
    mesh.face(center,tip,wing(-1),dye.clone().lerp(linen,.47));
  }
  mesh.bead([x,y,z+.011],[size*.21,size*.21,.007],copper,5);
}
function faceDetails(mesh,style,name){
  const [hat,,accent]=style;
  const child=name.includes('child');
  const hair=name==='elder'?color(0xa89e93):color(name==='listener'?0x63392e:0x44322f);
  const blush=color(child?0xe78e73:0xd28a70);
  for(const side of [-1,1]){
    // Copper freckles and the dotted eyes remain at miniature scale.
    mesh.bead([side*.079,.091,.112],[child?.026:.020,.010,.008],blush,6);
    mesh.bead([side*.139,.115,.012],[.017,.026,.018],color(0xc7825e),6);
    mesh.bead([side*.056-.003,.129,.142],[.0037,.0037,.003],linen,5);
  }
  const fringe=hat==='short'||hat==='bob'||hat==='bun';
  if(fringe){
    for(let i=0;i<6;i++){
      const theta=(i-2.5)*.32;
      const y=.158+.019*Math.sin(i*2.4+name.length);
      const left=around(.123,.216,theta-.22),right=around(.123,.216,theta+.24);
      const end=around(.143,y,theta+.14),fold=around(.146,.197,theta);
      mesh.face(left,fold,end,hair);
      mesh.face(fold,right,end,hair.clone().multiplyScalar(1.3));
    }
  }
  if(hat==='cap'||hat==='straw'){
    const off=name==='musician'?-.03:0;
    ribbon(mesh,.155,.261+off,.025,shadow);
    ribbon(mesh,.157,.264+off,.006,linen);
    if(hat==='straw'){
      for(const radius of [.182,.208,.24]){
        const y=.241+Math.sqrt(1-(radius/.27)**2)*.020;
        mesh.solid(new THREE.TorusGeometry(radius,.0032,3,22).rotateX(Math.PI/2).translate(0,y,0),color(0x956635));
      }
    }
    if(['station_attendant','postman','courier'].includes(name)){
      mesh.bead([0,.28+off,.16],[.031,.031,.012],copper,8);
      mesh.block([0,.28+off,.173],[.039,.008,.004],linen);
    }
  }else if(hat==='beret'){
    ribbon(mesh,.147,.23,.027,shadow);
    ribbon(mesh,.15,.249,.006,color(accent));
    rosette(mesh,.118,.278,.157,color(name==='quiet_reader'?0x8eafa0:0xd07569),.041);
  }else if(hat==='knit'){
    ribbon(mesh,.166,.23,.011,color(accent).lerp(shadow,.44));
    for(let i=0;i<18;i++){
      const p=around(.166,.256,i*tau/18);
      mesh.block(p,[.008,.023,.004],linen,i*tau/18);
    }
  }else if(['vendor_flower','strolling_parent','listener','elder'].includes(name)){
    rosette(mesh,.125,.193,.065,color(name==='elder'?0xb68473:0xec967e),.044);
  }
}

function coat(mesh,style,origin,name){
  const [,kind,accent]=style,dye=color(accent);
  // Two edges of the folded hem. Torso pivots are 0.54 above the rigid coat origin.
  ribbon(mesh,.190,origin+.455,.028,shadow.clone().lerp(dye,.4));
  ribbon(mesh,.191,origin+.477,.008,dye.clone().lerp(linen,.24));
  const tab=(x,y,z,w,h,c)=>mesh.block([x,origin+y,z],[w,h,.009],c);
  const trim=dye.clone().lerp(linen,.35);
  // Top stitching follows the curved hem. These are facets on the existing coat.
  for(let j=0;j<19;j++){
    const t=tau*(j+.13)/19,u=t+.139;
    mesh.quad(around(.192,origin+.462,t),around(.192,origin+.462,u),around(.192,origin+.467,u),around(.192,origin+.467,t),trim);
  }
  if(kind==='bag'||kind==='vest'){
    for(let j=0;j<7;j++){
     const p=(r,f)=>around(.194,origin+.82-.19*r,.75-1.47*r+f);
     mesh.quad(p(j/7,-.07),p((j+1)/7,-.07),p((j+1)/7,.07),p(j/7,.07),kind==='bag'?color(0x734831):dye);
    }
    tab(.091,.714,.177,.04,.028,copper);
  }else if(kind==='scarf'){
    const wool=dye.clone().multiplyScalar(.89);
    for(let j=0;j<3;j++){
     const x=.039+j*.018;
     mesh.face([x,origin+.731,.199],[x+.015,origin+.733,.199],[x-.004,origin+.701,.198],wool);
    }
  }
  if(kind==='apron'){
    tab(0,.608,.205,.170,.091,dye.clone().multiplyScalar(.8));
    tab(0,.649,.211,.175,.016,linen);
    tab(-.066,.692,.213,.012,.088,name==='vendor_lamp'?copper:color(0x536a5f));
    if(name!=='vendor_lamp')rosette(mesh,-.067,origin+.731,.218,color(0xe99880),.024);
  }else if(kind==='bag'){
    tab(0,.586,.191,.123,.058,color(0x804c36));
    tab(0,.625,.194,.133,.026,dye);
    mesh.bead([0,origin+.612,.202],[.013,.013,.007],linen,6);
  }else{
    for(let k=0;k<3;k++){
      const y=.56+.083*k,z=.191-k*.005;
      mesh.bead([-.02,origin+y,z],[.016,.016,.009],shadow,6);
      mesh.bead([-.021,origin+y+.002,z+.006],[.009,.009,.005],copper,5);
    }
    if(kind==='shawl'||kind==='vest'){
      for(const side of [-1,1]){
        const a=[side*.117,origin+.865,.121],b=[side*.020,origin+.768,.172];
        const c=[side*.017,origin+.798,.178],d=[side*.097,origin+.885,.128];
        mesh.quad(a,b,c,d,dye.clone().lerp(linen,.30));
      }
    }else if(kind==='scarf'){
      for(let k=0;k<3;k++)tab(.072,.721+.014*k,.191,.073,.006,k===1?dye:shadow);
    }
  }
}
function boot(mesh){
  mesh.block([0,-.075,.064],[.138,.019,.242],color(0x3e302e));
  mesh.block([0,-.062,.067],[.141,.008,.244],color(0x947655));
  mesh.block([0,.011,.092],[.102,.008,.033],color(0x61463a));
}
function cuff(mesh,accent,side){
  const sign=side==='left'?1:-1;
  const band=new THREE.CylinderGeometry(.059,.056,.035,10,1,true).rotateX(-.42).translate(.006*sign,-.135,.066);
  mesh.solid(band,color(accent).lerp(linen,.19));
  const lip=new THREE.CylinderGeometry(.057,.058,.009,10,1,true).rotateX(-.42).translate(.006*sign,-.151,.073);
  mesh.solid(lip,shadow);
}

// Keep the authored mitten's exact center and radius. At the widest camera
// zoom a hand spans a handful of pixels. A smooth 12-sided ellipsoid leaves
// the geometry budget for silhouettes, hems, faces and folded garments.
function sleeveShell(g){
  const {position:p,color:c}=g.attributes;
  if(p.count!==924||!g.index)return null;
  const skin=[];
  for(let i=0;i<p.count;i++)if(c.getX(i)>.64&&c.getX(i)<.71&&c.getY(i)>.29&&c.getY(i)<.36&&c.getZ(i)>.09&&c.getZ(i)<.15)skin.push(i);
  if(skin.length!==590)return null;
  const bounds=new THREE.Box3(),v=new THREE.Vector3();
  for(const i of skin)bounds.expandByPoint(v.fromBufferAttribute(p,i));
  const radii=bounds.getSize(v).multiplyScalar(.5);
  if(radii.length()>.102||radii.length()<.06)return null;
  const center=bounds.getCenter(new THREE.Vector3());
  const isHand=new Set(skin);
  const paper=new Paper(g);
  paper.indices=paper.indices.filter(index=>!isHand.has(index));
  paper.solid(new THREE.SphereGeometry(1,12,8).scale(...radii.toArray()).translate(...center.toArray()),new THREE.Color(.673,.322,.12));
  return paper;
}

// The master has 960 triangles even in each tiny bead. Preserve the six
// extrema of a turned bead and its dye, spending the most facets on the
// cheek silhouette. Reject anything with a different topology, nonuniform
// paint or a shape which isn't actually an ellipsoid (e.g. the elder).
export function turnedHead(g){
  const p=g.attributes.position,c=g.attributes.color;
  const count=590,end=3*count;
  if(!c||!g.index||p.count<end)return null;
  const beads=[],bounds=new THREE.Box3(),v=new THREE.Vector3(),base=new THREE.Vector3();
  for(let start=0;start<end;start+=count){
    bounds.makeEmpty();
    base.set(0,0,0);
    for(let i=start;i<start+count;i++){
      bounds.expandByPoint(v.fromBufferAttribute(p,i));
      base.add(v.fromBufferAttribute(c,i));
    }
    base.multiplyScalar(1/count);
    const center=bounds.getCenter(new THREE.Vector3()),r=bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
    if(Math.min(r.x,r.y,r.z)<.01||Math.max(r.x,r.y,r.z)>.25)return null;
    for(let i=start;i<start+count;i++){
      if(Math.abs(v.fromBufferAttribute(p,i).sub(center).divide(r).lengthSq()-1)>.018)return null;
      if(v.fromBufferAttribute(c,i).distanceToSquared(base)>.0025)return null;
    }
    beads.push({center,r,dye:new THREE.Color(base.x,base.y,base.z)});
  }
  const ix=g.index.array;
  let removed=0;
  for(let i=0;i<ix.length;i+=3){
    const n=Number(ix[i]<end)+Number(ix[i+1]<end)+Number(ix[i+2]<end);
    if(n&&n!==3)return null;
    if(n)removed++;
  }
  if(removed!==2880)return null;
  const paper=new Paper(g);
  for(const k of ['vertices','normals','colors'])paper[k].splice(0,end*3);
  paper.indices=paper.indices.filter(i=>i>=end).map(i=>i-end);
  for(const {center,r,dye} of beads){
    const tiny=r.x<.07;
    const bead=new THREE.SphereGeometry(1,tiny?12:20,tiny?8:14);
    paper.solid(bead.scale(r.x,r.y,r.z).translate(center.x,center.y,center.z),dye);
  }
  return paper;
}

export function dressResident(batch,geometry,material){
  const [,id,part]=batch.split('/');
  if(!id?.startsWith('resident.'))return geometry;
  const sculpt=sculptResident(id.slice(9),part,geometry,material,fabric[id.slice(9)]);
  if(sculpt)return sculpt;
  if(part==='anim_head'&&material.name==='HD paper'&&geometry.attributes.position.count===332){
    const eyes=new Paper();
    for(const side of [-1,1])eyes.bead([side*.055,.125,.133],[.0125,.0135,.0095],color(0x26232b),8);
    return eyes.finish();
  }
  if(material.name!=='HD figure paint')return geometry;
  const name=id.slice(9),style=fabric[name];
  if(!style){
    if(!name.startsWith('upper_diner')||part!=='pose_05')return geometry;
    const diner=new Paper(geometry);
    for(const sign of [-1,1])diner.face([sign*.13,.914,.086],[sign*.085,.944,.108],[0,.824,.143],linen);
    return diner.finish();
  }
  const add=part==='anim_head'?p=>faceDetails(p,style,name)
    :part==='body'||part==='anim_torso'?p=>coat(p,style,part==='body'?0:-.54,name)
    :part.startsWith('anim_ankle')?boot
    :part.startsWith('anim_elbow')?p=>cuff(p,style[2],part.split('_').at(-1)):null;
  if(!add)return geometry;
  const reduced=part==='anim_head'?turnedHead(geometry):part.startsWith('anim_elbow')?sleeveShell(geometry):null;
  const paper=reduced||new Paper(geometry);
  add(paper);
  if(part.startsWith('anim_elbow')&&reduced){
   const side=part.endsWith('left')?1:-1;
   paper.bead([-.020*side,-.164,.112],[.018,.023,.017],color(0xe6a977),7);
  }
  return paper.finish();
}
