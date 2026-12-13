import * as THREE from 'three';
import {createPavingSupport} from './foot-support.mjs';
import {refineFoxModel} from './fox-model.mjs';
import {foxPose} from './fox-behavior.mjs';
const tau=2*Math.PI;
const limitBend=x=>Math.max(-.51,Math.min(.51,x));
const PITCH=new THREE.Vector3(0,0,-1),UP=new THREE.Vector3(0,1,0),ROLL=new THREE.Vector3(1,0,0);
// Four hinges carry one continuous brush. A single ring of vertices
// straddles each joint, so a sharp bend cannot open a wedge in the coat.
export function paperTail(pivot,sourceMaterial){
 if(!pivot)return [];
 for(const child of pivot.children)child.visible=false;
 const mat=new THREE.MeshStandardMaterial({name:'HD fox felt',vertexColors:true,roughness:.93,flatShading:true});
 const lengths=[.15,.17,.17,.14],joints=[];let parent=pivot;
 for(let i=0;i<lengths.length;i++){
  const joint=new THREE.Group();joint.name='paper-tail-fold-'+i;parent.add(joint);
  if(i)joint.position.x=lengths[i-1];
  joints.push(joint);parent=joint;
 }
 const sides=10,radii=[.043,.069,.094,.112,.119,.112,.096,.061,.003];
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
export function createFoxView({entities,parts,nav}){
 const id='animal.garden_fox',root=entities.get(id),model=refineFoxModel(root,parts),base=new Map([...parts].filter(([k])=>k.startsWith(id+'/')).map(([k,p])=>[k,{q:p.quaternion.clone(),p:p.position.clone()}]));
 const tail=parts.get(id+'/tail');let sourceMaterial;tail?.traverse(o=>{if(o.isMesh&&!sourceMaterial)sourceMaterial=[o.material].flat().find(m=>m.name==='WEB paper');});const folds=paperTail(tail,sourceMaterial);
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
 const STRIDE=.50,DUTY=.60,LIFT=.085,TURN_REACH=.32,legLength=reachOf;
 // Front and hind feet arrive at different instants. The offset shrinks
 // toward diagonal trot as the animal picks up speed.
 let pace=0,lean=0,pride=0,arch=0,tailLoad=0;
 const tailWaves=[0,0,0,0],tailHeights=[0,0,0,0];
 const phaseAt=leg=>[0,.5-(.16-.11*pace),.5,-(.16-.11*pace)][leg];
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},wrap=u=>((u%1)+1)%1;
 // cur[leg]: paw offset from its hip in the body frame (x forward, z toward local +z, world units), lift h, swing 0..1.
 const cur=Array.from({length:4},()=>({x:0,z:0,h:0,swing:0})),feet=Array.from({length:4},()=>({stance:true,plant:null,from:null,start:0,dir:1}));
 let walk=null,settle=null;const odo={x:0,y:0,yaw:0,dist:0};
 // A gesture (raised paw, groom, stretch) pitches a leg about its hip. The paw it moves never drags along the floor:
 // it is held clear by at least GESTURE_CLEAR*sqrt(|pitch|), so as a gesture fades the paw comes down only once its
 // swing has all but stopped. When a walk starts, the pitch still showing is taken over by the gait as the paw's actual
 // place and height (rendered[leg]), instead of being dropped in one frame.
 const GESTURE_CLEAR=.04,rendered=Array.from({length:4},()=>({gesture:0,height:0}));
 const toBody=(wx,wy)=>{const dx=wx-odo.x,dy=wy-odo.y,c=Math.cos(odo.yaw),n=Math.sin(odo.yaw);return {f:-dx*c-dy*n,l:dx*n-dy*c};};
 const toOdo=(f,l)=>{const c=Math.cos(odo.yaw),n=Math.sin(odo.yaw);return {x:odo.x-f*c+l*n,y:odo.y-f*n-l*c};};
 // VF6: the fox sits to watch the far sea: haunches down (hind legs folded under a lowered rump), chest and head up,
 // front legs straight, the tail laid round its feet. Presentation only; the simulation holds the fox still.
 function seated(s,k){
  if(k<=.001||!model)return;
  model.torso.rotation.z+=-.52*k;model.torso.position.y-=.075*k;model.torso.position.x=.015+.035*k;
  const head=parts.get(id+'/head');if(head){head.position.y+=.115*k;head.position.x+=.012*k;head.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(PITCH,-.16*k));}
  for(const leg of [1,3]){const node=parts.get(id+'/leg_'+leg),knee=model.knees.get(leg);if(!node)continue;
   node.position.y-=.108*k;node.position.x+=.025*k;node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(PITCH,1.02*k));if(knee)knee.rotation.z=1.72*k;}
  for(const leg of [0,2]){const node=parts.get(id+'/leg_'+leg);if(node)node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(PITCH,-.10*k));}
  const tailNode=parts.get(id+'/tail');if(tailNode)tailNode.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(PITCH,1.15*k));
  for(const [i,joint] of folds.entries()){joint.rotation.y=joint.rotation.y*(1-k)+[.25,.55,.62,.5][i]*k;joint.rotation.z=joint.rotation.z*(1-k)+[-.08,-.05,0,.04][i]*k;}
 }
 const displayed={headPitch:0,headTurn:0,tail:0,front:0,back:0,lift:0,paw:0,groom:0};
 return{frame(s,dt=1/60){if(!root)return;const target=foxPose(s),alpha=1-Math.exp(-Math.min(.1,Math.max(0,dt))*9);for(const key of Object.keys(displayed))displayed[key]+=((target[key]||0)-displayed[key])*alpha;const p=displayed,m=s.movers?.[id],f=s.foxBehavior;
 // One final owner for the four legs. A fading grooming/paw pose must never
 // replace a travelling fox's gait with its rest transforms.
 locomoting=!!m&&m.speed>.02&&(f?.phase==='walk'||f?.suspended&&s.musicCircle?.phase==='approach');
 const wanted=locomoting?Math.min(1,m.strideWeight??1):0;gaitWeight+=(wanted-gaitWeight)*alpha;if(gaitWeight<.00001)gaitWeight=0;
 const dist=m?.distance||0,clock=f?.clock||0;
 pace+=((locomoting?ease(((m?.speed||0)-.28)/.68):0)-pace)*alpha;
 const greeting=f?.phase==='greet',friendly=greeting||f?.phase==='play';
 const excited=!!(friendly||f?.goalMode==='greet'&&locomoting||f?.command==='greet');
 pride+=((excited?1:0)-pride)*alpha;
 const reach=greeting?Math.sin(Math.PI*Math.min(1,Math.max(0,(clock-.57)/4.0))):0;
 arch+=(reach-arch)*alpha;
 // One paw asks first, then both reach the visitor, then one lingers.
 // During grooming put the weight on the other three feet.
 const second=greeting?ease((clock-1.45)/.65)*ease((4.12-clock)/.71):1;
 const poses=locomoting?[0,0,0,0]:[
  p.front+p.paw*(1+.12*Math.sin(clock*6.5)),p.back,
  p.front+p.paw*(1-p.groom)*second*(.88-.1*Math.sin(clock*6.5)),p.back];
 lastLegs=[];
 const rootScale=root.getWorldScale(new THREE.Vector3()).x||1,hips=[0,1,2,3].map(leg=>{const r=base.get(id+'/leg_'+leg)?.p;return r?{f:-r.x*rootScale,l:r.z*rootScale}:{f:0,l:0};});
 // The odometry follows the fox's real displacement (sideways shuffles and turns on the spot included); a fox whose
 // distance advances without a position (a bare rig) is carried along its heading instead.
 if(m){const step=dist-odo.dist,px=m.p?.[0],py=m.p?.[1],moved=odo.px!==undefined&&Number.isFinite(px)?Math.hypot(px-odo.px,py-odo.py):0;odo.dist=dist;odo.dyaw=odo.real||odo.px!==undefined?Math.atan2(Math.sin((m.yaw??0)-odo.yaw),Math.cos((m.yaw??0)-odo.yaw)):0;odo.yaw=m.yaw??0;
  if(moved>1e-7){odo.real=true;if(moved<.5){odo.x+=px-odo.px;odo.y+=py-odo.py;}}else if(!odo.real&&Math.abs(step)<.5){odo.x+=-Math.cos(odo.yaw)*step;odo.y+=-Math.sin(odo.yaw)*step;}
  if(Number.isFinite(px)){odo.px=px;odo.py=py;}}
 if(locomoting){
  // first frame of a walk: pair 0+3 at mid-stance, pair 1+2 at mid-swing, each from wherever its paw now is
  if(!walk){walk={u:0,last:dist};for(let leg=0;leg<4;leg++){const ft=feet[leg],u=DUTY/2+phaseAt(leg);ft.stance=u<DUTY;const h=hips[leg],g=rendered[leg].gesture;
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
   if(stance){const b=toBody(ft.plant.x,ft.plant.y);ft.drop=(ft.drop||0)>1e-4?ft.drop*Math.exp(-Math.max(0,dt)*14):0;cur[leg]={x:b.f-h.f,z:b.l-h.l,h:ft.drop,swing:0};}
   else{// swing progress from where the paw left the ground to the end of swing in the direction of travel
    const q=Math.max(0,Math.min(1,dir>0?(u-ft.u0)/Math.max(.05,1-ft.u0):(ft.u0-u)/Math.max(.05,ft.u0-DUTY))),target=dir*STRIDE*DUTY/2,e=ease(q),arc=Math.sin(Math.PI*q);
    cur[leg]={x:ft.from.x+(target-ft.from.x)*e,z:ft.from.z*(1-e),h:Math.max(Math.min(LIFT*(.80+.23*pace),.24*(legLength.get(leg)??.367))*(leg%2?.88:1)*arc,(ft.fromH||0)*(1-e)),swing:arc};}
  }
 }else{
  if(walk||!settle&&cur.some(c=>Math.abs(c.x)>.002||Math.abs(c.z)>.002||c.h>.002)){walk=null;const first=cur[0].h+cur[3].h>cur[1].h+cur[2].h+1e-6||Math.abs(cur[0].h+cur[3].h-cur[1].h-cur[2].h)<1e-6&&Math.abs(cur[0].x)+Math.abs(cur[3].x)>=Math.abs(cur[1].x)+Math.abs(cur[2].x)?[0,3]:[1,2];settle={t:0,first,from:cur.map(c=>({...c}))};}
  if(settle){settle.t=Math.min(1,settle.t+Math.max(0,dt)/.6);for(let leg=0;leg<4;leg++){const from=settle.from[leg],local=settle.first.includes(leg)?settle.t*2:settle.t*2-1,e=ease(local),lift=Math.min(1,Math.hypot(from.x,from.z)/(STRIDE*DUTY/2))*(local>0&&local<1?Math.sin(Math.PI*local):0);cur[leg]={x:from.x*(1-e),z:from.z*(1-e),h:from.h*(1-e)+LIFT*.8*lift,swing:Math.max(from.swing*(1-e),lift)};}if(settle.t>=1){settle=null;for(const c of cur){c.x=0;c.z=0;c.h=0;c.swing=0;}}}
  for(const ft of feet){ft.stance=true;ft.plant=null;ft.drop=0;ft.fromH=0;}
 }
 const stepping=locomoting||!!settle;
 const phase=(walk?.u||0)*2*Math.PI,weight=walk?ease(Math.abs(walk.u)*3)*gaitWeight:0;
 const bob=(.011+.013*pace)*Math.cos(2*phase-.45)*weight;
 const rollBody=Math.sin(phase)*(.084-.032*pace)*weight;
 const turnRate=dt>1e-5&&locomoting?Math.max(-1,Math.min(1,(odo.dyaw||0)/dt)):0;
 lean+=(turnRate-lean)*alpha;
 for(let leg=0;leg<4;leg++){
  const name='leg_'+leg,node=parts.get(id+'/'+name),rest=base.get(id+'/'+name),scale=node?.parent?.getWorldScale(new THREE.Vector3()).y||1,reach=legLength.get(leg)??.367,step=Math.asin(Math.max(-.8,Math.min(.8,cur[leg].x/scale/reach))),roll=-Math.asin(Math.max(-.45,Math.min(.45,cur[leg].z/scale/reach))),gesture=poses[leg]*(1-Math.min(1,gaitWeight));
  // Fold the wrist and hock in opposite directions. Counter-rotate the
  // upper link so the paw still lands on the point chosen by the foot clock.
  const knee=model?.knees.get(leg),front=leg%2===0;
  const flex=knee?cur[leg].swing*(front?.79:-.59)+(front?.26*Math.abs(gesture):0):0;
  if(knee)knee.rotation.z=flex;
  const shoulder=step+gesture+Math.atan2(.19*Math.sin(flex),.177+.19*Math.cos(flex));
  rotate(name,PITCH,shoulder);
  const foot=model?.paws.get(leg);
  if(foot)foot.rotation.z=(shoulder-flex)*.7-cur[leg].swing*.11;
  if(roll&&node)node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ROLL,roll));if(!locomoting&&f?.phase==='greet'&&(leg===0||leg===2)&&node)node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP,p.headTurn*.45));const natural=Math.max(0,reach*scale*(Math.cos(step)-Math.cos(step+gesture))),clear=gesture?Math.max(natural,GESTURE_CLEAR*Math.sqrt(Math.abs(gesture))):0,swing=cur[leg].h;let soleY=null,floorY=null;
  if(node&&rest){node.position.copy(rest.p);const sole=solePoints.get(leg);
   if(sole&&(stepping||gaitWeight>.05)){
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
    node.position.y+=(floorY+.008+swing+clear-soleY)/scale;soleY=floorY+.008+swing+clear;
   }else{pins[leg].locked=false;pins[leg].delta.set(0,0,0);node.position.y+=swing+clear-natural;}
  }
  rendered[leg].gesture=gesture;rendered[leg].height=swing+clear;
  lastLegs.push({angle:shoulder,flex,roll,offset:[cur[leg].x,cur[leg].z],stance:feet[leg].stance&&locomoting,lift:swing,soleY,floorY});
 }
 const cuddle=arch,breath=.0045*Math.sin(s.time*3.25)*(1-weight);
 const tilt=rollBody+.095*lean,stretch=-(p.front||0)*.44;
 if(model){
  model.torso.rotation.set(tilt,lean*.058,-cuddle*.34-stretch+.034*Math.sin(phase*2)*weight);
  model.torso.position.set(.015+.015*cuddle,.445-cuddle*.018+bob+breath,-.014*tilt);
 }
 // Keep the head comparatively steady over the rise of the shoulders.
 const headNode=parts.get(id+'/head'),headBase=base.get(id+'/head');
 if(headNode&&headBase){
  headNode.position.copy(headBase.p);headNode.position.x-=cuddle*.04;
  headNode.position.y+=cuddle*.114+bob*.60+.7*breath+.21*stretch-.022*p.groom;
 }
 const tailNode=parts.get(id+'/tail'),tailBase=base.get(id+'/tail');
 if(tailNode&&tailBase){tailNode.position.copy(tailBase.p);tailNode.position.y+=bob*.85+breath-.06*cuddle;}
 const seaUp=[s.setPiece,s.retiringPiece].some(p=>p?.kind==='sea');sit+=((seaUp&&f?.phase==='rest'&&!locomoting?1:0)-sit)*(1-Math.exp(-Math.min(.1,Math.max(0,dt))*3.2));if(sit<1e-4)sit=0;
 if(cuddle>.01&&f?.neighbor&&f.reacted){
  for(const [part,angle]of[['anim_head',.29],['anim_torso',.12],['anim_arm_right',-.40]]){
   const node=parts.get(f.neighbor+'/'+part);
   if(node)node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ROLL,cuddle*angle));
  }
 }
 rotate('head',PITCH,-p.headPitch+.053*weight*Math.cos(phase*2+.3));
 if(headNode){
  headNode.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP,p.headTurn+.15*lean));
  headNode.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ROLL,
    .16*pride*Math.sin(clock*2.4)+.16*p.groom+.032*Math.sin(phase)*weight));
 }
 // The base leads, the ivory tip follows. A turn sweeps the brush outward.
 // Bends propagate even when standing still or listening to the musician.
 const flick=Math.pow(Math.max(0,Math.sin(s.time*1.96+.3)),6)*Math.sin(s.time*8.1);
 const wag=p.tail+.24*weight*Math.sin(phase-.55)+.14*flick*(1-weight)-lean*.35;
 const carried=.44*pride+.13*weight-.27*p.groom+(f?.phase==='rest'?-.15:0);
 tailLoad+=(carried-tailLoad)*alpha;
 rotate('tail',UP,limitBend(wag*.66));
 const tailStep=1-Math.exp(-Math.min(.1,Math.max(0,dt))*16);
 let yawIn=wag,upIn=tailLoad+.049*Math.sin(s.time*2.8)+.045*weight*Math.cos(2*phase);
 for(const [i,joint] of folds.entries()){
  tailWaves[i]+=(yawIn-tailWaves[i])*tailStep;
  tailHeights[i]+=(upIn-tailHeights[i])*tailStep;
  yawIn=tailWaves[i];upIn=tailHeights[i];
  joint.rotation.set(0,limitBend(yawIn*(.34+i*.11)+.035*Math.sin(s.time*3.1-i*.7)),
   [.22,.18,-.13,-.22][i]+upIn*[.78,.42,-.36,-.40][i]+.045*Math.sin(s.time*4.1-i*.64));
 }
 // Only the stationary play bounce may lift the root; walking and the
 // one-paw greeting keep the body supported by the other feet.
 seated(s,sit);
 // The hinge belongs inside the carved rump, including while sitting or
 // lifting both forepaws. Rotating a detached world point opened a base gap.
 if(model&&tailNode)tailNode.position.set(.26,-.023,0).applyQuaternion(model.torso.quaternion).add(model.torso.position);
 folds.deform?.();
 if(!locomoting&&f?.phase==='play'&&p.lift){const v=root.getWorldPosition(new THREE.Vector3());v.y+=p.lift;if(root.parent)root.parent.worldToLocal(v);root.position.copy(v);}
 },snapshot:()=>({sit,legModel:model?{length:model.legLength,knees:model.knees.size}:null,tailFolds:folds.length,foldAngles:folds.map(j=>j.rotation.y),tailLift:folds.map(j=>j.rotation.z),pose:{...displayed},walking:locomoting,gaitWeight,legs:lastLegs.map(x=>({...x})),renderedJoints:Array.from({length:4},(_,i)=>{const node=parts.get(id+'/leg_'+i);if(!node)return null;const ys=soleWorld(i)?.map(p=>p.y);return {quaternion:node.quaternion.toArray(),position:node.position.toArray(),soleY:ys?Math.min(...ys):null};})})};
}
