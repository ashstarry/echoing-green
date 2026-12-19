// lead: the crew under the town, live. The plates used to carry a baked, motionless crew on the pit floor; it was taken
// out of the BG plates and drawn live here instead, first as the modeller's flip-book cut-outs (still available with
// ?pitcast=flat, pit-flat.mjs), now as jointed 3D figures built from the modeller's own parts (public/plates/crew-rig.glb):
// the granny (legs, body, three heads, two two-bone arms, the tuning fork) and six paper-hole sprites (disc, eyes and
// mouths, two-bone legs and arms, hands, feet, their tools), each with a movement system of its own (pit-acts.mjs).
//  - same places, sizes and draw pass as the cut-outs (the BG pass, depth-tested against the box so the jacks' pillars
//    pass in front, covered by the stage like everything else down there), the same light at their feet;
//  - the cylinder stays the modeller's 16 pictures, now cross-faded between neighbours as it turns;
//  - hooks as before: caught when the stage has finished rising and the view is still, a hammer strike for each letter
//    typed while the box is open, everybody hurrying for a wish while the granny raps the comb on the answer.
// Nothing is loaded, built or animated until the stage first leaves its seat (or prefetch() is called); while the box
// is closed nothing is stepped.
import * as THREE from 'three';
import {PLATE_COMMON,lightSum as lightSumGLSL} from './plate-shaders.mjs';
import {createPitFlat} from './pit-flat.mjs';
import {loadCrewRig,crewMaterials,createFigure,createShadows} from './pit-rig.mjs';
import {createCrewActs} from './pit-acts.mjs';
import {pitFrames,LAYOUT} from './pit-room.mjs';
const UPV=new THREE.Vector3(0,1,0);

const BOX=new URL('../../ui2/box/',import.meta.url).href;
const PX=1/252.63;

export function createPitCast(opts){
 const q=new URLSearchParams(globalThis.location?.search||'');
 if(q.get('pitcast')==='flat')return createPitFlat(opts);
 return createPitRigs(opts,q);
}

function createPitRigs({bgScene,manifest,lightUniformsFrom,lightGroups,lift,renderer},q){
 const cam=manifest.camera,R=new THREE.Vector3(...cam.right_three),U=new THREE.Vector3(...cam.up_three),F=new THREE.Vector3(...cam.forward_three);
 const rect=manifest.sets.BG.hi.rect_units,ppu=manifest.sets.BG.hi.ppu;
 const gs=q.get('pitcastgain')??q.get('pitcast'),gq=gs===null||gs===''?NaN:+gs,GAIN=Number.isFinite(gq)?gq:2.2,TINT=+(q.get('pitcasttint')??.22);
 const KS=+(q.get('pitscale')??1),CX=+(q.get('pitcx')??LAYOUT.cx),GX=+(q.get('pitgx')??LAYOUT.granny.dx);
 const group=new THREE.Group();group.name='pit cast';group.visible=false;bgScene.add(group);
 const P=pitFrames({camera:cam,rect,ppu},{scale:KS,cx:CX,grannyDx:GX});
 const basis=new THREE.Matrix4().makeBasis(R,U,F.clone().negate()),quat=new THREE.Quaternion().setFromRotationMatrix(basis);
 // light is read a little back from the feet and inside the lit floor (nobody goes black at the front lip or the ends)
 const lightUV=(x,y,out)=>out.set(rect[0]+Math.max(1330,Math.min(3080,x))/ppu,rect[3]-Math.min(y,2165)/ppu);
 let ready=false,loading=null,acts=null,mats=null,figs=null,cylCard=null,shadowsLo=null,shadowsHi=null;

 // ---- the cylinder's pictures (one atlas), shown as a stand-up card that cross-fades between neighbouring pictures
 async function bitmap(url){const r=await fetch(url,{priority:'low'});if(!r.ok)throw new Error('pit cast: '+url+' '+r.status);return createImageBitmap(await r.blob());}
 async function cylinderSheet(){
  const n=16,fw=558,fh=237,pad=2,cols=4,rows=4,cw=fw+pad*2,ch=fh+pad*2;
  const bmps=await Promise.all(Array.from({length:n},(_,i)=>bitmap(`${BOX}1x/10-cylinder-${String(i).padStart(2,'0')}.webp`)));
  const cv=document.createElement('canvas');cv.width=cols*cw;cv.height=rows*ch;const g=cv.getContext('2d');
  const uv=[];bmps.forEach((b,i)=>{const x=(i%cols)*cw+pad,y=Math.floor(i/cols)*ch+pad;g.drawImage(b,x,y,fw,fh);b.close?.();uv.push(new THREE.Vector4(x/cv.width,1-(y+fh)/cv.height,fw/cv.width,fh/cv.height));});
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tex.name='pit cylinder';
  return {tex,uv,n};
 }
 function makeCylinder(sheet,all){
  const f=P.frames.cylinder,k=f.k,w=1116*PX*k,h=474*PX*k,ax=558*PX*k,ay=(474-470)*PX*k;
  const geo=new THREE.PlaneGeometry(w,h).translate(w/2-ax,h/2-ay,0);
  const foot=new THREE.Vector2();lightUV(f.x,f.y,foot);
  const mat=new THREE.ShaderMaterial({uniforms:{...lightUniformsFrom(),map:{value:sheet.tex},fa:{value:sheet.uv[0].clone()},fb:{value:sheet.uv[1].clone()},mixK:{value:0},foot:{value:foot},gain:{value:GAIN*.8},tint:{value:TINT},all},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:/* glsl */`precision highp float;precision highp sampler2DArray;
    #include <packing>
    ${PLATE_COMMON}
    ${lightSumGLSL(lightGroups,'s')}
    uniform sampler2D map;uniform vec4 fa,fb;uniform float mixK;uniform vec2 foot;uniform float gain,tint,all;varying vec2 vUv;
    void main(){
     vec4 a=texture2D(map,fa.xy+vUv*fa.zw),b=texture2D(map,fb.xy+vUv*fb.zw);
     float al=mix(a.a,b.a,mixK);vec3 c=mix(a.rgb*a.a,b.rgb*b.a,mixK)/max(al,1e-4);
     al*=all;if(al<.004)discard;
     vec3 kp;vec3 L=sLight(foot,1.,1.,kp);float l=dot(L,vec3(.2126,.7152,.0722));
     gl_FragColor=vec4(c*mix(vec3(l),L,tint)*gain,al);
    }`,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide});
  const m=new THREE.Mesh(geo,mat);m.quaternion.copy(quat);m.position.copy(f.base);m.renderOrder=10;m.frustumCulled=false;m.name='pit cylinder';group.add(m);
  let shown=-1;
  return {m,show(phase){const i=Math.floor(phase),kk=phase-i,a=((i%sheet.n)+sheet.n)%sheet.n;if(a!==shown){shown=a;mat.uniforms.fa.value.copy(sheet.uv[a]);mat.uniforms.fb.value.copy(sheet.uv[(a+1)%sheet.n]);}mat.uniforms.mixK.value=kk;}};
 }
 // a soft shadow lying on the floor under the cylinder (its pictures carry none): the cut-outs' own, unchanged
 function cylinderShadow(){
  const f=P.frames.cylinder,cv=document.createElement('canvas');cv.width=128;cv.height=32;const g=cv.getContext('2d');const alpha=.62;
  const gr=g.createRadialGradient(64,16,1,64,16,64);gr.addColorStop(0,`rgba(0,0,0,${alpha})`);gr.addColorStop(.55,`rgba(0,0,0,${alpha*.55})`);gr.addColorStop(1,'rgba(0,0,0,0)');
  g.save();g.translate(0,16);g.scale(1,.25);g.translate(0,-16);g.fillStyle=gr;g.fillRect(0,-48,128,128);g.restore();
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:tex,color:0x000000,transparent:true,depthWrite:false,opacity:0});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(P.cw/ppu*1.06,.7),mat);m.quaternion.copy(quat);
  m.position.copy(P.floorAt(f.x,f.y+8)).addScaledVector(F,-.2);m.renderOrder=1;m.frustumCulled=false;m.name='pit cylinder shadow';group.add(m);
  return {update(a){mat.opacity=a;}};
 }

 // ---- the figures: the movement system's skeletons laid on the page
 const ORDER={sleep:7,carry:8,sweep:9,pinA:11,granny:20,pinB:21,walk:30};
 // the old stills were lit by different lamps: measured where old picture and rig cover the same pixels, the sprites'
 // colour is the rig's paint times (.31, .109, .047) on every part (disc, limbs, hands, feet: within 2% of each other),
 // a deep orange lamp; the granny's pictures are 1.35 times brighter overall but not one colour cast (apron and dress
 // differ), so she keeps her own paint, brightened
 const num3=(k,d)=>{const v=(q.get(k)||'').split(',').map(Number);return v.length===d.length&&v.every(Number.isFinite)?v:d;};
 // the granny's paint under her lamp: a warm cast (the lamp is a flame), so the blue dress goes towards navy and the apron towards cream
 // the sprites: the same orange (the grade keeps the measured ratio), but each one's lamp follows its face card (the card's
 // normal tipped up by pitsk_up), with less fill: the card, facing its lamp, comes out clearly lighter than its rim
 // (turned away) and, with the limbs, hands and feet graded down (pitsl), than its arms and legs. On the brick wall the
 // disc reads as a lit card with a darker edge instead of one flat orange shape. The old setting, for comparison:
 // pitsc=.31,.109,.047&pitss=.46,.62,0,1&pitsk_up=-1 (a fixed lamp -.42,.8,.43) &pitsl=1
 const num=(k,d)=>{const v=q.get(k);return v!==null&&v!==''&&Number.isFinite(+v)?+v:d;};
 const GRADE={granny:num3('pitgc',[1.75,1.45,1.02]),sprite:num3('pitsc',[.22,.0773,.0333])};
 const LOOK={grannyKey:num3('pitgk',[.35,.62,.70]),grannyShade:num3('pitgs',[.12,1.7,1,1.45]),
  spriteShade:num3('pitss',[.32,.95,0,1]),spriteKeyUp:num('pitsk_up',.45),spriteLimbs:num('pitsl',.8)};
 function build(rig,sheet){
  mats=crewMaterials({lightUniformsFrom,lightGroups,gain:GAIN,tint:TINT});
  const all=mats.all;
  cylCard=makeCylinder(sheet,all);const cylShadow=cylinderShadow();cylCard.shadow=cylShadow;
  shadowsLo=createShadows({group,count:32});shadowsLo.mesh.renderOrder=2;shadowsLo.material.uniforms.all=all;
  shadowsHi=createShadows({group,count:4});shadowsHi.mesh.renderOrder=10.5;shadowsHi.material.uniforms.all=all;
  acts=createCrewActs({frames:P.frames,spec:rig.spec,machineIn:P.machineIn,seed:(Math.random()*1e9)|0});
  const parts=rig.parts;
  figs={};
  for(const name of acts.order){
   const fr=P.frames[name],f=acts.figs[name];
   const light=new THREE.Vector2();
   if(name==='pinA')lightUV(P.frames.cylinder.x,P.frames.cylinder.y,light);else lightUV(fr.x,fr.y,light);
   const fig=createFigure({group,mats,name,order:ORDER[name],light,frame:fr,...(name==='granny'?{grade:GRADE.granny,key:LOOK.grannyKey,shade:LOOK.grannyShade}:{grade:GRADE.sprite,shade:LOOK.spriteShade})});
   if(name!=='granny'){fig.partGrade=LOOK.spriteLimbs;if(LOOK.spriteKeyUp>=0)fig.keyLocal=new THREE.Vector3();}
   const b={fig,f,fr,parts:[]};
   const add=(key,bone)=>{const p=parts[key];if(!p)return null;const h=fig.add(p,key,{card:/^s_(disc|eyes|mouth)/.test(key)});b.parts.push({h,bone,key});return h;};
   if(name==='granny'){
    const B=f.sk.bones;
    add('g_legs',()=>B.legs);add('g_body',()=>B.body);
    b.heads={open:add('g_head_open',()=>B.head),closed:add('g_head_closed',()=>B.head),happy:add('g_head_happy',()=>B.head)};
    add('g_upper',()=>B.upperR);add('g_fore',()=>B.foreR);add('g_upper',()=>B.upperL);add('g_fore',()=>B.foreL);add('g_fork',()=>B.fork);
   }else{
    const B=f.sk.bones;
    add('s_disc',()=>B.disc);
    b.eyes={open:add('s_eyes_open',()=>B.disc),closed:add('s_eyes_closed',()=>B.disc),wide:add('s_eyes_wide',()=>B.disc),happy:add('s_eyes_happy',()=>B.disc)};
    b.mouths={smile:add('s_mouth_smile',()=>B.disc),o:add('s_mouth_o',()=>B.disc),grin:add('s_mouth_grin',()=>B.disc)};
    for(let i=0;i<8;i++)add('s_limb',()=>B.limbs[i]);
    for(let i=0;i<4;i++)add('s_joint',()=>B.joints[i]);
    for(let i=0;i<2;i++){add('s_hand',()=>B.hands[i]);add('s_foot',()=>B.feet[i]);}
    const tool=f.pose.tool;
    if(tool?.kind==='mallet'){add('t_mallet',()=>B.tool);add('t_mallet_head',()=>B.toolHead);}
    else if(tool?.kind==='tape')add('t_tape',()=>B.tool);
    else if(tool?.kind==='broom')add('t_broom',()=>B.tool);
   }
   // (made once: the per-frame shadow call allocates nothing)
   const sh=name==='pinA'?'hi':'lo';b.putShadow=(x,z,sx,sz,a,yaw=0,y=0)=>(sh==='hi'?shadowsHi:shadowsLo).put(fig,x,z,sx,sz,a,yaw,y);
   figs[name]=b;
  }
 }
 function load(){
  if(loading)return loading;
  loading=(async()=>{const [rig,sheet]=await Promise.all([loadCrewRig(),cylinderSheet()]);build(rig,sheet);ready=true;})()
   .catch(e=>{console.warn('pit cast:',e.message||e);loading=null;});
  return loading;
 }

 // ---- apply the skeletons to the meshes (no allocation)
 function apply(){
  for(const name of acts.order){
   const b=figs[name],f=b.f,fig=b.fig;
   // walkers carry their light with them
   if(name==='walk'||name==='carry')lightUV(b.fr.x+f.S.x*b.fr.k*ppu,b.fr.y,fig.light);
   for(const p of b.parts)p.h.set(p.bone());
   // a sprite's lamp follows its face card (its normal, tipped up)
   if(fig.keyLocal)fig.keyLocal.copy(f.sk.normal).addScaledVector(UPV,LOOK.spriteKeyUp).normalize();
   if(b.heads){const e=f.pose.eyes;b.heads.open.show(e==='open');b.heads.closed.show(e==='closed');b.heads.happy.show(e==='happy');}
   if(b.eyes){const e=f.pose.eyes;for(const k in b.eyes)b.eyes[k]?.show(k===e);const m=f.pose.mouth;for(const k in b.mouths)b.mouths[k]?.show(k===m);}
  }
  // contact shadows
  shadowsLo.begin();shadowsHi.begin();
  for(const name of acts.order){const b=figs[name];b.f.shadows(b.putShadow);}
  shadowsLo.end();shadowsHi.end();
 }

 // ---- hooks: letters typed into the tape while the box is open, wishes, being caught
 let letters=0;
 if(globalThis.document)document.addEventListener('input',e=>{
  if(e.target?.id!=='poem'||!ready||!group.visible)return;
  const egg=globalThis.koyoiEgg;if(!egg?.open?.()||egg.value()<.9)return;
  if(e.inputType&&!e.inputType.startsWith('insert'))return;
  letters=Math.min(4,letters+1);
 },true);
 let wishSeen=0,wishAnswered=0,caughtArmed=true,caughtAt=0,last=0;
 // the strike for a wish: the answer's arrival, never before she has listened (1.35 s after the send); the room's own
 // strike time if it has set one
 const strikeAt=w=>w.strikeAt||(w.answerAt?Math.max(w.answerAt,w.at+1350):0);
 const settled=egg=>egg?.settled?egg.settled():(egg?.open?.()&&(egg?.value?.()??0)>=.999);

 function update(now=performance.now()){
  const up=lift();
  if(up<=.02){if(group.visible)group.visible=false;last=0;caughtArmed=true;return;}
  if(!ready){load();return;}
  group.visible=true;
  let dt=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(mats.all.value<1)mats.all.value=Math.min(1,mats.all.value+dt/.45);
  cylCard.shadow.update(mats.all.value);
  const egg=globalThis.koyoiEgg,open=!!egg?.open?.(),ev=egg?.value?.()??0;
  // caught: once per opening, when the stage has finished rising and the view is still
  if(caughtArmed&&settled(egg)){caughtArmed=false;caughtAt=now;acts.caught();}
  if(!open&&ev<.3)caughtArmed=true;
  // a wish: everybody hurries; the granny raps the comb on the answer
  const w=globalThis.koyoiBox?.wish?.();
  if(w&&w.id!==wishSeen){wishSeen=w.id;wishAnswered=0;const fresh=now-w.at<1500;
   if(fresh&&w.source!=='opening'){const s=strikeAt(w);acts.wish(((s||w.at+6000)-now)/1000);if(s)wishAnswered=w.id;}else wishAnswered=w.id;}
  if(w&&w.id===wishSeen&&wishAnswered!==w.id&&strikeAt(w)){wishAnswered=w.id;acts.answer(acts.crew.t+(strikeAt(w)-now)/1000);}
  while(letters>0){letters--;acts.letter();}
  // the movement system: steps of at most 1/60 s
  while(dt>1e-6){const h=Math.min(dt,1/60);acts.step(h);dt-=h;}
  cylCard.show(acts.crew.cyl.phase);
  apply();
 }
 // (figs: the drawn figures, for checks that compare settings on one and the same frame)
 return {update,prefetch:load,group,get ready(){return ready;},acts:()=>acts,figs:()=>figs,frames:P,
  debug:()=>({mode:'rig',ready,visible:group.visible,caughtAt,t:acts?+acts.crew.t.toFixed(2):0,tempo:acts?+acts.crew.tempo.toFixed(2):0,cyl:acts?+acts.crew.cyl.phase.toFixed(2):0,
   granny:acts?.figs.granny.act,walker:acts?+acts.figs.walk.S.x.toFixed(3):null,carrier:acts?+acts.figs.carry.S.x.toFixed(3):null})};
}
