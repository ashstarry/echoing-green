import * as THREE from 'three';
import {createPavingSupport} from './foot-support.mjs';
import {refineFoxModel} from './fox-model.mjs';
import {foxPose} from './fox-behavior.mjs';
import {LENGTHS,RADII,RESIDENT_REACH,TAIL_GAP,outdoors,residentPoint,otherResidents} from './fox-tail.mjs';
const tau=2*Math.PI;
const limitBend=x=>Math.max(-.51,Math.min(.51,x));
const PITCH=new THREE.Vector3(0,0,-1),UP=new THREE.Vector3(0,1,0),ROLL=new THREE.Vector3(1,0,0);
// Four hinges carry one continuous brush. A single ring of vertices
// straddles each joint, so a sharp bend cannot open a wedge in the coat.
export function paperTail(pivot,sourceMaterial){
 if(!pivot)return [];
 for(const child of pivot.children)child.visible=false;
 const mat=new THREE.MeshStandardMaterial({name:'HD fox felt',vertexColors:true,roughness:.93,flatShading:true});
 const lengths=LENGTHS,joints=[];let parent=pivot;
 for(let i=0;i<lengths.length;i++){
  const joint=new THREE.Group();joint.name='paper-tail-fold-'+i;parent.add(joint);
  if(i)joint.position.x=lengths[i-1];
  joints.push(joint);parent=joint;
 }
 const sides=10,radii=RADII;
 const g=new THREE.BufferGeometry(),pos=new THREE.BufferAttribute(new Float32Array(sides*radii.length*3),3);
 const normal=new THREE.BufferAttribute(new Float32Array(pos.array.length),3);
 const col=[],tri=[],rings=[];
 pos.setUsage(THREE.DynamicDrawUsage);normal.setUsage(THREE.DynamicDrawUsage);
 for(let row=0;row<radii.length;row++)for(let j=0;j<sides;j++){
  const a=j*tau/sides;
  rings.push(new THREE.Vector3(0,Math.cos(a),Math.sin(a)*.89));
  const color=new THREE.Color(row>6||row===6&&j%3!==0?0xffe0ab:row<3?0xac5229:0xda7934);
  color.multiplyScalar(.92+.1*Math.cos(a)+.045*Math.sin(row*4+j*5));col.push(...color.toArray());
  if(row){
   const i=row*sides+j,k=row*sides+(j+1)%sides;
   tri.push(i-sides,k-sides,k, i-sides,k,i);
  }
 }
 for(let j=1;j<sides-1;j++){
  const last=(radii.length-1)*sides;
  tri.push(0,j+1,j,last,last+j,last+j+1);
 }
 g.setAttribute('position',pos);g.setAttribute('normal',normal);
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 g.setIndex(tri);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),.80);
 const mesh=new THREE.Mesh(g,mat);mesh.name='fox-brush';mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData.deforms=true;pivot.add(mesh);
 const q=new THREE.Quaternion(),mid=new THREE.Quaternion(),tip=new THREE.Vector3(),n=new THREE.Vector3(),step=new THREE.Vector3();
 function ring(row,rotation){
  for(let j=0;j<sides;j++){
   const k=row*sides+j;
   n.copy(rings[k]).normalize().applyQuaternion(rotation);
   normal.setXYZ(k,n.x,n.y,n.z);
   n.copy(rings[k]).multiplyScalar(radii[row]).applyQuaternion(rotation).add(tip);
   pos.setXYZ(k,n.x,n.y,n.z);
  }
 }
 joints.deform=()=>{
  tip.set(0,0,0);q.identity();
  for(let i=0;i<4;i++){
   mid.copy(q);q.multiply(joints[i].quaternion);
   ring(2*i,i?mid.slerp(q,.5):q);
   step.set(lengths[i]*.5,0,0).applyQuaternion(q);
   tip.add(step);ring(2*i+1,q);tip.add(step);
  }
  ring(8,q);pos.needsUpdate=true;normal.needsUpdate=true;
 };
 joints.deform();return joints;
}

// Keep the wide, loose travelling wave in open space. When that exact
// wave would sweep into somebody, carry the brush higher over the strip
// reserved by the planner. Solve on the same four links as the mesh.
function brushClearance(tail,folds){
 const q=new THREE.Quaternion(),step=new THREE.Vector3(),points=[];
 const links=[tail,...folds],free=links.map(()=>new THREE.Quaternion());
 const high=[0,1.32,.18,-.07,-.17].map(a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a));
 let raised=0;
 function pose(u){
  for(let i=0;i<links.length;i++)links[i].quaternion.copy(free[i]).slerp(high[i],u);
 }
 function fits(scale,margin){
  let x=tail.position.x*scale,y=-tail.position.z*scale;
  q.copy(tail.quaternion);
  for(let i=0;i<folds.length;i++){
   q.multiply(folds[i].quaternion);
   step.set(LENGTHS[i]*scale/2,0,0).applyQuaternion(q);
   const dx=step.x,dy=-step.z,len=dx*dx+dy*dy;
   for(let j=i*2;j<i*2+2;j++){
    const r=RESIDENT_REACH+margin+scale*Math.max(RADII[j],RADII[j+1]);
    for(let k=0;k<points.length;k+=2){
     const u=points[k]-x,v=points[k+1]-y,t=Math.min(1,Math.max(0,(u*dx+v*dy)/(len||1)));
     if((u-t*dx)**2+(v-t*dy)**2<r*r)return false;
    }
    x+=dx;y+=dy;
   }
  }
  return true;
 }
 return (s,m,dt,scale)=>{
  if(!m?.p||!folds.length)return;
  const c=Math.cos(m.yaw),n=Math.sin(m.yaw);points.length=0;
  function include(p){
   const dx=p[0]-m.p[0],dy=p[1]-m.p[1];
   if(Math.abs(p[2]-m.p[2])<1&&dx*dx+dy*dy<3.24)points.push(dx*c+dy*n,dy*c-dx*n);
  }
  for(const a of s.actors)if(outdoors(s,a))include(residentPoint(s,a));
  for(const p of otherResidents(s))include(p);
  if(!raised&&(!points.length||fits(scale,TAIL_GAP+.04)))return;
  for(let i=0;i<links.length;i++)free[i].copy(links[i].quaternion);
  // Keep a little lead for the next frame. Release the lift gradually.
  raised=Math.max(0,raised-2.5*dt);
  pose(raised);
  if(!fits(scale,TAIL_GAP+.04)){
   let lo=raised,hi=1;
   for(let i=0;i<7;i++){
    const mid=(lo+hi)/2;pose(mid);
    if(fits(scale,TAIL_GAP+.025))hi=mid;else lo=mid;
   }
   raised=hi;pose(raised);
  }
 };
}
export function createFoxView({entities,parts,nav}){
 const id='animal.garden_fox',root=entities.get(id),model=refineFoxModel(root,parts),base=new Map([...parts].filter(([k])=>k.startsWith(id+'/')).map(([k,p])=>[k,{q:p.quaternion.clone(),p:p.position.clone()}]));
 const tail=parts.get(id+'/tail');let sourceMaterial;tail?.traverse(o=>{if(o.isMesh&&!sourceMaterial)sourceMaterial=[o.material].flat().find(m=>m.name==='WEB paper');});const folds=paperTail(tail,sourceMaterial);
 const protectBrush=brushClearance(tail,folds);
 const previousFold=new THREE.Quaternion(),foldTarget=new THREE.Quaternion(),turn=new THREE.Euler();
 let curl=0,side=1;
 function rotate(name,axis,angle){const p=parts.get(id+'/'+name),b=base.get(id+'/'+name);if(p&&b)p.quaternion.copy(b.q).multiply(new THREE.Quaternion().setFromAxisAngle(axis,angle));}
 const paving=createPavingSupport(nav?.activities?.paving),solePoints=new Map(),box=new THREE.Box3(),pieceBox=new THREE.Box3();
 // The sole of each leg is the bottom of its lowest piece (the paw), followed through the knee as it bends; the
 // reach (hip to sole, straight leg) sets the leg angle that puts that paw at a given distance under the hip.
 const reachOf=new Map();
 for(let leg=0;leg<4;leg++){
  const node=parts.get(id+'/leg_'+leg);if(!node)continue;node.updateWorldMatrix(true,true);const inverse=node.matrixWorld.clone().invert();let lowest=null,low=Infinity;
  node.traverse(o=>{if(!o.isMesh||!o.visible)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();pieceBox.copy(o.geometry.boundingBox).applyMatrix4(inverse.clone().multiply(o.matrixWorld));if(pieceBox.min.y<low){low=pieceBox.min.y;lowest=o;}});
  if(!lowest)continue;const b=lowest.geometry.boundingBox;reachOf.set(leg,Math.max(.05,-low));
  solePoints.set(leg,{mesh:lowest,local:[[b.min.x,b.min.z],[b.max.x,b.min.z],[b.min.x,b.max.z],[b.max.x,b.max.z]].map(([x,z])=>new THREE.Vector3(x,b.min.y,z))});
 }
 const soleWorld=leg=>{const sole=solePoints.get(leg);if(!sole)return null;sole.mesh.updateWorldMatrix(true,false);return sole.local.map(p=>sole.mesh.localToWorld(p.clone()));};
 // The odometry drives the broad step. Use the actual sole to cancel the
 // remaining few millimetres caused by paw length and body bank in stance.
 const pins=Array.from({length:4},()=>({locked:false,x:0,z:0,delta:new THREE.Vector3()}));
 const parentInv=new THREE.Matrix3();
 let gaitWeight=0;let lastLegs=[];let locomoting=false;let sit=0;
 // Distance-driven footfalls. Diagonal pairs (0+3, 1+2) alternate on one clock that advances with the ground the fox
 // covers (STRIDE per full cycle; DUTY = stance share). A paw in stance is put down at a point of the ground and stays
 // there: that point is kept in an odometry frame (the fox's travelled distance laid along its heading, plus its yaw),
 // and every frame the leg is pitched and rolled so the paw reaches it, also while the path curves. A paw in swing is
 // carried in a raised arc from where it left the ground to the next footfall under the hip.
 const STRIDE=.53,DUTY=.57,LIFT=.043,TURN_REACH=.135,legLength=reachOf;
 // Front and hind feet arrive at different instants. The offset shrinks
 // toward diagonal trot as the animal picks up speed.
 let pace=0,lean=0,pride=0,tailLoad=0;
 const tailWaves=[0,0,0,0],tailHeights=[0,0,0,0];
 const phaseAt=leg=>[0,.25+.25*pace,.5,-.25*(1-pace)][leg];
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},wrap=u=>((u%1)+1)%1;
 // cur[leg]: paw offset from its hip in the body frame (x forward, z toward local +z, world units), lift h, swing 0..1.
 const cur=Array.from({length:4},()=>({x:0,z:0,h:0,swing:0})),feet=Array.from({length:4},()=>({stance:true,plant:null,from:null,start:0,dir:1}));
 let walk=null,settle=null;const odo={x:0,y:0,yaw:0,dist:0};
 // Transfer a raised paw to the next stride at its current height.
 const rendered=Array.from({length:4},()=>({gesture:0,height:0}));
 const toBody=(wx,wy)=>{const dx=wx-odo.x,dy=wy-odo.y,c=Math.cos(odo.yaw),n=Math.sin(odo.yaw);return {f:-dx*c-dy*n,l:dx*n-dy*c};};
 const toOdo=(f,l)=>{const c=Math.cos(odo.yaw),n=Math.sin(odo.yaw);return {x:odo.x-f*c+l*n,y:odo.y-f*n-l*c};};
 // All poses share the same smoothing and contact solver. Never offset
 // the entity root here, so repeated presentation frames cannot add height.
 const displayed={headPitch:0,headTurn:0,tail:0,front:0,back:0,lift:0,paw:0,groom:0,
  sit:0,beg:0,bob:0,lie:0,shake:0,crouch:0};
 return{frame(s,dt=1/60){if(!root)return;const target=foxPose(s),alpha=1-Math.exp(-Math.min(.1,Math.max(0,dt))*16);for(const key of Object.keys(displayed))displayed[key]+=((target[key]||0)-displayed[key])*alpha;const p=displayed,m=s.movers?.[id],f=s.foxBehavior;
 // One final owner for the four legs. A fading grooming/paw pose must never
 // replace a travelling fox's gait with its rest transforms.
 locomoting=!!m&&m.speed>.02&&(f?.phase==='walk'||f?.suspended&&s.musicCircle?.phase==='approach');
 const wanted=locomoting?Math.min(1,m.strideWeight??1):0;gaitWeight+=(wanted-gaitWeight)*alpha;if(gaitWeight<.00001)gaitWeight=0;
 const dist=m?.distance||0,clock=f?.clock||0;
 pace+=((locomoting?ease(((m?.speed||0)-.26)/.47):0)-pace)*alpha;
 const greeting=f?.phase==='greet',friendly=greeting||f?.phase==='play';
 const excited=!!(friendly||f?.goalMode==='greet'&&locomoting||f?.command==='greet');
 pride+=((excited?1:0)-pride)*alpha;
 const seaUp=[s.setPiece,s.retiringPiece].some(v=>v?.kind==='sea');
 sit=p.sit+(seaUp?p.lie:0);
 const lie=seaUp?0:p.lie,beg=p.beg,up=p.lift,dip=p.crouch;
 // Forepaws rise as a pair. A single paw turns in under the muzzle to groom.
 const ask=1.89*beg+.13*p.bob;
 const poses=[p.front+ask+1.28*p.groom,p.back,p.front+ask,p.back];
 lastLegs=[];
 const rootScale=root.getWorldScale(new THREE.Vector3()).x||1,hips=[0,1,2,3].map(leg=>{const r=base.get(id+'/leg_'+leg)?.p;return r?{f:-r.x*rootScale,l:r.z*rootScale}:{f:0,l:0};});
 // The odometry follows the fox's real displacement (sideways shuffles and turns on the spot included); a fox whose
 // distance advances without a position (a bare rig) is carried along its heading instead.
 if(m){const step=dist-odo.dist,px=m.p?.[0],py=m.p?.[1],moved=odo.px!==undefined&&Number.isFinite(px)?Math.hypot(px-odo.px,py-odo.py):0;odo.dist=dist;odo.dyaw=odo.real||odo.px!==undefined?Math.atan2(Math.sin((m.yaw??0)-odo.yaw),Math.cos((m.yaw??0)-odo.yaw)):0;odo.yaw=m.yaw??0;
  if(moved>1e-7){odo.real=true;if(moved<.5){odo.x+=px-odo.px;odo.y+=py-odo.py;}}else if(!odo.real&&Math.abs(step)<.5){odo.x+=-Math.cos(odo.yaw)*step;odo.y+=-Math.sin(odo.yaw)*step;}
  if(Number.isFinite(px)){odo.px=px;odo.py=py;}}
 if(locomoting){
  // first frame of a walk: pair 0+3 at mid-stance, pair 1+2 at mid-swing, each from wherever its paw now is
  if(!walk){walk={u:0,last:dist};for(let leg=0;leg<4;leg++){const ft=feet[leg],u=wrap(DUTY/2+phaseAt(leg));ft.stance=u<DUTY;const h=hips[leg],g=rendered[leg].gesture;
   if(g){const sc=parts.get(id+'/leg_'+leg)?.parent?.getWorldScale(new THREE.Vector3()).y||1,rch=legLength.get(leg)??.367,b=Math.asin(Math.max(-.8,Math.min(.8,cur[leg].x/sc/rch)));cur[leg].x=Math.sin(b+g)*rch*sc;}
   cur[leg].h=rendered[leg].height;
   if(ft.stance){const o=toOdo(h.f+cur[leg].x,h.l+cur[leg].z);ft.plant=o;ft.drop=cur[leg].h;}else{ft.from={x:cur[leg].x,z:cur[leg].z};ft.fromH=cur[leg].h;ft.u0=u;}}}settle=null;
  // the clock also runs with the turn (TURN_REACH of ground per radian), so a curving fox takes quicker, shorter steps
  // instead of letting its planted paws drift far out to the side
  if(dist!==walk.last)walk.dir=dist>walk.last?1:-1;const dir=walk.dir??1;walk.u+=(dist-walk.last+dir*TURN_REACH*Math.abs(odo.dyaw||0))/STRIDE;walk.last=dist;
  for(let leg=0;leg<4;leg++){const ft=feet[leg],u=wrap(walk.u+DUTY/2+phaseAt(leg)),stance=u<DUTY,h=hips[leg];
   if(stance&&!ft.stance){const o=toOdo(h.f+cur[leg].x,h.l+cur[leg].z);ft.plant=o;ft.drop=cur[leg].h;}
   if(!stance&&ft.stance){ft.from={x:cur[leg].x,z:cur[leg].z};ft.fromH=cur[leg].h;ft.u0=u;}
   ft.stance=stance;
   // (a paw that was still raised when it became a stance paw is lowered straight down onto its point)
   if(stance){const b=toBody(ft.plant.x,ft.plant.y);ft.drop=(ft.drop||0)>.009?ft.drop*Math.exp(-Math.max(0,dt)*20):0;cur[leg]={x:b.f-h.f,z:b.l-h.l,h:ft.drop,swing:0};}
   else{// swing progress from where the paw left the ground to the end of swing in the direction of travel
    const q=Math.max(0,Math.min(1,dir>0?(u-ft.u0)/Math.max(.05,1-ft.u0):(ft.u0-u)/Math.max(.05,ft.u0-DUTY))),target=dir*STRIDE*DUTY/2,e=ease(q),arc=Math.sin(Math.PI*q)**2;
    cur[leg]={x:ft.from.x+(target-ft.from.x)*e,z:ft.from.z*(1-e),h:Math.max(Math.min(LIFT*(.80+.23*pace),.24*(legLength.get(leg)??.367))*(leg%2?.88:1)*arc,(ft.fromH||0)*(1-e)),swing:arc};}
  }
 }else{
  if(walk||!settle&&cur.some(c=>Math.abs(c.x)>.002||Math.abs(c.z)>.002||c.h>.002)){walk=null;const first=cur[0].h+cur[3].h>cur[1].h+cur[2].h+1e-6||Math.abs(cur[0].h+cur[3].h-cur[1].h-cur[2].h)<1e-6&&Math.abs(cur[0].x)+Math.abs(cur[3].x)>=Math.abs(cur[1].x)+Math.abs(cur[2].x)?[0,3]:[1,2];settle={t:0,first,from:cur.map(c=>({...c}))};}
  if(settle){settle.t=Math.min(1,settle.t+Math.max(0,dt)/.6);for(let leg=0;leg<4;leg++){const from=settle.from[leg],local=settle.first.includes(leg)?settle.t*2:settle.t*2-1,e=ease(local),lift=Math.min(1,Math.hypot(from.x,from.z)/(STRIDE*DUTY/2))*(local>0&&local<1?Math.sin(Math.PI*local):0);cur[leg]={x:from.x*(1-e),z:from.z*(1-e),h:from.h*(1-e)+LIFT*.8*lift,swing:Math.max(from.swing*(1-e),lift)};}if(settle.t>=1){settle=null;for(const c of cur){c.x=0;c.z=0;c.h=0;c.swing=0;}}}
  for(const ft of feet){ft.stance=true;ft.plant=null;ft.drop=0;ft.fromH=0;}
 }
 const stepping=locomoting||!!settle;
 const phase=(walk?.u||0)*2*Math.PI,weight=walk?ease(Math.abs(walk.u)*3)*gaitWeight:0;
 const bob=(.007+.009*pace)*Math.cos(2*phase-.45)*weight;
 const rollBody=Math.sin(phase)*(.058-.031*pace)*weight;
 const turnRate=dt>1e-5&&locomoting?Math.max(-1,Math.min(1,(odo.dyaw||0)/dt)):0;
 lean+=(turnRate-lean)*alpha;
 for(let leg=0;leg<4;leg++){
  const name='leg_'+leg,node=parts.get(id+'/'+name),rest=base.get(id+'/'+name),scale=node?.parent?.getWorldScale(new THREE.Vector3()).y||1,reach=legLength.get(leg)??.367,step=Math.asin(Math.max(-.8,Math.min(.8,cur[leg].x/scale/reach))),roll=-Math.asin(Math.max(-.45,Math.min(.45,cur[leg].z/scale/reach))),gesture=poses[leg]*(1-Math.min(1,gaitWeight));
  // Fold the wrist and hock in opposite directions. Counter-rotate the
  // upper link so the paw still lands on the point chosen by the foot clock.
  const knee=model?.knees.get(leg),front=leg%2===0;
  const fold=front?-.45*lie-.32*dip:1.74*sit+1.82*lie+.55*dip;
  const flex=knee?fold+cur[leg].swing*(front?.48:-.42)+(front?.26*Math.abs(gesture):0):0;
  if(knee)knee.rotation.z=flex;
  const shoulder=step+gesture+(front?.85*lie-.12*sit:.14*sit-.24*lie)+Math.atan2(.19*Math.sin(flex),.177+.19*Math.cos(flex));
  rotate(name,PITCH,shoulder);
  const foot=model?.paws.get(leg);
  if(foot)foot.rotation.z=(shoulder-flex)*.7-cur[leg].swing*.11;
  const inward=front?(leg===0?1:-1)*.218*beg:0;
  if(node)node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ROLL,roll+inward));
  const swing=cur[leg].h;
  // Translate the shoulders with the chest. The wrist folds toward the
  // sternum, and both paw centres meet just outside their half-widths.
  const clear=front?(.46*beg+.042*p.bob+(leg===0?.268*p.groom:0)):0;
  let soleY=null,floorY=null;
  if(node&&rest){
   node.position.copy(rest.p);
   if(front)node.position.x+=.036*sit+.114*beg-.032*p.front;
   else node.position.x+=.034*sit;
   const sole=solePoints.get(leg);
   if(sole){
    const pts=soleWorld(leg),wx=pts.reduce((v,p)=>v+p.x,0)/pts.length,wz=pts.reduce((v,p)=>v+p.z,0)/pts.length;
    const pin=pins[leg];
    if(model&&locomoting&&odo.real&&feet[leg].stance&&swing<.003){
     if(!pin.locked){pin.x=wx;pin.z=wz;pin.locked=true;}
     parentInv.setFromMatrix4(node.parent.matrixWorld).invert();
     pin.delta.set(pin.x-wx,0,pin.z-wz).applyMatrix3(parentInv).clampLength(0,.03);
    }else{
     pin.locked=false;
     pin.delta.multiplyScalar(Math.exp(-Math.max(0,dt)*27));
    }
    node.position.x+=pin.delta.x;node.position.z+=pin.delta.z;
    const support=paving?.highest([wx-.07,wx+.07,-wz-.07,-wz+.07]);const expected=(m?.p?.[2]??root.getWorldPosition(new THREE.Vector3()).y)+.03;floorY=support!==null&&support!==undefined&&Math.abs(support-expected)<.18?support:expected;soleY=Math.min(...pts.map(p=>p.y));
    const desired=floorY+.008+swing+clear+up*scale;
    node.position.y+=(desired-soleY)/scale;soleY=desired;
   }else{pins[leg].locked=false;pins[leg].delta.set(0,0,0);node.position.y+=swing+clear+up;}
  }
  rendered[leg].gesture=gesture;rendered[leg].height=swing+clear;
  lastLegs.push({angle:shoulder,flex,roll,offset:[cur[leg].x,cur[leg].z],stance:feet[leg].stance&&locomoting,lift:swing,soleY,floorY});
 }
 const breath=.0045*Math.sin(s.time*3.25)*(1-weight);
 const tilt=rollBody+.075*lean+.27*p.shake,stretch=p.front*.64;
 if(model){
  model.torso.rotation.set(tilt,lean*.05+.18*p.shake,
   -.54*sit-.56*beg+.115*p.bob+stretch+.024*Math.sin(phase*2)*weight);
  model.torso.position.set(.015+.055*sit+.069*beg,
   .445-.082*sit+.075*beg-.039*p.bob-.215*lie+up-.057*dip-.13*p.front+bob+breath,-.014*tilt);
 }
 const headNode=parts.get(id+'/head'),headBase=base.get(id+'/head');
 if(headNode&&headBase){
  headNode.position.copy(headBase.p);
  headNode.position.x+=.063*sit+.178*beg-.03*p.front-.025*p.bob;
  headNode.position.y+=.085*sit+.147*beg-.069*p.bob-.225*lie+up-.055*dip
    +bob*.36+.7*breath-.29*p.front-.067*p.groom;
 }
 const tailNode=parts.get(id+'/tail'),tailBase=base.get(id+'/tail');
 if(tailNode&&tailBase){tailNode.position.copy(tailBase.p);tailNode.position.y+=bob*.85+breath+up;}
 // A wave belongs to the resident action system. Never accumulate
 // extra rotations on a neighbour's joints from this view.
 rotate('head',PITCH,-p.headPitch+.022*weight*Math.cos(phase*2+.3));
 if(headNode){
  headNode.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP,p.headTurn+.15*lean));
  headNode.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ROLL,
    .12*pride*Math.sin(s.time*2.4)+.18*p.shake+.16*p.groom+.032*Math.sin(phase)*weight));
 }
 // The base leads, the ivory tip follows. A turn sweeps the brush outward.
 // Bends propagate even when standing still or listening to the musician.
 const flick=Math.pow(Math.max(0,Math.sin(s.time*1.96+.3)),6)*Math.sin(s.time*8.1);
 const wag=p.tail+.24*weight*Math.sin(phase-.55)+.14*flick*(1-weight)-lean*.35;
 const carried=.44*pride+.13*weight-.27*p.groom-.15*lie;
 tailLoad+=(carried-tailLoad)*alpha;
 // Latch the side through the release, including interrupted holds. The
 // upright greeting has the same curl as an ordinary sit, at every bob.
 const amount=Math.min(1,sit+lie);
 if(curl<.001)side=m?.tailSide||1;
 curl+=Math.max(-2.45*dt,Math.min(2.45*dt,amount-curl));
 rotate('tail',UP,limitBend(wag*.66)*(1-curl));
 const tailStep=1-Math.exp(-Math.min(.1,Math.max(0,dt))*16);
 let yawIn=wag,upIn=tailLoad+.049*Math.sin(s.time*2.8)+.045*weight*Math.cos(2*phase);
 for(const [i,joint] of folds.entries()){
  tailWaves[i]+=(yawIn-tailWaves[i])*tailStep;
  tailHeights[i]+=(upIn-tailHeights[i])*tailStep;
  yawIn=tailWaves[i];upIn=tailHeights[i];
  joint.rotation.set(0,limitBend(yawIn*(.34+i*.11)+.035*Math.sin(s.time*3.1-i*.7)),
   [.22,.18,-.13,-.22][i]+upIn*[.78,.42,-.36,-.40][i]+.045*Math.sin(s.time*4.1-i*.64));
 }
 // The hinge belongs inside the carved rump, including while sitting or
 // lifting both forepaws. Rotating a detached world point opened a base gap.
 if(model&&tailNode)tailNode.position.set(.26,-.023,0).applyQuaternion(model.torso.quaternion).add(model.torso.position);
 if(curl>0&&tailNode){
  // Specify absolute headings along the flank. The first link absorbs
  // the changing rump height, leaving the thick middle above the paving.
  const drop=Math.asin(Math.max(-.55,Math.min(.55,(.168-tailNode.position.y)/LENGTHS[0])));
  const tip=Math.sin(s.time*3.25);
  previousFold.identity();
  for(const [i,joint] of folds.entries()){
   const yaw=[1.62,2.42,3.08,3.49+.062*tip][i]*side;
   foldTarget.setFromEuler(turn.set(0,yaw,[drop,0,.012,.035+.04*tip][i]));
   joint.quaternion.slerp(previousFold.invert().multiply(foldTarget),curl);
   previousFold.copy(foldTarget);
  }
 }
 protectBrush(s,m,dt,rootScale);
 folds.deform?.();
 },snapshot:()=>({sit,legModel:model?{length:model.legLength,knees:model.knees.size}:null,tailFolds:folds.length,foldAngles:folds.map(j=>j.rotation.y),tailLift:folds.map(j=>j.rotation.z),pose:{...displayed},walking:locomoting,gaitWeight,legs:lastLegs.map(x=>({...x})),renderedJoints:Array.from({length:4},(_,i)=>{const node=parts.get(id+'/leg_'+i);if(!node)return null;const ys=soleWorld(i)?.map(p=>p.y);return {quaternion:node.quaternion.toArray(),position:node.position.toArray(),soleY:ys?Math.min(...ys):null};})})};
}
