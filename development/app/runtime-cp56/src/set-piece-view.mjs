import * as T from 'three';
import {handWorldPoint} from './prop-attachment.mjs';
import {makeArmSolver} from './arm-ik.mjs';
import {protectedNow} from './ensemble.mjs';
import {clip,opening} from './set-pieces.mjs';
import {vec,world,lanternGeometry,canopyGeometry,drumGeometry,screenFrame,roofAnchors} from './set-piece-geometry.mjs';
export const effectIds=['sky_lanterns','bon_drum','bon_strings','umbrella_bloom','shadow_blind','shadow_puppets'].map(k=>'effect.'+k);
const tau=Math.PI*2,up=vec(0,1,0),palette=[0xad443e,0x4e5a85,0xf0deb6,0xc57148];
export function createSetPieceView({scene,entities,parts,sockets,camera,controls,atlas}){
 const ctx={entities,parts,sockets},base=new Map([...parts].map(([k,o])=>[k,{p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()}]));
 const solve=makeArmSolver({...ctx,base}),saved=new Map(),live=new Map();
 let cameraMove=null,hero=null,activeKind=null;
 function cancel(){if(cameraMove)cameraMove.cancelled=true;}
 controls?.addEventListener('start',cancel);
 for(const event of ['keydown','wheel','pointerdown','touchstart'])globalThis.addEventListener?.(event,cancel,{capture:true,passive:true});
 function remember(o){if(o&&!saved.has(o))saved.set(o,[o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.matrix.clone()]);}
 function restore(){for(const [o,[p,q,s,m]] of saved){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.matrix.copy(m);o.matrixWorldNeedsUpdate=true;}saved.clear();}
 function bend(id,part,x,y=0,z=0){const o=parts.get(id+'/anim_'+part);if(!o)return;remember(o);const r=new T.Quaternion().setFromEuler(new T.Euler(x,y,z));if(o.matrixAutoUpdate)o.quaternion.multiply(r);else{o.matrix.multiply(new T.Matrix4().makeRotationFromQuaternion(r));o.matrixWorldNeedsUpdate=true;}}
 function grasp(id,side,p){for(const joint of ['arm','elbow'])remember(parts.get(id+'/anim_'+joint+'_'+side));solve(id,side,p);return handWorldPoint(ctx,id,side);}
 function create(p){
  const root=new T.Group(),bins=new Map(),resources=new Set(),release=new Map();scene.add(root);
  const add=(name,id,g,m,count=1)=>{
   m.forceSinglePass=true;resources.add(g);resources.add(m);const o=new T.InstancedMesh(g,m,count);o.count=0;o.frustumCulled=false;o.userData.runtime_effect_id=id;o.name=name;root.add(o);bins.set(name,o);resources.add(o);return o;
  };
  const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide,...extra});
  const wood=()=>mat('#66422c'),box=()=>new T.BoxGeometry(1,1,1);
  let screen,anchors,crown,texture=null;
  if(p.kind==='sky'){add('grip',effectIds[0],new T.CylinderGeometry(.009,.009,1,5),wood(),16);add('lantern',effectIds[0],lanternGeometry(),mat('white',{vertexColors:true,emissive:0xffaa48,emissiveIntensity:.45}),16);}
  if(p.kind==='bloom'){
   add('canopy',effectIds[3],canopyGeometry(),mat('white',{vertexColors:true}),10);
   add('lining',effectIds[3],canopyGeometry(),new T.MeshBasicMaterial({color:0xffbe70,side:T.BackSide,transparent:true,opacity:.28,depthWrite:false}),3);
   add('shaft',effectIds[3],new T.CylinderGeometry(.013,.013,1,6),wood(),10);
  }
  if(p.kind==='bon'){
   add('drum',effectIds[1],drumGeometry(),mat('white',{vertexColors:true}));
   add('flap',effectIds[1],box(),wood(),2);add('stick',effectIds[1],new T.CylinderGeometry(.014,.022,.28,6).translate(0,.14,0),wood(),2);
   add('string',effectIds[2],new T.CylinderGeometry(.009,.009,1,4),wood(),32);
   add('paper',effectIds[2],new T.LatheGeometry([[.54,-.65],[.78,-.46],[.87,0],[.78,.46],[.54,.65]].map(v=>new T.Vector2(...v)),8),mat('white',{emissive:0xffa360,emissiveIntensity:.32}),14);
   const tree=entities.get('tree.lantern_tree'),bounds=new T.Box3().setFromObject(tree);crown=bounds.getCenter(vec());crown.y=bounds.max.y-.10;

   // Test height along each actual strand; distant upper-floor heads are outside its footprint.
   const groundTop=world(p.tree).y+1.7;crown.y=Math.max(crown.y,groundTop+.68);
   anchors=roofAnchors(scene,crown,groundTop+.46);
  }
  if(p.kind==='shadow'){
   screen=screenFrame(entities.get('curtain.restaurant_upper_noren'));
   add('blind',effectIds[4],box(),mat('#ffe5b3',{emissive:0xffca77,emissiveIntensity:.82,transparent:true,opacity:.60,depthWrite:false})).renderOrder=2;
   texture=atlas||new T.TextureLoader().load(new URL('../assets/shadow-puppets.png',import.meta.url).href);
   if(!atlas)resources.add(texture);
   for(const [i,cell] of p.cells.entries()){
    const g=new T.PlaneGeometry(1,1),uv=g.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,(uv.getX(k)+cell%6)/6,(uv.getY(k)+5-Math.floor(cell/6))/6);
    add('puppet'+i,effectIds[5],g,new T.MeshBasicMaterial({color:0x251e18,map:texture,transparent:true,alphaTest:.15,depthWrite:false,side:T.DoubleSide}));
   }
  }
  const light=new T.PointLight(0xffbc73,0,5,2);root.add(light);
  return {root,bins,resources,release,screen,crown,anchors,light,dispose(){root.removeFromParent();for(const o of resources)o.dispose();light.dispose();}};
 }
 const dummy=new T.Object3D();
 function put(r,key,point,size,q,color){const o=r.bins.get(key),i=o.count++;dummy.position.copy(point);dummy.scale.copy(size);dummy.quaternion.copy(q||new T.Quaternion());dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);if(color!=null){o.setColorAt(i,new T.Color(color));o.instanceColor.needsUpdate=true;}o.instanceMatrix.needsUpdate=true;}
 function orient(axis,angle){return new T.Quaternion().setFromAxisAngle(axis,angle);}
 function cameraFrame(p,r,s,age){
  if(!controls)return;
  if(cameraMove?.id!==p.id)cameraMove={id:p.id,from:controls.target.clone(),zoom:camera.zoom};
  if(cameraMove.cancelled)return;
  const roots=p.audience.map(id=>entities.get(id)).filter(Boolean);
  const audience=roots.length?roots.reduce((sum,o)=>sum.add(o.getWorldPosition(vec())),vec(0,0,0)).divideScalar(roots.length):world(p.tree);
  const target=r.screen.top.clone().lerp(audience,.48);
  const u=clip((age-1)/.8)*clip((p.end-s.time)/.8),v=u*u*(3-2*u);
  target.lerpVectors(cameraMove.from,target,v);camera.position.add(target.clone().sub(controls.target));controls.target.copy(target);camera.zoom=cameraMove.zoom+(1.45-cameraMove.zoom)*v;camera.updateProjectionMatrix();
 }
 function render(p,r,s){
  const t=s.time,age=t-p.start,inward=clip((age-1)*4),out=clip((p.end-t)/(p.close==null?.8:.7)),fade=inward*out;
  for(const b of r.bins.values())b.count=0;r.light.intensity=0;
  if(!fade)return;
  let center=world(p.tree);const lit=[],canopies=[];
  if(p.kind==='sky'||p.kind==='bloom')for(const [i,h] of p.slots.entries()){
   const id=h.id,root=entities.get(id);if(!root)continue;
   if(p.kind==='sky'){
    const flight=age-(h.releasedAt??h.at),lift=clip((flight+1)/.85),side=h.size*.32;
    let hand;
    if(!h.origin||flight<=0){
     const a=grasp(id,'right',[side,.77+.60*lift,.22]),b=grasp(id,'left',[-side,.77+.60*lift,.22]);
     hand=a.clone().lerp(b,.5);const line=b.clone().sub(a);put(r,'grip',hand,vec(1,line.length(),1),new T.Quaternion().setFromUnitVectors(up,line.normalize()));r.release.set(id,hand.clone());
    }else{
     if(flight>=h.life)continue;
     const canonical=world(h.origin).addScaledVector(up,1.35*(s.actors.find(a=>a.id===id)?.scale||1));
     hand=(r.release.get(id)||canonical).clone().lerp(canonical,clip(flight/.45));
     const direction=world(p.wind).sub(world(p.tree));direction.y=0;direction.normalize();
     hand.addScaledVector(direction,.065*flight).addScaledVector(up,h.speed*flight);
     if(flight<4){const target=root.worldToLocal(hand.clone());bend(id,'head',-Math.min(.78,Math.atan2(target.y,Math.hypot(target.x,target.z))),Math.max(-.55,Math.min(.55,Math.atan2(target.x,target.z))));}else if(i%2)bend(id,'arm_right',-1.05);else for(const side of ['left','right'])grasp(id,side,[0,.80,.20]);
    }
    const distant=clip((h.life-flight)/2),size=h.size*fade*distant;
    put(r,'lantern',hand,vec(size,size,size),orient(vec(0,0,1),Math.sin(age+i)*.06),new T.Color().setScalar(.35+.65*distant));lit.push(hand);
   }else{
    const fan=opening(p,h,t),hand=grasp(id,'right',[.23,.90,.18]),head=parts.get(id+'/anim_head');
    const headTop=head?new T.Box3().setFromObject(head).max.y:hand.y+.55;
    const height=Math.max(.65,headTop+.13+h.size*.33-hand.y),apex=hand.clone().addScaledVector(up,height);
    const spread=(.055+.945*fan+.055*Math.sin(fan*Math.PI))*h.size;
    const shake=p.end-t<.75?Math.sin((p.end-t)*tau/.75)*.09:0;
    if(h.partner&&entities.has(h.partner)){const shoulder=entities.get(h.partner).getWorldPosition(vec());if(Math.hypot(shoulder.x-hand.x,shoulder.z-hand.z)<1){apex.x=(hand.x+shoulder.x)/2;apex.z=(hand.z+shoulder.z)/2;}}
    canopies.push({hand,apex,warm:i<3,radius:spread*fade,size:h.size*fade,shake,color:palette[h.color]});if(i<3)lit.push(hand);
   }
  }
  // Residents lean their long shafts outward when two open rims approach.
  // Solve symmetrically so a crossing pair keeps both grips fixed in their hands.
  for(let pass=0;pass<8;pass++)for(let j=0;j<canopies.length;j++)for(let k=0;k<j;k++){
   const a=canopies[j],b=canopies[k],dx=a.apex.x-b.apex.x,dz=a.apex.z-b.apex.z,d=Math.hypot(dx,dz);
   const separation=(a.radius+b.radius)*.96-d;if(separation<=0)continue;
   const x=d?dx/d:1,z=d?dz/d:0;
   a.apex.x+=x*separation*.5;a.apex.z+=z*separation*.5;b.apex.x-=x*separation*.5;b.apex.z-=z*separation*.5;
  }
  for(const c of canopies){
   const shaft=c.apex.clone().sub(c.hand),len=shaft.length();
   put(r,'shaft',c.hand.clone().lerp(c.apex,.5),vec(fade,len,fade),new T.Quaternion().setFromUnitVectors(up,shaft.normalize()));
   if(c.warm)put(r,'lining',c.apex.clone().addScaledVector(up,-.004),vec(c.radius,c.size,c.radius),orient(vec(0,0,1),c.shake));
   put(r,'canopy',c.apex,vec(c.radius,c.size,c.radius),orient(vec(0,0,1),c.shake),c.color);
  }
  if(p.kind==='bloom')for(const id of p.onlookers)if(!p.slots.some(h=>h.id===id)&&!protectedNow(s,id)&&s.residents[id]?.activity==='shelter')grasp(id,'left',[-.28,.78,.28]);
  if(lit.length){const group=p.kind==='sky'?lit.sort((a,b)=>a.y-b.y).slice(0,5):lit;center=group.reduce((a,b)=>a.add(b),vec(0,0,0)).divideScalar(group.length);}
  if(p.kind==='bon'){
   const floor=world(p.drum),rise=clip((age-1.2)/.5)*out,beat=(age-2)*96/60;
   put(r,'drum',floor,vec(1,rise,1));for(const sign of [-1,1]){
    const angle=-sign*1.35*clip((age-1)/.25)*out;
    const q=orient(vec(0,0,1),angle),offset=vec(sign*-.20,0,0).applyQuaternion(q);
    put(r,'flap',floor.clone().add(vec(sign*.4,.014,0)).add(offset),vec(.4,.025,.62),q);
   }
   const rod=p.drummer;
   for(const [i,side] of ['left','right'].entries())if(rod){
    const hit=.5+.5*Math.sin(beat*Math.PI+i*Math.PI),actor=entities.get(rod),rest=actor.getWorldPosition(vec()),near=Math.hypot(rest.x-floor.x,rest.z-floor.z)<.85;
    const contact=floor.clone().add(vec(i?.12:-.12,.90,0)),direction=rest.clone().sub(contact);direction.y=0;direction.normalize();
    const grip=contact.clone().addScaledVector(direction,.22).addScaledVector(up,.17+hit*.18);
    const hand=grasp(rod,side,near?actor.worldToLocal(grip).toArray():[i?.18:-.18,.75,.26]);
    const axis=near?contact.addScaledVector(up,hit*.35).sub(hand).normalize():up;
    put(r,'stick',hand,vec(fade,fade,fade),new T.Quaternion().setFromUnitVectors(up,axis));
   }
   const extend=clip((age-1)/1.3)*out;
   for(const [k,anchor] of r.anchors.entries()){
    const point=u=>{const v=r.crown.clone().lerp(anchor,u);v.y-=.24*(Math.cosh(1)-Math.cosh(2*u-1))/(Math.cosh(1)-1);return v;};
    for(let j=0;j<16;j++){const a=point(j/16*extend),b=point((j+1)/16*extend),d=b.clone().sub(a);put(r,'string',a.lerp(b,.5),vec(1,d.length(),1),new T.Quaternion().setFromUnitVectors(up,d.normalize()));}
    for(let j=0;j<6;j++){const u=(j+.55+.13*Math.sin(j*2))/(6.2);if(u>extend)continue;const z=.114+.026*((j*3+k)%5)/4;
     put(r,'paper',point(u).addScaledVector(up,-.65*z),vec(z,z,z),null,(j+k)%2?0xffe7c3:0xd45242);}
   }
   for(const id of [...p.audience,...p.onlookers]){if(id===rod||protectedNow(s,id))continue;const dance=p.dancers.includes(id),phase=((beat%8)+8)%8,child=/child|runner/.test(id);
    const clap=phase>=2&&phase<4||!dance,sweep=clap?0:Math.sin(beat*Math.PI/2),turn=phase>6?Math.sin((phase-6)*Math.PI/2):0;
    const actor=entities.get(id);
    if(dance&&actor&&beat>=0){
     remember(actor);
     const weight=fade*Math.min(1,beat),step=phase<2?Math.sin(phase*Math.PI/2):0;
     const outward=actor.getWorldPosition(vec()).sub(world(p.tree)),tangent=vec(-outward.z,0,outward.x).normalize();
     const from=actor.getWorldPosition(vec()),to=from.clone().addScaledVector(tangent,.075*step*weight);if(child)to.y+=.045*Math.abs(Math.sin(beat*Math.PI))*weight;
     if(actor.parent)actor.parent.worldToLocal(to);actor.position.copy(to);actor.rotateY(turn*Math.PI/2*weight);
    }
    bend(id,'head',child?.11*Math.sin(beat*tau):-.08,turn*.16);
    for(const [i,side] of ['left','right'].entries()){const sign=i?1:-1;
     bend(id,'arm_'+side,clap?-.83:-.8-.65*sweep,0,clap?sign*(.28+.24*Math.cos(beat*tau)):sweep*.42);
     if(dance)bend(id,'leg_'+side,.15*Math.sin(beat*Math.PI+Math.PI*i),turn*.20,sign*.08*sweep);}
   }
  }
  if(p.kind==='shadow'){
   cameraFrame(p,r,s,age);const f=r.screen,u=clip((age-1)/.6)*out,height=f.height*u;
   const local=(x,y,z)=>vec(x,y,z).applyQuaternion(f.q).add(f.top);
   center=local(0,-height*.5,.014);
   put(r,'blind',center,vec(f.width,height,.012),f.q);r.bins.get('blind').material.emissiveIntensity=.82*(1+.06*Math.sin(t*8));
   if(age>=1.6&&age<12.5)for(const [i] of p.cells.entries()){
    const clock=age-1.6-i*.62;if(clock<0)continue;
    const v=(clock%3.4)/2.7;if(v>=1)continue;
    const size=f.height*.72,edge=(f.width-size)*.5,x=(i%2?-1:1)*(v*2-1)*edge;
    const growth=clip(v*9)*clip((1-v)*9),q=f.q.clone().multiply(orient(vec(0,0,1),.135*Math.sin(v*tau)));
    put(r,'puppet'+i,local(x,-height*.54+.04*Math.sin(v*tau),-.006),vec(size*growth,size*growth,1),q);
   }
   for(const id of p.audience){if(protectedNow(s,id))continue;bend(id,'head',-.30);if(age>12.5)for(const [i,side] of ['left','right'].entries())bend(id,'arm_'+side,-.84,0,(i?1:-1)*(.28+.20*Math.cos(age*9)));else if(/child|runner/.test(id))bend(id,'arm_right',-1.2);}
  }
  r.light.position.copy(center);if(p.kind==='shadow')r.light.position.add(vec(0,0,-.12).applyQuaternion(r.screen.q));r.light.intensity=fade*(p.kind==='shadow'?.7:1.8);
  hero=center;activeKind=p.kind;
 }
 return {restore,ids:effectIds,live,frame(s){
  const pieces=[s.retiringPiece,s.setPiece].filter(Boolean);
  if(controls&&s.setPiece?.kind==='shadow'&&cameraMove?.id!==s.setPiece.id)cameraMove={id:s.setPiece.id,from:controls.target.clone(),zoom:camera.zoom};
  hero=null;activeKind=null;
  for(const [id,r] of live)if(!pieces.some(p=>p.id===id)){r.dispose();live.delete(id);}
  for(const p of pieces){if(s.time<p.start+1)continue;if(!live.has(p.id))live.set(p.id,create(p));render(p,live.get(p.id),s);}
  if(cameraMove&&!pieces.some(p=>p.id===cameraMove.id)){if(!cameraMove.cancelled){camera.position.add(cameraMove.from.clone().sub(controls.target));controls.target.copy(cameraMove.from);camera.zoom=cameraMove.zoom;camera.updateProjectionMatrix();}cameraMove=null;}
 },dim(p){if(!hero)return 1;const d=Math.hypot(p[0]-hero.x,p[2]-hero.z);return activeKind==='shadow'?(d<2.3?.6:.55):d<2?1:.62;}};
}
