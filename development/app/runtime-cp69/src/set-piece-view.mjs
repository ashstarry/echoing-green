import {rainStroke} from './rain-staging.mjs';
import {canopy as foldingCanopy,poseCanopy,sizeAt} from './plates/folding-umbrella.mjs';
import {canopyObstacles} from './canopy-clearance.mjs';
import {cellPixels,silhouettes} from './puppet-atlas.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {handWorldPoint} from './prop-attachment.mjs';
import {makeArmSolver} from './arm-ik.mjs';
import {protectedNow} from './ensemble.mjs';
import {clip,durations} from './set-pieces.mjs';
import {farSeaPose,SEA_LOOK,DECK_SPOTS,deckPath,walkerPath,alongPath,deckProgress,deckHeight} from './far-sea.mjs';
import {legPose} from './motion.mjs';
const ease01=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
import {vec,world,lanternGeometry,canopyGeometry,drumGeometry,DRUM_SKIN,theatreFrame,roofAnchors} from './set-piece-geometry.mjs';
export const effectIds=['sky_lanterns','bon_drum','bon_strings','umbrella_bloom','paper_theatre','shadow_puppets'].map(k=>'effect.'+k);
const sstep=x=>x*x*(3-2*x);
const tau=Math.PI*2,up=vec(0,1,0),palette=[0xad443e,0x4e5a85,0xf0deb6,0xc57148];
// Bon festival dressing. A small paper chochin about 1.25x the town's string lamps, hung from its top ring at y=0.
// Paper is unlit (the light is inside it); vertex shade darkens the ends and marks the ribs, caps are lacquer.
const BON_LANTERN=[0xb8342a,0xeec58c],BON_CROWN=3.2,BON_POLE=1.95,BON_DROP=.42;
function bonLanternGeometry(){
 const pieces=[];
 const tint=(g,f)=>{const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();flat.deleteAttribute('uv');const c=[];const p=flat.attributes.position;for(let i=0;i<p.count;i++){const v=f(p.getY(i));c.push(v,v,v);}flat.setAttribute('color',new T.Float32BufferAttribute(c,3));pieces.push(flat);};
 const ribs=9,profile=[];
 for(let i=0;i<=ribs;i++){const u=i/ribs,y=-.405+.385*u;profile.push(new T.Vector2(.07+.11*Math.sin(Math.PI*u)**.75,y));}
 tint(new T.LatheGeometry(profile,14),y=>{const u=(y+.405)/.385,k=Math.round(u*ribs);return (.70+.30*Math.sin(Math.PI*u))*(k%2?1:.9);});
 for(const y of [-.012,-.408])tint(new T.CylinderGeometry(.078,.078,.03,14).translate(0,y,0),()=>.22);
 const g=mergeGeometries(pieces);pieces.forEach(p=>p.dispose());return g;
}
export function createSetPieceView({scene,entities,parts,sockets,camera,controls,atlas,support=null,trips=null,headRadii=null}){
 const deckLane=trips?deckPath(trips['resident.water_companion']):null,deckTris=support?.bridge?.triangles||null;
 // VF4: the lantern tree's crown, measured once: the Bon cords leave its rim at about mid-crown height.
 let crownCache=null;const treeCrown=()=>{if(crownCache)return crownCache;const o=entities.get('tree.lantern_tree');if(!o)return null;const b=new T.Box3().setFromObject(o),size=b.getSize(new T.Vector3());return crownCache={r:Math.min(size.x,size.z)*.40,y:b.min.y+size.y*.62};};
 const ctx={entities,parts,sockets},base=new Map([...parts].map(([k,o])=>[k,{p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()}]));
 const solve=makeArmSolver({...ctx,base}),saved=new Map(),live=new Map();
 const canopyClear=canopyObstacles(parts,entities);
 const pool=[],lamps=[];let sharedAtlas=atlas;
 let cameraMove=null;
 // lead: a touch during the theatre's close view hands the camera to the visitor, but a mere click (or a key: typing
 // is not camera work) must not strand them there: the wish line is hidden in the close view, and the view used to
 // stay close for good after the show. Now a key never cancels, and a touch that did not move the view (same target,
 // same zoom when the show ends) still gets the glide back to the whole town.
 function cancel(e){if(e?.type==='keydown'||!cameraMove||cameraMove.cancelled)return;cameraMove.cancelled=true;cameraMove.heldTarget=controls?.target.clone();cameraMove.heldZoom=camera.zoom;}
 const untouched=m=>!!m.heldTarget&&controls.target.distanceToSquared(m.heldTarget)<1e-4&&Math.abs(camera.zoom-m.heldZoom)<1e-3;
 controls?.addEventListener('start',cancel);
 for(const event of ['keydown','wheel','pointerdown','touchstart'])globalThis.addEventListener?.(event,cancel,{capture:true,passive:true});
 function remember(o){if(o&&!saved.has(o))saved.set(o,[o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.matrix.clone()]);}
 function restore(){for(const [o,[p,q,s,m]] of saved){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.matrix.copy(m);o.matrixWorldNeedsUpdate=true;}saved.clear();}
 function bend(id,part,x,y=0,z=0){const o=parts.get(id+'/anim_'+part);if(!o)return;remember(o);const r=new T.Quaternion().setFromEuler(new T.Euler(x,y,z));if(o.matrixAutoUpdate)o.quaternion.multiply(r);else{o.matrix.multiply(new T.Matrix4().makeRotationFromQuaternion(r));o.matrixWorldNeedsUpdate=true;}}
 function grasp(id,side,p,weight=1){for(const joint of ['arm','elbow'])remember(parts.get(id+'/anim_'+joint+'_'+side));solve(id,side,p,weight);return handWorldPoint(ctx,id,side);}
 // Keep a held handle beyond the enlarged brim in the performer's local frame.
 function brimReach(id,original){
  return headRadii?.[id]?Math.max(original,headRadii[id]/(sockets[id]?.scale?.[2]||1)+.025):original;
 }
 function create(p){
  const clipFloor={value:0};
  const root=new T.Group(),bins=new Map(),resources=new Set(),release=new Map();
  const add=(name,id,g,m,count=1)=>{
   m.forceSinglePass=true;resources.add(g);resources.add(m);const o=new T.InstancedMesh(g,m,count);o.count=0;o.frustumCulled=false;o.userData.runtime_effect_id=id;o.name=name;root.add(o);bins.set(name,o);resources.add(o);return o;
  };
  const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide,...extra});
  const wood=()=>mat('#66422c'),box=()=>new T.BoxGeometry(1,1,1);
  let screen,anchors,crown,texture=null;
  if(p.kind==='sky'){add('grip',effectIds[0],new T.CylinderGeometry(.009,.009,1,5),wood(),16);add('lantern',effectIds[0],lanternGeometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),16);}
  if(p.kind==='sky'){
   // The paper stays whole. Fade only after it passes the top of the sky.
   const alpha=new T.InstancedBufferAttribute(new Float32Array(16).fill(1),1);
   const paper=bins.get('lantern');paper.geometry.setAttribute('flightAlpha',alpha);
   paper.material.transparent=true;paper.material.depthWrite=true;
   paper.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float flightAlpha;varying float vFlight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFlight=flightAlpha;');
    shader.fragmentShader='varying float vFlight;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=vFlight;');
   };
   const size=32,data=new Uint8Array(size*size*4);
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const radius=Math.hypot(2*(x+.5)/size-1,2*(y+.5)/size-1);
    data.set([255,158,52,Math.round(100*Math.max(0,1-radius)**2)],4*(y*size+x));
   }
   const halo=new T.DataTexture(data,size,size);halo.magFilter=T.LinearFilter;halo.needsUpdate=true;resources.add(halo);
   add('halo',effectIds[0],new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:halo,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),16);
  }
  if(p.kind==='bloom'){
   add('canopy',effectIds[3],foldingCanopy(1,0,-.33,'neutral',18),mat('white',{vertexColors:true,flatShading:true}),10);
   add('lining',effectIds[3],foldingCanopy(1,0,-.33,'neutral',18),new T.MeshBasicMaterial({color:0xffbe70,side:T.BackSide,transparent:true,opacity:.28,depthWrite:false}),3);
   // Prime both morph textures, even when no one has reached the first mark yet.
   for(const k of ['canopy','lining'])poseCanopy(bins.get(k),0,0);
   add('shaft',effectIds[3],new T.CylinderGeometry(.013,.013,1,6),wood(),10);
  }
  if(p.kind==='bon'){
   // Drum, centre mast and outer poles rise through hatches in the paving; nothing is scaled into being.
   add('drum',effectIds[1],drumGeometry(),mat('white',{vertexColors:true}));
   add('hole',effectIds[1],new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x1d140e}),4);
   add('flap',effectIds[1],box(),mat('#94724f'),8);add('stick',effectIds[1],new T.CylinderGeometry(.016,.022,.34,6).translate(0,.17,0),mat('#dcbf8f'),2);
   add('pole',effectIds[2],new T.CylinderGeometry(.017,.024,1,6).translate(0,.5,0),mat('#5b3b27'),4);
   add('string',effectIds[2],new T.CylinderGeometry(.0055,.0055,1,4),mat('#3b2b21'),3*16);
   add('paper',effectIds[2],bonLanternGeometry(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),12);
   // A restrained warm pool on the paving inside the ring: the lanterns' own light, no glare, no halo.
   const pool=add('pool',effectIds[2],new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{uWarm:{value:0}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float uWarm;varying vec2 vUv;void main(){float r=length(vUv-.5)*2.;float a=uWarm*.26*smoothstep(1.,.35,r);if(a<.002)discard;gl_FragColor=vec4(1.,.64,.30,a);}'}),1);
   pool.renderOrder=1;
   crown=vec();anchors=[];
  }
  if(p.kind==='shadow'){
   const stage=p.theatre;
   screen={...stage,floor:world(stage.center),q:orient(up,Math.atan2(stage.normal[0],-stage.normal[1]))};
   const cedar=mat('white',{vertexColors:true});
   cedar.onBeforeCompile=shader=>{
    shader.uniforms.uFloor=clipFloor;
    shader.vertexShader='varying float vStageY;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvStageY=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;');
    shader.fragmentShader='uniform float uFloor; varying float vStageY;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vStageY<uFloor)discard;');
   };
   add('frame',effectIds[4],theatreFrame(stage),cedar);
   add('hatchAndRods',effectIds[4],box(),mat('white'),5);
   // Warm light from below fills the hatch opening while the leaves lift; it stays inside the opening.
   add('glow',effectIds[4],new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{uGlow:{value:0}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float uGlow;varying vec2 vUv;void main(){vec2 q=abs(vUv-.5)*2.;float e=(1.-smoothstep(.55,1.,q.x))*(1.-smoothstep(.25,1.,q.y));gl_FragColor=vec4(1.,.56,.24,uGlow*(.26+.36*e));}'}),1).renderOrder=1;
   add('screen',effectIds[4],box(),mat('#ffe6b9',{emissive:0xffd496,emissiveIntensity:.82}));
   texture=sharedAtlas??=new T.TextureLoader().load(new URL('../assets/shadow-puppets.png',import.meta.url).href);

   for(const i of [0,1,2]){
    const g=new T.PlaneGeometry(1,1);
    add('puppet'+i,effectIds[5],g,new T.MeshBasicMaterial({color:0x090806,map:texture,transparent:false,alphaTest:.48,alphaToCoverage:true,toneMapped:false,depthWrite:true,side:T.DoubleSide}));
   }
  }
  const frameAttr=bins.get('frame')?.geometry.attributes.position;
  const authored=frameAttr?.array.slice();
  function bind(piece){
   release.clear();
   if(frameAttr){
    const f=piece.theatre;
    Object.assign(screen,f,{floor:world(f.center),q:orient(up,Math.atan2(f.normal[0],-f.normal[1]))});
    clipFloor.value=Math.min(...f.feet)-.001;
    for(let i=0;i<frameAttr.count;i++){
     const x=authored[3*i],y=authored[3*i+1];
     if(Math.abs(x)>.48*f.width&&y<.10)frameAttr.setY(i,y+f.feet[Number(x>0)]-f.center[2]);
    }
    frameAttr.needsUpdate=true;
   }
  }
  const key=p.kind+(p.theatre?.width||'');
  const light=new T.PointLight(0xffbc73,0,5,2);
  return {root,bins,resources,release,screen,crown,anchors,light,bind,key,dispose(){root.removeFromParent();for(const o of resources)o.dispose();light.dispose();}};
 }
 const dummy=new T.Object3D();
 function put(r,key,point,size,q,color){const o=r.bins.get(key),i=o.count++;dummy.position.copy(point);dummy.scale.copy(size);dummy.quaternion.copy(q||new T.Quaternion());dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);if(color!=null){o.setColorAt(i,new T.Color(color));o.instanceColor.needsUpdate=true;}o.instanceMatrix.needsUpdate=true;}
 function orient(axis,angle){return new T.Quaternion().setFromAxisAngle(axis,angle);}
 const headBox=new T.Box3(),headCenter=new T.Vector3();let heads=null;
 function bloomHeads(){if(!heads){heads=[];for(const [id] of entities)if(id.startsWith('resident.')){const h=parts.get(id+'/anim_head');if(h)heads.push([id,h]);}}return heads;}
 function cameraFrame(p,r,s,age){
  if(!controls)return;
  if(cameraMove?.id!==p.id)cameraMove={id:p.id,from:controls.target.clone(),zoom:camera.zoom,since:age};
  if(cameraMove.cancelled)return;
  const f=r.screen;
  const target=vec(0,(.44+f.height/2)*.5,1.5).applyQuaternion(f.q).add(f.floor);
  const u=clip((age-Math.max(1,(cameraMove.since??0)+.6))/.8)*(p.close!=null?1:clip((p.end-s.time)/.65)),v=u*u*(3-2*u);
  target.lerpVectors(cameraMove.from,target,v);camera.position.add(target.clone().sub(controls.target));controls.target.copy(target);camera.zoom=cameraMove.zoom+(Math.min(2.6,Math.max(1.45,.31*(camera.right-camera.left)/f.width))-cameraMove.zoom)*v;camera.updateProjectionMatrix();
 }
 function render(p,r,s){
  const t=s.time,age=t-p.start,inward=clip((age-(['bon','shadow'].includes(p.kind)?.3:1))*4),out=clip((p.end-t)/(p.close==null?.8:.7)),fade=inward*out;
  for(const b of r.bins.values())b.count=0;r.light.intensity=0;
  r.inFrame=0;if(!fade)return;
  let raised=0,center=world(p.tree);const lit=[],canopies=[];
  if(p.kind==='sky'||p.kind==='bloom')for(const [i,h] of p.slots.entries()){
   const id=h.id,root=entities.get(id);if(!root)continue;
   if(p.kind==='sky'){
    if(age<(h.prepareAt||0))continue;
    const flight=age-(h.releasedAt??h.at),lift=clip((flight+1)/.85),side=h.size*.32;
    let hand,aloft=0;
    if(!h.origin||flight<=0){
     const a=grasp(id,'right',[side,.77+.60*lift,brimReach(id,.22)]),b=grasp(id,'left',[-side,.77+.60*lift,brimReach(id,.22)]);
     hand=a.clone().lerp(b,.5);const line=b.clone().sub(a);put(r,'grip',hand,vec(1,line.length(),1),new T.Quaternion().setFromUnitVectors(up,line.normalize()));r.release.set(i,hand.clone());
    }else{
     if(flight>=h.life)continue;
     const canonical=world(h.origin).addScaledVector(up,1.35*(s.actors.find(a=>a.id===id)?.scale||1));
     hand=(r.release.get(i)||canonical).clone().lerp(canonical,clip(flight/.45));
     const moon=entities.get('moon.paper_crescent');
     const target=moon?moon.getWorldPosition(vec()):world(p.wind);
     const from=hand.clone().project(camera),to=target.project(camera);
     // Let the last light clear the sky, including when zoomed out. Preserve the
     // angular spread so the lamps never converge into a single white point.
     to.y=Math.max(1.22,to.y+.34);
     to.x=Math.min(.78,Math.max(-.78,to.x))-.07+.206*Math.sin(i*2.3);
     // It hesitates above the hand that let it go, finds the wind, then keeps one calm speed all the way out of the picture.
     const part=clip(flight/Math.min(h.life,Math.max(.18,durations.sky-.75-(h.releasedAt??h.at)))),u=part*(1-.62*Math.exp(-part*7.5))/(1-.62*Math.exp(-7.5));aloft=part;
     to.x+=.07*Math.sin(Math.PI*u)*Math.sin(4.1*u+i);
     // Screen coordinates define the heading; depth comes toward the viewer
     // to carry the lantern above the roofs as it crosses their projection.
     hand.copy(from).lerp(to,u);
     hand.z=from.z+(to.z-from.z)*u-.12*Math.sin(Math.PI*u);
     hand.unproject(camera);
     {const target=root.worldToLocal(hand.clone());bend(id,'head',-Math.min(.78,Math.atan2(target.y,Math.hypot(target.x,target.z))),Math.max(-.55,Math.min(.55,Math.atan2(target.x,target.z))));}
    }
    const lead=i===11,loft=ease01((flight-.34)/4.2);
    const distant=clip((h.life-flight)/.55),size=h.size*fade*clip((age-(h.prepareAt||0))/.18)*(1+(lead?1.08:0)*loft)*(1-.48*ease01((aloft-.28)/.72));
    const paper=r.bins.get('lantern'),alpha=paper.geometry.attributes.flightAlpha;
    alpha.setX(paper.count,distant);alpha.needsUpdate=true;
    const projected=hand.clone().addScaledVector(up,size*.55).project(camera);
    if(size>.005&&Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(projected.z))<1)r.inFrame++;
    put(r,'lantern',hand,vec(size,size,size),new T.Quaternion().setFromEuler(new T.Euler(-loft*(lead?.48:.26),.22+.17*Math.sin(.44*age+i),.058*Math.sin(.92*age+i),'YXZ')),new T.Color(lead?0xfffbef:i%3===0?0xffccaa:0xffebc7).multiplyScalar(lead?1.33:1.22));put(r,'halo',hand.clone().addScaledVector(up,size*.55),vec(size*3.5,size*3.5,1),camera.getWorldQuaternion(new T.Quaternion()));lit.push(hand);
   }else{
    const {hand:reach,fan,tip}=rainStroke(p,h,age,i);
    if(reach<.001)continue;
    const head=parts.get(id+'/anim_head'),body=root.getWorldPosition(vec());
    // The companion is known before they reach the parasol. Reserve the
    // taller person's clearance at the first lift. No snap on arrival.
    let spot=r.release.get(i);
    let overhead=spot?.overhead??0;
    if(!spot&&h.partner){
     const companion=entities.get(h.partner),crown=parts.get(h.partner+'/anim_head');
     if(companion&&crown){
      headBox.setFromObject(crown);
      if(!headBox.isEmpty())overhead=Math.max(0,Math.min(1.77,headBox.max.y-companion.getWorldPosition(vec()).y+.06));
     }
    }
    const own=head?headBox.setFromObject(head).max.y:body.y+1.35;
    const top=Math.max(own,body.y+overhead);
    const hand=grasp(id,'right',[brimReach(id,.246),.72+(.184+Math.min(.23,(top-own)*.51))*tip,.228-.058*tip],reach);
    // Locate the whole open brim before lifting the folded paper. Cache
    // the side selected at this doorway, never teleport across a neighbour.
    if(!spot){
     const x=h.place[0],z=-h.place[1],other=s.cueSheet?.cast?.find(c=>c.id===h.partner)?.slot;
     const at=vec(x,top+.18+h.size*.33,z);
     if(other){
      const dx=other.x-x,dz=-other.y-z,k=Math.min(.35,.17/(Math.hypot(dx,dz)||1));
      at.x+=dx*k;at.z+=dz*k;
     }
     const offsets=[[0,0],[.1,0],[-.1,0],[0,.12],[0,-.12],[.14,.13],[-.14,.13],[.14,-.13],[-.14,-.13]];
     const target=at.clone();let size=h.size;
     seek:for(const k of [1,.91,.81,.70]){
      for(const [dx,dz] of offsets){
       const q=at.clone();q.x+=dx;q.z+=dz;
       if(Math.hypot(q.x-x,q.z-z)>.255||!canopyClear(q,h.size*k,h.size*k*.33))continue;
       if(p.slots.some(b=>b!==h&&Math.hypot(b.place[0]-q.x,b.place[1]+q.z)<h.size*k+b.size+.21))continue;
       target.copy(q);size=h.size*k;break seek;
      }
     }
     spot={overhead,dx:target.x-x,dz:target.z-z,size};r.release.set(i,spot);
    }
    const size=spot.size*reach,apex=body.clone();
    const angle=(1-tip)*.375,upward=Math.max(.73,top+.18+.33*size-hand.y);
    const spread=sizeAt(r.bins.get('canopy').geometry,fan)*size;
    apex.x+=spot.dx;apex.z+=spot.dz;
    // Folded tips start outside the wrist. The hand guides them up, then
    // settles the opened canopy over its owner without a sideways swing.
    const outward=hand.clone().sub(body);outward.y=0;outward.normalize();
    apex.lerp(hand,1-tip).addScaledVector(outward,Math.sin(angle)*upward*reach);
    apex.y=hand.y+upward*reach*Math.cos(angle);
    canopies.push({i,id,fan,hand,apex,warm:i<3,radius:spread,size,color:palette[h.color]});
    if(i<3)lit.push(hand);
   }
  }
  if(canopies.length){
   // One head sample per person, reused across all the umbrellas.
   const heads=[];
   for(const [id,n]of bloomHeads()){
    if(!entities.get(id)?.visible)continue;
    headBox.setFromObject(n);if(headBox.isEmpty())continue;
    headBox.getCenter(headCenter);
    heads.push([headCenter.x,headCenter.z,headBox.max.y,(headBox.max.x-headBox.min.x)*.5]);
   }
   for(const c of canopies){
    let lift=0;
    for(const [x,z,top,w]of heads){
     const gap=Math.hypot(c.apex.x-x,c.apex.z-z)-w;
     if(gap>c.radius+.78||top-c.apex.y>.66)continue;
     const need=top+.084+.33*c.size-c.apex.y;
     lift=Math.max(lift,need*ease01((c.radius+.78-gap)/.79));
    }
    c.apex.y+=lift*ease01(c.fan/.59);
    const shaft=c.apex.clone().sub(c.hand),len=shaft.length();
    const frame=new T.Quaternion().setFromUnitVectors(up,shaft.normalize());
    put(r,'shaft',c.hand.clone().lerp(c.apex,.5),vec(1,len,1),frame);
    const unit=vec(c.size,c.size,c.size);
    if(c.warm){
     put(r,'lining',c.apex.clone().addScaledVector(up,-.004),unit,frame);
     const lining=r.bins.get('lining');poseCanopy(lining,c.fan,lining.count-1);
    }
    put(r,'canopy',c.apex,unit,frame,c.color);
    const silk=r.bins.get('canopy');poseCanopy(silk,c.fan,silk.count-1);
   }
  }

  if(p.kind==='bloom')for(const id of p.onlookers)if(!p.slots.some(h=>h.id===id)&&!protectedNow(s,id)&&s.residents[id]?.activity==='shelter')grasp(id,'left',[-.28,.78,.28]);
  if(lit.length){const group=p.kind==='sky'?lit.sort((a,b)=>a.y-b.y).slice(0,5):lit;center=group.reduce((a,b)=>a.add(b),vec(0,0,0)).divideScalar(group.length);}
  if(p.kind==='bon'){
   const floor=world(p.drumAt||p.drum),hub=world(p.drum),beat=age*96/60,rod=p.drummer;
   const ease=x=>{x=clip(x);return x*x*(3-2*x);},span=(a,b)=>ease((tau_-a)/(b-a));
   // One build timeline, played forward on arrival and rewound (faster) for the strike, so it comes down the way it went up.
   const strike=p.close!=null?.7:2.6,tau_=Math.min(age,3.4*clip((p.end-t)/strike));
   const look=camera.getWorldDirection(vec());look.y=0;look.normalize();
   const rest=rod&&entities.get(rod)?.getWorldPosition(vec());
   // The mast stands clear of the drummer (opposite or square to them), on whichever of those sides lies furthest from the viewer.
   const fromDrummer=rest&&Math.hypot(rest.x-floor.x,rest.z-floor.z)<1.1?floor.clone().sub(rest).setY(0).normalize():look.clone();
   const away=[fromDrummer,vec(-fromDrummer.z,0,fromDrummer.x),vec(fromDrummer.z,0,-fromDrummer.x)].reduce((a,b)=>b.dot(look)>a.dot(look)+.05?b:a);
   const across=vec(-away.z,0,away.x),basis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,away));
   const ring=p.ring??1.35;
   const feet=(p.poles?.length?p.poles.map(world):[-1,1].map(k=>floor.clone().addScaledVector(vec(-look.z,0,look.x),k*(ring+.85))));
   // VF4 classic staging: around the lantern tree there is no mast; the festival cords leave the tree crown itself.
   const crown=p.treeRing?treeCrown():null;
   // Hatches: open, let the machinery through, close around it.
   const hatch=(centre,half,q,open,y)=>{
    if(open<=.001)return;
    put(r,'hole',centre.clone().setY(y+.022),vec(2*half,1,2*half),q);
    for(const sign of [-1,1]){
     const fold=orient(vec(0,0,1),-sign*1.45*open),hinge=vec(sign*half,0,0),leaf=vec(-sign*half/2,0,0).applyQuaternion(fold);
     put(r,'flap',centre.clone().add(hinge.add(leaf).applyQuaternion(q)).setY(y+.034+Math.max(0,leaf.y)),vec(half,.022,2*half),q.clone().multiply(fold));
    }
   };
   const centreFlap=span(.3,.55)*(1-span(1.85,2.2)),outerFlap=span(.35,.6)*(1-span(1.85,2.2));
   const lift=span(.6,1.75),poleLift=span(1.0,1.9);
   const mastFoot=floor.clone().addScaledVector(away,.42);
   hatch(floor.clone().addScaledVector(away,.17),.52,basis,centreFlap,floor.y);
   // The drum and its stand slide up out of the hatch (paving hides what is still below).
   put(r,'drum',floor.clone().addScaledVector(up,-1.36*(1-lift)),vec(1,1,1),basis);
   const top=mastFoot.clone().addScaledVector(up,BON_CROWN*lift);
   if(!crown)put(r,'pole',mastFoot.clone().addScaledVector(up,BON_CROWN*(lift-1)),vec(1,BON_CROWN,1));
   r.crown.copy(crown?hub.clone().setY(crown.y):top);r.anchors=[];
   let open=0;
   for(const [k,foot] of feet.entries()){
    const dir=foot.clone().sub(crown?hub:mastFoot).setY(0).normalize(),q=new T.Quaternion().setFromUnitVectors(vec(0,0,1),dir);
    // Tree crown anchor: on the crown's rim toward this pole; the cord is drawn in from the crown as the pole rises.
    const top=crown?hub.clone().addScaledVector(dir,crown.r).setY(crown.y):mastFoot.clone().addScaledVector(up,BON_CROWN*lift);
    hatch(foot,.16,q,outerFlap,foot.y);
    put(r,'pole',foot.clone().addScaledVector(up,BON_POLE*(poleLift-1)),vec(.85,BON_POLE,.85));
    const end=foot.clone().addScaledVector(up,BON_POLE*poleLift);r.anchors.push(end);
    // While slack the cord still runs down into the hatches; drawing it in lifts it out of the paving.
    const sag=.12+6*(1-poleLift);
    const point=u=>{const v=top.clone().lerp(end,u);v.y-=sag*(Math.cosh(1)-Math.cosh(2*u-1))/(Math.cosh(1)-1);return v;};
    for(let j=0;j<16;j++){const a=point(j/16),b=point((j+1)/16);if(Math.max(a.y,b.y)<foot.y-.02&&Math.max(a.y,b.y)<floor.y-.02)continue;const d=b.clone().sub(a);put(r,'string',a.lerp(b,.5),vec(1,d.length(),1),new T.Quaternion().setFromUnitVectors(up,d.normalize()));}
    // Folded lanterns ride up bunched under the mast top, then run down the taut cord on their rings
    // to their stops and open; each stop leaves at least a lantern's width of cord between neighbours.
    const length=top.distanceTo(end);
    for(let j=0;j<3;j++){
     const stop=1-(.34+.72*j)/length,leave=1.95+.16*(2-j)+.07*k,slide=span(leave,leave+.7),unfold=span(leave+.45,leave+.9);
     const parked=top.clone().addScaledVector(dir,.21).addScaledVector(up,-.07-.05*(3*j+k));
     const at=slide>0?parked.lerp(point(.04+(stop-.04)*slide),ease(slide/.3)):parked;
     const z=.1+.9*unfold;open+=unfold/(3*feet.length);
     put(r,'paper',at,vec(1,z,1),q,new T.Color((j+k)%2?BON_LANTERN[1]:BON_LANTERN[0]).multiplyScalar(.5+.5*unfold));
    }
   }
   r.bonOpen=open;
   r.bins.get('pool').material.uniforms.uWarm.value=open;
   if(open>.01)put(r,'pool',(crown?hub:floor).clone().setY((crown?hub:floor).y+.008),vec(2*ring+1.1,1,2*ring+1.1));
   center=floor.clone().addScaledVector(up,2.74);
   for(const [i,side] of ['left','right'].entries())if(rod){
    // Hands take turns: a slow lift, a held breath at the top, then the fall lands exactly on the beat. The last two
    // beats of every eight are the big ones, with the arm right up.
    const actor=entities.get(rod),rest=actor.getWorldPosition(vec()),near=Math.hypot(rest.x-floor.x,rest.z-floor.z)<.85;
    const u=(((beat-i)%2+2)%2)/2,full=((beat%8)+8)%8>5.7?1.45:1,lift=(u<.70?ease01(u/.62):1-((u-.70)/.30)**2)*full;
    const sideways=vec(1,0,0).applyQuaternion(actor.getWorldQuaternion(new T.Quaternion())).setY(0).normalize();
    const direction=rest.clone().sub(floor).setY(0).normalize();
    const contact=floor.clone().addScaledVector(sideways,i?.105:-.105).addScaledVector(direction,.07).addScaledVector(up,DRUM_SKIN+.015);
    const grip=contact.clone().addScaledVector(direction,.30-.05*lift).addScaledVector(sideways,(i?.05:-.05)*lift).addScaledVector(up,.14+.36*lift);
    const hand=grasp(rod,side,near?actor.worldToLocal(grip).toArray():[i?.18:-.18,.75,brimReach(rod,.26)]);
    const axis=near?contact.addScaledVector(up,lift*.62).sub(hand).normalize():up;
    if(near&&!i)bend(rod,'head',.20-.16*Math.abs(Math.sin(beat*Math.PI/2)),.09*Math.sin(beat*Math.PI));
    put(r,'stick',hand,vec(fade,fade,fade),new T.Quaternion().setFromUnitVectors(up,axis));
   }
   for(const id of ['resident.listener','resident.child_listener']){
    if(p.dancers.includes(id))continue;
    const actor=entities.get(id);if(!actor)continue;
    const toDrum=actor.worldToLocal(floor.clone());
    bend(id,'head',-.08,Math.max(-.75,Math.min(.75,Math.atan2(toDrum.x,toDrum.z))));
   }
   for(const id of [...p.audience,...p.onlookers]){if(['resident.listener','resident.child_listener'].includes(id)||id===rod||protectedNow(s,id))continue;const dance=p.dancers.includes(id),phase=((beat+(p.phases?.[id]??0))%8+8)%8,child=/child|runner/.test(id);
    // Blend the wrist and elbows through the clap instead of switching
    // poses on a single frame when the eight-beat phrase turns around.
    const clapping=dance?ease01((phase-6.59)/.54)*ease01((8-phase)/.41):1;
    const sweep=Math.sin(beat*Math.PI/2)*(1-clapping),turn=phase>6?Math.sin((phase-6)*Math.PI/2):0;
    const actor=entities.get(id);
    bend(id,'head',child?.11*Math.sin(beat*tau):-.08,turn*.16);
    for(const [i,side] of ['left','right'].entries()){const sign=i?1:-1;
     bend(id,'arm_'+side,-.8-.03*clapping-.65*sweep,0,clapping*sign*(.28+.24*Math.cos(beat*tau))+sweep*.42);
}
   }
  }
  if(p.kind==='shadow'){
   cameraFrame(p,r,s,age);
   const f=r.screen,show=p.riseAge==null?0:age-p.riseAge;
   const rise=clip(show/.6)*clip((p.end-t-(p.close==null||p.theatre.garland!=null?.83:.1))/.6);
   const local=(x,y,z)=>vec(x,y,z).applyQuaternion(f.q).add(f.floor);
   // Clip the emerging geometry at floor level; nothing hangs below the disc.
   const lift=(rise-1)*(.51+f.height);
   put(r,'frame',local(0,lift,0),vec(1,1,1),f.q);
   const bottom=Math.max(0,.44+lift),top=Math.max(0,.44+f.height+lift);
   raised=(top-bottom)/f.height;
   center=local(0,(bottom+top)/2,0);
   if(top>bottom+.001)put(r,'screen',center,vec(f.width,top-bottom,.018),f.q);
   r.bins.get('screen').material.emissiveIntensity=.82*(1+.06*Math.sin(t*8));
   const opened=clip((age-(p.hatchAge??Infinity))/.18)*clip((p.end-t-(p.close==null?.65:0))/.18);
   r.hatchGlow=opened*(1-.75*clip(raised));
   r.bins.get('glow').material.uniforms.uGlow.value=r.hatchGlow;
   if(r.hatchGlow>.01)put(r,'glow',local(0,.006,0),vec(f.width+.14,1,.62),f.q);
   for(const sign of [-1,1]){
    const angle=sign*1.4*opened;
    const fold=orient(vec(1,0,0),angle),offset=vec(0,0,-sign*.175).applyQuaternion(fold);
    put(r,'hatchAndRods',local(offset.x,.016+offset.y-.08*(1-clip((p.end-t-(p.close==null?.65:0))/.1)),sign*.35+offset.z),vec(f.width+.2,.022,.35),f.q.clone().multiply(fold),0x8b7154);
   }
   if(show>=.6&&(p.close!=null||show<p.end-p.start-p.riseAge-1.43)&&(rise>.99||p.close!=null))for(const [i] of p.cells.entries()){
    // VF2: the first word's puppet leads. For the first half of the play it walks in, holds the centre at full
    // size (larger still for "giant") and the others pass smaller below it; then it leaves and all slide as before.
    const half=Math.max(4,(p.end-p.start-(p.riseAge||0)-2)*.5),held=show-.6<half+1.2;
    let clock=show-.6-i*.62;if(i===0&&!held)clock=show-.6-half-1.2-3.4*.5;if(clock<0&&!(i===0&&held))continue;
    const cycle=Math.floor(clock/3.4)*3.4;
    if(p.close==null&&!(i===0&&held)&&p.riseAge+.6+i*.62+cycle+2.7>p.end-p.start-1.43)continue;
    const v=(clock%3.4)/2.7;if(v>=1&&!(i===0&&held))continue;
    const cell=p.cells[i],[left,top,right,bottom]=silhouettes[cell];
    const scaleH=held?(i===0?Math.min(.92,.80*(p.leadScale||1)):.40):.60;
    const height=f.height*scaleH,width=Math.max(f.width*(held&&i>0?.10:.145),height*(right-left)/(bottom-top));
    let slide=(i%2?-1:1)*(2*v-1)*(f.width+width)/2;
    if(i===0&&held){const a=show-.6,edge=(f.width+width)/2;slide=a<half?-edge*(1-sstep(clip(a/1.6))):edge*sstep(clip((a-half)/1.2));}
    const x=p.close==null?slide:slide+Math.sign(slide||1)*clip((t-p.close)/.25)*f.width;
    const lo=Math.max(-f.width/2,x-width/2),hi=Math.min(f.width/2,x+width/2);
    if(hi-lo<.00001)continue;
    const y=.44+f.height*(held?(i===0?.52+.015*Math.sin(show*1.3):.27+.02*Math.sin(v*tau)):.53+.025*Math.sin(v*tau));
    const paper=r.bins.get('puppet'+i),uv=paper.geometry.attributes.uv;
    for(let k=0;k<4;k++){
     const u=((k%2?hi:lo)-x)/width+.5;
     uv.setXY(k,(cell%6+(left+(right-left)*u)/cellPixels)/6,
      (6-Math.floor(cell/6)-(k<2?top:bottom)/cellPixels)/6);
    }
    uv.needsUpdate=true;
    const tilt=.11*Math.sin(v*tau)*clip((f.width/2-Math.abs(x)-width/2)/.12);
    put(r,'puppet'+i,local((lo+hi)/2,y,.024+i*.003),vec(hi-lo,height,1),f.q.clone().multiply(orient(vec(0,0,1),tilt)));
    if(Math.abs(x)<f.width/2-.01)put(r,'hatchAndRods',local(x,(y+.44)/2,.020+i*.003),vec(.016,y-.44,.008),f.q,0x30271e);
   }
   for(const id of p.audience){if(protectedNow(s,id))continue;bend(id,'head',-22*Math.PI/180);if(show>11.5)for(const [i,side] of ['left','right'].entries())bend(id,'arm_'+side,-.84,0,(i?1:-1)*(.28+.20*Math.cos(age*9)));else if(/child|runner/.test(id))bend(id,'arm_right',-1.2);}
  }
  if(p.kind==='sea'){
   // VF5b: the town turns to the sea. Everyone taking part looks out at the wing; the bridge pair take a step to the
   // bridge's north rail, turn toward the sea and lean on it; on the bank one child points and one adult shades their
   // eyes while the fish are up. Bodies keep their authored footing (the pair's step is a short planted gait).
   const pose=farSeaPose(p,t),out=Math.min(pose.wing,1),target=world([SEA_LOOK[0],SEA_LOOK[1],.4]);
   const fishUp=Math.max(0,...pose.fish),watch=ease01(fishUp*1.6);
   const look=(id,k)=>{const actor=entities.get(id);if(!actor)return;const local=actor.worldToLocal(target.clone()),yaw=Math.max(-.9,Math.min(.9,Math.atan2(local.x,local.z)));bend(id,'head',-.2*k,yaw*k);};
   for(const id of p.audience){if(!protectedNow(s,id))look(id,out);}
   // The bridge pair: from their places on the deck to the north rail (bridge deck and rail measured in the town).
   const hand=(id,side,to,k)=>{if(k<=.02)return;const rest=[side==='right'?.2:-.2,.52,.06];grasp(id,side,rest.map((v,i)=>v+(to[i]-v)*Math.min(1,k)));};
   const pair=ease01((age-1)/1.5)*Math.min(1,pose.pan*1.15);
   for(const [id,north,lean] of [['resident.water_visitor',.27,1],['resident.water_companion',.46,.8]]){
    const actor=entities.get(id);if(!actor||protectedNow(s,id)||s.eventGuests?.[id]?.active||s.residentActions?.[id]?.action&&!(s.residentActions[id].cancelRemaining>0))continue;
    remember(actor);const from=actor.getWorldPosition(new T.Vector3());
    const at=from.clone().add(vec(0,0,-north*pair));if(actor.parent){actor.parent.updateWorldMatrix(true,false);actor.parent.worldToLocal(at);}actor.position.copy(at);
    const local=actor.worldToLocal(target.clone()),turn=Math.atan2(local.x,local.z)*pair;actor.quaternion.multiply(new T.Quaternion().setFromAxisAngle(up,turn));
    actor.updateMatrixWorld(true);
    const stride=4*pair*(1-pair),walked=north*pair;
    for(const side of ['left','right']){const v=legPose(walked,sockets[id]?.scale?.[2]??1,side,stride);bend(id,'leg_'+side,v.hip);bend(id,'knee_'+side,v.knee);bend(id,'ankle_'+side,v.ankle);}
    const rest=pair*ease01((age-2.2)/.8);
    bend(id,'torso',.26*lean*rest);look(id,out);
    // Forearms on the rail; the visitor lifts the right hand to wave while the fish leap, the friend keeps the parasol.
    hand(id,'left',[-.15,.74,.38],rest);
    if(id==='resident.water_visitor'){const cycle=(age%4.6)/4.6,lift=watch*Math.sin(Math.PI*Math.min(1,cycle/.6));hand(id,'right',[.15+.05*lift,.74+.42*lift,.38-.06*lift],rest);}
   }
   // VF6: two watchers walk on from the bank up the bridge pair's lane onto the deck, step to the north rail and turn
   // to the sea; they walk back down in time to be on their plaza slot when the piece closes. Feet follow the deck.
   for(const w of p.sea?.deck||[]){
    const actor=entities.get(w.id),a=s.actors.find(a=>a.id===w.id);
    if(!actor||!a||!deckLane||protectedNow(s,w.id)||Math.hypot(a.p[0]-w.from[0],a.p[1]-w.from[1])>.2)continue;
    const d=deckProgress(p,w,t);if(d<=1e-4)continue;
    const path=walkerPath(deckLane,w.from),at=alongPath(path,d),spot=DECK_SPOTS[w.spot]||DECK_SPOTS[0];
    const arrive=ease01((d-(w.length-.45))/.45),moving=Math.abs(deckProgress(p,w,t+.05)-d)>1e-4,backward=deckProgress(p,w,t+.05)<d;
    const nx=-Math.sin(at.heading),ny=Math.cos(at.heading),off=spot.north*arrive,x=at.p[0]+nx*off,y=at.p[1]+ny*off;
    let z=null;if(deckTris)for(const [fx,fy] of [[0,0],[.1,.12],[-.1,.12],[.1,-.12],[-.1,-.12]]){const h=deckHeight(deckTris,x+fx*Math.cos(at.heading)-fy*Math.sin(at.heading),y+fx*Math.sin(at.heading)+fy*Math.cos(at.heading));if(h!=null&&(z==null||h>z))z=h;}
    if(z==null)z=Math.max(at.p[2],a.p[2]);
    remember(actor);const v=new T.Vector3(x,z,-y);if(actor.parent){actor.parent.updateWorldMatrix(true,false);actor.parent.worldToLocal(v);}actor.position.copy(v);
    const sea=Math.atan2(SEA_LOOK[1]-y,SEA_LOOK[0]-x)+Math.PI/2,walk=at.heading+(backward?Math.PI:0)+Math.PI/2;
    const face=moving&&!backward?walk+Math.atan2(Math.sin(sea-walk),Math.cos(sea-walk))*arrive:moving?walk:sea;
    actor.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up,Math.atan2(Math.sin(face-a.yaw),Math.cos(face-a.yaw))));actor.updateMatrixWorld(true);
    const stride=moving?1:0,scale=sockets[w.id]?.scale?.[2]??1;
    if(stride)for(const side of ['left','right']){const v2=legPose(d,scale,side,1);bend(w.id,'leg_'+side,v2.hip);bend(w.id,'knee_'+side,v2.knee);bend(w.id,'ankle_'+side,v2.ankle);bend(w.id,'arm_'+side,-Math.sin(v2.phase)*.22);}
   }
   // On the bank: the first child points at the sea, the first adult shades their eyes.
   const ready=id=>{const c=s.cueSheet?.cast?.find(c=>c.id===id),a=s.actors.find(a=>a.id===id);return c?.slot&&a&&Math.hypot(a.p[0]-c.slot.x,a.p[1]-c.slot.y)<.12&&!protectedNow(s,id);};
   const free=id=>id!=='resident.kite_child',kids=p.audience.filter(id=>/child|runner|kid/.test(id)&&free(id)&&ready(id)),adults=p.audience.filter(id=>!/child|runner|kid/.test(id)&&ready(id));
   const pointer=kids[0]||adults[1],shader=adults[0];
   if(pointer){const k=watch;hand(pointer,'right',[.1,1.14,.52],k);if(k>.02)bend(pointer,'head',-.1*k,0);}
   if(shader){const k=ease01((age-3.4)/1)*Math.min(1,pose.pan*1.2);hand(shader,'right',[.13,1.04,.2],k);if(k>.02)bend(shader,'head',-.12*k,0);}
  }
  r.light.position.copy(center);
  r.light.distance=5;
  if(p.kind==='shadow'){
   r.light.position.y=Math.max(r.screen.floor.y+1.05,center.y);
   r.light.position.add(vec(0,0,1.25).applyQuaternion(r.screen.q));
   r.light.distance=1.25;
   // Before the paper is up, the same lamp sits just below the opening and only reaches the lifted leaves.
   if(raised<.3&&r.hatchGlow>.01){r.light.position.copy(r.screen.floor);r.light.position.y+=.10;r.light.distance=.9;}
  }
  r.light.intensity=fade*({shadow:Math.max(.55*raised*raised,raised<.3?.45*(r.hatchGlow||0):0),bon:1.4*(r.bonOpen??0),sky:5.2,bloom:0,sea:0}[p.kind]);

 }
 async function warm(renderer,tree,normal,wait){
  // Two physical light slots cover the outgoing and incoming groups. Keeping
  // the light count fixed avoids recompiling all lit town materials on hand-off.
  if(!sharedAtlas)sharedAtlas=await new T.TextureLoader().loadAsync(new URL('../assets/shadow-puppets.png',import.meta.url).href);
  renderer.initTexture?.(sharedAtlas);
  for(let i=0;i<2;i++){const l=new T.PointLight(0xffbc73,0,5,2);scene.add(l);lamps.push(l);}
  const n=Math.hypot(...normal);
  for(const [kind,width,height] of [['sky'],['bon'],['bloom'],['shadow',3.7,1.5],['shadow',3.2,1.5],['sea']]){
   for(let i=0;i<2;i++){
    await wait();
    const theatre=width?{center:tree,normal:normal.map(x=>x/n),feet:[tree[2],tree[2]],width,height}:null;
    const r=create({kind,theatre,tree,cells:[0,1,2]});
    r.pooled=true;
    // Instance colors change the shader variant. Allocate them before compilation.
    for(const name of ['lantern','canopy','paper','hatchAndRods']){
     const mesh=r.bins.get(name);if(mesh)mesh.setColorAt(0,new T.Color(1,1,1));
    }
    await renderer.compileAsync?.(r.root,camera,scene);pool.push(r);
   }
  }
 }
 return {warm,restore,ids:effectIds,live,shiftCamera(d){if(cameraMove){cameraMove.from.add(d);cameraMove.returnFrom?.add(d);}},frame(s){
  const pieces=[s.retiringPiece,s.setPiece].filter(Boolean);
  if(controls&&s.setPiece?.kind==='shadow'&&cameraMove?.id!==s.setPiece.id)cameraMove={id:s.setPiece.id,from:controls.target.clone(),zoom:camera.zoom,since:s.time-s.setPiece.start};

  for(const [id,r] of live)if(!pieces.some(p=>p.id===id)){r.light.intensity=0;r.root.removeFromParent();if(r.pooled)pool.push(r);else r.dispose();live.delete(id);}
  for(const r of live.values())r.root.userData.retiringStage=pieces.some(p=>p.close!=null&&live.get(p.id)===r);
  for(const p of pieces){if(s.time<p.start+(['bon','shadow'].includes(p.kind)?.3:1))continue;if(!live.has(p.id)){
    const key=p.kind+(p.theatre?.width||''),at=pool.findIndex(r=>r.key===key);
    const seed=p.theatre?{...p,theatre:{...p.theatre,feet:[p.theatre.center[2],p.theatre.center[2]]}}:p;
    const r=at>=0?pool.splice(at,1)[0]:create(seed);
    if(r.pooled)r.light=lamps.find(l=>![...live.values()].some(other=>other.light===l));
    else r.root.add(r.light);
    r.bind(p);scene.add(r.root);live.set(p.id,r);
   }render(p,live.get(p.id),s);}
  if(cameraMove&&!pieces.some(p=>p.id===cameraMove.id)){
   const move=cameraMove;
   if(move.cancelled&&untouched(move))move.cancelled=false;
   if(move.cancelled)cameraMove=null;
   else{
    move.returnAt??=s.time;move.returnFrom??=controls.target.clone();move.returnZoom??=camera.zoom;
    const u=clip((s.time-move.returnAt)/.65),v=u*u*(3-2*u);
    const target=move.returnFrom.clone().lerp(move.from,v);camera.position.add(target.clone().sub(controls.target));
    controls.target.copy(target);camera.zoom=move.returnZoom+(move.zoom-move.returnZoom)*v;camera.updateProjectionMatrix();
    if(u===1)cameraMove=null;
   }
  }
 }};
}
