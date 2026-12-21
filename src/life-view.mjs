import {relay,leanAt,windTurn} from './district-relay.mjs';
import {createFoldFlight} from './fold-flight.mjs';
import {createReplyDressing} from './reply-dressing.mjs';
import {createJointSettling} from './joint-settling.mjs';
import {createNorenView} from './noren-view.mjs';
import {weatherColumns} from './town-footprint.mjs';
import {preparedSightlines} from './prepared-sightlines.mjs';
import {createShowWind} from './sky-grade.mjs';
import {liveSightlines} from './live-sightlines.mjs';
import {streetLampWave} from './wish-scenery.mjs';
import {createStreetDressing} from './street-dressing.mjs';
import {createBlossomView} from './blossom-view.mjs';
import {createBoatView} from './boat-view.mjs';
import {createLocalCloudView} from './local-cloud-view.mjs';
import {createCraftView} from './craft-view.mjs';
import {createFoxView} from './fox-view.mjs';
import {createNeighborhoodView} from './neighborhood-view.mjs';
import {createPaperView} from './paper-view.mjs';
import {createLanternView} from './lantern-view.mjs';
import {skyClearance,theatreSightline,theatreObstacles} from './set-piece-geometry.mjs';
import {createSetPieceView} from './set-piece-view.mjs';
import {lanternLightFactor} from './lantern-scene.mjs';
import {createGroupView} from './group-view.mjs';
import {createEventProps} from './event-props.mjs';
import {createEventTravelView} from './event-travel-view.mjs';
import {createPavingSupport} from './foot-support.mjs';
import {createPassengerView} from './passenger-view.mjs';
import {createObjectActionView} from './object-action-view.mjs';
import {rippleFactor} from './ensemble.mjs';
import {createEnsembleView} from './ensemble-view.mjs';
import {createResidentActionView} from './resident-action-view.mjs';
import * as THREE from 'three';
import {motionPose} from './living-motion.mjs';
import {footRoll} from './gait.mjs';
import {legPose,railPose,sampleRail,ease,sampleClip,walkDrop,walkPhase} from './motion.mjs';
import {createIntentView} from './intent-view.mjs';
import {createFireworks} from './fireworks.mjs';
import {BIRD_OFFSETS} from './sky-layout.mjs';
import {createFarSeaView} from './far-sea-view.mjs';
import {seaSwell} from './far-sea.mjs';
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),BZ=new THREE.Vector3(0,0,-1),q=new THREE.Quaternion(),v=new THREE.Vector3();
export function createLifeView({scene,entities,parts,registry,lights,weatherSupport,renderer,camera,controls,atlas,activities,nav}){
 const originals=new Map(),partBase=new Map(),emissive=[],stars=[],byId=new Map(registry.entities.map(e=>[e.id,e])),headAngles=new Map();
 for(const [id,o]of entities){originals.set(id,{p:o.getWorldPosition(new THREE.Vector3()),q:o.quaternion.clone(),s:o.scale.clone()});o.traverse(c=>{if(c.isMesh){const mats=Array.isArray(c.material)?c.material:[c.material];c.material=mats.map(m=>{if(m.name==='WEB water'){const n=m.clone();n.transparent=true;n.opacity=.72;n.depthWrite=false;n.side=THREE.FrontSide;n.roughness=.4;return n;}if(id.startsWith('fish.')){
     const n=m.clone(),gold=id.endsWith('_1');
     n.emissive.set(gold?0xffcd58:0xff6a10);n.emissiveIntensity=gold?.24:.18;return n;
    }
    // Standard materials default to intensity 1 even when the emission is
    // pure black. Animating that invisible scalar per object permanently
    // split hundreds of identical coats into separate draws after a light wave.
    if(m.emissiveIntensity>0 && m.emissive && (m.emissive.r>0||m.emissive.g>0||m.emissive.b>0)){const n=m.clone();n.emissiveIntensity=Math.min(n.emissiveIntensity,2.4);emissive.push({lamp:byId.get(id)?.kind==='light'||/lantern|window/.test(id),m:n,base:n.emissiveIntensity,p:c.getWorldPosition(new THREE.Vector3()).toArray()});if(id.startsWith('star.'))stars.push({m:n,base:n.emissiveIntensity,index:stars.length});return n;}if(id.startsWith('star.')||id==='moon.paper_crescent')return m.clone();return m;});if(c.material.length===1)c.material=c.material[0];}});}
 // Water belongs to the static landscape batch, outside the entity roots.
 scene.traverse(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];let changed=false;const next=mats.map(m=>{if(m.name!=='WEB water')return m;const n=new THREE.MeshStandardMaterial({name:'WEB water',color:0x215363,normalMap:m.normalMap,normalScale:new THREE.Vector2(.14,.14),roughness:.42,metalness:.08,emissive:0x102b35,emissiveIntensity:.12,transparent:true,opacity:.72,depthWrite:false,side:THREE.FrontSide});changed=true;return n;});if(changed){o.material=Array.isArray(o.material)?next:next[0];o.castShadow=false;}});
 for(const[id,p]of parts)partBase.set(id,{q:p.quaternion.clone(),p:p.position.clone(),s:p.scale.clone()});
 // Bound each ground mover about its authored pivot, including the mounted rider.
 nav.moverRadii={};
 for(const [id,clip] of Object.entries(activities.clips)){
  if(!['ride','creature_walk'].includes(clip.motion))continue;
  const root=entities.get(id);if(!root)continue;
  const origin=root.getWorldPosition(new THREE.Vector3()),point=new THREE.Vector3();let radius=0;
  root.traverse(o=>{if(!o.isMesh)return;o.updateWorldMatrix(true,false);
   const attr=o.geometry.attributes.position;
   for(let i=0;i<attr.count;i++){point.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);radius=Math.max(radius,Math.hypot(point.x-origin.x,point.z-origin.z));}
  });
  nav.moverRadii[id]=radius;
 }
 const viewSide=camera.getWorldDirection(new THREE.Vector3());nav.stageCameraSide=[-viewSide.x,viewSide.z];
 nav.theatreVisible=theatreSightline(scene,camera,entities.get('tree.lantern_tree'));
 const prepared=preparedSightlines(scene,camera);
 nav.liveView=prepared.current;
 nav.prepareSightlines=wait=>prepared.prepare(nav,wait);
 let obstacleTest;
 const obstacles=()=>obstacleTest??=theatreObstacles(scene,nav.activities.objectCatalog['tree.lantern_tree'].position);
 nav.theatreClear=stage=>obstacles().clear(stage);
 nav.plazaDisc=(p,r)=>obstacles().disc(p,r);nav.plazaRing=(p,a,b)=>obstacles().ring(p,a,b);
 nav.theatreGround=(x,y)=>obstacles().terrain.heightAt(x,y);
 const flightCache=new WeakMap(),staticNodes=new Set(nav.nodes),handFlights=new Map();let roofTest;
 nav.clearFlight=(p,wind)=>{
  roofTest??=skyClearance(scene,nav.activities.objectCatalog['tree.lantern_tree'].position[2]);
  if(staticNodes.has(p)){
   if(!flightCache.has(p))flightCache.set(p,roofTest(p,wind));
   return flightCache.get(p);
  }
  // Stationary hands and rehearsed origins recur. Only identical trajectories
  // share a roof query; a moving hand or a new wind gets a fresh test.
  const key=[p[0],p[1],p[2],wind[0],wind[1]].join('/');
  if(handFlights.has(key))return handFlights.get(key);
  const clear=roofTest(p,wind);
  if(handFlights.size>=128)handFlights.delete(handFlights.keys().next().value);
  handFlights.set(key,clear);return clear;
 };
 const stage=createSetPieceView({scene,entities,parts,headRadii:nav.headRadii,sockets:activities.sockets,camera,controls,atlas,support:activities.localSupport,trips:activities.eventTrips});
 // VF5: the far-sea screen is a set piece of its own beyond the rim; it is compiled with the others before ready.
 const farSea=createFarSeaView({scene,camera,support:activities.localSupport});
 {const warmStage=stage.warm;stage.warm=async(renderer,...rest)=>{await warmStage(renderer,...rest);await farSea.warm(renderer);};}
 nav.stageRoot=id=>stage.live.get(id)?.root;
 nav.raisedViewClear=piece=>{
  const own=stage.live.get(piece.id)?.root;
  return liveSightlines(scene,camera,new Set(own?[own]:[])).screen(piece.theatre);
 };
 const scenicLamps=[];
 scene.traverse(o=>{
  if(!o.isMesh)return;
  let district=o;while(district&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside)/.test(district.name))district=district.parent;
  if(!district)return;
  const materials=Array.isArray(o.material)?o.material:[o.material];
  const adjusted=materials.map(m=>{
   if(!/emissive.*(?:shoji|window|lantern)/i.test(m.name))return m;
   const copy=m.clone(),point=new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
   scenicLamps.push({material:copy,base:m,point:point.toArray(),restaurant:/Teahouse/.test(district.name)});return copy;
  });
  if(adjusted.some((m,i)=>m!==materials[i]))o.material=Array.isArray(o.material)?adjusted:adjusted[0];
 });
 const ensemble=createEnsembleView(parts,entities,activities);
 const replyDressing=createReplyDressing(scene,{entities,parts,sockets:activities.sockets});
 const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
 const horizontal=(x,z)=>(right.x*x+right.z*z+10)/20;
 const shimmer=(s,x,z)=>rippleFactor(s,horizontal(x,z));
 const intents=createIntentView({entities,parts,registry,spaces:activities.spaces,scene,localRoutes:activities.localRoutes});
 const passengerView=createPassengerView({entities,parts,activities});
 const foxView=createFoxView({entities,parts,nav});
 const poseDoorway=createNorenView({scene,entities,parts,gestures:activities.dinerGestures});
 const objectView=createObjectActionView({entities,parts,registry});
 const residentView=createResidentActionView({scene,entities,parts,sockets:activities.sockets,localRoutes:activities.localRoutes,support:activities.localSupport,dinerGestures:activities.dinerGestures,diningProps:activities.diningProps});
 const streetDressing=createStreetDressing(scene);
 const blossomView=createBlossomView({scene,entities,parts});
 const groupView=createGroupView({parts});
 const paperView=createPaperView({scene,entities,parts,sockets:activities.sockets});
 const boatView=createBoatView({scene,entities,parts,data:activities.boatRoute});
 const cloudView=createLocalCloudView({scene,entities,weatherSupport});
 const craftView=createCraftView({scene,entities,parts,sockets:activities.sockets,camera});
 const neighborhoodView=createNeighborhoodView({shimmer,scene,entities,parts,sockets:activities.sockets});
 const lanternView=createLanternView({shimmer,scene,entities,parts,sockets:activities.sockets});
 // Preview the same hinge and branch transforms that presentation will animate.
 let presentedState;
 nav.previewGarland=(index,choose)=>{
  if(!presentedState)return null;
  const preview={...presentedState,setPiece:{kind:'shadow',start:presentedState.time-2,end:presentedState.time+2,theatre:{garland:index,swing:-1}}};
  const apply=s=>{lanternView.frame(s);streetDressing.frame(s);};
  apply(preview);
  try{return choose(nav.liveView());}finally{apply(presentedState);scene.updateMatrixWorld(true);}
 };
 const eventProps=createEventProps(scene),eventTravelView=createEventTravelView({entities,parts,sockets:activities.sockets,seated:activities.seatedRigs,support:activities.eventSupport});
 const paving=createPavingSupport(activities.paving),footContactCache=new Map();
 const authoredYaw=id=>activities.origins?.[id]?.yaw??byId.get(id)?.runtime_yaw??0;
 function rotate(id,axis,amount){const p=parts.get(id),base=partBase.get(id);if(p&&base)p.quaternion.copy(base.q).multiply(q.setFromAxisAngle(axis,amount));}
 let showWind=0;const showWindMix=createShowWind();
 // VF3 wind: lean a part about a WORLD axis (screen-sideways for the fixed camera) on top of its local sway.
 const leanFrames=new Map(),WZ=new THREE.Vector3(0,0,1),lq=new THREE.Quaternion(),pq=new THREE.Quaternion();
 function lean(id,amount){const p=parts.get(id);if(!p||!amount)return;let f=leanFrames.get(id);if(!f){p.parent?.getWorldQuaternion(pq);f={parent:p.parent?pq.clone():new THREE.Quaternion()};f.inverse=f.parent.clone().invert();leanFrames.set(id,f);}
  lq.setFromAxisAngle(WZ,-amount);p.quaternion.premultiply(f.parent).premultiply(lq).premultiply(f.inverse);}
 function placeWorld(o,p){v.copy(p);if(o.parent)o.parent.worldToLocal(v);o.position.copy(v);}
 function rootPose(id,p,yaw,drop=0){const o=entities.get(id),base=originals.get(id);if(!o||!base)return;placeWorld(o,new THREE.Vector3(p[0],p[2]-drop,-p[1]));o.quaternion.copy(base.q).premultiply(q.setFromAxisAngle(Y,yaw-authoredYaw(id)));}
 function walking(a,weight){
  const {id,scale}=a;
  const stride=a.stepStride??1;
  const phaseOffset=(presentedState?.setPiece?.phases?.[id]??0)*.56*scale/(2*Math.PI);
  // The probe, the final leg and its ground correction all use one phase.
  const distance=((a.stepDistance??a.walked??0)+phaseOffset)*stride;
  for(const side of ['left','right']){
   let pose=legPose(distance,scale,side,weight,0,stride);
   const baseGround=a.p[2]+.02*scale-.006;let ground=baseGround;const cs=Math.cos(a.yaw),sn=Math.sin(a.yaw),sx=side==='left'?-.1:.1;
   for(const dx of [-.07,.07])for(const dy of [-.14,.07]){const lx=(sx+dx)*scale,ly=(-.01+pose.footY+dy)*scale,x=a.p[0]+cs*lx-sn*ly,y=a.p[1]+sn*lx+cs*ly,ix=Math.round((x-nav.origin[0])/nav.step),iy=Math.round((y-nav.origin[1])/nav.step),n=nav.grid[`${ix},${iy}`];if(n!==undefined)ground=Math.max(ground,nav.nodes[n][2]);}
   const offset=(Math.max(0,ground-baseGround)+.010)/scale;
   const applyLeg=pose=>{rotate(`${id}/anim_leg_${side}`,X,pose.hip);rotate(`${id}/anim_knee_${side}`,X,pose.knee);rotate(`${id}/anim_ankle_${side}`,X,pose.ankle+footRoll(pose.phase)*weight*Math.min(1,stride)*.55);};
   pose=legPose(distance,scale,side,weight,offset,stride);applyLeg(pose);
   const foot=parts.get(`${id}/anim_ankle_${side}`);
   if(paving&&foot&&weight>.05){foot.updateWorldMatrix(true,true);const bounds=[Infinity,-Infinity,Infinity,-Infinity];let low=Infinity;
    foot.traverse(m=>{if(!m.isMesh)return;const positions=m.geometry.attributes.position;for(let i=0;i<positions.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(m.matrixWorld);bounds[0]=Math.min(bounds[0],v.x);bounds[1]=Math.max(bounds[1],v.x);bounds[2]=Math.min(bounds[2],-v.z);bounds[3]=Math.max(bounds[3],-v.z);low=Math.min(low,v.y);}});
    const cacheId=id+'/'+side,prior=footContactCache.get(cacheId),height=prior&&prior.bounds.every((v,i)=>v===bounds[i])?prior.height:paving.highest(bounds);footContactCache.set(cacheId,{bounds,height});
    if(height!==null){const correction=Math.max(0,height+.003-low);if(correction>.00001){pose=legPose(distance,scale,side,weight,offset+correction/scale,stride);applyLeg(pose);}}
   }
   const swing=Math.sin(pose.phase);
   // CP72b: the one arm swing (a second, opposite swing used to be added later in the frame).
   rotate(`${id}/anim_arm_${side}`,X,-swing*.165*weight*Math.min(1,stride));
   if(weight>.003&&!a.interactionLock&&!a.manual&&!presentedState?.residents?.[id]?.umbrellaOpen){
    rotate(`${id}/anim_elbow_${side}`,X,-(.046+.097*Math.max(0,Math.sin(pose.phase-.25)))*weight*stride);
   }
  }}
 const rainPart=parts.get('weather.cp02_paper_cloud/rain');if(rainPart)rainPart.visible=false;
 const rain=new THREE.InstancedMesh(new THREE.PlaneGeometry(.032,.62),new THREE.MeshBasicMaterial({color:0xb9d4f2,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}),360);rain.frustumCulled=false;rain.userData.entity_id='effect.paper_rain';scene.add(rain);
 const snow=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.1,0),new THREE.MeshStandardMaterial({color:0xfff1de,roughness:1,transparent:true,opacity:0,depthWrite:false}),400);snow.frustumCulled=false;snow.userData.entity_id='effect.paper_snow';scene.add(snow);
 const kite=entities.get('kite.plaza_kite'),tether=parts.get('kite.plaza_kite/tether'),holder=entities.get('resident.kite_child');let kiteTether=null;
 if(kite&&tether&&holder){const ends=[];tether.updateWorldMatrix(true,true);tether.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++)ends.push(new THREE.Vector3().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld));o.visible=false;});ends.sort((a,b)=>a.y-b.y);const hand=ends[0].clone(),tip=ends.at(-1).clone(),holderAnchor=holder.worldToLocal(hand.clone()),grip=parts.get('resident.kite_child/anim_arm_left'),gripAnchor=grip?grip.worldToLocal(hand.clone()):null,line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:17},()=>new THREE.Vector3())),new THREE.LineBasicMaterial({color:0xc7a66e}));tether.add(line);line.userData.runtimeRole='kite_tether';kiteTether={hand,tip,holderAnchor,grip,gripAnchor,line,direction:tip.clone().sub(hand),base:originals.get('kite.plaza_kite').p.clone()};}
 if(kiteTether){
  const kt=kiteTether,faces=[],normal=new THREE.Vector3(),tri=new THREE.Triangle();
  let area=0;
  kite.traverseVisible(o=>{
   if(!o.isMesh)return;
   const g=o.geometry,pos=g.attributes.position,idx=g.index;
   const verts=Array.from({length:pos.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
   faces.push(...verts);
   for(let i=0;i<(idx?.count??pos.count);i+=3){
    tri.set(...[0,1,2].map(j=>verts[idx?idx.getX(i+j):i+j]));
    if(tri.getArea()>area){area=tri.getArea();tri.getNormal(normal);}
   }
  });
  if(normal.y<0)normal.negate();
  kt.fold=new THREE.Quaternion().setFromUnitVectors(normal,Y);
  kt.restRotation=kite.quaternion.clone();
  kt.high=Math.max(...faces.map(v=>v.sub(kt.tip).applyQuaternion(kt.fold).y));
 }
 const settleJoints=createJointSettling(parts);
 const origami=createFoldFlight(scene);
 const fire=createFireworks(scene,camera,renderer),dummy=new THREE.Object3D();let wind=.35,light=1,rainAmount=0,snowAmount=0,first=true;
 // Normalize the coupling mesh around its own center, retaining the original identity.
 const coupling=parts.get('tram.tram_car_front/coupler');let couplingLength=.4;
 if(coupling){const box=new THREE.Box3();coupling.updateWorldMatrix(true,true);coupling.traverse(m=>{if(m.isMesh){m.geometry=m.geometry.clone();m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox);}});const c=box.getCenter(new THREE.Vector3());couplingLength=box.getSize(new THREE.Vector3()).x||.4;coupling.traverse(m=>{if(m.isMesh)m.geometry.translate(-c.x,-c.y,-c.z)});coupling.matrixAutoUpdate=false;}
 function frame(s,dt){presentedState=s;showWind=showWindMix(s);settleJoints.restore();stage.restore();ensemble.restore();const t=s.time,k=first?1:Math.min(1,dt*2);first=false;wind+=(({calm:.08,gentle:.35,lively:.8}[s.breeze])-wind)*k;light+=(({soft:.78,warm:1,bright:1.18}[s.light])-light)*k;rainAmount=s.eventWeather?.rain??rainAmount+((s.weather==='rain'?1:0)-rainAmount)*k;snowAmount=s.eventWeather?.snow??snowAmount+((s.weather==='snow'?1:0)-snowAmount)*k;
  for(const a of s.actors){const preparation=motionPose(s,a.id,activities.spaces),weight=a.gaitWeight||0,r=s.residents[a.id],elapsed=t-(r?.started||0);let hop=0;if(a.task==='hop'&&a.mode==='idle'&&a.reservation!==null&&elapsed<1.9){const u=(elapsed%1.0);hop=u>.15&&u<.75?Math.sin((u-.15)/.60*Math.PI)*.13*a.scale:0;}rootPose(a.id,a.p,preparation?.bodyYaw??a.yaw,walkDrop(walkPhase(((a.stepDistance??a.walked??0)+(presentedState?.setPiece?.phases?.[a.id]??0)*.56*a.scale/(2*Math.PI))*(a.stepStride??1),a.scale,a.stepStride??1),weight)*a.scale-hop);if(!s.eventGuests?.[a.id]?.authorFeet)walking(a,weight);if(a.id==='resident.kite_child')rotate(a.id+'/anim_arm_left',X,0);}
  const cycle=s.movers['bicycle.street_bicycle'];if(cycle&&activities.cycleStopPose){const amount=cycle.footDown||0;for(const[key,poses]of Object.entries(activities.cycleStopPose)){const stage=amount<.25?0:amount<.55?1:2,starts=[0,.25,.55],ends=[.25,.55,1],u=ease((amount-starts[stage])/(ends[stage]-starts[stage])),from=stage===0?new THREE.Matrix4().elements:poses[stage-1],to=poses[stage],o=parts.get('resident.cyclist/'+key);if(o){o.matrixAutoUpdate=false;o.matrix.fromArray(to.map((x,i)=>from[i]+(x-from[i])*u));o.matrixWorldNeedsUpdate=true;}}}
  for(const[id,clip]of Object.entries(activities.clips||{})){const st=s.movers?.[id];if(!st)continue;const p=st,lift=BIRD_OFFSETS[id],sky=1-(p.roofPass?.u||0);rootPose(id,lift?[p.p[0]+lift[0]*sky,p.p[1]+lift[1]*sky,p.p[2]+lift[2]*sky]:p.p,p.yaw);const o=entities.get(id);if(o)o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(BZ,-p.pitch)).multiply(new THREE.Quaternion().setFromAxisAngle(X,p.bank));if(id.startsWith('animal.duck_'))rotate(`${id}/head`,BZ,st.feeding?.12+.18*(.5+.5*Math.sin(t*5)):0);if(clip.motion==='swim')rotate(`${id}/tail`,Y,Math.sin(t*7)*.30);if(clip.motion==='creature_walk'){if(id!=='animal.garden_fox')for(let leg=0;leg<4;leg++)rotate(`${id}/leg_${leg}`,BZ,Math.sin(st.distance*19+(leg===0||leg===3?0:Math.PI))*.25*(st.strideWeight??1));rotate(`${id}/tail`,Y,Math.sin(t*2.1)*(id==='animal.garden_fox'?.04:.35));rotate(`${id}/head`,BZ,st.intent==='sniff'?-Math.max(0,Math.sin(t*1.4))*.25:-.035);}if(clip.motion==='ride')for(const wheel of ['front','rear'])rotate(`${id}/bicycle_wheel_${wheel}`,BZ,-st.distance/.31);}
  for(const[id,d]of Object.entries(s.diners||{})){const c=activities.diners[id];let clipName=d.phase,clock=d.clock;if(d.phase==='dine'){clipName='exit';clock=0;}if(d.phase==='inside'){clipName='exit';clock=c.clips.exit.duration;}const clip=c.clips[clipName],at=Math.min(clip.frames.length-1,clock/clip.duration*(clip.frames.length-1)),i=Math.floor(at),j=Math.min(i+1,clip.frames.length-1),u=at-i,a=clip.frames[i],b=clip.frames[j],yaw=a.root[3]+Math.atan2(Math.sin(b.root[3]-a.root[3]),Math.cos(b.root[3]-a.root[3]))*u;rootPose(id,a.root.slice(0,3).map((v,k)=>v+(b.root[k]-v)*u),yaw);for(const[part,values]of Object.entries(a.parts)){const node=parts.get(`${id}/${part}`);if(!node)continue;node.matrixAutoUpdate=false;node.matrix.fromArray(values.map((v,k)=>v+(b.parts[part][k]-v)*u));node.matrixWorldNeedsUpdate=true;}const chair=entities.get(c.chair);if(chair)placeWorld(chair,new THREE.Vector3(a.chair[0]+(b.chair[0]-a.chair[0])*u,a.chair[2]+(b.chair[2]-a.chair[2])*u,-a.chair[1]-(b.chair[1]-a.chair[1])*u));}
  if(s.train&&activities.rail){const path=activities.rail,train=s.train,poses=[];for(const[id,d]of [['tram.tram_car_front',train.distance],['tram.tram_car_rear',train.distance-3.5]]){const pose=railPose(path,d);rootPose(id,pose.p,pose.yaw);poses.push(pose);const root=entities.get(id);root.updateWorldMatrix(true,true);for(let j=0;j<4;j++){const part=parts.get(`${id}/wheel_${j}`);if(!part)continue;const side=j%2===0?-1:1,along=j<2?-1.166:1.166,wp=railPose(path,d+along),normal=[-Math.sin(wp.yaw),Math.cos(wp.yaw)];const position=new THREE.Vector3(wp.p[0]+normal[0]*side*.36,wp.p[2]+.1,-(wp.p[1]+normal[1]*side*.36));placeWorld(part,position);part.quaternion.copy(partBase.get(`${id}/wheel_${j}`).q).multiply(q.setFromAxisAngle(Y,wp.yaw-pose.yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(BZ,-train.distance/.19));}}
   if(coupling){const a=poses[0],b=poses[1],p=new THREE.Vector3(a.p[0]-Math.cos(a.yaw)*1.49,a.p[2]+.24,-a.p[1]+Math.sin(a.yaw)*1.49),r=new THREE.Vector3(b.p[0]+Math.cos(b.yaw)*1.58,b.p[2]+.24,-b.p[1]-Math.sin(b.yaw)*1.58),dir=r.clone().sub(p),length=dir.length(),matrix=new THREE.Matrix4().compose(p.clone().add(r).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(X,dir.normalize()),new THREE.Vector3(length/couplingLength,1,1));coupling.parent.updateWorldMatrix(true,false);coupling.matrix.copy(coupling.parent.matrixWorld.clone().invert().multiply(matrix));coupling.matrixWorldNeedsUpdate=true;}
   const door=entities.get('door.station_entry_door'),base=originals.get('door.station_entry_door');if(door){const amount=(train.doorOpen||0)*.74;const direction=X.clone().applyQuaternion(base.q);placeWorld(door,base.p.clone().addScaledVector(direction,amount));}
  }

  const swell=seaSwell(s),response=relay(s);
  origami.frame(s,response);
  let i=0;for(const e of registry.entities){const id=e.id,o=entities.get(id);if(!o)continue;
   if(e.kind==='bird'){
    const bird=s.movers?.[id],fold=bird?.roofPass?.resting||0;
    const factor=.22+.78*(bird?.speed??(s.birds==='fly'?1:0));
    const flap=Math.sin(t*7+i)*.48*factor*(1-fold)-fold*(.94+.037*Math.cos(t*2.5+i));
    rotate(`${id}/wing_left`,X,flap);rotate(`${id}/wing_right`,X,-flap);
   }
   if(e.kind==='windmill')rotate(`${id}/rotor`,BZ,s.windPhase+(s.objectControls?.[id]?0:windTurn(response)));
   if(id!=='tree.lantern_tree'&&(e.kind==='plant'||e.kind==='tree')){const tree=e.kind==='tree';/* VF3: a lively wind leans the crowns and quickens the sway; a calm one leaves them nearly still. */rotate(`${id}/foliage`,X,(1-showWind)*Math.sin(t*1.3+i*.73)*wind*(tree?.025:.05)+showWind*Math.sin(t*(1.1+1.5*wind)+i*.73)*wind*(tree?.05:.085));lean(`${id}/foliage`,leanAt(response,e.position?.[0])*(tree?-.18:-.32)+showWind*(wind*wind*(tree?.5:.5)+Math.sin(t*(.9+1.2*wind)+i*1.3)*wind*wind*(tree?.07:.09)));}
   if(e.kind==='curtain'||e.kind==='hanging_ornament')for(const p of e.parts)rotate(`${id}/${p.id}`,X,.41*leanAt(response,(e.position?.[0]||0)+(Number(p.id.slice(-1))||0)*.35)+(1-showWind)*Math.sin(t*1.5+i)*wind*.16+showWind*(Math.sin(t*(1.2+1.2*wind)+i)*wind*.16+wind*wind*.12));
   if(e.kind==='water_lantern'){const base=originals.get(id);/* VF5b: with the sea out, the water lanterns drift a little toward the sea side of the pond. */placeWorld(o,base.p.clone().add(new THREE.Vector3(swell*(.24+.05*Math.sin(t*.45+i*1.7))-.17*leanAt(response,8),Math.sin(t*1.4+i)*.012*(1+1.5*swell),swell*.04*Math.cos(t*.37+i))));}
   if(e.kind==='weather'){const base=originals.get(id);placeWorld(o,base.p.clone().add(new THREE.Vector3(Math.sin(t*.3)*.06*wind/.35,Math.sin(t*.45)*.035,0)));}
   if(e.kind==='boat'){const base=originals.get(id);o.position.copy(base.p);if(o.parent)o.parent.worldToLocal(o.position);o.position.y+=Math.sin(t*1.7)*.018*(1+1.6*swell);o.quaternion.copy(base.q).multiply(q.setFromAxisAngle(X,Math.sin(t*1.1)*.025*(1+2.2*swell))).multiply(q.setFromAxisAngle(BZ,swell*.035*Math.sin(t*.9+.6)));for(const side of ['left','right'])rotate(`${id}/oar_${side}`,Y,side==='left'?-.07+Math.sin(t*1.2)*.025:Math.sin(t*1.2+1)*.06);}
   i++;
  }
  // Sample hand contact after the breeze has rotated the hanging leaves.
  for(const [id,d] of Object.entries(s.diners||{}))poseDoorway(id,d,s.objectControls);
  intents.frame(s,dt);residentView.frame(s,dt);eventTravelView.frame(s,dt);eventProps.frame(s,dt);
  holder?.updateWorldMatrix(true,true);
  if(kiteTether){const kt=kiteTether,hand=kt.grip?kt.grip.localToWorld(kt.gripAnchor.clone()):holder.localToWorld(kt.holderAnchor.clone()),direction=kt.direction.clone().applyAxisAngle(X,Math.sin(t*.85)*.10*wind/.35*(s.objectControls['kite.plaza_kite']?.value??1)*(s.weather==='rain'?.12:1)).applyAxisAngle(Y,Math.sin(t*.65)*.12*wind/.35*(s.objectControls['kite.plaza_kite']?.value??1)*(s.weather==='rain'?.12:1)+showWind*wind*wind*.8*(s.weather==='rain'?.12:1)),play=[s.setPiece,s.retiringPiece].find(p=>['bon','shadow'].includes(p?.kind)),reel=play?Math.min(1,(t-play.start)/1.25,(play.end-t)/(play.close==null?1.25:.7)):0;
   const crest=leanAt(response,2.4)*(s.weather==='rain'?.09:1)*(s.objectControls['kite.plaza_kite']?.value??1);
   if(crest){
    direction.x-=crest*.93;
    direction.y+=.62*crest;
    direction.z+=.19*crest;
   }
   const low=holder.localToWorld(new THREE.Vector3(-.50,.42,.03));
   low.y=Math.min(low.y,(kt.grip??holder).getWorldPosition(new THREE.Vector3()).y-.09-kt.high);
   // Reel the kite in before the first umbrellas rise. Follow the wet
   // street on the way out, so the line stays down through a second cue.
   const wet=Math.min(1,Math.max(0,((s.eventWeather?.rain??0)-.025)/.83));
   const amount=Math.max(0,reel,wet*wet*(3-2*wet)),tip=hand.clone().add(direction).lerp(low,amount);
   const turn=new THREE.Quaternion().slerp(kt.fold,amount);
   if(crest)turn.premultiply(new THREE.Quaternion().setFromAxisAngle(WZ,crest*.42*(1-amount)));
   const parent=kite.parent.getWorldQuaternion(new THREE.Quaternion());
   kite.quaternion.copy(parent.clone().invert().multiply(turn).multiply(parent)).multiply(kt.restRotation);
   placeWorld(kite,kt.base.clone().sub(kt.tip).applyQuaternion(turn).add(tip));
   tether.updateWorldMatrix(true,true);const attr=kt.line.geometry.attributes.position;for(let j=0;j<17;j++){const u=j/16,p=hand.clone().lerp(tip,u);p.y-=Math.sin(Math.PI*u)*.025;tether.worldToLocal(p);attr.setXYZ(j,p.x,p.y,p.z);}attr.needsUpdate=true;kt.line.geometry.computeBoundingSphere();}
  for(const e of emissive){
    const wave=streetLampWave(s,Math.max(0,Math.min(11,(e.p[0]+7)*.65)));
    e.m.emissiveIntensity=e.base*light*lanternLightFactor(s,e.p)*(1+.48*wave);
  }for(const e of stars)e.m.emissiveIntensity=e.base*light*(.70+.30*Math.sin(t*1.2+e.index*1.7));for(const l of lights)l.intensity=l.userData.baseIntensity*light*lanternLightFactor(s,l.position.toArray())*(1+.48*streetLampWave(s,Math.max(0,Math.min(11,(l.position.x+7)*.65))));
  rain.visible=rainAmount>.01;rain.material.opacity=rainAmount*.44;for(let j=0;j<360;j++){const column=j%160,lap=(j/160|0),b=j*.381966%1,floor=weatherColumns[column];dummy.position.set(-14.46+(column*.618%1)*28.92+lap*.31,floor+(1-(t*.72+b)%1)*(7.4-floor),-13.13+(column*.731%1)*23.53+lap*.23);dummy.rotation.set(0,0,-wind*.15);dummy.scale.setScalar(1);dummy.updateMatrix();rain.setMatrixAt(j,dummy.matrix);}rain.instanceMatrix.needsUpdate=true;
  snow.visible=snowAmount>.01;snow.material.opacity=snowAmount*.92;for(let j=0;j<400;j++){const column=j%160,f=(t*(.075+(j%5)*.009)+j*.47)%1,floor=weatherColumns[column];dummy.position.set(-14.46+(column*.618%1)*28.92+Math.sin(t*.5+j)*.12,floor+(1-f)*(8.2-floor),-13.13+(column*.731%1)*23.53);dummy.rotation.set(t*.25+j,t*.3,0);dummy.scale.setScalar((.55+(j%4)*.3)*Math.min(1,f*10,(1-f)*10));dummy.updateMatrix();snow.setMatrixAt(j,dummy.matrix);}snow.instanceMatrix.needsUpdate=true;fire.update(s);objectView.frame(s);passengerView.frame(s);groupView.frame(s,dt);blossomView.frame(s);streetDressing.frame(s);paperView.frame(s);neighborhoodView.frame(s);lanternView.frame(s);foxView.frame(s,dt);craftView.frame(s);cloudView.frame(s);boatView.frame(s);
  ensemble.frame(s);stage.frame(s);farSea.frame(s);settleJoints.frame(s,dt);replyDressing.frame(s,ensemble.fans);
  if(s.setPiece?.kind==='bloom'||s.retiringPiece?.kind==='bloom'){
   rain.count=200;
   for(const u of intents.umbrellas.values())u.group.visible=false;
  }else {rain.count=360;for(const u of intents.umbrellas.values())u.group.visible=true;}
  for(const l of scenicLamps)l.material.emissiveIntensity=l.base.emissiveIntensity;
  for(const e of emissive)if(e.lamp)e.m.emissiveIntensity*=shimmer(s,e.p[0],e.p[2]);
  for(const l of lights)l.intensity*=shimmer(s,l.position.x,l.position.z);
 }
 return {frame,stage,farSea,residentView,paperView,lanternView,neighborhoodView,craftView,cloudView,boatView,runtimeBindings:()=>({props:[...residentView.props].map(([key,o])=>({id:o.userData.runtime_effect_id,owner:o.userData.owner_entity,kind:key.split('/').at(-1)})),umbrellas:[...intents.umbrellas.keys()],effects:[...stage.ids,...farSea.ids,...eventProps.ids,...lanternView.ids,...paperView.ids,...neighborhoodView.ids,...craftView.ids,...cloudView.ids,...boatView.ids,'effect.paper_rain','effect.paper_snow','effect.festival_fireworks','effect.garden_watering','effect.pond_food']}),effectsState:()=>({rain:rainAmount,snow:snowAmount,light,...intents.signals()}),eventProps,eventTravelView,fireworks:fire,renderEffects:()=>fire.render(),diagnostics:()=>{if(!kiteTether)return {};const kt=kiteTether;kt.line.updateWorldMatrix(true,false);const start=new THREE.Vector3().fromBufferAttribute(kt.line.geometry.attributes.position,0).applyMatrix4(kt.line.matrixWorld),hand=kt.grip?kt.grip.localToWorld(kt.gripAnchor.clone()):holder.localToWorld(kt.holderAnchor.clone());return {replyDressing:replyDressing.active(),foxAnimation:foxView.snapshot(),kiteHandGap:start.distanceTo(hand),fireworkParticles:fire.particleCount};}};
}
