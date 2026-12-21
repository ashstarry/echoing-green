// lead: the crew under the town, as flat cut-outs (kept for comparison: ?pitcast=flat; the live rigs are pit-cast.mjs). The plates used to carry a baked, motionless crew on the pit floor; that was taken out
// of the BG plates (outputs/koyoi-2.0-frontend/pl5/pit-clean) and the crew is drawn live here instead: the modeller's
// own flip-book frames (public/ui2/box: the pinned cylinder, the tuning granny, the paper-hole sprites) as stand-up
// cut-outs on the pit floor, in the BG pass, lit by the pit's light at their feet, depth-tested against the box (the
// jacks' pillars pass in front of them) and covered by the stage like everything else down there.
//  - the cylinder turns all the time (16 frames); two sprites hammer its pins in bursts; one sweeps; one walks the
//    floor with a mallet, one carries a roll of tape (both turn at the ends and pause now and then); one sleeps;
//  - the granny tunes, listens and nods; when a wish is sent she looks up, listens, strikes the comb on the answer and
//    nods, and the cylinder and the hammers speed up for a moment.
// Owner's review ("the people below must be more alive, not puppets"), with no new artwork, only the same frames:
//  - every body breathes: a small squash and stretch anchored at the feet and a slow sway, each with its own period
//    and phase; walkers stretch and settle with every step and lean into the way they go, turn round like paper (the
//    width folds through nothing) and squash when they stop; a hammer stroke recoils through the body; the sleeper
//    breathes slowly and shifts now and then;
//  - now and then (random intervals, one at a time) somebody does a small thing of their own: a hop, a stretch, a look
//    at a neighbour, the sweeper leaning on the broom, a walker stopping to watch the cylinder; the granny sways as she
//    tunes, nods in time with the cylinder, tilts her head to listen, taps the comb twice and looks along the cylinder;
//  - they notice the visitor: when the stage lifts they are caught (a small jump and a freeze, the granny looks up and
//    bows), then go back to work a little brisker; while the box is open every letter typed on the tape strikes a pin
//    (and nudges the cylinder on by a tooth); a sent wish makes them jump to it and lean into the work.
// Feet stay where they are: every scale and lean is about the feet, and a hop always lands where it took off.
// Nothing is loaded or drawn until the stage first leaves its seat (or prefetch() is called).
import * as THREE from 'three';
import {PLATE_COMMON,lightSum as lightSumGLSL} from './plate-shaders.mjs';

const BOX=new URL('../../ui2/box/',import.meta.url).href;
const FLOOR_Y=-5.236;          // the pit floor (measured from the BG depth plate)
const PX=1/252.63;             // world units per 2x pixel of the modeller's room
const rnd=(a,b)=>a+Math.random()*(b-a);
const TAU=Math.PI*2;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// frames: [layer id, count, set, w, h (2x px), anchor x, anchor y (feet, 2x px in the frame)]
const SHEETS={
 cylinder:{id:'10-cylinder',n:16,set:'1x',w:1116,h:474,ax:558,ay:470,cols:4},
 granny:{id:'20-granny',names:['listen','look-up','strike','tune','nod'],set:'2x',w:574,h:834,ax:243,ay:830,cols:5},
 pinA:{id:'40-sprite-pin-a',n:4,set:'2x',w:190,h:214,ax:98,ay:191,cols:4},
 pinB:{id:'40-sprite-pin-b',n:4,set:'2x',w:358,h:354,ax:262,ay:350,cols:4},
 walk:{id:'40-sprite-walk',n:8,set:'2x',w:542,h:456,ax:260,ay:380,cols:4},
 carry:{id:'40-sprite-carry',n:8,set:'2x',w:468,h:520,ax:235,ay:443,cols:4},
 sweep:{id:'40-sprite-sweep',n:4,set:'2x',w:276,h:230,ax:87,ay:226,cols:4},
 sleep:{id:'40-sprite-sleep',n:2,set:'2x',w:174,h:146,ax:87,ay:143,cols:2}
};

export function createPitFlat({bgScene,manifest,lightUniformsFrom,lightGroups,lift,renderer}){
 const cam=manifest.camera,R=new THREE.Vector3(...cam.right_three),U=new THREE.Vector3(...cam.up_three),F=new THREE.Vector3(...cam.forward_three);
 const rect=manifest.sets.BG.hi.rect_units,ppu=manifest.sets.BG.hi.ppu;
 // a point of the pit floor from its place on the BG plate (plate pixels at full size: x right, y down)
 const floorAt=(x,y)=>{const u=rect[0]+x/ppu,v=rect[3]-y/ppu,d=(FLOOR_Y-v*U.y)/F.y;return {u,v,p:new THREE.Vector3().addScaledVector(R,u).addScaledVector(U,v).addScaledVector(F,d)};};
 // the same, written into a given vector (no allocation: walkers move every frame)
 const floorInto=(x,y,out)=>{const u=rect[0]+x/ppu,v=rect[3]-y/ppu,d=(FLOOR_Y-v*U.y)/F.y;return out.set(0,0,0).addScaledVector(R,u).addScaledVector(U,v).addScaledVector(F,d);};
 const basis=new THREE.Matrix4().makeBasis(R,U,F.clone().negate()),quat=new THREE.Quaternion().setFromRotationMatrix(basis);
 const q=new URLSearchParams(globalThis.location?.search||'');
 const gs=q.get('pitcastgain')??q.get('pitcast'),gq=gs===null||gs===''?NaN:+gs,GAIN=Number.isFinite(gq)?gq:2.2,TINT=+(q.get('pitcasttint')??.22);
 const group=new THREE.Group();group.name='pit cast';group.visible=false;bgScene.add(group);
 const fs=/* glsl */`precision highp float;precision highp sampler2DArray;
  #include <packing>
  ${PLATE_COMMON}
  ${lightSumGLSL(lightGroups,'s')}
  uniform sampler2D map;uniform vec4 frame;uniform vec2 foot;uniform float gain,tint,fade,all;
  varying vec2 vUv;
  void main(){
   vec4 t=texture2D(map,frame.xy+vUv*frame.zw);
   float a=t.a*fade*all;if(a<.004)discard;
   vec3 kp;vec3 L=sLight(foot,1.,1.,kp);float l=dot(L,vec3(.2126,.7152,.0722));
   gl_FragColor=vec4(t.rgb*mix(vec3(l),L,tint)*gain,a);
  }`;
 const vs='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 const actors=[];let sheets=null,loading=null,ready=false;

 // ---- loading: every frame of a sheet into one atlas texture
 async function bitmap(url){const r=await fetch(url,{priority:'low'});if(!r.ok)throw new Error('pit cast: '+url+' '+r.status);return createImageBitmap(await r.blob());}
 async function sheet(key){
  const s=SHEETS[key],k=s.set==='1x'?.5:1,fw=Math.round(s.w*k),fh=Math.round(s.h*k),pad=2;
  const files=s.names?s.names.map(n=>`${s.id}-${n}`):Array.from({length:s.n},(_,i)=>`${s.id}-${String(i).padStart(2,'0')}`);
  const bmps=await Promise.all(files.map(f=>bitmap(`${BOX}${s.set}/${f}.webp`)));
  const cols=Math.min(s.cols,files.length),rows=Math.ceil(files.length/cols),cw=fw+pad*2,ch=fh+pad*2;
  const cv=document.createElement('canvas');cv.width=cols*cw;cv.height=rows*ch;const g=cv.getContext('2d');
  const uv=[];bmps.forEach((b,i)=>{const x=(i%cols)*cw+pad,y=Math.floor(i/cols)*ch+pad;g.drawImage(b,x,y,fw,fh);b.close?.();
   // uv with v up: the frame's lower-left corner and its size
   uv.push(new THREE.Vector4(x/cv.width,1-(y+fh)/cv.height,fw/cv.width,fh/cv.height));});
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tex.name='pit cast '+key;
  return {...s,key,tex,uv,count:files.length};
 }
 function load(){
  if(loading)return loading;
  loading=(async()=>{
   const keys=Object.keys(SHEETS),list=await Promise.all(keys.map(sheet));sheets=Object.fromEntries(list.map(s=>[s.key,s]));
   build();ready=true;
  })().catch(e=>{console.warn(e.message||e);loading=null;});
  return loading;
 }

 // light is read a little back from the feet and inside the lit floor (nobody goes black at the front lip or the ends)
 const lightUV=(x,y,out)=>out.set(rect[0]+Math.max(1330,Math.min(3080,x))/ppu,rect[3]-Math.min(y,2165)/ppu);
 const all={value:0};   // the whole crew fades in once its frames are there
 // ---- one stand-up: a camera-facing quad whose origin is the feet
 // life: breathing (own period and phase), sway, lean (eased), kick (a squash impulse that dies away), hop (world up,
 // always landing where it took off), face (+1 / -1; turning folds the width through nothing like a paper cut-out)
 function standUp(key,{x,y,k,order,lightAt=null,gain=1,breathe=.024,sway=.012}){
  const s=sheets[key],w=s.w*PX*k,h=s.h*PX*k,ax=s.ax*PX*k,ay=(s.h-s.ay)*PX*k;
  const geo=new THREE.PlaneGeometry(w,h).translate(w/2-ax,h/2-ay,0);
  const la=lightAt?floorAt(...lightAt):null;
  const mat=new THREE.ShaderMaterial({uniforms:{...lightUniformsFrom(),map:{value:s.tex},frame:{value:s.uv[0].clone()},foot:{value:new THREE.Vector2()},gain:{value:GAIN*gain},tint:{value:TINT},fade:{value:1},all},
   vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide});
  const m=new THREE.Mesh(geo,mat);m.quaternion.copy(quat);m.renderOrder=order;m.frustumCulled=false;m.name='pit '+key;
  group.add(m);
  const a={key,s,m,mat,x,y,k,f:-1,base:new THREE.Vector3(),
   // life
   ph:rnd(0,TAU),per:rnd(2500,3900),swPh:rnd(0,TAU),swPer:rnd(3300,5600),breathe,sway,
   lean:0,leanTo:0,kick:0,hop0:0,hopMs:0,hopH:0,face:1,faceTo:1,stretch:0,stretchTo:0,act:null,
   show(i){if(i!==a.f){a.f=i;mat.uniforms.frame.value.copy(s.uv[i%s.count]);}},
   place(nx){a.x=nx;floorInto(nx,a.y,a.base).addScaledVector(F,-.28);if(!la)lightUV(nx,a.y,mat.uniforms.foot.value);},
   hop(now,h=.24,ms=260,delay=0){a.hop0=now+delay;a.hopMs=ms;a.hopH=h;}};
  if(la)mat.uniforms.foot.value.set(la.u,la.v);
  a.place(x);a.show(0);return a;
 }
 // a soft contact shadow lying on the floor (the cylinder's own frames carry none)
 function shadow(x,y,w,h,order,alpha=.5){
  const cv=document.createElement('canvas');cv.width=128;cv.height=32;const g=cv.getContext('2d');
  const gr=g.createRadialGradient(64,16,1,64,16,64);gr.addColorStop(0,`rgba(0,0,0,${alpha})`);gr.addColorStop(.55,`rgba(0,0,0,${alpha*.55})`);gr.addColorStop(1,'rgba(0,0,0,0)');
  g.save();g.translate(0,16);g.scale(1,.25);g.translate(0,-16);g.fillStyle=gr;g.fillRect(0,-48,128,128);g.restore();
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const at=floorAt(x,y);
  const mat=new THREE.ShaderMaterial({uniforms:{...lightUniformsFrom(),map:{value:tex},frame:{value:new THREE.Vector4(0,0,1,1)},foot:{value:new THREE.Vector2(at.u,at.v)},gain:{value:0},tint:{value:0},fade:{value:1},all},
   vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,depthTest:true});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.quaternion.copy(quat);m.position.copy(at.p).addScaledVector(F,-.2);m.renderOrder=order;m.frustumCulled=false;group.add(m);return m;
 }

 // ---- the scene (plate pixels of the BG plate at full size; the floor's free band lies around y 1900..2250)
 let cyl,granny,grannyOld,pinA,pinB,walker,carrier,sweeper,sleeper,crew=[];
 const KS=+(q.get('pitscale')??1);
 function build(){
  const CX=+(q.get('pitcx')??2010),CY=2238,KC=.95*KS,cw=SHEETS.cylinder.w*PX*KC*ppu,ch=SHEETS.cylinder.h*PX*KC*ppu;   // the cylinder's size in plate pixels
  shadow(CX,CY+8,cw/ppu*1.06,.7,1,.62);
  cyl=standUp('cylinder',{x:CX,y:CY,k:KC,order:10,gain:.8,breathe:0,sway:0});
  granny=standUp('granny',{x:CX-cw/2-150*KS,y:CY+6,k:.8*KS,order:20,breathe:.018,sway:.006});
  grannyOld=standUp('granny',{x:CX-cw/2-150*KS,y:CY+6,k:.8*KS,order:19});grannyOld.mat.uniforms.fade.value=0;
  // the hammerers: one on the cylinder's back, one at its geared end
  pinA=standUp('pinA',{x:CX+cw*.08,y:CY-ch*.80,k:1.35*KS,order:11,lightAt:[CX,CY]});
  pinB=standUp('pinB',{x:CX+cw/2+78*KS,y:CY+8,k:1.5*KS,order:21});
  carrier=standUp('carry',{x:2700,y:2176,k:1.55*KS,order:8});
  walker=standUp('walk',{x:2600,y:2246,k:1.55*KS,order:30});
  sweeper=standUp('sweep',{x:3150,y:2160,k:1.55*KS,order:9,gain:1.6});
  sleeper=standUp('sleep',{x:1330,y:2150,k:1.5*KS,order:7,breathe:0,sway:0});
  const t=performance.now();
  // side: which way (+1 right) the cylinder lies from them; strike: the frame on which the mallet lands
  Object.assign(pinA,{ms:120,burst:3,rest:0,next:0,strike:3,side:-1,flip:false});Object.assign(pinB,{ms:136,burst:4,rest:t+700,next:0,strike:3,side:-1,flip:true});
  Object.assign(sweeper,{ms:150,burst:5,rest:t+1500,next:0,pause:[700,2400],cycles:[3,7],side:-1,flip:false});
  Object.assign(walker,{dir:1,lo:CX+cw/2+250*KS,hi:2790,wait:0,dist:0,side:-1,flip:true});walker.place(walker.lo+40);
  Object.assign(carrier,{dir:-1,lo:CX+cw/2+300*KS,hi:2810,wait:0,dist:0,side:-1,flip:true});carrier.face=carrier.faceTo=-1;
  Object.assign(sleeper,{next:0,settle:0,shiftAt:t+rnd(9000,16000)});
  Object.assign(granny,{side:1});
  actors.push(cyl,granny,grannyOld,pinA,pinB,carrier,walker,sweeper,sleeper);
  crew=[pinA,pinB,carrier,walker,sweeper,sleeper];
 }

 // ---- the granny's poses (a short dissolve reads as her moving)
 const POSES=SHEETS.granny.names;let pose='tune',poseUntil=0,fadeT=1,fadeMs=1;
 function setPose(name,ms=280){
  if(name===pose)return;const i=POSES.indexOf(name),o=POSES.indexOf(pose);pose=name;
  grannyOld.show(o);granny.show(i);fadeT=0;fadeMs=Math.max(1,ms);
 }
 // ---- a wish seen from below: look up, listen, strike on the answer, nod
 let wishSeen=0,struck=0,strikeAt=0,busyUntil=0,scrambleSeen=0;
 function stepWish(now){
  const w=globalThis.koyoiBox?.wish?.();if(!w)return false;
  if(w.id!==wishSeen){wishSeen=w.id;struck=0;strikeAt=0;}
  const t=(now-w.at)/1000;if(t>14)return false;
  if(!strikeAt&&w.answerAt)strikeAt=Math.max(w.answerAt,w.at+1350);
  if(!strikeAt||now<strikeAt){
   if(t<.25){}else if(t<1.05)setPose('look-up',240);else setPose(((t-1.05)%3.6)>2.9?'look-up':'listen',300);
   granny.leanTo=pose==='listen'?-.03:.012;
   poseUntil=now+1500;return true;
  }
  const s=(now-strikeAt)/1000;
  if(s<.6){if(struck!==w.id){struck=w.id;setPose('strike',60);granny.kick=.6;busyUntil=now+3600;}granny.leanTo=-.035;poseUntil=now+900;return true;}
  if(s<2.6){setPose('nod',240);granny.leanTo=0;poseUntil=now+rnd(900,1600);return true;}
  return false;
 }
 // ---- the granny between wishes: tune (swaying), listen (head tilted to the cylinder), nod in time with the cylinder,
 // tap the comb twice, look along the cylinder. One mode at a time, never the same twice running.
 let gMode='tune',gT0=0,gDur=4000,gBeats=0,gLastBeat=-1,gStep=0;
 const G_NEXT={tune:['listen','nods','tap','look'],listen:['nods','tune','look'],nods:['tune','tap','listen'],tap:['tune','listen','look'],look:['tune','nods','listen']};
 function gStart(m,now){gMode=m;gT0=now;gStep=0;
  if(m==='tune'){setPose('tune',320);gDur=rnd(3200,6000);granny.leanTo=0;}
  else if(m==='listen'){setPose('listen',320);gDur=rnd(2200,3800);granny.leanTo=-.034;}
  else if(m==='nods'){gBeats=Math.round(rnd(3,6));gLastBeat=-1;gDur=1e9;granny.leanTo=-.01;}
  else if(m==='tap'){gDur=1350;granny.leanTo=-.024;}
  else if(m==='look'){setPose('look-up',300);gDur=rnd(1600,2600);granny.leanTo=-.046;}
 }
 function idlePose(now,beat){
  const e=now-gT0;
  if(gMode==='nods'){   // nod on the cylinder's beat (half a turn), back up on the next
   if(beat!==gLastBeat){gLastBeat=beat;const down=pose!=='nod';setPose(down?'nod':'tune',150);if(down)granny.kick=.32;if(!down&&--gBeats<=0)gDur=0;}
  }else if(gMode==='tap'){   // two quick taps of the comb
   const steps=[[0,'strike',60,.38],[170,'tune',90,0],[480,'strike',60,.38],[650,'tune',90,0]];
   while(gStep<steps.length&&e>=steps[gStep][0]){const [,p,ms,kk]=steps[gStep];setPose(p,ms);if(kk)granny.kick=kk;gStep++;}
  }
  if(e>=gDur&&now>=poseUntil){const n=G_NEXT[gMode];gStart(n[Math.floor(Math.random()*n.length)],now);}
 }

 // ---- small things of their own, one at a time, at random intervals
 let nextAct=0,lastActor=null;
 function startAct(a,now){
  const kinds=[];
  if(a===walker||a===carrier)kinds.push('watch','hop','stretch');
  else if(a===sweeper)kinds.push('broom','broom','hop','stretch','look');
  else if(a===pinA)kinds.push('hop','stretch','look');
  else if(a===pinB)kinds.push('hop','stretch','look');
  else if(a===sleeper)kinds.push('shift');
  const kind=kinds[Math.floor(Math.random()*kinds.length)];
  const dur=kind==='hop'?820:kind==='stretch'?1500:kind==='look'?rnd(1500,2400):kind==='broom'?rnd(2400,3600):kind==='watch'?rnd(2200,3600):900;
  a.act={kind,t0:now,dur};
  if(kind==='hop'){a.hop(now,.2,240,60);a.hop0b=now+420;}
  if(kind==='watch'){a.wait=now+dur;a.dist=0;a.kick=.5;}
  if(a.rest!==undefined)a.rest=Math.max(a.rest,now+dur);
  return true;
 }
 function eligible(a,now){
  if(a.act||a.quick)return false;
  if(a===pinA||a===pinB||a===sweeper)return now<a.rest-200||a.burst<=0;   // only while resting between bursts
  if(a===walker||a===carrier)return now>=a.wait;
  return true;
 }
 function stepActs(now,quiet){
  if(now<nextAct||quiet)return;
  const pool=crew.filter(a=>a!==lastActor&&eligible(a,now));
  nextAct=now+rnd(2200,5200);
  if(!pool.length)return;
  const a=pool[Math.floor(Math.random()*pool.length)];
  // a resting hammerer gets a moment of its own
  if((a===pinA||a===pinB||a===sweeper)&&now>=a.rest)a.rest=now+400;
  if(startAct(a,now))lastActor=a;
 }

 // ---- caught: the stage lifts and the crew is seen
 let caughtAt=0,caughtArmed=true,briskUntil=0;
 function startCaught(now){
  caughtAt=now;briskUntil=now+8000;
  for(const a of crew){a.cDelay=rnd(0,140);a.act=null;a.quick=null;a.hop0b=0;a.stretchTo=0;a.faceTo=a===walker||a===carrier?a.faceTo:1;a.hop(now,a===sleeper?.18:.4,270,a.cDelay);}
  granny.hop(now,.16,240,60);gMode='caught';gT0=now;gStep=0;
 }
 function stepCaughtGranny(now){
  const e=now-caughtAt;
  if(e<330){granny.leanTo=0;return true;}
  if(e<900){setPose('look-up',200);granny.leanTo=.01;return true;}            // she looks up at the visitor
  if(e<1900){setPose('nod',220);granny.leanTo=0;granny.stretchTo=-.065;return true;}   // and gives a small bow
  if(e<2500){setPose('look-up',260);granny.stretchTo=0;return true;}
  granny.stretchTo=0;gStart('tune',now);return false;
 }
 const caughtFrozen=(a,now)=>caughtAt&&now<caughtAt+(a.cDelay||0)+1150;

 // ---- typing drives the machine: each letter typed while the box is open strikes a pin
 let typeQ=0,typeTurn=0,cylNudge=0;
 if(globalThis.document)document.addEventListener('input',e=>{
  if(e.target?.id!=='poem'||!ready||!group.visible)return;
  const egg=globalThis.koyoiEgg;if(!egg?.open?.()||egg.value()<.9)return;
  if(e.inputType&&!e.inputType.startsWith('insert'))return;
  typeQ=Math.min(4,typeQ+1);
 },true);

 // ---- life: one transform per actor, composed every frame without allocating
 const qz=new THREE.Quaternion(),ZAX=new THREE.Vector3(0,0,1);
 function pose3(a,now,dt,{bounce=0}={}){
  const ease=1-Math.exp(-dt/.18);
  a.lean+=(a.leanTo-a.lean)*ease;a.stretch+=(a.stretchTo-a.stretch)*(1-Math.exp(-dt/.16));
  a.kick*=Math.exp(-dt/.16);
  // paper turn: the width runs linearly through nothing toward the other side (about a quarter of a second)
  if(a.face!==a.faceTo){const st=dt/.24;a.face=a.faceTo>a.face?Math.min(a.faceTo,a.face+2*st):Math.max(a.faceTo,a.face-2*st);}
  const br=Math.sin(TAU*now/a.per+a.ph),sw=Math.sin(TAU*now/a.swPer+a.swPh);
  const sy=1+a.breathe*br+bounce+a.stretch-.08*a.kick,sx=1-.45*a.breathe*br-.5*bounce-.5*a.stretch+.06*a.kick;
  const fx=Math.abs(a.face)<.06?.06*Math.sign(a.face||1):a.face;
  a.m.scale.set(sx*fx,sy,1);
  a.m.quaternion.copy(quat).multiply(qz.setFromAxisAngle(ZAX,a.lean+a.sway*sw));
  let h=0;if(a.hopMs&&now>=a.hop0){const u=(now-a.hop0)/a.hopMs;if(u<1)h=a.hopH*Math.sin(Math.PI*u);else{a.hopMs=0;a.kick=Math.max(a.kick,.55);
   if(a.hop0b){const t2=a.hop0b;a.hop0b=0;a.hop(t2,a.hopH*.75,220);}}}
  a.h=h;a.m.position.copy(a.base);a.m.position.y+=h;
 }

 let last=0,cylPos=0,wasOpen=false;
 function update(now=performance.now()){
  const up=lift();
  if(up<=.02){if(group.visible)group.visible=false;last=0;caughtArmed=true;return;}
  if(!ready){load();return;}
  group.visible=true;
  const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(all.value<1)all.value=Math.min(1,all.value+dt/.45);
  const egg=globalThis.koyoiEgg,open=!!egg?.open?.(),ev=egg?.value?.()??0;
  // caught: once per opening, the moment the gap is open far enough to see them whole
  if(open&&caughtArmed&&ev>=.9){caughtArmed=false;startCaught(now);}
  if(!open&&ev<.3)caughtArmed=true;
  // a wish sent from the open box: everyone jumps to it
  const w=globalThis.koyoiBox?.wish?.();
  if(w&&w.id!==scrambleSeen){const fresh=now-w.at<1500;scrambleSeen=w.id;if(fresh&&open&&ev>.9&&w.source!=='opening')for(const a of crew)a.hop(now,.18,220,rnd(0,180));}
  const busy=now<busyUntil,brisk=now<briskUntil,caught=caughtAt&&now<caughtAt+1500;
  // the cylinder: always turning; a faster turn after a strike; a tooth further for each letter typed
  if(!caught)cylPos+=dt*1000/(busy?42:brisk?78:100);
  if(cylNudge>0){const s=Math.min(cylNudge,dt*1000/40);cylPos+=s;cylNudge-=s;}
  cyl.show(Math.floor(cylPos)%cyl.s.count);
  const beat=Math.floor(cylPos/8);
  // the granny
  if(gMode==='caught'){if(!stepCaughtGranny(now))idlePose(now,beat);}
  else if(!stepWish(now))idlePose(now,beat);
  if(fadeT<1){fadeT=Math.min(1,fadeT+dt*1000/fadeMs);granny.mat.uniforms.fade.value=fadeT;grannyOld.mat.uniforms.fade.value=fadeT<1?1:0;}
  granny.sway=gMode==='tune'?.02:.007;
  if(busy&&gMode!=='caught')granny.leanTo=Math.min(granny.leanTo,-.03);
  pose3(granny,now,dt);
  grannyOld.m.scale.copy(granny.m.scale);grannyOld.m.quaternion.copy(granny.m.quaternion);grannyOld.m.position.copy(granny.m.position);
  pose3(cyl,now,dt);
  // keys typed: alternate hammerers strike once each (a quick stroke ending on the strike frame)
  while(typeQ>0){let a=typeTurn%2?pinB:pinA;if(a.quick){a=a===pinA?pinB:pinA;if(a.quick)break;}typeTurn++;typeQ--;a.quick={i:1,next:now};a.act=null;a.hop0b=0;cylNudge+=1;}
  // the hammerers and the sweeper: bursts of strokes with short rests
  for(const a of [pinA,pinB,sweeper]){
   const fast=busy&&a!==sweeper,ms=fast?a.ms*.5:brisk?a.ms*.78:a.ms;
   // leaning: on the broom, toward a neighbour (the ones that cannot turn), or into the work while the box hurries
   const ak=a.act?.kind;
   a.leanTo=ak==='broom'?-.07*smooth((now-a.act.t0)/500)*smooth((a.act.t0+a.act.dur-now)/500)
    :ak==='look'&&!a.flip?-.05*a.side:fast?-.05*a.side:0;
   if(a.act?.kind==='look'&&a.flip)a.faceTo=now<a.act.t0+a.act.dur-260?-1:1;
   if(a.act?.kind==='stretch'){const u=(now-a.act.t0)/a.act.dur;a.stretchTo=u<.15?-.03:u<.7?.07:0;}
   if(a.act&&now>=a.act.t0+a.act.dur){a.act=null;a.stretchTo=0;a.faceTo=1;}
   if(a.quick){if(now>=a.quick.next){a.show(a.quick.i);if(a.quick.i===a.strike){a.kick=1;a.hop(now,.09,130);a.quick=null;a.rest=Math.max(a.rest,now+380);a.next=now+380;}else{a.quick.i++;a.quick.next=now+42;}}pose3(a,now,dt);continue;}
   if(caughtFrozen(a,now)){pose3(a,now,dt);continue;}
   if(now<a.rest&&!fast){a.show(0);pose3(a,now,dt);continue;}
   if(now>=a.next){const f=(a.f+1)%a.s.count;a.show(f);a.next=now+ms*rnd(.88,1.15);
    if(a.strike!==undefined&&f===a.strike)a.kick=fast?.7:.5;   // the stroke lands: the body recoils
    if(a===sweeper&&f===2)a.kick=.18;
    if(f===0){a.burst--;if(a.burst<=0&&!fast){const [p0,p1]=a.pause||[350,1500];a.rest=now+rnd(p0,p1);const [c0,c1]=a.cycles||[3,6];a.burst=Math.round(rnd(c0,c1));}}}
   pose3(a,now,dt);
  }
  // the walkers
  for(const a of [walker,carrier]){
   const sp=111.2*PX*a.k*ppu*(busy?1.3:brisk?1.12:1),adv=88.9*PX*a.k*ppu,n=a.s.count;   // plate pixels per second / per cycle
   let bounce=0;
   if(a.act&&now>=a.act.t0+a.act.dur){a.act=null;a.stretchTo=0;}
   if(a.act?.kind==='stretch'){const u=(now-a.act.t0)/a.act.dur;a.stretchTo=u<.15?-.03:u<.7?.07:0;a.wait=Math.max(a.wait,a.act.t0+a.act.dur);}
   if(a.act?.kind==='hop')a.wait=Math.max(a.wait,a.act.t0+a.act.dur);
   if(caughtFrozen(a,now)){a.leanTo=0;a.wait=Math.max(a.wait,now+200);}
   if(now<a.wait){
    // standing: face the way they go, or the cylinder when watching it
    a.faceTo=a.act?.kind==='watch'?a.side:(a.dir<0?-1:1);a.leanTo=a.act?.kind==='watch'?.012*Math.sin(now/700):0;
    if(a.f!==0&&a.f!==4)a.show(a.f<4?0:4);   // the nearest feet-together frame
   }else{
    // walking: a stretch and settle on every step, a lean into the way they go; a turn first finishes before moving off
    a.faceTo=a.dir<0?-1:1;
    if(a.face!==a.faceTo){pose3(a,now,dt);continue;}
    a.dist+=sp*dt;let nx=a.x+a.dir*sp*dt;const p=a.dist/adv;a.show(Math.floor(p*n)%n);
    bounce=.026*Math.cos(TAU*2*p);a.leanTo=-a.dir*(busy?.075:.045);
    if(nx>a.hi||nx<a.lo){nx=Math.max(a.lo,Math.min(a.hi,nx));a.dir*=-1;a.wait=now+rnd(700,2200);a.dist=0;a.kick=.5;}
    else if(Math.random()<dt*.045){a.wait=now+rnd(600,1500);a.dist=0;a.kick=.45;}
    a.place(nx);}
   pose3(a,now,dt,{bounce});
  }
  // the sleeper: slow, visible breaths (the two frames follow the breath), and now and then a shift
  {const a=sleeper,br=Math.sin(TAU*now/3600+a.ph);
   a.show(br>0?1:0);a.stretchTo=.035*br;
   if(a.act&&now>=a.act.t0+a.act.dur)a.act=null;
   if(now>=a.shiftAt&&!a.act){a.shiftAt=now+rnd(11000,24000);a.act={kind:'shift',t0:now,dur:900};}
   if(a.act?.kind==='shift'&&!a.act.done){a.act.done=1;a.kick=.6;a.settle=rnd(-.05,.05);}
   a.leanTo=a.settle;
   pose3(a,now,dt);}
  stepActs(now,caught||busy||typeQ>0);
 }
 return {update,prefetch:load,group,get ready(){return ready;},
  debug:()=>({ready,pose,gMode,visible:group.visible,caughtAt,walker:walker&&Math.round(walker.x),carrier:carrier&&Math.round(carrier.x),cyl:cyl?.f,
   acts:crew.map(a=>a.act?.kind||'-').join(','),hops:[granny,...crew].map(a=>+(a.h||0).toFixed(2)).join(','),pins:[pinA,pinB].map(a=>a&&a.f+':'+a.kick.toFixed(2)).join(' '),lean:crew.map(a=>+a.lean.toFixed(3)).join(',')})};
}
