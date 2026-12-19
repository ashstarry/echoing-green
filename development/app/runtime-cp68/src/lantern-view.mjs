import {createShowWind} from './sky-grade.mjs';
import {streetLampWave} from './wish-scenery.mjs';
import {STREET_ROPES,garlandTurn,swingGarland,farPostDrop} from './street-dressing.mjs';
import {interactionStep} from './interaction-sequence.mjs';
import {handWorldPoint} from './prop-attachment.mjs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lanternDisplay,LANTERN_STATIONS,LANTERN_STICK,LANTERN_PEG_ABOVE,LANTERN_HAND} from './lantern-scene.mjs';
import {lanternStickPose,lanternStickTip,lanternStepProgress} from './lantern-carry.mjs';

function paperLampGeometry(){
 const pieces=[];
 function add(g,hex){const flat=g.index?g.toNonIndexed():g;const c=new THREE.Color(hex),colors=[];for(let i=0;i<flat.attributes.position.count;i++)colors.push(c.r,c.g,c.b);flat.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));pieces.push(flat);}
 const profile=[],stops=[];
 for(let i=0;i<=18;i++){
  const u=i/18,h=-.36+.318*u;
  const radius=.090+.053*Math.pow(Math.sin(Math.PI*u),.61)+(i%2?.003:-.0015);
  profile.push(new THREE.Vector2(radius,h));
  const amber=new THREE.Color('#cb7531').lerp(new THREE.Color('#f6ca7f'),Math.sin(Math.PI*u));
  stops.push(amber.multiplyScalar(i%2?1:.84));
 }
 const paper=new THREE.LatheGeometry(profile,14),pigment=[];
 for(let i=0;i<paper.attributes.position.count;i++){
  const tint=stops[i%profile.length],f=1-.10*Math.cos(Math.floor(i/profile.length)*Math.PI*2*7/14);
  pigment.push(tint.r*f,tint.g*f,tint.b*f);
 }
 paper.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3));pieces.push(paper.toNonIndexed());paper.dispose();
 for(const y of [-.368,-.036]){
  const rim=new THREE.CylinderGeometry(.098,.098,.026,12);rim.translate(0,y,0);add(rim,'#663323');
  const band=new THREE.CylinderGeometry(.10,.10,.006,12,1,true);
  band.translate(0,y+(y<-.2?.009:-.009),0);add(band,'#be853b');
 }
 const ring=new THREE.TorusGeometry(.048,.006,3,12,Math.PI);ring.translate(0,-.045,0);add(ring,'#765332');
 const g=mergeGeometries(pieces,false);for(const p of pieces)p.dispose();return g;
}
export function createLanternView({shimmer=()=>1,scene,entities,parts,sockets}){
 const geometry=paperLampGeometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,emissive:0xff9b3d,emissiveIntensity:.50});
 const strands=[],positions=[],supports=[],hatches=[];
 // These ropes, supports and unlit lamps belong to the town before the wish.
 const wood=new THREE.MeshStandardMaterial({color:0x87613f,roughness:1});
 for(const[a,b]of STREET_ROPES){
  const pts=[];for(let j=0;j<=24;j++){const t=j/24,p=a.map((v,k)=>v+(b[k]-v)*t);p[2]-=Math.sin(t*Math.PI)*.23;pts.push(new THREE.Vector3(p[0],p[2],-p[1]));}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x957344,transparent:true,opacity:.6}));line.userData.runtime_effect_id='effect.lantern_evening_garland_'+strands.length;scene.add(line);strands.push(line);line.userData.rest=pts;
  for(const p of [a,b]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.022,.03,p[2]-.64,6),wood);pole.position.set(p[0],(p[2]+.64)/2,-p[1]);pole.userData.sightPole=true;pole.name=line.userData.runtime_effect_id+"_support";pole.userData.rest=pole.position.clone();supports.push(pole);scene.add(pole);}
  // A small paving hatch at the far post, used only while the post sinks out of the theatre's way.
  {const hatch=new THREE.Group();hatch.position.set(a[0],.646,-a[1]);hatch.visible=false;
   const hole=new THREE.Mesh(new THREE.PlaneGeometry(.2,.2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x1d140e}));hatch.add(hole);
   for(const sign of [-1,1]){const hinge=new THREE.Group();hinge.position.x=sign*.1;const leaf=new THREE.Mesh(new THREE.BoxGeometry(.1,.016,.2),wood);leaf.position.x=-sign*.05;leaf.position.y=.008;hinge.add(leaf);hinge.userData.sign=sign;hatch.add(hinge);}
   hatch.name=line.userData.runtime_effect_id+'_hatch';scene.add(hatch);hatches.push(hatch);}
  for(let j=0;j<6;j++){const t=(j+.5)/6,p=a.map((v,k)=>v+(b[k]-v)*t);p[2]-=Math.sin(t*Math.PI)*.23;positions.push(new THREE.Vector3(p[0],p[2],-p[1]));}
 }
 const warmth=new THREE.InstancedBufferAttribute(new Float32Array(positions.length+LANTERN_STATIONS.length),1);geometry.setAttribute('lampWarmth',warmth);
 material.onBeforeCompile=shader=>{shader.vertexShader='attribute float lampWarmth;varying float vLampWarmth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLampWarmth=lampWarmth*(.08+.92*smoothstep(.25,.88,color.r));');shader.fragmentShader='varying float vLampWarmth;\n'+shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = emissive * vLampWarmth;');};
 material.customProgramCacheKey=()=> 'warm-paper-lanterns-v3';material.emissiveIntensity=1;
 const lamps=new THREE.InstancedMesh(geometry,material,positions.length+LANTERN_STATIONS.length);lamps.frustumCulled=false;lamps.userData.runtime_effect_id='effect.lantern_evening_lamps';scene.add(lamps);
 // Each station's lamp hangs from a slim iron hook (a thin dark post whose arm curls over to the lamp's ring), so the
 // lamp has a real home a resident lifts it from and hangs it back on. The hook's arm is turned to face its lamp.
 const iron=new THREE.MeshStandardMaterial({color:0x2e2621,roughness:.6,metalness:.3}),hookYaw=[],hookAxis=[];
 for(const [i,c] of LANTERN_STATIONS.entries()){
  const hook=new THREE.Group();hook.name='lantern_hook_'+i;hook.position.set(c.hook[0],c.hook[2],-c.hook[1]);scene.add(hook);
  // The peg carries the eye of the lamp's carrying stick; the stick hangs straight down from it and the lamp hangs
  // from the stick's tip at `anchor`. (drop is the arm's drop level: the peg sits .014 below it.)
  const drop=c.anchor[2]+LANTERN_PEG_ABOVE+.014-c.hook[2],top=drop+.15,dx=c.anchor[0]-c.hook[0],dz=-(c.anchor[1]-c.hook[1]),reach=Math.hypot(dx,dz),ux=dx/reach,uz=dz/reach;
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.016,10),iron);foot.position.y=.0085;foot.name='lantern_hook_foot';hook.add(foot);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.011,.015,top-.006,8),iron);post.position.y=(top+.006)/2;post.name='lantern_hook_post';hook.add(post);
  // The arm runs out from the post, drops just short of the lamp's axis, and turns under into a short level peg that
  // passes through the eye at the top of the lamp's carrying stick. The peg's open end points away from the post,
  // toward whoever comes for the lamp, so the eye slides off toward them.
  const at=(d,y)=>new THREE.Vector3(ux*d,y,uz*d),R=reach;
  const arm=new THREE.CatmullRomCurve3([at(0,top-.012),at(.1*R,top+.03),at(.5*R,top+.045),at(.82*R,top+.025),at(R-.022,top-.02),at(R-.022,drop+.03),at(R-.016,drop-.006),at(R-.004,drop-.014),at(R+.012,drop-.014),at(R+.026,drop-.0135)],false,'centripetal');
  const curl=new THREE.Mesh(new THREE.TubeGeometry(arm,28,.0065,5,false),iron);curl.name='lantern_hook_arm';hook.add(curl);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.016,8,6),iron);cap.position.y=top;cap.name='lantern_hook_cap';hook.add(cap);
  // The lamp's ring and the stick's eye face along the arm, so the peg passes through the eye.
  hookYaw.push(Math.atan2(-ux,-uz));hookAxis.push(new THREE.Vector3(-ux,0,-uz));
 }
 // The carrying sticks: a thin dark rod, a small eye at the top end (hangs on the peg, sits just above the fist when
 // carried), a small hook at the tip and a very short cord down to the lamp's ring.
 const stickWood=new THREE.MeshStandardMaterial({color:0x3a2a1e,roughness:.85}),cordMat=new THREE.MeshStandardMaterial({color:0x8a6a44,roughness:1});
 const S=LANTERN_STICK,sticks=LANTERN_STATIONS.map((c,i)=>{
  const g=new THREE.Group();g.name='lantern_stick_'+i;g.userData.runtime_effect_id='effect.lantern_carry_stick_'+i;scene.add(g);
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.0055,.0055,S.length,6),stickWood);rod.position.y=S.length/2;rod.name='lantern_stick_rod';g.add(rod);
  const eye=new THREE.Mesh(new THREE.TorusGeometry(S.eye,.0025,4,12),stickWood);eye.position.y=S.length+S.eye;eye.name='lantern_stick_eye';g.add(eye);
  const tip=new THREE.Mesh(new THREE.TorusGeometry(.007,.0022,4,8,Math.PI*1.3),stickWood);tip.rotation.z=Math.PI*.85;tip.position.y=-.004;tip.name='lantern_stick_tip';g.add(tip);
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,1,4),cordMat);cord.name='lantern_stick_cord';g.add(cord);
  return {g,cord,swing:{x:0,z:0,vx:0,vz:0,t:null,tip:null,vel:null}};
 });
 const poolGeo=new THREE.PlaneGeometry(1,1);poolGeo.rotateX(-Math.PI/2);poolGeo.setAttribute('lampWarmth',warmth);
 const poolMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,vertexShader:'attribute float lampWarmth;varying vec2 vUv;varying float vWarm;void main(){vUv=uv;vWarm=lampWarmth;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;varying float vWarm;void main(){float r=length(vUv-.5);float a=exp(-r*r*19.)*.19*vWarm;if(a<.002)discard;gl_FragColor=vec4(1.,.63,.28,a);}'});
 const pools=new THREE.InstancedMesh(poolGeo,poolMat,positions.length+LANTERN_STATIONS.length);pools.frustumCulled=false;pools.renderOrder=1;pools.userData.runtime_effect_id='effect.lantern_ground_warmth';scene.add(pools);
 const dummy=new THREE.Object3D(),point=new THREE.Vector3(),lampColor=new THREE.Color();let visibleCount=0,lastLevels=[];
 // VF4 homecoming: the west garland runs from the station side to the home's porch (lamp 0 hangs by the porch).
 // Its lamps light one by one toward the door, tracing the way home, and go down with the show.
 function homeTrail(s,i){const q=s.inputSession;if(i>5||q?.staging?.show!=='homecoming'||q.activeAt==null)return 0;return windMix*ease((s.time-q.activeAt-.7-(5-i)*.55)/.7);}
 function level(s,i){const dim=s.setPiece?(s.setPiece.kind==='shadow'?.55:.62):1;const glow=Math.max(lanternDisplay(s,i),streetLampWave(s,i),homeTrail(s,i)*.9),night=s.dayWeights?.night||0,away=s.inputSession?.staging?.show==='homecoming'&&i>5?1-.8*windMix:1;return dim*(.025+night*.28*away+glow*1.05);}
 function finishLamp(i,s){const glow=level(s,i)*shimmer(s,dummy.position.x,dummy.position.z);lastLevels[i]=glow;warmth.setX(i,glow);lampColor.setRGB(1,1,1).multiplyScalar(.57+.43*Math.min(1,glow));lamps.setColorAt(i,lampColor);dummy.position.y=.674;dummy.rotation.set(0,0,0);dummy.scale.set(2.15,1,1.8);dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);}

 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const showWind=createShowWind();let windMix=0;
 const Y=new THREE.Vector3(0,1,0),tipPoint=new THREE.Vector3(),hang=new THREE.Vector3(),zRef=new THREE.Vector3(),basis=new THREE.Matrix4(),xA=new THREE.Vector3(),yA=new THREE.Vector3(),zA=new THREE.Vector3(),tilt=new THREE.Quaternion(),yawQ=new THREE.Quaternion();
 // The lamp hangs from the stick's tip like a damped pendulum: the tip's own acceleration (steps, starts, stops,
 // turns) swings it a few degrees, and it settles back. Clamped to about 6 degrees so it can never reach the stick.
 const SWING=.105,W2=40,DAMP=3.4,LEVER=.23;
 function swingStep(st,tip,t,held){
  if(st.t==null||!(t>st.t)||t-st.t>.25||!held){st.t=t;st.tip=tip.clone();st.vel=new THREE.Vector3();if(!held){st.x*=.8;st.z*=.8;st.vx=0;st.vz=0;}return;}
  const dt=t-st.t,vel=tip.clone().sub(st.tip).divideScalar(dt),acc=vel.clone().sub(st.vel).divideScalar(dt);
  st.t=t;st.tip.copy(tip);st.vel.copy(vel);
  const n=Math.ceil(dt/.01),h=dt/n;
  for(let k=0;k<n;k++){st.vx+=(-W2*st.x-DAMP*st.vx-acc.x/LEVER)*h;st.vz+=(-W2*st.z-DAMP*st.vz-acc.z/LEVER)*h;st.x=Math.max(-SWING,Math.min(SWING,st.x+st.vx*h));st.z=Math.max(-SWING,Math.min(SWING,st.z+st.vz*h));}
 }
 // Once the hand has closed on the stick and the stick is off the peg, the stick goes through the actual hand the arm
 // solve produced, and stays within 20 degrees of square to the forearm, so neither end of the stick can run along the
 // wrist or forearm. Blended in as the stick leaves the upright, so nothing jumps.
 const handPoint=new THREE.Vector3(),elbowPoint=new THREE.Vector3(),forearm=new THREE.Vector3();
 function fitToHand(pose,owner){
  const w=pose.reach>=.999?1-pose.elbowOut:0,el=parts.get(owner+'/anim_elbow_'+LANTERN_HAND),hp=sockets?.[owner]?.hands?.[LANTERN_HAND]?.part_local;
  if(w<=0||!el||!hp)return;el.updateWorldMatrix(true,false);
  el.localToWorld(handPoint.set(hp[0],hp[2],-hp[1]));el.getWorldPosition(elbowPoint);forearm.copy(handPoint).sub(elbowPoint).normalize();
  // A closed fist holds the stick square across it: take out the part of the stick along the forearm.
  const dot=pose.dir.dot(forearm);
  pose.dir.addScaledVector(forearm,-dot*w).normalize();pose.grip.lerp(handPoint,w);
 }
 function placeStick(i,pose,s,held){
  const {g,cord,swing}=sticks[i];lanternStickTip(pose,tipPoint);
  // Stick: local +y runs from the tip up to the eye; the eye's hole faces along the hook's peg when it hangs there and
  // turns toward the stick's own horizontal line as it is carried.
  yA.copy(pose.dir).negate().normalize();
  const hz=Math.hypot(pose.dir.x,pose.dir.z),k=Math.min(1,hz/.5);
  zRef.copy(hookAxis[i]).multiplyScalar(1-k);if(hz>1e-6)zRef.addScaledVector(new THREE.Vector3(pose.dir.x/hz,0,pose.dir.z/hz),k);
  zA.copy(zRef).addScaledVector(yA,-zRef.dot(yA));if(zA.lengthSq()<1e-8)zA.set(1,0,0).addScaledVector(yA,-yA.x);zA.normalize();xA.crossVectors(yA,zA);
  basis.makeBasis(xA,yA,zA);g.quaternion.setFromRotationMatrix(basis);g.position.copy(tipPoint);g.updateMatrixWorld(true);
  // The lamp: ring hole along the same horizontal line, hanging from the tip, swung by the pendulum.
  swingStep(swing,tipPoint,s.time,held);
  const hx=zRef.x,hzz=zRef.z;yawQ.setFromAxisAngle(Y,Math.atan2(hx,hzz));
  hang.set(swing.x,-1,swing.z).normalize();tilt.setFromUnitVectors(Y.clone().negate(),hang);
  dummy.quaternion.copy(tilt).multiply(yawQ);dummy.scale.setScalar(1);
  dummy.position.copy(tipPoint).addScaledVector(hang,S.cord);
  // Cord from the tip hook to the ring's top (the ring top sits about .003 above the lamp's origin).
  const ringTop=dummy.position.clone().addScaledVector(hang,-.003),len=Math.max(.004,tipPoint.distanceTo(ringTop)-.008);
  const cordQ=new THREE.Quaternion().setFromUnitVectors(Y,hang);
  cord.position.copy(g.worldToLocal(tipPoint.clone().addScaledVector(hang,.008+len/2)));cord.quaternion.copy(g.quaternion.clone().invert().multiply(cordQ));cord.scale.set(1,len,1);
 }
 return{ids:[lamps.userData.runtime_effect_id,...strands.map(x=>x.userData.runtime_effect_id)],frame(s){windMix=showWind(s);
  const turns=STREET_ROPES.map((_,i)=>garlandTurn(s,i));
  for(const [i,line] of strands.entries())if(turns[i]!==line.userData.turn){
   line.userData.turn=turns[i];const attr=line.geometry.attributes.position;
   line.userData.rest.forEach((p,j)=>{swingGarland(point.copy(p),i,turns[i]);attr.setXYZ(j,point.x,point.y,point.z);});
   attr.needsUpdate=true;line.geometry.computeBoundingSphere();
   // The near post stays; the far post sinks through its hatch (paving hides what is below).
   const [far]=supports.slice(i*2,i*2+2),drop=farPostDrop(turns[i]);
   far.position.copy(far.userData.rest);far.position.y-=drop.sink*(STREET_ROPES[i][0][2]-.64);
   hatches[i].visible=drop.hatch>.001;for(const hinge of hatches[i].children.slice(1))hinge.rotation.z=-hinge.userData.sign*1.5*drop.hatch;
  }
  lamps.visible=true;visibleCount=positions.length+LANTERN_STATIONS.length;
  for(let i=0;i<positions.length;i++){const g=turns[Math.floor(i/6)];swingGarland(dummy.position.copy(positions[i]),Math.floor(i/6),g);{const w=s.windSpeed??.35,k=.25+2.1*w,m=windMix;/* VF3: during a show the paper lamps on the ropes swing with the wind: still when calm, tilted and quick when lively. Idle keeps its old sway. */dummy.rotation.set(((1-m)*Math.sin(s.time*.8+i)*.035+m*Math.sin(s.time*(.6+1.1*w)+i)*.035*k)*(1-g),0,((1-m)*Math.sin(s.time*.6+i)*.05+m*(Math.sin(s.time*(.5+1.2*w)+i)*.05*k+w*w*.85))*(1-g));}dummy.scale.set(1,1-.84*g,1);dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);finishLamp(i,s);}
  for(const [i,c] of LANTERN_STATIONS.entries()){
   const p=s.neighborhoodWorld?.props.find(p=>p.mode==='lantern'&&p.stockSlot===i),j=p&&s.neighborhoodWorld.jobs.find(j=>j.prop===p.id&&j.status==='running'),step=interactionStep(j);
   const owner=p&&entities.get(p.owner),action=step?.action,duration=step?.seconds??(action==='place'?2.4:1.2);
   const carried=!!(p&&j&&owner&&(p.location==='hand'||p.location==='supply'&&action==='take'));
   const pose=carried?lanternStickPose(c,owner,['take','place'].includes(action)?action:'carry',lanternStepProgress(j,duration),j.context.lampLift):lanternStickPose(c,null,'hook',0);
   if(carried)fitToHand(pose,p.owner);
   placeStick(i,pose,s,carried);
   dummy.updateMatrix();lamps.setMatrixAt(positions.length+i,dummy.matrix);finishLamp(positions.length+i,s);
  }
  lamps.instanceMatrix.needsUpdate=true;lamps.instanceColor.needsUpdate=true;warmth.needsUpdate=true;pools.instanceMatrix.needsUpdate=true;
 },snapshot:()=>({visibleLanterns:visibleCount,capacity:lamps.count,physicalStock:LANTERN_STATIONS.length,emissionLevels:lastLevels.slice()})};
}
