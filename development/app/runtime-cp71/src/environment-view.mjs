import {createHouseLights} from './house-lights.mjs';
import {stageStrength} from './wish-scenery.mjs';
import * as THREE from 'three';
import {celestialVisibility} from './celestial-phase.mjs';
import {createFollowSpot} from './follow-spot.mjs';
import {layoutSky,layoutBirds,BIRD_OFFSETS,SKY_DEPTH,layoutSeaStage} from './sky-layout.mjs';
import {seaSkyWeight,seaMoonSink,SCREEN_TOP,SCREEN_DISCS} from './far-sea.mjs';
import {SHOW_SKIES,OVERCAST,BACKDROP_TINT,GLOW,HAZE,SKY_BASE,createGrade,createVariantMix,stateWeights,windowLit,breathAmount,lightPlot,plotFactor,wetness} from './sky-grade.mjs';
export function createEnvironmentView({scene,art,entities,camera,stage}){
 const house=createHouseLights();
 const themes={dawn:['#514651','#8c7376','#665962'],day:['#625c63','#a39886','#81747a'],dusk:art.preset.background,night:['#302f3d','#51475b','#3d3a4c']};
 const textures=Object.fromEntries(Object.entries(themes).map(([key,colors])=>[key,key==='dusk'?scene.background:art.backgroundFactory(colors)]));
 const uniforms=Object.fromEntries(Object.entries(textures).map(([key,value])=>['t_'+key,{value}]));
 for(const key of Object.keys(themes))uniforms['w_'+key]={value:key==='dusk'?1:0};
 // Ink and bounce light belong to the sky and the paper surfaces respectively.
 const inks={spring:0x809e93,kitchen:0xb67753,festivalCloth:0xac7787,welcome:0xa17667,
   twilight:0x576683,letters:0x82618f,salute:0xa7816c};
 const paperLight={spring:0xffd5c0,kitchen:0xffb56e,festivalCloth:0xffc195,welcome:0xffbf80,
   twilight:0xbccff0,letters:0xedc3d6,salute:0xffcd9d};
 uniforms.wishInk={value:new THREE.Color()};uniforms.wishAmount={value:0};uniforms.skyTint={value:new THREE.Vector3(1,1,1)};uniforms.hazeColor={value:new THREE.Vector3(1,.62,.3)};uniforms.hazeAmount={value:0};
 const material=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.0,1.0);}',fragmentShader:'varying vec2 vUv;uniform sampler2D t_dawn,t_day,t_dusk,t_night;uniform float w_dawn,w_day,w_dusk,w_night,wishAmount;uniform vec3 wishInk;uniform vec3 skyTint;uniform vec3 hazeColor;uniform float hazeAmount;void main(){vec3 c=texture2D(t_dawn,vUv).rgb*w_dawn+texture2D(t_day,vUv).rgb*w_day+texture2D(t_dusk,vUv).rgb*w_dusk+texture2D(t_night,vUv).rgb*w_night;c*=skyTint;c+=hazeColor*hazeAmount*(1.-smoothstep(.12,.62,length((vUv-vec2(.5,.47))*vec2(.92,1.55))))*(.35+.65*smoothstep(.95,.35,vUv.y));c=mix(c,wishInk*(.36+.64*vUv.y)+c*.31,wishAmount*(.60+.40*(1.-smoothstep(.15,.85,length(vUv-vec2(.54,.58)))) ));gl_FragColor=vec4(c,1.0);}',toneMapped:false});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.name='CP24 paper room atmosphere';quad.frustumCulled=false;quad.renderOrder=-1000;scene.add(quad);
 const p=art.preset,profiles={dusk:{hemi:p.hemi,key:p.key,fill:p.fill,bounce:p.bounce,ambient:p.ambient,local:1,keyColor:0xffd4a1,sky:0xb8c6df,stars:1},dawn:{hemi:1.0,key:2.45,fill:.65,bounce:.4,ambient:.09,local:.86,keyColor:0xffd1ab,sky:0xe7c3c4,stars:.65},day:{hemi:1.08,key:2.65,fill:.62,bounce:.35,ambient:.09,local:.65,keyColor:0xffe5bf,sky:0xd7dce2,stars:.3},night:{hemi:.88,key:2.05,fill:.66,bounce:.38,ambient:.09,local:1.06,keyColor:0xffc78f,sky:0xaebcdb,stars:1.2}};
 const skyMaterials=[],skyOpacity=[];for(const[id,o]of entities)if(id.startsWith('star.')||id==='moon.paper_crescent')o.traverse(m=>{if(m.isMesh)for(const x of Array.isArray(m.material)?m.material:[m.material]){if(x.emissiveIntensity>0)skyMaterials.push(x);skyOpacity.push({material:x,moon:id==='moon.paper_crescent'});x.transparent=true;x.depthWrite=false;}});
 const sun=new THREE.Group();sun.name='CP24 folded daylight sun';sun.userData.entity_id='effect.daylight_sun';sun.userData.runtime_effect_id='effect.daylight_sun';const moon=entities.get('moon.paper_crescent');if(moon)sun.position.copy(new THREE.Box3().setFromObject(moon).getCenter(new THREE.Vector3()));sun.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion()));scene.add(sun);
 const vertices=[],colors=[],a=new THREE.Color('#f0c37b'),b=new THREE.Color('#ffdfa1');
 for(let i=0;i<12;i++){const t=i*Math.PI/6,u=(i+1)*Math.PI/6;vertices.push(0,0,.07,Math.cos(t)*.50,Math.sin(t)*.50,0,Math.cos(u)*.50,Math.sin(u)*.50,0);for(let j=0;j<3;j++){const c=i%2?a:b;colors.push(c.r,c.g,c.b);}}
 const sunGeometry=new THREE.BufferGeometry();sunGeometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));sunGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));sunGeometry.computeVertexNormals();
 const sunMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,emissive:0xffb35c,emissiveIntensity:.28,transparent:true,depthWrite:false,side:THREE.DoubleSide});sun.add(new THREE.Mesh(sunGeometry,sunMaterial));
 const edge=new THREE.Mesh(new THREE.CylinderGeometry(.50,.50,.055,12),new THREE.MeshStandardMaterial({color:0xc7944f,roughness:1,transparent:true,depthWrite:false}));edge.rotation.x=Math.PI/2;sun.add(edge);sun.visible=false;
 // VF4: the deepened plaza rose into the old sky. Moon, sun and stars are laid out in clear sky for the current
 // page frame (sky-layout.mjs) and set far behind the town, so anything of the town that passes in front of them
 // (the tram on the far rail, a rising lantern) covers them as it would cover a real sky. Birds keep their rings;
 // only the ring is lifted/shifted (BIRD_OFFSETS, read by life-view).
 const R=new THREE.Vector3(),U=new THREE.Vector3(),F=new THREE.Vector3();camera.updateMatrixWorld(true);camera.matrixWorld.extractBasis(R,U,F);F.negate();
 const skyItems=new Map();for(const id of ['moon.paper_crescent','star.sky_star_00','star.sky_star_01','star.sky_star_02','star.sky_star_03','star.sky_star_04']){const o=entities.get(id);if(!o)continue;o.updateMatrixWorld(true);const origin=o.getWorldPosition(new THREE.Vector3()),c=new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());o.traverse(m=>{if(m.isMesh)m.receiveShadow=false;});skyItems.set(id,{o,offset:[c.clone().sub(origin).dot(R),c.clone().sub(origin).dot(U)],scale0:o.scale.clone()});}
 let skyFrameHook=null,skyDepth=SKY_DEPTH;
 let skyKey='',skyCheck=0,moonFit={scale:1,grow:1.45},skyUI=[];
 // A close-up can otherwise leave half of the disc behind the controls.
 // It belongs to the lid, so dim it near the crop instead of chasing the camera.
 function discSpace(){
  if(!skyFrameHook||moonFit.x==null)return 1;
  const w=(camera.right-camera.left)/camera.zoom,h=(camera.top-camera.bottom)/camera.zoom;
  const x=moonFit.x-camera.position.dot(R)-(camera.left+camera.right)*.5+w*.5;
  const y=(camera.top+camera.bottom)*.5+h*.5+camera.position.dot(U)-moonFit.y;
  let room=Math.min(x,w-x,y,h-y);
  for(const box of skyUI){
   const dx=Math.max(box.x0*w-x,0,x-box.x1*w),dy=Math.max(box.y0*h-y,0,y-box.y1*h);
   room=Math.min(room,Math.hypot(dx,dy));
  }
  const t=Math.min(1,Math.max(0,(room/moonFit.scale-.49)/.38));
  return t*t*(3-2*t);
 }
 const pageRect=sel=>{if(typeof document?.querySelector!=='function')return null;const r=document.querySelector(sel)?.getBoundingClientRect();return r&&r.width?r:null;};
 function placeSky(force=false){
  const W=typeof innerWidth==='number'?innerWidth:1440,H=typeof innerHeight==='number'?innerHeight:900;const fr0={left:camera.left,right:camera.right,top:camera.top,bottom:camera.bottom};
  // PL3: the plate renderer lays the sky out on the visible part of the box's lid lining (skyFrameHook gives that
  // rectangle in the same camera units and the lining's depth); without it, the classic clear-sky layout
  const lining=skyFrameHook?.(fr0);const fr=lining?.frame||fr0;skyDepth=lining?.depth??SKY_DEPTH;
  const k=W/(fr.right-fr.left),toCam=r=>r&&{x0:fr.left+r.left/k,x1:fr.left+r.right/k,y0:fr.top-r.bottom/k,y1:fr.top-r.top/k};
  const ui=['.k2-wordmark','.k2-corner'].map(pageRect).filter(Boolean);
  const key=[W,H,skyDepth,fr.left,fr.right,fr.top,fr.bottom,...ui.flatMap(r=>[r.left,r.top,r.right,r.bottom])].map(v=>Math.round(v*10)).join(',');
  if(key===skyKey&&!force)return;skyKey=key;
  skyUI=ui.map(r=>({x0:r.left/W,x1:r.right/W,y0:r.top/H,y1:r.bottom/H}));
  const keepOut=ui.map(toCam),sky=lining?.layout?lining.layout(fr,keepOut):layoutSky(fr,keepOut),avoid=sky=>Object.entries(sky).map(([id,p])=>({x:p.x,y:p.y,r:id.startsWith('moon')?.95*p.scale*Math.max(1,p.grow):.25,hard:id.startsWith('moon')})),birds=layoutBirds(fr,keepOut,undefined,avoid(sky));
  // VF5b: the same sky laid out in the frame the camera glides to for the far sea (page furniture moves with the
  // page, the sea stage stays in the world); the glide blends between the two layouts, so at full glide every sky
  // item sits in clear sky of the glided view.
  const sea=layoutSeaStage(fr,keepOut),seaSky=sea.sky;
  const seaBirds=layoutBirds(sea.frame,sea.keepOut,undefined,avoid(seaSky),{dx:[-3,10.5],dy:2.4});
  skyLayouts={idle:{sky,birds},sea:{sky:seaSky,birds:seaBirds}};skyWeight=-1;applySky(lastSeaWeight,lastSink);
 }
 // Place the paper sky between its idle layout and the far-sea layout (w = 0 is exactly the idle sky).
 let skyLayouts=null,skyWeight=-1,lastSeaWeight=0,skySink=-1,lastSink=0;
 // VF6: where the sky moon hides while the far-sea screen stands: just below the screen's top edge, above the paper
 // moon (camera plane). The screen is far nearer the camera than the sky (SKY_DEPTH), so it covers the moon.
 const camX=p=>p[0]*R.x+p[1]*R.y+p[2]*R.z,camY=p=>p[0]*U.x+p[1]*U.y+p[2]*U.z;
 function applySky(w,sink=0){
  if(!skyLayouts||w===skyWeight&&sink===skySink)return;skyWeight=w;skySink=sink;
  const {idle,sea}=skyLayouts,mix=(a,b)=>a+(b-a)*w;
  for(const[id,it]of skyItems){const a=idle.sky[id];if(!a)continue;const b=sea.sky[id]||a;
   const p={x:mix(a.x,b.x),y:mix(a.y,b.y),scale:mix(a.scale,b.scale),grow:mix(a.grow,b.grow)};
   if(id==='moon.paper_crescent'&&sink>0){const disc=SCREEN_DISCS.moon,top=[SCREEN_TOP.x,SCREEN_TOP.y,SCREEN_TOP.z],tx=camX(disc),ty=camY(top)-.92*p.scale-.35;
    // Down and across in one soft arc: across first, then down behind the edge.
    const across=Math.min(1,sink*1.35),down=Math.max(0,sink*1.25-.25);p.x+=(tx-p.x)*across*(2-across);p.y+=(ty-p.y)*down*down*(3-2*Math.min(1,down));}
   // PL3b: the plate renderer may give the depth per item (a plane that stays just in front of the box's deck/wall)
   const depth=typeof skyDepth==='function'?skyDepth(p.y-(id.startsWith('moon')?.92:.24)*p.scale):skyDepth;
   const at=new THREE.Vector3().addScaledVector(R,p.x-it.offset[0]*p.scale).addScaledVector(U,p.y-it.offset[1]*p.scale).addScaledVector(F,depth);if(it.o.parent){it.o.parent.updateMatrixWorld(true);it.o.parent.worldToLocal(at);}it.o.position.copy(at);it.o.scale.copy(it.scale0).multiplyScalar(p.scale);if(id==='moon.paper_crescent'){moonFit=p;sun.position.copy(new THREE.Vector3().addScaledVector(R,p.x).addScaledVector(U,p.y).addScaledVector(F,depth));sun.scale.setScalar(p.scale);}}
  for(const k of Object.keys(BIRD_OFFSETS))delete BIRD_OFFSETS[k];Object.assign(BIRD_OFFSETS,Object.fromEntries(Object.entries(idle.birds).map(([id,a])=>{const b=sea.birds[id]||a,dx=mix(a.dx,b.dx),dy=mix(a.dy,b.dy);return [id,[R.x*dx,-R.z*dx,dy/U.y]];})));
 }
 const color=new THREE.Color(),tmp=new THREE.Color();
 const grade=createGrade(),key0=art.globalLights.sun.position.clone(),ground0=art.globalLights.hemi.groundColor.clone(),radius0=art.globalLights.sun.shadow.radius,dir=new THREE.Vector3(),dirTmp=new THREE.Vector3();
 // Lantern and window paper anywhere in the town (static batches and live entities). Other modules may rewrite
 // an intensity each frame; a value we wrote ourselves is divided back out before the next factor applies.
 const glowPaper=[];let windowIndex=0;const box=new THREE.Box3(),mid=new THREE.Vector3();scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){if(!(m?.emissiveIntensity>0)||!m.emissive||m.emissive.getHex()===0||glowPaper.some(g=>g.m===m))continue;const window=/shoji|window|carriage/i.test(m.name),lamp=/lantern|lotus/i.test(m.name);if(window||lamp){const w=o.getWorldPosition(new THREE.Vector3()),tree=art.lights[0]?.position;box.setFromObject(o).getCenter(mid);glowPaper.push({m,window,tree:lamp&&!!tree&&Math.hypot(w.x-tree.x,w.z-tree.z)<1.9&&w.y<tree.y+.8,index:window?windowIndex++:0,x:mid.x,z:mid.z,written:null,factor:1});}}});
 // VF3: seven lighting states. A refined state (golden/festival/moonlit) shares its base's idle profile; only the
 // show values differ, so an idle frame (grade 0) is exactly the four-phase idle town.
 const base=k=>SKY_BASE[k]||k;
 const blend=(key,prop,g,over)=>{const idle=profiles[base(key)][prop],show=SHOW_SKIES[key][prop],o=over&&OVERCAST[prop]!==undefined?show+(OVERCAST[prop]-show)*over:show;return idle+(o-idle)*g;};
 const variants=createVariantMix(),moonMaterials=skyOpacity.filter(x=>x.moon).map(x=>x.material).filter(m=>m.emissiveIntensity>0);
 let current={g:0,over:0,glow:'warm'};
 // PL2 QA: hold one of the seven lighting states at full grade (both renderers), e.g. forceSky('golden'); null releases
 let forced=null;const followSpot=createFollowSpot({scene,entities});
 return {setSkyFrame(fn){skyFrameHook=fn;skyKey='';placeSky(true);},skyBody:()=>moonFit,skyLayout:()=>({depth:skyDepth,items:[...skyItems.keys()]}),forceSky(key){if(!key){forced=null;return;}const base=SKY_BASE[key]||key,weights={dawn:0,day:0,dusk:0,night:0,[base]:1};forced={key,weights,mix:{golden:0,festival:0,moonlit:0,...(base!==key?{[key]:1}:{})}};},uniforms,textures,sun,houseLights:house.value,localFactor:house.local,grade:()=>({...current}),followSpot,frame(s){if(++skyCheck%30===1)placeSky();lastSeaWeight=seaSkyWeight(s);lastSink=seaMoonSink(s);applySky(lastSeaWeight,lastSink);const weights=forced?forced.weights:s.dayWeights||{dusk:1},g0=grade.frame(s),m0=variants.frame(s),g=forced?1:g0,mix=forced?forced.mix:m0,states=stateWeights(weights,mix),entries=Object.entries(states).filter(([,w])=>w>1e-6),glow=GLOW[s.inputSession?.staging?.glow||s.light]||GLOW.warm,over=g?Math.min(1,(s.eventWeather?.snow??(s.weather==='snow'?1:0))*(weights.day+weights.dawn*.6+weights.dusk*.35)+.35*(s.eventWeather?.rain??(s.weather==='rain'?1:0))):0;current={g,over,glow:s.inputSession?.staging?.glow||s.light||'warm',sky:s.inputSession?.staging?.sky||null,mix:{...mix},weights:forced?{...weights}:null};const sum=(prop)=>entries.reduce((n,[key,w])=>n+w*(g?blend(key,prop,g,prop==='local'?0:over):profiles[base(key)][prop]),0);for(const key of Object.keys(themes))uniforms['w_'+key].value=weights[key]||0;
  for(const [lamp,prop]of [['hemi','hemi'],['sun','key'],['fill','fill'],['bounce','bounce'],['ambient','ambient']])art.globalLights[lamp].intensity=sum(prop);
  for(const[prop,lamp]of [['keyColor','sun'],['sky','hemi']]){color.setRGB(0,0,0);for(const[key,w]of entries){tmp.setHex(profiles[base(key)][prop]);if(g){const show=new THREE.Color(SHOW_SKIES[key][prop]);if(over)show.lerp(new THREE.Color(OVERCAST[prop]),over);tmp.lerp(show,g);}color.add(tmp.multiplyScalar(w));}art.globalLights[lamp].color.copy(color);}
  // Show grade: ground bounce, key direction, shadow softness and the backdrop follow the sky.
  art.globalLights.hemi.groundColor.copy(ground0);art.globalLights.sun.position.copy(key0);art.globalLights.sun.shadow.radius=radius0;uniforms.skyTint.value.set(1,1,1);uniforms.hazeAmount.value=0;
  let moonSize=1,moonGlow=1,windowShare=0;
  if(g){const gc=new THREE.Color();let r=0,haze=0;const hc=new THREE.Vector3();dir.set(0,0,0);for(const[key,w]of entries){const p=SHOW_SKIES[key];gc.add(tmp.setHex(p.ground).lerp(new THREE.Color(OVERCAST.ground),over).multiplyScalar(w));dir.addScaledVector(p.dir?dirTmp.set(...p.dir).normalize():dirTmp.copy(key0).normalize(),w);r+=w*(p.shadow+(OVERCAST.shadow-p.shadow)*over);const t=BACKDROP_TINT[key];uniforms.skyTint.value.x+=(t[0]-1)*w*g;uniforms.skyTint.value.y+=(t[1]-1)*w*g;uniforms.skyTint.value.z+=(t[2]-1)*w*g;const h=HAZE[key];if(h){hc.addScaledVector(new THREE.Vector3(...h[0]),w*h[1]);haze+=w*h[1];}moonSize+=(( p.moon??1)-1)*w*g;moonGlow+=((p.moonGlow??1)-1)*w*g;windowShare+=w*(p.windowFrac??1);}
   art.globalLights.hemi.groundColor.lerp(gc,g);dir.normalize().multiplyScalar(key0.length());art.globalLights.sun.position.lerp(dir,g);art.globalLights.sun.shadow.radius=radius0+(r-radius0)*g;
   if(haze>0){uniforms.hazeColor.value.copy(hc.multiplyScalar(1/haze));uniforms.hazeAmount.value=haze*g*(1-over);}}
  const moonItem=skyItems.get('moon.paper_crescent');if(moonItem)moonItem.o.scale.copy(moonItem.scale0).multiplyScalar(moonFit.scale*Math.min(moonSize,moonFit.grow));
  const scenery=s.inputSession?.scenery,amount=scenery?.tint?stageStrength(s):0;
  uniforms.wishAmount.value=amount*.7;
  if(amount){
   uniforms.wishInk.value.setHex(inks[scenery.style]);
   art.globalLights.sun.color.lerp(tmp.setHex(paperLight[scenery.style]),amount*.57);
   art.globalLights.bounce.intensity*=1+.18*amount;
  }
  const h=house.frame(s,stage?.live.get(s.setPiece?.id)?.inFrame);
  const breath=breathAmount(s),glowGlobal=1+(glow.global-1)*g;
  for(const lamp of Object.values(art.globalLights))lamp.intensity*=h*(1-breath.dip)*(lamp===art.globalLights.sun?1:glowGlobal);
  art.globalLights.sun.color.lerp(tmp.setHex(0xb6cafa),(1-h)*.42);
  art.globalLights.hemi.color.lerp(tmp.setHex(0xb4cdf5),(1-h)*.32);
  // Shadow play only: one step further toward a cool dusk away from the theatre (its own warm light is local and
  // unaffected). Idle frames (h=1) and the other set pieces are untouched.
  const play=[s.setPiece,s.retiringPiece].find(p=>p?.kind==='shadow');
  const dusk=play?Math.max(0,Math.min(1,(1-h)/.65)):0;
  if(dusk>0){
   art.globalLights.sun.color.lerp(tmp.setHex(0x9fb6ee),dusk*.40);art.globalLights.hemi.color.lerp(tmp.setHex(0x96b0e6),dusk*.40);
   for(const lamp of ['sun','hemi','fill','bounce'])art.globalLights[lamp].intensity*=1-.18*dusk;
  }
  // VF3 light plot of the show (graded): which lamps, windows and pools carry the scene.
  const plot=g?lightPlot(s):null,plotted=(kind,x,z)=>plot?1+(plotFactor(plot,kind,x,z)-1)*g:1;
  current.plot=plot&&{global:+plot.global.toFixed(2),windows:+plot.windows.toFixed(2),lamps:+plot.lamps.toFixed(2),local:+plot.local.toFixed(2)};
  if(plot)for(const lamp of ['hemi','sun','fill','bounce','ambient'])art.globalLights[lamp].intensity*=1+(plot.global-1)*g;
  // VF6: tea in the rain: the wet evening away from the counter turns a little bluer (the counter's own lamps stay warm).
  if(g&&s.inputSession?.staging?.show==='tea'){const wet=Math.min(1,wetness(s))*g;if(wet>0){art.globalLights.sun.color.lerp(tmp.setHex(0x8fa8de),.26*wet);art.globalLights.hemi.color.lerp(tmp.setHex(0x8aa2d6),.24*wet);uniforms.skyTint.value.multiplyScalar(1-.1*wet);}}
  for(const[i,l]of art.lights.entries())l.intensity*=sum('local')*house.local()*(1-.5*breath.dip)*(i===0&&plot?1+(plot.tree-1)*g:plotted('local',l.position.x,l.position.z));if(art.lights[0])art.lights[0].intensity*=1+1.1*breath.pulse;for(const m of new Set(skyMaterials))m.emissiveIntensity*=sum('stars');for(const m of moonMaterials)m.emissiveIntensity*=moonGlow;const visible=celestialVisibility(weights),room=discSpace();visible.moon*=room;visible.sun*=room;for(const{material,moon:isMoon}of skyOpacity)material.opacity=isMoon?visible.moon:visible.stars;if(moon)moon.visible=visible.moon>.001;sun.visible=visible.sun>.001;sunMaterial.opacity=visible.sun;edge.material.opacity=visible.sun;
  // Lamp pools reach further with a brighter glow; window and lantern paper follow sky and glow.
  const lampSky=entries.reduce((n,[k,w])=>n+w*SHOW_SKIES[k].lamps,0),windowSky=entries.reduce((n,[k,w])=>n+w*SHOW_SKIES[k].windows,0),litShare=Math.min(1,glow.windows*(g?1+(windowShare-1)*g:1));
  for(const l of art.lights){l.userData.baseDistance??=l.distance;l.distance=l.userData.baseDistance*(1+(glow.reach-1)*g);}
  for(const e of glowPaper){const m=e.m,raw=e.written!==null&&m.emissiveIntensity===e.written?m.emissiveIntensity/e.factor:m.emissiveIntensity;
   const f=(1+((e.window?windowSky*(.16+.84*windowLit(e.index,litShare)):lampSky*glow.lamps)-1)*g)*(e.tree?1+.9*breath.pulse:1)*(e.tree&&plot?1+(plot.tree-1)*g:plotted(e.window?'windows':'lamps',e.x,e.z));e.factor=f||1e-6;m.emissiveIntensity=e.written=raw*e.factor;}
  // VF7: the music box's paper panels breathe with the seven sky states and the house lights.
  art.musicBox?.grade(states,{house:h,g,phases:weights});
  followSpot.frame(s);
 },snapshot:()=>Object.fromEntries(Object.keys(themes).map(k=>[k,uniforms['w_'+k].value]))};
}
