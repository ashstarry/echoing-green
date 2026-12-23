import {farSeaPose} from './far-sea.mjs';
import {createMoments} from './plates/town-moments.mjs';
import {createCrossings} from './plates/crossings.mjs';
import {createKeepsakes} from './plates/keepsakes.mjs';
import {createCastLight} from './plates/cast-light.mjs';
import {enrichPond} from './plates/pond-craft.mjs';
import {loadSavedTown,townSaveKey} from './saved-town.mjs';
import {prepareStages} from './stage-preparation.mjs';
import {loadTownNavigation} from './town-navigation.mjs';
import {listenMode,fetchSpokenDecision} from './spoken-decision.mjs';
import {showCare,hideCare} from './ui2/care-note.mjs';
import {prepareSpokenWish,scopedWish} from './wish-scenery.mjs';
import {bridgeObserverReady} from './wish-direction.mjs';
import {fallbackReply} from './set-pieces.mjs';
import {inputBusy,beginInput,activateInput,abortInput,runInput} from './input-session.mjs';
import {experienceContext} from './wish-memory.mjs';
import {liveWishFocus} from './wish-focus.mjs';
import {actionAvailability,resolveActionItems,showFollowOns} from './action-availability.mjs';
import {createWishRotation} from './wish-suggestions.mjs';
import {stageReply} from './wing-story.mjs';
import {priorAct,nextLine,connectWords} from './second-line.mjs';
import {TAPE_LINES,TAPE_PERIOD_MS,tapeAct} from './tape-lines.mjs';
import {CRAFT_NAMES} from './craft-design.mjs';
import {FOX_PHASE_LABELS} from './fox-behavior.mjs';
import {JOURNEY_PHASE_LABELS} from './train-journey.mjs';
import {NEIGHBORHOOD_LABELS,WORK_LABELS} from './neighborhood-labels.mjs';
import {INTERACTION_RECIPES} from './interaction-sequence.mjs';
import {applyResidentWardrobe} from './resident-wardrobe.mjs';
import {applyHeadScale,BIG_HEADS,measureHeadRadii} from './head-scale.mjs';
// VF6 head trial: ?heads=small / ?heads=big override the switch for side-by-side checks.
const headTrial=q=>{const v=new URLSearchParams(q).get('heads');return v==='small'?false:v==='big'?true:BIG_HEADS;};
import {createSnowCover} from './snow-cover.mjs';
import {writeText,writeReceipt,writeAttribute,t,initializeI18n,getLocale,onLocaleChange} from './i18n.mjs';
import {API_BASE} from './deployment-config.mjs';
const apiPath=path=>API_BASE?new URL(path,API_BASE).href:path;
import {createResponseMarkers} from './response-markers.mjs';
import {QUICK_WISHES,quickWishItems} from './quick-wishes.mjs';
import {stimulateTown} from './town-response.mjs';
import {LIFE_PLANS,queueIntent as queueIntentRaw,cancelIntentJobs} from './life-plans.mjs';
import {createEnvironmentView} from './environment-view.mjs';
import {createViewDirector} from './view-director.mjs';
import {requestPassengerAction as requestPassengerActionRaw} from './passengers.mjs';
import {objectCatalog,requestObjectAction} from './object-actions.mjs';
import {RESIDENT_ACTIONS,RESIDENT_CAPABILITIES,availableResidentActions,requestResidentAction} from './resident-actions.mjs';
import * as THREE from 'three';
import {createCameraFence} from './plates/camera-fence.mjs';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {createWorld,step,applyDecision,serialize,DT,event,captureIntent,captureControls,restoreControls} from './simulation.mjs';
import {DOMAINS,labels,ACTOR_DOMAINS,CHOICE_LABELS} from './catalog.mjs';
import {createSound} from './sound.mjs';
import {PROFILES,ACTIVITIES} from './community.mjs';
import {interpolateWorld} from './presentation.mjs';
import {createLifeView} from './life-view.mjs';
import {ACTION_LIBRARY,beginAction} from './actions.mjs';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {createReactionFeedback} from './reaction-feedback.mjs';
import {createArtDirection} from './art-direction.mjs';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {patchLightLoops,touchPrograms,prepareShadowPrograms,idleEach,SceneMSAAPass,createRenderCache,createTransmissionCull,createCompileGate,createGovernor} from './render-perf.mjs';
import {warmFirstFrame} from './plates/warm-first-frame.mjs';import {createPartBatches} from './part-batches.mjs';import {createPlateMode,plateModeRequested} from './plates/plate-mode.mjs';import {take as takePrefetched} from './plates/prefetch.mjs';import {createHandoverFade} from './plates/handover-fade.mjs';import {createPinSlip} from './plates/pin-slip.mjs';import {smallWish,SMALL_ZOOM,releaseCloseUp} from './small-wish.mjs';import {BREATH_WAVE} from './plates/plate-sky.mjs';import {createPlateConsole} from './plates/plate-console.mjs';import {createPlateEgg} from './plates/plate-egg.mjs';import {swapHDActors} from './plates/hd-actors.mjs';
// PL1: the plate renderer is the default; ?render=classic keeps the earlier all-live renderer.
const plateMode=plateModeRequested(location.search);import {replaceGlassTransmission} from './glass-lookalike.mjs';
// PERF1 switches: ?perfoff=msaa,lights,... turns single optimisations off for A/B checks (default: all on).
const perfOff=new Set((new URLSearchParams(location.search).get('perfoff')||'').split(',').filter(Boolean));
if(!perfOff.has('lights'))patchLightLoops();
initializeI18n();
let viewDirector=null,plateFence=null;
function queueIntent(s,items,options={},catalog={}){items=resolveActionItems(items,catalog);if(options.continueInput){if(s.inputSession?.phase!=='listening')throw Error('这一句已经结束，请再试一次。');let deferred=[];if(options.plan?.staging?.show){const part=showFollowOns(s,items,options.plan);items=part.items;deferred=part.deferred;if(!items.length){activateInput(s,[],null,options);return{accepted:true,receipt:{id:options.id||null,count:0}};}}for(const item of items){if(deferred.includes(item))continue;const a=actionAvailability(s,item);if(!a.available)throw Error(a.reason);}const result=queueIntentRaw(s,items,options,catalog);if(result.accepted)activateInput(s,items,result.receipt.id,options);else abortInput(s,result.reason);return result;}return runInput(s,items,()=>queueIntentRaw(s,items,options,catalog),{...options,source:options.source||'menu'});}
function manualResidentAction(id,action){return queueIntent(state,[{kind:'resident',target:id,action}],{source:'menu'},movableCatalog);}
function manualObjectAction(id,action){return queueIntent(state,[{kind:'object',target:id,action}],{source:'menu'},movableCatalog);}
function manualPassengerAction(id,action){return manualResidentAction(id,action);}

let renderQuality='smooth';try{if(localStorage.getItem('borrowed-wind-cp24-render-quality')==='fine')renderQuality='fine';}catch{}
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(plateMode?Math.min(devicePixelRatio,2):Math.min(devicePixelRatio,renderQuality==='fine'?1.25:1));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.10;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;document.querySelector('#world').append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#27242d');
const loader=new GLTFLoader();const draco=new DRACOLoader();draco.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');loader.setDRACOLoader(draco);

 const registry=await fetch('./assets/runtime-registry.json').then(r=>r.json());
const movableCatalog=objectCatalog(registry);
 const nav=await loadTownNavigation(name=>fetch('./assets/'+name+'.json').then(r=>r.json()),registry);
 const activities=nav.activities;
// PL3: the page's rest view (plate mode): the film's last frame (its width and centre), the whole front band of the box
// (tape and tags) at the bottom, never narrower than the well, as much lid sky above the town as the height allows
const restSpec=plateMode?await Promise.all([fetch(new URL('../film/film.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null),fetch(new URL('../plates/box-parts.json',import.meta.url)).then(r=>r.json()).catch(()=>null)]):null;
function restFrame(W,H){
 const film=restSpec?.[0]?.last_frame_camera,P=restSpec?.[1]?.parts||{},aspect=W/Math.max(1,H);
 const wFilm=film?.width_units||29.34,uc=film?.centre_plate_uv?.[0]||0,well=P.well||{u:[-14.6,14.9],v:[-6.8,9.24]};
 let w=Math.max(wFilm*Math.max(1,Math.sqrt(aspect/1.6)),well.u[1]-well.u[0]+.4);
 const vb=Math.min(P.tape_strip?.v[0]??-8.17,P.tags_rail?.v[0]??-7.75)-.35;let h=w/aspect;
 const needTop=well.v[1]+.3;if(vb+h<needTop){h=needTop-vb;w=h*aspect;}
 const f={left:uc-w/2,right:uc+w/2,bottom:vb,top:vb+h,width:w};
 return plateFence?plateFence.fit(f):f;
}
if(plateMode)globalThis.koyoiRestFrame=()=>restFrame(innerWidth,innerHeight);
const SAVE=townSaveKey;let state=loadSavedTown(nav,window);
// PL2: on the plate renderer the idle town is the NIGHT picture (lamps on, the warm pool at the tree). A town that
// still stands at the old idle dusk wakes at night; dusk, day and dawn stay reachable exactly as before.
if(plateMode&&state.day_phase==='dusk'&&(state.dayWeights?.dusk??1)>.99){state.day_phase='night';state.dayWeights={dawn:0,day:0,dusk:0,night:1};}
const stageData=fetch('./assets/stage-sites.json').then(r=>r.ok?r.json():null).catch(()=>null);
const modelBytes=await (plateMode&&takePrefetched('./assets/town.glb')||fetch('./assets/town.glb').then(r=>r.arrayBuffer()));
const modelHash=globalThis.crypto?.subtle?.digest('SHA-256',modelBytes).then(d=>Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('')).catch(()=>null);
const gltf=await loader.parseAsync(modelBytes,'./assets/');scene.add(gltf.scene);const camera=gltf.cameras[0];camera.updateMatrixWorld(true);const sourceCamera={position:camera.position.clone(),quaternion:camera.quaternion.clone(),left:camera.left,right:camera.right,top:camera.top,bottom:camera.bottom};
const controls=new OrbitControls(camera,renderer.domElement);
// PL1: OrbitControls' constructor calls update() with its default target (the world origin) and turns the camera to look
// at the origin (44.86 degrees instead of the GLB camera's 43.000). The plates are baked with the GLB's 43 degrees:
// in plate mode the camera keeps the GLB orientation (?render=classic keeps the old behaviour).
// The old view looked at the world origin from the GLB camera's position; to keep the page's framing, the camera keeps
// looking at the origin from the same distance, now along the 43-degree direction.
let classicLook=null;if(plateMode){classicLook=camera.position.clone().negate().normalize();camera.quaternion.copy(sourceCamera.quaternion);const dist=camera.position.length();camera.position.copy(new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).multiplyScalar(-dist));sourceCamera.position.copy(camera.position);camera.updateMatrixWorld(true);}
controls.enableRotate=false;controls.enableDamping=true;controls.dampingFactor=.12;controls.minZoom=plateMode?1:.9;controls.maxZoom=innerWidth<650?8:4;controls.screenSpacePanning=true;controls.mouseButtons.LEFT=THREE.MOUSE.PAN;controls.touches.ONE=THREE.TOUCH.PAN;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;const look=camera.getWorldDirection(new THREE.Vector3());controls.target.copy(camera.position).addScaledVector(look,camera.position.y/Math.max(.1,-look.y));const sourceTarget=controls.target.clone();controls.update();
const entities=new Map(),parts=new Map();gltf.scene.traverse(o=>{if(o.userData.entity_id)entities.set(o.userData.entity_id,o);if(o.userData.part_id)parts.set(`${o.userData.owner_entity}/${o.userData.part_id}`,o);if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
// PL1: higher-detail geometry for the live things (plate mode only; ?hd=0 keeps the GLB's own)
let hdReport=null;if(plateMode&&new URLSearchParams(location.search).get('hd')!=='0'){const props=await fetch(new URL('../plates/manifest.json',import.meta.url)).then(r=>r.json()).then(m=>new Set(m.classes.P));hdReport=await swapHDActors({loader,asset:gltf.scene,live:id=>!props.has(id)});}
if(hdReport)enrichPond(entities,parts);
// PL5 item 4: with HD figures that carry their own variety (actors-hd.json "variety": true) the runtime wardrobe (hats,
// hair, scarves, bags, recolouring) is not drawn over them; WARDROBE ids stay available to the rest of the page
const wardrobe=plateMode&&hdReport?.variety?{skipped:'actors-hd variety'}:applyResidentWardrobe({entities,parts});const bigHeads=applyHeadScale({entities,parts,on:headTrial(location.search)});
 measureHeadRadii({entities,parts},nav,headTrial(location.search));
const art=createArtDirection({scene,asset:gltf.scene,renderer,rail:activities.rail,registry,camera});const localLights=art.lights;
const composer=new EffectComposer(renderer);if(perfOff.has('msaa')){composer.renderTarget1.samples=4;composer.renderTarget2.samples=4;composer.addPass(new RenderPass(scene,camera));}else composer.addPass(new SceneMSAAPass(scene,camera,4));const ao=new GTAOPass(scene,camera,innerWidth,innerHeight);ao.blendIntensity=art.preset.ao;ao.updateGtaoMaterial({radius:.40,distanceExponent:1.6,thickness:.18});ao.updatePdMaterial({radius:7});// GTAO writes an opaque override normal/depth buffer even for translucent
// meshes. Keep vapor in the color pass only.
camera.layers.enable(1);
const drawAO=ao.render.bind(ao);
ao.render=(...args)=>{const mask=camera.layers.mask;camera.layers.disable(1);try{return drawAO(...args);}finally{camera.layers.mask=mask;}};
composer.addPass(ao);const renderCache=createRenderCache({renderer,scene,camera,sun:art.globalLights.sun,ao,enabled:{shadow:!perfOff.has('shadowcache')&&!perfOff.has('msaa'),normal:!perfOff.has('normalcache')}});if(composer.passes[0] instanceof SceneMSAAPass){composer.passes[0].before=renderCache.beforeScene;composer.passes[0].after=renderCache.afterScene;}
// One matrix update and one change scan per frame; the passes then reuse the matrices.
const transmissionCull=createTransmissionCull({renderer,scene,camera,enabled:{transmission:!perfOff.has('transmission')}});
// PERF1: compile with the scene's off-screen target bound. three.js picks tone mapping and output colour space by the
// current target, so programs warmed against the screen were not the ones the scene pass (which renders to a
// target) uses, and every show's first frame compiled them again.
{const raw=renderer.compileAsync.bind(renderer);renderer.compileAsync=(object,cam,target=null)=>{if(perfOff.has('warmtarget'))return raw(object,cam,target);const prev=renderer.getRenderTarget();renderer.setRenderTarget(composer.passes[0].target||composer.readBuffer);try{return raw(object,cam,target);}finally{renderer.setRenderTarget(prev);}};}
const compileGate=createCompileGate({renderer,scene,camera,enabled:{gate:!perfOff.has('gate'),touch:!perfOff.has('touch')}});
// PERF2: resident/mover parts are drawn by a few BatchedMesh calls (src/part-batches.mjs); the original part meshes
// step out of the camera's layer test only between begin() and end(), so picking and everything else still see them.
let partBatches=null,glassReport=[],seenPrograms=0;
function renderTown(force=false){if(plates){let shown=state;try{shown=presented;}catch{}plates.sync(shown);handoverFade?.frame();scene.updateMatrixWorld();partBatches?.sync();plates.render({partBatches});if(renderer.info.programs.length!==seenPrograms&&!perfOff.has('touch')){seenPrograms=renderer.info.programs.length;setTimeout(()=>touchPrograms(renderer),0);}return;}scene.updateMatrixWorld();partBatches?.sync();partBatches?.begin();try{renderCache.scan();transmissionCull.prepare(force);const unhide=compileGate.beforeRender(renderCache.objects(),force);const auto=scene.matrixWorldAutoUpdate;scene.matrixWorldAutoUpdate=false;try{composer.render();}finally{scene.matrixWorldAutoUpdate=auto;unhide?.();}}finally{partBatches?.end();}
 // programs linked since the last frame (by any compileAsync) are read back outside the frame, not on first use
 if(renderer.info.programs.length!==seenPrograms&&!perfOff.has('touch')){seenPrograms=renderer.info.programs.length;setTimeout(()=>touchPrograms(renderer),0);}}
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),art.preset.bloom,.40,art.preset.threshold);composer.addPass(bloom);composer.addPass(new OutputPass());
function resize(){controls.maxZoom=innerWidth<650?8:4;camera.zoom=Math.min(camera.zoom,controls.maxZoom);renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);const aspect=innerWidth/innerHeight;const stageAspect=innerWidth/Math.max(1,innerHeight-(window.koyoiUI?.ledgeHeight?.()||0));if(plateMode){const f=restFrame(innerWidth,innerHeight);camera.left=f.left;camera.right=f.right;camera.top=f.top;camera.bottom=f.bottom;camera.updateProjectionMatrix();plateFence?.contain();if(viewDirector?.state().follow)viewDirector.focus(viewDirector.state().follow);return;}const frame=window.koyoiUI?.frame?.();const width=frame?innerWidth/frame.s:29.4*Math.max(1,stageAspect/1.80);camera.left=-width/2;camera.right=width/2;camera.top=frame?frame.y0/frame.s:width/stageAspect*.55;camera.bottom=camera.top-width/aspect;camera.updateProjectionMatrix();if(viewDirector?.state().follow)viewDirector.focus(viewDirector.state().follow);}
resize();addEventListener('resize',resize);
// PERF1: "Smooth" adds the adaptive-resolution governor (internal scale 1 down to 0.6 of the preset's pixel ratio);
// "Fine" keeps a fixed full scale. ?govscale=0.6 pins a scale (for comparison pictures).
// PL5: plate mode is cheap: the full device ratio (at most 2, a Retina screen) by default; the governor steps down only
// on a sustained drop below about 45 FPS (two seconds running) and back up when it recovers
const baseRatio=()=>plateMode?Math.min(devicePixelRatio,2):Math.min(devicePixelRatio,renderQuality==='fine'?1.25:1);
function applyRenderScale(scale){const ratio=baseRatio()*scale;if(Math.abs(renderer.getPixelRatio()-ratio)<1e-6)return;renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);resize();}
const governor=createGovernor({apply:applyRenderScale,...(plateMode?{low:22.2,high:19,patience:2}:{})});
{const pin=+new URLSearchParams(location.search).get('govscale');if(pin>=.6&&pin<=1)governor.force(pin);else governor.enable(renderQuality!=='fine');}
function setRenderQuality(value){renderQuality=value;governor.enable(value!=='fine');const ratio=baseRatio()*(value==='fine'?1:governor.state().scale);renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);resize();for(const b of document.querySelectorAll('[data-quality]'))b.setAttribute('aria-pressed',String(b.dataset.quality===value));try{localStorage.setItem('borrowed-wind-cp24-render-quality',value);}catch{}}
for(const b of document.querySelectorAll('[data-quality]')){b.setAttribute('aria-pressed',String(b.dataset.quality===renderQuality));b.onclick=()=>setRenderQuality(b.dataset.quality);}
const weatherSupport=await fetch('./assets/weather-support.json').then(r=>r.json());
const life=createLifeView({scene,entities,parts,registry,lights:localLights,weatherSupport,renderer,camera,controls,activities,nav});
const idleFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
// PL1: the measured stage sites (stage-sites.json) were taken with the camera side of the page's old 44.86-degree view
// (OrbitControls' look at the origin, same azimuth); keep that horizontal side so the cache still applies.
if(plateMode)nav.stageCameraSide=[-classicLook.x,classicLook.z];
const environment=createEnvironmentView({scene,art,entities,camera,stage:life.stage});
{const frameEnv=environment.frame;environment.frame=s=>{const r=frameEnv.call(environment,s);const sky=window.koyoiUI?.skyName?.(s,environment.grade());if(sky&&document.documentElement.dataset.sky!==sky)document.documentElement.dataset.sky=sky;return r;};}
const snowCover=createSnowCover({scene,asset:gltf.scene,renderer});
const responseMarkers=createResponseMarkers({scene,entities,parts,registry,nav});

// PL1: the plates (after every module has built its runtime geometry and the snow cover has taken its top depth)
const plates=plateMode?await createPlateMode({renderer,scene,camera,asset:gltf.scene,entities,registry,art,environment}):null;if(plates)plates.setSnowDepth(snowCover.depthTexture);
const moments=plates?createMoments(scene):null;
// CP68: what the little side stage holds comes out and crosses the town (crossings.mjs)
const crossings=plates?createCrossings(scene,{camera,entities,parts}):null;
// ...and leaves one small paper ornament on the lantern tree (keepsakes.mjs)
const keepsakes=plates?createKeepsakes(scene,{camera}):null;
const guide=plates?createCastLight({entities,uniforms:plates.pipeline.uniforms}):null;
// PL5 item 4: runtime dressing and the sky things come out after the film's hand-over (handover-fade.mjs)
const handoverFade=plates&&new URLSearchParams(location.search).get('hofade')!=='0'?createHandoverFade({scene,asset:gltf.scene,entities,lid:plates.lid}):null;
life.frame(state,0);environment.frame(state);responseMarkers.frame(state);
await prepareStages(nav,life.stage,renderer,idleFrame,await stageData,await modelHash);
// PL5: every network load the first live frame needs is done: the film may leave its gate (it runs 8 s more, the
// remaining compile takes about 3 s)
window.koyoiFilm?.setLoaded?.();
// Include the two response-marker lights and snow material variants in the
// program keys before either entry point can open the market.
// PERF2: batch the many-part movers (armed once their batched programs have linked in the background) and replace the
// glass's transmission pass before the programs are compiled. ?perfoff=batch / glass / touch / warmshadow turn the
// PERF2 changes off one by one for A/B checks; perf2Load records the load-time steps.
const perf2Load={t0:performance.now()};
partBatches=createPartBatches({scene,entities,camera,match:id=>id.startsWith('plant.water_lily_')||/^(resident|animal|tram|bicycle|bird|fish)\./.test(id),enabled:!perfOff.has('batch'),deferred:true});
perf2Load.batches=performance.now()-perf2Load.t0;glassReport=replaceGlassTransmission(scene,{enabled:!perfOff.has('glass')});
// with the glass replaced nothing is transmissive any more: the transmission-copy culling has nothing to do each frame
{let tx=false;scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m?.transmission>0)tx=true;});if(!tx)transmissionCull.enabled.transmission=false;}
perf2Load.c0=performance.now();
// the batched variants of the part materials also link in the background; the parts draw themselves until they are
// ready (they are taken out of the scene for the awaited compile and compiled on their own, not awaited)
for(const b of partBatches.batches)scene.remove(b);
if(plates)await plates.prepareCompile();
await renderer.compileAsync(scene,camera);perf2Load.compile=performance.now()-perf2Load.c0;
for(const b of partBatches.batches)scene.add(b);
// shadow depth programs link in parallel in the background, started after the awaited compile (not awaited: loading
// is not held up); once ready they are read back outside any frame, so no show later links or reads one back inside
// a frame
if(!perfOff.has('warmshadow'))prepareShadowPrograms({renderer,scene,camera}).then(n=>{perf2Load.shadowVariants=n;perf2Load.shadowReadyMs=performance.now()-perf2Load.c0;if(!perfOff.has('touch'))setTimeout(()=>touchPrograms(renderer),0);});
idleEach(partBatches.batches,b=>renderer.compileAsync(b,camera,scene)).then(()=>{partBatches.arm();renderCache.invalidate();perf2Load.batchesArmedMs=performance.now()-perf2Load.c0;if(!perfOff.has('touch'))setTimeout(()=>touchPrograms(renderer),0);},()=>{});perf2Load.programs=renderer.info.programs.length;
if(!perfOff.has('touch'))setTimeout(()=>touchPrograms(renderer),0);// programs linked by the awaited compile, read back outside the frame
if(plates)plateFence=createCameraFence(camera,controls,plates.sets.BG.rectHi);
viewDirector=createViewDirector({camera,controls,entities,sourceCamera,sourceTarget});
// VF5b: the far sea glides the whole view east (same angle, same zoom, the page framing's frustum untouched). The
// glide is the view director's stage offset, so "back to the whole town" and the focus button treat the glided view as
// home while the sea is out; a shadow-play camera move keeps its return point in step.
// PL3: the console on the box's own parts, and the egg in place (plate mode)
if(plates){const egg=createPlateEgg({plates,camera,controls,isBusy:()=>pending||inputBusy(state)});window.koyoiEgg=egg;
 // lead: the crew under the town is fetched in a quiet moment (about 1.2 MB of flip-book frames), so it is there when the stage first lifts
 setTimeout(()=>{const go=()=>plates.pitCast?.prefetch();globalThis.requestIdleCallback?requestIdleCallback(go,{timeout:4000}):go();},9000);
 const con=createPlateConsole({camera,parts:restSpec?.[1]?.parts,onGlass:()=>window.koyoiBox?.travel?.(egg.open()?0:1),isBusy:()=>pending||inputBusy(state),pipeline:plates.pipeline,lift:()=>plates.lift()});window.koyoiConsole=con;
 window.koyoiPlateBox={setCylinder:on=>con.setCylinder(on),pitActors:egg.pitActors,egg,console:con,pin:createPinSlip({isAuto:()=>viewDirector?.state?.().auto})};
 plates.setOverlayRoots(()=>[life.farSea.rig?.()?.root].filter(Boolean));}
// The drawer can play beside a main event. Leave room for the
// firework site, plaza and left homes without changing the rest framing.
let duetZoom=1;
function frameDuet(s){
 const p=s.inputSession?.accent;
 if(!p&&duetZoom===1)return;
 const pan=p&&s.time>=p.start&&s.time<p.end?farSeaPose(p,s.time).pan:0;
 const w=camera.right-camera.left,h=camera.top-camera.bottom;
 const ratio=Math.min(1,Math.max(w/38.2,h/29));
 const z=1/(1+pan*(1/ratio-1));
 if(Math.abs(z-duetZoom)<1e-7)return;
 controls.minZoom=z;
 if(camera.zoom<1||Math.abs(camera.zoom-duetZoom)<.0001){
  camera.zoom=z;camera.updateProjectionMatrix();
 }
 duetZoom=z;
}
life.farSea.onGlide(v=>{const before=viewDirector.stage();viewDirector.setStage(v);life.stage.shiftCamera?.(v.clone().sub(before));});
resize();
const healthReady=window.BORROWED_WIND_STATIC&&!API_BASE?Promise.resolve({semantic:false}):fetch(apiPath('/api/health'),{signal:AbortSignal.timeout(8000)}).then(r=>r.json()).catch(()=>({semantic:false}));let health={semantic:false};
document.querySelector('#loading').style.display='none';writeText(document.querySelector('#mode'),'本地生活 · 可点选小镇手记中的动作');healthReady.then(h=>{health=h;if(h.semantic&&!(window.BORROWED_WIND_STATIC&&!API_BASE))writeText(document.querySelector('#mode'),'心愿已连接 · 小镇在本地生活');});
if(window.BORROWED_WIND_STATIC&&!API_BASE){
 document.querySelector('#poemForm').hidden=true;
 const note=document.createElement('p');note.className='scope-note';note.id='publicPreviewNote';
 writeText(note,'探索借风町：试试下方的天气，或点开小镇手记。自由文本心愿将在安全接口连接后开放。');
 document.querySelector('#poemForm').after(note);
 writeText(document.querySelector('#mode'),'公开预览 · 自由文本心愿暂未开放');
}
const feedback=createReactionFeedback({entities,camera,mode:document.querySelector('#mode')});
const picker=document.querySelector('#actorPicker');for(const [id,{label}]of Object.entries(PROFILES)){const option=document.createElement('option');option.value=id;writeText(option,label);picker.append(option);}picker.onchange=()=>showChoices(picker.value||undefined);
const pauseButton=document.querySelector('#pause');writeText(pauseButton,state.paused?'继续':'暂停');pauseButton.onclick=()=>{state.paused=!state.paused;previous=structuredClone(state);acc=0;writeText(pauseButton,state.paused?'继续':'暂停');save();};
document.querySelector('#inspect').onclick=()=>{document.querySelector('#panel').hidden=!document.querySelector('#panel').hidden;showChoices();};document.querySelector('#closePanel').onclick=()=>document.querySelector('#panel').hidden=true;
document.querySelector('#resetView').onclick=()=>viewDirector.overview();
const zoomButton=document.createElement('button');zoomButton.id='nearView';writeText(zoomButton,'近看小镇');document.querySelector('#resetView').before(zoomButton);zoomButton.onclick=()=>focusOn(selectedEntity||'resident.musician');
const trialButton=document.createElement('button');trialButton.id='tryActions';writeText(trialButton,'试试活动');document.querySelector('#inspect').before(trialButton);trialButton.onclick=()=>{document.querySelector('#panel').hidden=false;selectedEntity=null;writeText(document.querySelector('#selection'),'选一个活动，直接看人物怎样行动。');const box=document.querySelector('#actions');box.replaceChildren();const heading=document.createElement('p');heading.className='choice-title';writeText(heading,'看看新的生活片段');box.append(heading);const everyday=document.createElement('p');everyday.className='choice-title';writeText(everyday,'从现有的小物，长出新的日常');box.append(everyday);for(const [domain,actions]of [['craft',['company','tea','snack','umbrella','leaves','remember','recall','putaway','laundry','bring_in','rest']],['journey',['depart','welcome','deliver','rest']],['cloud',['wander','garden','rest']]])for(const action of actions){if(!actionAvailability(state,{kind:'macro',target:domain,action}).available)continue;const b=document.createElement('button');writeText(b,CHOICE_LABELS[domain][action]);b.dataset.craftAction=domain+':'+action;b.onclick=()=>{command({[domain]:action});document.querySelector('#panel').hidden=true;showFocusSuggestion(domain==='journey'?'tram.tram_car_front':domain==='cloud'?'weather.cp02_paper_cloud':action==='laundry'||action==='bring_in'?'resident.postman':['umbrella','company'].includes(action)?'resident.child_runner':'component.restaurant_steamer');};box.append(b);}const shortcuts=[['reader_tea','读者喝杯茶',()=>manualResidentAction('resident.quiet_reader','sip_tea')],['close_book','把书合上',()=>manualResidentAction('resident.quiet_reader','close_book')],['upstairs','走上观景露台',()=>manualResidentAction('resident.returning_resident','go_terrace')],['downstairs','走回街边',()=>manualResidentAction('resident.returning_resident','go_street')],['feed_fish','喂喂池塘的鱼',()=>manualResidentAction('resident.water_visitor','feed_pond')],['balcony','沿阳台走两步',()=>manualResidentAction('resident.porch_resident','go_window')],['hover_bird','让一只纸鸟悬停',()=>manualObjectAction('bird.paper_bird_0','hover',movableCatalog,applyDecision)],['windmill_rest','风车歇一会儿',()=>manualObjectAction('windmill.hill_windwheel','stop',movableCatalog,applyDecision)]];for(const[id,label,run]of shortcuts){const b=document.createElement('button');b.dataset.shortcut=id;writeText(b,label);b.onclick=()=>{try{lastUndo=captureControls(state);run();undo.disabled=false;event(state,'你安排了：'+label+'。');document.querySelector('#panel').hidden=true;feedback.dismiss();writeText(document.querySelector('#mode'),'已安排 · '+label);save();updateEvents();}catch(e){toast(e.message);}};box.append(b);}for(const[action,plan]of Object.entries(LIFE_PLANS)){const b=document.createElement('button');b.dataset.lifePlan=action;writeText(b,plan.label);b.onclick=()=>{try{queueLocalGoal(plan.actors[0],action);document.querySelector('#panel').hidden=true;feedback.announce('安排一段小镇生活',plan.label);}catch(e){toast(e.message);}};box.append(b);}for(const[value,title]of [['dawn','清晨的第一缕光'],['day','纸雕小镇的白天'],['dusk','回到温暖黄昏'],['night','灯火里的夜晚']]){const b=document.createElement('button');b.dataset.dayPhase=value;writeText(b,title);b.onclick=()=>{command({day_phase:value});document.querySelector('#panel').hidden=true;};box.append(b);}const originalHeading=document.createElement('p');originalHeading.className='choice-title';writeText(originalHeading,'街巷与天气');box.append(originalHeading);for(const trial of ACTION_LIBRARY){const b=document.createElement('button');b.dataset.trial=trial.id;writeText(b,trial.label);writeAttribute(b,'title',trial.description);b.onclick=()=>{const before=structuredClone(state),prior=captureControls(state);try{cancelIntentJobs(state,trial.entities);runInput(state,[...Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action})),...trial.entities.filter(id=>PROFILES[id]).map(target=>({kind:'resident',target,action:'trial'}))],()=>beginAction(state,trial.id,applyDecision),trial.input);lastUndo=prior;undo.disabled=false;document.querySelector('#panel').hidden=true;const reaction=feedback.accept(before,state,trial.decisions,{trial,source:'trial'});event(state,'你带来的变化：'+reaction.summary+'。');save();updateEvents();}catch(e){feedback.denied(e.message);}};box.append(b);}};
const input=document.querySelector('#poem'),send=document.querySelector('#send');let pending=false,lastUndo=null,lastDecision=null;const undo=document.querySelector('#undo');undo.onclick=()=>{if(!lastUndo)return;restoreControls(state,lastUndo);lastUndo=null;undo.disabled=true;save();updateEvents();feedback.undone();};
const wishRotation=createWishRotation(performance.now(),{
 state:()=>state,...(plateMode?{entries:TAPE_LINES,period:TAPE_PERIOD_MS,alternate:(state.wishMemory?.drawer?.turn||0)%2+1}:{})
});
const rerollWish=document.querySelector('#rerollWish');
const tapePlay=document.querySelector('.pc-play'),playLabel=tapePlay?.querySelector('span');
let rerollAnimation=null,lastInvitation=null;
function offerNextLine(){
 const q=state.inputSession;
 if(!plateMode||!q||q.id===lastInvitation||inputBusy(state)||input.value||q.phase==='listening')return;
 lastInvitation=q.id;
 wishRotation.finished(tapeAct(q),nextLine(priorAct(state)),performance.now());
}
// Identical DOM writes still invalidate style and awaken observers on the console.
function updateFlag(element,field,next){
 if(element[field]!==next)element[field]=next;
}
function paintWishHint(){
 const hasDraft=!!input.value.trim(),busy=pending||inputBusy(state);
 updateFlag(rerollWish,'hidden',hasDraft||busy);
 updateFlag(rerollWish,'disabled',busy);
 input.parentElement.classList.toggle('has-draft',hasDraft);
 offerNextLine();
 const lang=getLocale(),hint=wishRotation.current(),placeholder=hint[lang];
 if(tapePlay&&plateMode){
  updateFlag(tapePlay,'disabled',busy||state.paused);
  const title=lang==='zh'?'写下你的话，或按回车试试这一句':'Type your own words, or press Enter to try this line';
  if(input.title!==title)input.title=title;
  const own=hasDraft&&input.dataset.heldLine!==input.value;
  const label=lang==='zh'?(own?'送出':'试试'):(own?'Send':'Try');
  if(playLabel.textContent!==label)playLabel.textContent=label;
  const action=lang==='zh'?(own?'把这句话送给小镇':'试试纸带上的这一句'):(own?'Send your words':'Try the words on the tape');
  if(tapePlay.title!==action){tapePlay.title=action;tapePlay.setAttribute('aria-label',action);}
 }
 if(input.placeholder!==placeholder)input.placeholder=placeholder;
 if(input.hasAttribute('data-copy-placeholder'))delete input.dataset.copyPlaceholder;
 updateFlag(send,'disabled',busy||state.paused);
 updateFlag(input,'disabled',busy||state.paused);
 const label=busy?'正在回应…':hasDraft?'寄给小镇':'试试这句';
 if(!pending&&send.dataset.copy!==label)writeText(send,label);
}
rerollWish.addEventListener('pointerdown',()=>wishRotation.interact(performance.now()));rerollWish.addEventListener('click',()=>{if(pending||inputBusy(state)||input.value.trim())return;wishRotation.reroll(performance.now());paintWishHint();rerollAnimation?.cancel();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)rerollAnimation=rerollWish.querySelector('svg').animate([{transform:'rotate(0deg)'},{transform:'rotate(180deg)'}],{duration:260,easing:'ease-out'});});
input.addEventListener('input',()=>{wishRotation.interact(performance.now());paintWishHint();});if(!plateMode)input.addEventListener('focus',()=>wishRotation.interact(performance.now()));send.addEventListener('pointerdown',()=>wishRotation.interact(performance.now()));onLocaleChange(paintWishHint);paintWishHint();
// A tap can straddle a line change. Stop on the ink that was visible
// on contact, even when the next line has already been queued.
tapePlay?.addEventListener('pointerdown',e=>{
 if(!plateMode||!e.isPrimary||e.button!==0||tapePlay.disabled)return;
 wishRotation.hold(performance.now(),getLocale(),window.koyoiUI?.visibleLine?.());
 paintWishHint();
});
// Focus gives one full reading interval. Only an actual draft (including
// Tab), composition, an active press or a short plaque preview can hold
// the empty roll. A resting cursor should never stop the clock.
function rotateTape(){
 const now=performance.now(),root=document.documentElement;
 const hold=plateMode&&(!root.classList.contains('pc-tape-ready')||root.classList.contains('pc-band-off')||
  root.classList.contains('k2-film-on')||!document.querySelector('#k2-drawer')?.hidden||
  document.querySelector('.k2-horn.is-listening,.k2-tape.is-in,.k2-tape.is-arriving')||
  input.dataset.previewTag||tapePlay?.matches(':active')||rerollWish.matches(':active')||input.matches(':active'));
 const pendingWish=pending||inputBusy(state)||state.paused;
 if(pendingWish||document.hidden||input.value||input.dataset.composing){
  wishRotation.interact(now);return;
 }
 // The tram can pull away even when someone is reading the tape.
 if(wishRotation.refresh(now)){paintWishHint();return;}
 if(hold){
  wishRotation.interact(now);return;
 }
 if(wishRotation.tick(now,{focused:!plateMode&&document.activeElement===input}))paintWishHint();
}
if(plateMode){
 for(const control of [input,tapePlay,rerollWish]){
  if(control===input)control.addEventListener('pointerdown',()=>wishRotation.interact(performance.now()));
  control?.addEventListener('focus',()=>wishRotation.interact(performance.now()));
 }
}
document.addEventListener('visibilitychange',()=>wishRotation.interact(performance.now()));
setInterval(rotateTape,plateMode?150:500);
function performSuggestedWish(wish){const before=captureControls(state);if(wish.items.some(x=>x.target==='craft'||x.target==='journey'&&x.action==='deliver'))pendingCraftFocus={afterId:state.craftWorld?.eventId,action:wish.items.find(x=>x.target==='craft'||x.target==='journey').action};const result=queueIntent(state,wish.items,{source:'suggestion',sourceText:wish.text},movableCatalog);if(!result.accepted)throw Error('活动暂未安排，请再试一次');lastUndo=before;undo.disabled=false;wishRotation.interact(performance.now());feedback.announce('小镇开始回应',wish.text);suggestionReceipt=HINT_REPLIES[wish.id]&&state.inputSession?.id?{id:state.inputSession.id,text:HINT_REPLIES[wish.id]}:null;event(state,wish.text);showFocusSuggestion(wish.focus||null);save();updateEvents();}
document.querySelector('#poemForm').onsubmit=async e=>{
 e.preventDefault();if(pending||inputBusy(state)||state.paused)return;
 const previousAct=priorAct(state);
 const held=plateMode&&input.value&&input.value===input.dataset.heldLine?input.value:null;
 const submitted=wishRotation.capture(held?'':input.value,getLocale(),held||(plateMode?window.koyoiUI?.visibleLine?.():null));
 wishRotation.interact(performance.now());if(submitted.source==='suggestion'){try{performSuggestedWish(submitted);}catch(error){feedback.failed(error.message);}return;}beginInput(state,[],{source:'words',listening:true});
 state.inputSession.tapePitch=Array.from(submitted.text).reduce((n,c)=>(n*31+c.codePointAt(0))%5,0);
 sound.sync(state);sound.update(state);pending=true;hideCare();paintWishHint();send.disabled=true;writeText(send,'在听…');feedback.pending();const revision=state.revision,utterance=submitted.text;
 try{
  const listen=listenMode(location.search,localStorage.getItem('koyoi.listen'));
  const current={history:state.wishMemory.listenHistory,air:state.inputSession?.afterglow?.staging?.air,running_show:state.inputSession?.afterglow?.staging?.show||state.sceneEvent?.kind,completed_trips:state.passengers['resident.station_traveler'].completedTrips,scene_direction:1,shore_companion:bridgeObserverReady(state,'resident.water_companion'),shore_ready:bridgeObserverReady(state,'resident.water_visitor'),experience_context:experienceContext(state,nav),individual_overrides:{light:Object.values(state.objectControls).some(c=>['light','star','celestial'].includes(c.kind)),breeze:Object.values(state.objectControls).some(c=>['windmill','plant','tree','hanging_ornament'].includes(c.kind))},memory_count:state.craftWorld?.tokens.length||0,paper_count:state.paperWorld?.notes.filter(n=>n.location==='anchor').length||0,music:state.music,street:state.street,weather:state.weather,day_phase:state.day_phase,light:state.light,breeze:state.breeze,occasion:state.occasion,reader_book:state.residentActions['resident.quiet_reader'].bookTarget>.5?'open':'closed',festival_auto:state.festivalAuto,festival:state.worldEvent.kind==='festival'?'fireworks':'quiet',train:state.trainPolicy,selected_entity:selectedObject||selectedEntity||null,train_at_station:state.train.mode==='dwell',traveler_available:!state.eventGuests?.['resident.station_traveler']?.active&&(!state.craftWorld?.delivery||['cancelled','delivered'].includes(state.craftWorld.delivery.phase)),passenger_phase:state.passengers['resident.station_traveler']?.phase==='waiting'?'waiting':'riding'};
  const scoped=scopedWish(utterance);
  const session=state.inputSession;
  const result=await fetchSpokenDecision(apiPath('/api/decision'),scoped.words,utterance,current,{listen,offline:listen==='old'?!(await healthReady).semantic&&!API_BASE:window.BORROWED_WIND_STATIC&&!API_BASE,
   onLate:responseId=>{
    session.lateModelAnswer={ignored:true,responseId:responseId??null};
    event(state,'Late model reply ignored for '+session.id+'; the local reply already played.');
    save();
   }});
  result.plan=connectWords(result.plan,utterance,previousAct,current);
  const spoken=result.plan.staging?{plan:result.plan}:prepareSpokenWish(result.plan,state,utterance,current.selected_entity,scoped.keep);result.plan=stageReply(spoken.plan,utterance,current);
  lastDecision={id:result.id,ms:result.ms,model:result.model,plan:result.plan};
  if(result.plan.care)showCare(result.plan.care);
  if(result.plan.staging&&!result.plan.items.length){
   if(state.revision!==revision){abortInput(state,'stale');return;}
   lastUndo=captureControls(state);undo.disabled=false;
   activateInput(state,[],null,{plan:result.plan,sourceText:utterance,greeting:result.plan.staging.reading==='greeting'});
   feedback.announce('小镇听见了',result.plan.summary);save();return;
  }
  if(!result.plan.items.length){if(fallbackReply(result.plan)){lastUndo=captureControls(state);undo.disabled=false;}activateInput(state,[],null,{sourceText:utterance,fallback:fallbackReply(result.plan),greeting:true,preserveOthers:result.plan.resolution?.scopeGuard==='explicit-others-unchanged'});if(result.plan.status==='no_change'){feedback.kept(result.plan.summary);return;}if(result.plan.skipped.length&&result.plan.skipped.every(x=>x.reason==='已经是这个状态'))feedback.announce('已经是这个安排',result.plan.summary);else feedback.denied(result.plan.summary);return;}
  const ritual=result.plan.items.find(x=>(x.target==='craft'||x.target==='journey'&&x.action==='deliver')&&!['keep','rest'].includes(x.action));if(ritual)pendingCraftFocus={afterId:state.craftWorld?.eventId,action:ritual.action};const inverse=captureControls(state),applied=queueIntent(state,result.plan.items,{continueInput:true,plan:result.plan,quietResponse:!!result.plan.staging,fallback:fallbackReply(result.plan),mood:result.plan.resolution?.choice,scenery:spoken.scenery,greeting:['unsupported','clarify','unclear'].includes(result.plan.status)||result.plan.resolution?.choice==='greeting',id:result.id,expectedRevision:revision,sourceText:utterance,selectedMemory,preserveOthers:result.plan.resolution?.scopeGuard==='explicit-others-unchanged'},movableCatalog);
  if(!applied.accepted){feedback.failed('等待时有了另一项操作，这次没有覆盖刚才的安排。');return;}
  if(spoken.scenery)state.inputSession.scenery=spoken.scenery;
  lastUndo=inverse;undo.disabled=false;feedback.announce('心愿已落在小镇',result.plan.summary);event(state,'你带来的安排：'+result.plan.summary+'。');
  const focuses=[...new Set(result.plan.items.filter(x=>x.kind!=='macro').map(x=>x.kind==='resident'?x.target:registry.entities.find(e=>e.id===x.target)?.state?.owner||x.target))];showFocusSuggestion(result.plan.items.some(x=>x.target==='resident.water_visitor'&&x.action==='feed_pond')?'resident.water_visitor':result.plan.items.some(x=>x.target==='craft'&&!['rest'].includes(x.action))?'component.restaurant_steamer':result.plan.items.some(x=>x.target==='cloud'&&x.action!=='rest')?'weather.cp02_paper_cloud':result.plan.items.some(x=>x.target==='journey'&&x.action!=='rest')?'tram.tram_car_front':result.plan.items.some(x=>x.target==='neighborhood'&&x.action==='homecoming')?'component.home_welcome_door':result.plan.items.some(x=>x.target==='neighborhood'&&x.action!=='rest')?'tree.lantern_tree':result.plan.items.some(x=>x.target==='paper'&&x.action!=='rest')?'tree.lantern_tree':focuses.length===1?focuses[0]:null);
  if(result.plan.skipped.some(x=>['动作理解仍有歧义','对影响范围还不够确定','对象不够明确'].includes(x.reason)))toast('有些部分还不够明确，只安排了确认的变化。');
  save();updateEvents();
 }catch(e){if(state.inputSession?.phase==='listening')abortInput(state,'not_applied');feedback.failed(e.name==='TimeoutError'?t('The wish took too long to arrive. Please try again.'):e.message||'心愿暂时没有送到，小镇继续生活。');}finally{pending=false;send.disabled=false;paintWishHint();}
};
document.querySelectorAll('[data-wish]').forEach(b=>b.onclick=()=>{wishRotation.interact(performance.now());try{const wish=QUICK_WISHES[b.dataset.wish],before=captureControls(state);const result=queueIntent(state,quickWishItems(b.dataset.wish),{source:'shortcut',sourceText:''},movableCatalog);if(!result.accepted)throw Error('活动暂未安排，请再试一次');lastUndo=before;undo.disabled=false;wishRotation.interact(performance.now());paintWishHint();showFocusSuggestion(b.dataset.wish==='homecoming'?'component.home_welcome_door':['paper','prepare','spring','reopen'].includes(b.dataset.wish)?'tree.lantern_tree':null);feedback.announce('小镇开始回应',state.weather==='rain'&&b.dataset.wish==='festival'?'花火已安排，先避雨，雨停后集合。':wish.label);event(state,wish.label+'。');save();updateEvents();}catch(e){feedback.failed(e.message);}});
function command(d,{silent=false}={}){if(d.journey==='deliver')pendingCraftFocus={afterId:state.craftWorld?.eventId,action:'deliver'};if(d.craft&&!['keep','rest'].includes(d.craft))pendingCraftFocus={afterId:state.craftWorld?.eventId,action:d.craft};const before=structuredClone(state);lastUndo=captureControls(state);runInput(state,Object.entries(d).filter(([,action])=>action!=='keep').map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(state,d));cancelIntentJobs(state,Object.keys(d));if(!silent)stimulateTown(state,Object.entries(d).map(([target,action])=>({kind:'macro',target,action})),{id:'menu-'+state.revision});undo.disabled=false;if(!silent){const reaction=feedback.accept(before,state,d,{source:'choice'});if(reaction.kind==='change')event(state,'你带来的变化：'+reaction.summary+'。');}save();updateEvents();}
let selectedEntity=null,selectedObject=null,selectedMemory=null;
const focusButton=document.createElement('button');focusButton.id='focusSuggestion';focusButton.type='button';focusButton.hidden=true;document.body.append(focusButton);let focusSuggestedId=null,pendingCraftFocus=null;
// PL5 item 6: a small wish (small-wish.mjs) eases the camera in by itself, 0.4 s after the breath (0.9 s), over 1.2 s, to
// about 1.4x, centred half-way between its participants and the overview's centre; it eases back when the wish closes.
// Pointer or wheel input on the stage hands the view back at once (view-director release / OrbitControls start).
let smallWishId=null,dismissedCloseUp=null;const swTmp=new THREE.Vector3(),swAcc=new THREE.Vector3(),swF=new THREE.Vector3();
function driveSmallWish(s){
 const sw=smallWish(s),q=s.inputSession;
 if(!sw||q.phase==='closing'||(q.accent&&s.time>q.accent.start-1.2)||releaseCloseUp(s)>0||q.id===dismissedCloseUp){if(smallWishId){viewDirector.autoEnd(1200);smallWishId=null;}return;}
 if(smallWishId!==q.id){if(smallWishId)viewDirector.autoEnd(0);smallWishId=q.id;}
 // a wish resumed by a refresh waits under the opening film: the film hands over to the whole town, then the view moves in
 if(window.koyoiFilmHold)return;
 if(s.time-(q.activeAt??s.time)<.68)return;
 let n=0;swAcc.set(0,0,0);for(const id of sw.ids){const o=entities.get(id);if(!o)continue;o.getWorldPosition(swTmp);if(!Number.isFinite(swTmp.x))continue;swAcc.add(swTmp);n++;}
 if(!n)return;swAcc.multiplyScalar(1/n);
 const home=sourceTarget.clone().add(viewDirector.stage());camera.getWorldDirection(swF);
 const d=swAcc.sub(home);d.addScaledVector(swF,-d.dot(swF));
 viewDirector.autoFrame(home.addScaledVector(d,.5),SMALL_ZOOM,1200);
}
function updateFocusButton(){const v=viewDirector?.state();if(!v)return;if(!v.away&&!v.returning)focusSuggestedId=liveWishFocus(state,focusSuggestedId);const back=v.away||v.returning||v.auto;updateFlag(focusButton,'hidden',!back&&!focusSuggestedId);const label=back?'回到全图':focusSuggestedId?(PROFILES[focusSuggestedId]?.label?'看近一点 · '+PROFILES[focusSuggestedId].label:'看近一点'):'';if(focusButton.dataset.copy!==label)writeText(focusButton,label);const mode=back?'overview':'focus';if(focusButton.dataset.view!==mode)focusButton.dataset.view=mode;updateFlag(focusButton,'disabled',!!v.returning);}
function focusOn(id){if(viewDirector.focus(id)){focusSuggestedId=id;document.querySelector('#panel').hidden=true;updateFocusButton();}}
function showFocusSuggestion(id){focusSuggestedId=id;updateFocusButton();}
focusButton.onclick=()=>{const v=viewDirector.state();if(v.auto){dismissedCloseUp=state.inputSession?.id;viewDirector.autoEnd(900);}else if(v.away||v.returning)viewDirector.overview();else if(focusSuggestedId)focusOn(focusSuggestedId);document.querySelector('#panel').hidden=true;updateFocusButton();};

function queueLocalGoal(id,action){lastUndo=captureControls(state);const def=LIFE_PLANS[action];queueIntent(state,[{target:id,action,kind:'resident',label:def?.label||action}],{source:'menu'},movableCatalog);undo.disabled=false;showFocusSuggestion(id);save();}

function refreshPurpose(){if(selectedEntity==='animal.garden_fox'){writeText(document.querySelector('#selection'),'花园的小狐狸 · '+(FOX_PHASE_LABELS[state.foxBehavior?.phase]||'沿花园空地走走'));return;}if(selectedEntity?.startsWith('tram.')&&state.trainJourney?.phase!=='idle'){writeText(document.querySelector('#selection'),JOURNEY_PHASE_LABELS[state.trainJourney.phase]);return;}const n=state.neighborhoodWorld?.jobs.find(j=>j.actor===selectedEntity&&j.status==='running');if(n){writeText(document.querySelector('#selection'),PROFILES[selectedEntity].label+' · '+WORK_LABELS[INTERACTION_RECIPES[n.recipe][n.step]?.action]);return;}const paperJob=state.paperWorld?.jobs.find(j=>j.actor===selectedEntity&&j.status==='running');if(paperJob){writeText(document.querySelector('#selection'),PROFILES[selectedEntity].label+' · '+({approach:'带着纸笺走向约定的地方',take:'取出一张纸笺',write:'写下心意',fold:'折好纸笺',hang:'把纸笺系在树边',offer:'把心意递给邻居',read:'看看纸上的心意',receive:'接过邻居的纸笺',collect:'取下上一张纸笺',stow:'收好纸笺'}[INTERACTION_RECIPES[paperJob.recipe][paperJob.step]?.action]||'整理纸笔'));return;}const passenger=state.passengers?.[selectedEntity];if(passenger&&passenger.phase!=='waiting'){const phases={prepare_board:'等门和登车板准备好',board:'正在登车',secure:'坐稳，等车门关上',riding:'坐在电车里看沿途街灯',prepare_exit:'等到站开门',alight:'正在下车',close_exit:'回到站台'};writeText(document.querySelector('#selection'),PROFILES[selectedEntity].label+' · '+phases[passenger.phase]);return;}const job=state.intentRuntime.jobs.findLast(j=>j.target===selectedEntity&&!['done','failed','cancelled'].includes(j.status));if(job){writeText(document.querySelector('#selection'),(PROFILES[selectedEntity]?.label||'物件')+' · '+(job.label||job.action)+' · '+job.reason);return;}const r=state.residents?.[selectedEntity];if(r&&state.residentActions?.[selectedEntity]?.action){const a=state.residentActions[selectedEntity];writeText(document.querySelector('#selection'),`${PROFILES[selectedEntity].label} · ${RESIDENT_ACTIONS[a.action].label}。${a.queued?'随后'+RESIDENT_ACTIONS[a.queued].label:a.reason}。`);return;}if(r)writeText(document.querySelector('#selection'),`${PROFILES[selectedEntity]?.label||'居民'} · ${ACTIVITIES[r.activity]?.label||r.activity}。${r.reason}。`);}
function showChoices(id){selectedMemory=null;if(id?.startsWith('craft.prop.')){const p=state.craftWorld?.props.find(p=>'craft.prop.'+p.id===id);if(p?.type==='keepsake'&&p.location==='display'){selectedMemory=p.id;selectedEntity=null;selectedObject=null;picker.value='';const box=document.querySelector('#actions');box.replaceChildren();writeText(document.querySelector('#selection'),'柜台角落的一件纪念');const message=document.createElement('p');message.className='paper-memory';message.textContent=p.message;box.append(message);for(const[action,label]of [['recall','拿起来看看，再放回'],['putaway','仔细收好这件纪念']]){const b=document.createElement('button');writeText(b,label);b.onclick=()=>{queueIntent(state,[{kind:'macro',target:'craft',action}],{source:'touch',selectedMemory:p.id},movableCatalog);document.querySelector('#panel').hidden=true;};box.append(b);}const close=document.createElement('button');writeText(close,'看近一点');close.onclick=()=>{focusOn(id);document.querySelector('#panel').hidden=true;};box.append(close);return;}}if(id==='component.restaurant_steamer'){selectedEntity=id;selectedObject=null;const box=document.querySelector('#actions');box.replaceChildren();writeText(document.querySelector('#selection'),'饭店的热茶与蒸笼');for(const action of ['tea','snack']){const b=document.createElement('button');writeText(b,CHOICE_LABELS.craft[action]);b.onclick=()=>command({craft:action});box.append(b);}return;}if(id?.startsWith('paper.note.')){const n=state.paperWorld?.notes.find(n=>id==='paper.note.'+n.id);if(n){selectedObject=null;selectedEntity=null;picker.value='';document.querySelector('#actions').replaceChildren();writeText(document.querySelector('#selection'),'留在小镇的一张纸笺');const p=document.createElement('p');p.className='paper-memory';p.textContent=n.message||t('愿你在这里找到一阵温柔的风。');document.querySelector('#actions').append(p);const b=document.createElement('button');writeText(b,'看近一点');b.onclick=()=>{focusOn(id);document.querySelector('#panel').hidden=true;};document.querySelector('#actions').append(b);return;}}selectedObject=id&&!PROFILES[id]?id:null;const prop=registry.entities.find(e=>e.id===id);if(['book','watering_can'].includes(prop?.kind)&&PROFILES[prop.state?.owner])id=prop.state.owner;selectedEntity=id;showFocusSuggestion(id);picker.value=PROFILES[id]?id:'';const box=document.querySelector('#actions');box.replaceChildren();const row=registry.entities.find(e=>e.id===id);writeText(document.querySelector('#selection'),row?`${labels[id]||({bird:'纸雕鸟',resident:'小镇居民',light:'纸灯',windmill:'山坡风车',weather:'水边的云'}[row.kind]||'小镇物件')} · ${row.kind==='resident'?(state.actors.find(a=>a.id===id)?.mobile?'可以沿街走动，也会停下来让路。':'留在自己的工作或休息位置。'):'轻点下面的选项，看看小镇的变化。'}`:'小镇会自己生活。你也可以直接试试这些变化，再写一句自己的诗。');
 
 const relevant=row?.kind==='tram'?['train']:id?.startsWith('resident.upper_diner')?['dining']:row?.kind==='fish'||id?.startsWith('animal.duck_')?['pond']:row?.kind==='animal'?['animals']:id==='bicycle.street_bicycle'||id==='resident.cyclist'?['cycling']:row?.kind==='bird'?['birds']:row?.kind==='light'||row?.kind==='star'?['light']:row?.kind==='windmill'||row?.kind==='hanging_ornament'?['breeze']:row?.kind==='weather'?['weather']:id==='resident.musician'?['music']:row?.kind==='resident'?[Object.keys(ACTOR_DOMAINS).find(k=>ACTOR_DOMAINS[k]===id)].filter(Boolean):Object.keys(DOMAINS).filter(k=>!ACTOR_DOMAINS[k]);
 if(!id&&state.craftWorld?.tokens.length){const h=document.createElement('p');h.className='choice-title';writeText(h,'记在柜台的小事');box.append(h);for(const token of state.craftWorld.tokens){const b=document.createElement('button');b.textContent=token.message.slice(0,52);b.onclick=()=>showChoices('craft.prop.'+token.prop);box.append(b);}}
 refreshPurpose();
 if(state.passengers?.[id]){for(const[action,label]of [['ride_once','上车，和邻居道别'],['stay','留在站台等候'],['alight','到站下车']]){if(!actionAvailability(state,{kind:'resident',target:id,action}).available)continue;const b=document.createElement('button');writeText(b,label);b.onclick=()=>{try{manualPassengerAction(id,action);save();}catch(e){toast(e.message);}};box.append(b);}}
 if(PROFILES[id]){const near=document.createElement('button');writeText(near,'看近一点');near.onclick=()=>{focusOn(id);document.querySelector('#panel').hidden=true;};box.append(near);for(const[action,plan]of Object.entries(LIFE_PLANS))if(plan.actors.includes(id)){const b=document.createElement('button');b.dataset.lifePlan=action;writeText(b,plan.label);b.onclick=()=>{try{queueLocalGoal(id,action);document.querySelector('#panel').hidden=true;}catch(e){toast(e.message);}};box.append(b);}}
 if(RESIDENT_CAPABILITIES[id]){const label=document.createElement('p');label.className='choice-title';writeText(label,'这个角色可以做的事');box.append(label);for(const action of availableResidentActions(id,activities.localRoutes)){if(RESIDENT_ACTIONS[action].route&&!activities.localRoutes[id])continue;const b=document.createElement('button');writeText(b,RESIDENT_ACTIONS[action].label);b.dataset.residentAction=action;b.onclick=()=>{try{lastUndo=captureControls(state);manualResidentAction(id,action);undo.disabled=false;event(state,PROFILES[id].label+'准备'+RESIDENT_ACTIONS[action].label+'。');save();refreshPurpose();}catch(e){toast(e.message);}};box.append(b);}}
 if(movableCatalog[id]?.actions.length){const label=document.createElement('p');label.className='choice-title';writeText(label,'这个物件可以做的事');box.append(label);for(const action of movableCatalog[id].actions){if(!actionAvailability(state,{kind:'object',target:id,action:action.id}).available)continue;const b=document.createElement('button');b.dataset.objectAction=action.id;writeText(b,action.label);b.onclick=()=>{try{lastUndo=captureControls(state);manualObjectAction(id,action.id,movableCatalog,applyDecision);undo.disabled=false;save();}catch(e){toast(e.message);}};box.append(b);}}
 for(const key of movableCatalog[id]?.actions.length?[]:relevant){const d=DOMAINS[key],label=document.createElement('p');label.className='choice-title';writeText(label,d.label);box.append(label);for(const [value,desc]of Object.entries(d.choices)){if(value==='keep')continue;const b=document.createElement('button');writeText(b,(ACTOR_DOMAINS[key]?{wander:'沿街走走',gather:'去树下听琴',quiet:'停下来'}:(CHOICE_LABELS[key]||CHOICE_LABELS.street))[value]||desc.split('，')[0]);b.dataset.action=`${key}:${value}`;b.onclick=()=>{command({[key]:value});};box.append(b);}}
 if(row&&!movableCatalog[id]?.actions.length&&!['resident','bird','light','star','windmill','hanging_ornament','weather','tram','fish','animal'].includes(row.kind)&&id!=='bicycle.street_bicycle'){const note=document.createElement('p');note.className='scope-note';writeText(note,'这个物件保留了独立身份；本轮暂未开放它的移动动作。');box.prepend(note);}}
function updateEvents(){refreshInputControls();if(pendingCraftFocus&&state.craftWorld?.eventId!==pendingCraftFocus.afterId&&state.craftWorld?.jobs.length){const w=state.craftWorld,id=w.kind==='parcel_handoff'?'craft.prop.'+w.delivery.prop:['tea_service','memory_keep','memory_read','memory_putaway'].includes(w.kind)?'component.restaurant_steamer':w.jobs[0].actor;showFocusSuggestion(id);pendingCraftFocus=null;}refreshPurpose();const receipt=state.intentRuntime.lastReceipt;if(receipt&&!pending){const jobs=state.intentRuntime.jobs.filter(j=>j.requestId===receipt.id);if(jobs.length){const wait=jobs.some(j=>j.status==='waiting'),done=jobs.every(j=>['done','failed','cancelled'].includes(j.status));writeText(document.querySelector('#mode'),state.paused?'已记下 · 继续小镇后回应':wait?'已记下 · 等合适的时机继续':jobs.some(j=>j.status==='failed')?'有一项安排未完成，可在手记查看原因':done?(jobs.every(j=>j.kind==='resident')?'这段生活已完成':'安排已生效 · 小镇正在回应'):'心愿正在改变小镇');}}if(receipt?.targets.includes('journey')&&!state.paused&&state.trainJourney?.phase){writeText(document.querySelector('#mode'),JOURNEY_PHASE_LABELS[state.trainJourney.phase]);}const mood=state.sceneEvent?.kind==='paper_hang'?'把思念写在纸上，留在风里':state.sceneEvent?.kind==='paper_share'?(state.sceneEvent.returningKindness?'一份记在心里的好意，这次由我回赠':'一张纸笺，把心意交给邻居'):state.sceneEvent?.kind==='music'&&['gather','active'].includes(state.sceneEvent.phase)?'街坊在树下听一段琴':state.sceneEvent?.kind==='quiet'&&['gather','active'].includes(state.sceneEvent.phase)?'放慢脚步，看看树影和水光':state.sceneEvent?.kind==='lantern'&&!['closing','release'].includes(state.sceneEvent.phase)?'街巷点灯，邻居提灯走来':state.weather==='rain'?'雨来了，先找个地方等一等':state.worldEvent.kind==='festival'?(state.worldEvent.phase==='prepare'?'花火将至，人们正在找空位':state.worldEvent.phase==='show'?'一起看一场花火':state.worldEvent.phase==='linger'?'花火过后，再聊几句':'等雨停，再看花火'):state.weather==='snow'?'纸雪落下，小镇换一种节奏':({dawn:'晨光里，各自开始新的一天',day:'日光里，各自过日子',dusk:'晚风里，各自过日子',night:'夜色里，灯火陪着街坊'})[state.day_phase];writeText(document.querySelector('header p'),CRAFT_NAMES[state.sceneEvent?.kind]||NEIGHBORHOOD_LABELS[state.sceneEvent?.kind]||mood);const box=document.querySelector('#events');box.replaceChildren();for(const e of state.events.slice(0,8)){const p=document.createElement('div');p.className='event';writeText(p,`${Math.floor(e.t/60)}:${String(e.t%60).padStart(2,'0')}  ${e.text}`);box.append(p);}if(inputBusy(state))writeText(document.querySelector('#mode'),state.paused?'互动已暂停 · 继续后再体验下一件事':state.inputSession.phase==='closing'?'这一段正在收尾…':'小镇正在回应 · 结束后可尝试下一句');else if(state.inputSession?.phase==='done')writeText(document.querySelector('#mode'),['no_response','stalled'].includes(state.inputSession.outcome)?'这次暂时没有展开 · 可以换一句再试':state.inputSession.outcome==='settled'?'这一段先停在这里 · 可以再试一句':'这一段结束了 · 可以再试一句');}
function refreshInputControls(){const busy=pending||inputBusy(state)||state.paused;for(const button of document.querySelectorAll('.examples button,#actions button')){const [target,action]=(button.dataset.craftAction||button.dataset.action||'').split(':');const available=target?actionAvailability(state,{kind:'macro',target,action}).available:true;updateFlag(button,'disabled',busy||!available);}updateFlag(undo,'disabled',busy||!lastUndo);paintWishHint();}
const raycaster=new THREE.Raycaster();raycaster.params.Line.threshold=.025;let pointerStart;
renderer.domElement.addEventListener('pointerdown',e=>{pointerStart=[e.clientX,e.clientY];viewDirector?.release?.();});addEventListener('wheel',()=>viewDirector?.release?.(),{passive:true});renderer.domElement.addEventListener('pointerup',e=>{if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>6)return;if(window.koyoiEgg?.open()){window.koyoiBox?.travel?.(0);return;}raycaster.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const hit=raycaster.intersectObjects([gltf.scene,life.paperView.group,life.craftView.group],true).find(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent;}const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;return !(m?.transparent&&m.opacity<.08)&&m?.name!=='WEB water'&&!/glass/i.test(m?.name||'');});let o=hit?.object;while(o&&!o.userData.entity_id)o=o.parent;if(o){showChoices(o.userData.entity_id);document.querySelector('#panel').hidden=false;}else{selectedEntity=null;selectedObject=null;picker.value='';showFocusSuggestion(null);document.querySelector('#panel').hidden=true;}});

function toast(t){const el=document.querySelector('#toast');writeReceipt(el,t);el.classList.add('show');clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove('show'),5500);}
function save(){try{localStorage.setItem(SAVE,serialize(state));writeText(document.querySelector('#saveStatus'),'已保存在这台浏览器 · 离开后暂停');}catch{writeText(document.querySelector('#saveStatus'),'存储不可用 · 本次会话仍可继续');}}
let captureMode=false,lowSince=null;let previous=structuredClone(state),presented=state;let last=performance.now(),acc=0,frames=0,dtSamples=[],renderStats={},lastUi=-10;renderer.info.autoReset=false;
// PERF (opening film, lead): measured headless, the town was drawn at full rate behind the film for the film's whole
// second half (its script and the graphics card saturated), which is when the film's words and its settling onto the
// page have to be smooth. Nothing moves in the town before the hand-over, so: once the page is ready and has drawn
// 45 frames (its programs and textures are then in use), it rests until 18 film frames before the end, and is drawing
// again when the film hands over. ?perfoff=restfilm draws throughout as before.
let filmWarm=0;
function restsUnderFilm(){
 if(perfOff.has('restfilm')||!window.koyoiFilmHold)return false;
 const f=window.koyoiFilm,s=f?.state?.();if(!s||s.handed||s.ended||!s.pageReady||!s.started||s.gated&&!s.gateOpen)return false;
 if(filmWarm<45){filmWarm++;return false;}
 const info=window.koyoiFilmInfo,lastFrame=info?.movements?.last??((info?.frames||1)-1);
 return s.frame<lastFrame-18;
}
function frame(t){requestAnimationFrame(frame);const rawElapsed=Math.max(0,(t-last)/1000);const elapsed=Math.min(.15,rawElapsed);last=t;if(captureMode)return;if(document.hidden){acc=0;return;}if(restsUnderFilm()||window.koyoiWatching){acc=0;return;}governor.sample(t,rawElapsed*1000);if(plates&&plates.quality()!=='low'){const gs=governor.state();if(gs.on&&gs.scale<=.61){lowSince??=t;if(t-lowSince>8000)plates.setQuality('low');}else lowSince=null;}if(!state.paused&&!window.koyoiFilmHold){acc+=elapsed;while(acc>=DT){previous=structuredClone(state);step(state,nav);acc-=DT;}}if(plateMode)driveSmallWish(state);viewDirector.frame();controls.update();window.koyoiUI?.frameHook?.();updateFocusButton();presented=state.paused?state:interpolateWorld(previous,state,acc/DT);if(plateMode)frameDuet(presented);crossings?.before();life.frame(presented,state.paused?0:elapsed);plateFence?.contain();environment.frame(presented);snowCover.frame(presented);moments?.frame(presented);crossings?.frame(presented);keepsakes?.frame(presented);guide?.frame(presented);responseMarkers.frame(presented,!!guide);camera.updateMatrixWorld(true);feedback.frame(state,life.effectsState());sound.sync(presented);sound.update(presented);refreshInputControls();renderer.info.reset();renderer.shadowMap.needsUpdate=true;if(!window.koyoiUI?.restTown?.()){renderTown();life.renderEffects();window.koyoiUI?.afterRender?.(renderer);renderStats={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}frames++;if(elapsed>0)dtSamples.push(rawElapsed);if(dtSamples.length>600)dtSamples.shift();if(state.time-lastUi>1||frames%120===0){lastUi=state.time;updateEvents();writeText(document.querySelector('#diagnostics'),JSON.stringify({interaction:state.inputSession,画面模式:renderQuality==='fine'?'细腻':'流畅',画面像素倍率:renderer.getPixelRatio(),声音:sound.status(),小狐狸:state.foxBehavior,狐狸步态:life.diagnostics().foxAnimation,电车旅程:state.trainJourney,街边日常:state.craftWorld,局部小云:state.localCloud,小船:state.boatJourney,街坊协作:{kind:state.neighborhoodWorld?.kind,phase:state.neighborhoodWorld?.phase,jobs:state.neighborhoodWorld?.jobs.map(j=>({actor:j.actor,recipe:j.recipe,status:j.status,step:j.step,history:j.history})),props:state.neighborhoodWorld?.props.map(p=>({id:p.id,type:p.type,location:p.location,owner:p.owner}))},纸笺:{notes:state.paperWorld?.notes.map(n=>({id:n.id,place:n.location,slot:n.slot,anchor:n.anchor})),jobs:state.paperWorld?.jobs.map(j=>({actor:j.actor,recipe:j.recipe,step:j.step,status:j.status,history:j.history}))},响应光圈:responseMarkers.snapshot(),模拟秒:Math.round(state.time),帧数:frames,最近帧率:Math.round(dtSamples.length/dtSamples.reduce((a,b)=>a+b,0)),含阴影与后处理的绘制调用:renderStats.calls,对象:entities.size,活动居民:state.actors.filter(a=>a.mobile).length,完成路线:state.stats.completed,避让次数:state.stats.yields},null,2));}if(frames%300===0)save();}
document.addEventListener('visibilitychange',()=>{last=performance.now();acc=0;previous=structuredClone(state);if(document.hidden){save();sound.muteNow();}});addEventListener('pagehide',save);updateEvents();
// PERF (opening film): the first live frames' programs are compiled in parallel before the loop's first frame, so that
// frame does not link them while the film plays (plates/warm-first-frame.mjs); ?perfoff=warmfirst draws at once as before
const firstFrameWarm=plates&&!perfOff.has('warmfirst')?warmFirstFrame({renderer,plates,covered:()=>!!window.koyoiFilm&&!window.koyoiFilm.state?.().handed,draw:()=>{life.frame(state,0);environment.frame(state);snowCover.frame(state);responseMarkers.frame(state);camera.updateMatrixWorld(true);renderTown();life.renderEffects();}}).then(r=>{perf2Load.warmFirst=r;},()=>{}):null;
if(firstFrameWarm)firstFrameWarm.then(()=>requestAnimationFrame(frame));else requestAnimationFrame(frame);
const pieceReceipts={
 sky:'Paper lanterns drift up toward the moon.',
 bon:'Neighbors dance in a ring around the drum.',
 bloom:'Paper umbrellas open one by one in the rain.',
 shadow:'Paper shadows cross the little theatre in the plaza.',
 sea:'The far screen opens onto the sea.'
};
// PL4: the grey suggestions (and the empty-tape "try this") get a reply of their own on the slip, instead of the
// generic "the town begins to respond"
const HINT_REPLIES={tea:'A warm cup crosses the street.',paper:'A note is tied to the lantern tree.',umbrella:'Two neighbours share one umbrella.',
 company:'Two neighbours take a little walk together.',homecoming:'A window is lit for someone coming home.',spring:'Petals unfold along the garden path.',
 fox:'The little fox trots over to say hello.',laundry:'Little cloths go up on the line.',cloud:'A little cloud wanders off with its own shower.',
 prepare:'The neighbours get a lovely evening ready.',snack:'The steamer lid lifts; a warm treat is passed along.',leaves:'A neighbour sweeps up the little leaves.',
 memory:'A small keepsake is set on the counter.',reopen:'After the rain, the street opens up again.',music:'A guitar under the lantern tree.',
 parcel:'The tram brings a little gift.',pond:'A neighbour feeds the pond fish.',night:'Lanterns wake along the street, one by one.'};
let suggestionReceipt=null;
window.koyoi={pieceReceipt:()=>{
 const q=state.inputSession;
 if(!q||q.phase==='listening')return null;
 if(q.staging&&q.replyLine)return {id:q.id,text:q.replyLine};
 const text=q.theatreFallback==='wave'?'The neighbors wave from the plaza.':
  (state.cueSheet?.setPiece?.id===q.id||state.cueSheet?.setPiece?.id===q.id+'/fallback')?pieceReceipts[state.cueSheet.setPiece.kind]:
  q.items?.some(i=>i.action==='fireworks')?'Fireworks open above the town.':
  q.items?.some(i=>i.action==='market')?'The neighbors open the night market.':
  q.items?.some(i=>i.action==='snow')?'Paper snow falls over the town.':null;
 return text?{id:q.id,text}:suggestionReceipt&&q.id===suggestionReceipt.id?suggestionReceipt:null;
},cue:()=>({cue:plates?.sky?.stats?.().cue??null,tree:plates?.sky?.stats?.().tree??null,sweep:plates?.sweep?.()??null,show:state.inputSession?.staging?.show??null,phase:state.inputSession?.phase??null}),lock:()=>({pending,inputBusy:inputBusy(state),paused:!!state.paused,drawer:state.inputSession?.selectedPiece==='sea'||state.inputSession?.pieceKind==='sea'||!!state.inputSession?.accent}),suggest:wish=>{if(pending||inputBusy(state)||state.paused)return false;try{performSuggestedWish(wish);return true;}catch(e){feedback.failed(e.message);return false;}}};
// VF7: the whole music box in view (same angle as the page camera): the walnut body with its feet and the town on it,
// centred in the stage above the console (or the whole page) with `margin` of the frame free on every side. boxView()
// returns {target:[x,y,z], zoom} and applies it unless apply:false; pushIn() starts there (or from the current view with
// from:'current') and glides to the default framing over `duration` ms (ease in-out); it resolves when it lands.
// The page's zoom-out limit (OrbitControls minZoom) is lowered only while the box view is shown; pushIn restores it.
const BASE_MIN_ZOOM=controls.minZoom;
const boxViewPoints=(()=>{let pts=null;return ()=>{if(pts)return pts;camera.updateMatrixWorld(true);const R=new THREE.Vector3(),U=new THREE.Vector3(),F=new THREE.Vector3();camera.matrixWorld.extractBasis(R,U,F);
 // the four extreme points (camera right/up) of the town's actual vertices and of the walnut body down to its feet;
 // sky items laid out far behind the town are left out. The camera never rotates, so this is measured once.
 const ext=[[Infinity,null],[-Infinity,null],[Infinity,null],[-Infinity,null]],v=new THREE.Vector3(),take=p=>{const x=p.dot(R),y=p.dot(U);if(x<ext[0][0])ext[0]=[x,p.clone()];if(x>ext[1][0])ext[1]=[x,p.clone()];if(y<ext[2][0])ext[2]=[y,p.clone()];if(y>ext[3][0])ext[3]=[y,p.clone()];};
 gltf.scene.updateMatrixWorld(true);gltf.scene.traverse(o=>{if(!o.isMesh||!o.visible||o.isInstancedMesh)return;let p=o,sky=false;while(p){if(/^(star|moon|bird)\./.test(p.userData.entity_id||''))sky=true;p=p.parent;}if(sky)return;
  const P=o.geometry.attributes.position,step=Math.max(1,Math.floor(P.count/4000));for(let i=0;i<P.count;i+=step){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);if(Math.hypot(v.x-.02,v.z+1.37)>15.5||v.y>9||v.y<-2)continue;take(v);}});
 const B=art.musicBox?.extent?.()||{loop:[],ground:-1.4};for(const [x,z] of B.loop)for(const y of [B.ground,-.7])take(v.set(x,y,z));
 pts=ext.filter(e=>e[1]).map(e=>e[1]);return pts;};})();
function boxView({margin=.08,stage=true,apply=true}={}){
 camera.updateMatrixWorld(true);const R=new THREE.Vector3(),U=new THREE.Vector3(),F=new THREE.Vector3();camera.matrixWorld.extractBasis(R,U,F);
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of boxViewPoints()){const d=p.clone().sub(camera.position),x=d.dot(R),y=d.dot(U);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 const H=innerHeight,ledge=stage?(window.koyoiUI?.ledgeHeight?.()||0):0,fw=camera.right-camera.left,fh=(camera.top-camera.bottom)*(1-ledge/H);
 const zoom=Math.min(fw/((x1-x0)*(1+2*margin)),fh/((y1-y0)*(1+2*margin)));
 // visible centre at this zoom (three.js keeps the frustum centre fixed while zooming); stage centre sits above the console
 const cx=(camera.left+camera.right)/2,vt=(camera.top+camera.bottom)/2+(camera.top-camera.bottom)/(2*zoom),cy=vt-(camera.top-camera.bottom)/zoom*(1-ledge/H)/2,shift=R.clone().multiplyScalar((x0+x1)/2-cx).addScaledVector(U,(y0+y1)/2-cy);
 const target=controls.target.clone().add(shift);if(apply){controls.minZoom=Math.min(BASE_MIN_ZOOM,zoom);viewDirector.jump(target,zoom);}return {target:target.toArray().map(v=>+v.toFixed(4)),zoom:+zoom.toFixed(4)};
}
function pushIn({duration=2600,from='box',margin=.08,ease=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,stage=true}={}){if(from==='box')boxView({margin,stage});viewDirector.glideHome(duration,ease);
 return new Promise(ok=>{const t0=performance.now();(function w(){if(!viewDirector.state().transitioning||performance.now()-t0>duration+500){controls.minZoom=BASE_MIN_ZOOM;ok(true);}else requestAnimationFrame(w);})();});}
// UI6a: the page's opening push-in can be finished at once (a click, key or wheel): straight to the default framing.
function finishPushIn(){viewDirector.jump(sourceTarget.clone().add(viewDirector.stage()),1);controls.update();controls.minZoom=BASE_MIN_ZOOM;}
window.__town={plates,guide,moments,crossings,keepsakes,hdReport,handoverFade,wardrobe,houseLights:environment.houseLights,ready:true,boxProfile:()=>art.musicBox?art.musicBox.profile():null,musicBox:art.musicBox,boxView,pushIn,finishPushIn,perf2Load,composer,ao,bloom,renderCache,transmissionCull,compileGate,governor,partBatches,glassReport,snowCover,responseMarkers,viewDirector,environment,queuePlan:items=>queueIntent(state,items,{},movableCatalog),lifePlans:LIFE_PLANS,renderer,scene,art,asset:gltf.scene,camera,entities,parts,registry,nav,paused:()=>state.paused,metrics:()=>({frames,dtSamples:dtSamples.slice(),...renderStats}),setCaptureMode:v=>{captureMode=v;last=performance.now();if(v&&renderQuality!=='fine'&&governor.state().on&&governor.state().scale!==1){governor.enable(false);governor.enable(true);}},stepOnly:()=>{previous=structuredClone(state);step(state,nav);},present:alpha=>{presented=interpolateWorld(previous,state,alpha);life.frame(presented,DT/2);responseMarkers.frame(presented);scene.updateMatrixWorld(true);},getState:()=>structuredClone(state),getPresented:()=>structuredClone(presented),apply:d=>command(d,{silent:true}),feedback,requestPassengerAction:(id,action)=>manualPassengerAction(id,action),objectCatalog:movableCatalog,requestObjectAction:(id,action)=>manualObjectAction(id,action,movableCatalog,applyDecision),residentActions:RESIDENT_ACTIONS,residentCapabilities:RESIDENT_CAPABILITIES,availableResidentActions,requestResidentAction:(id,action)=>manualResidentAction(id,action),observedActions:()=>life.residentView.observed(),runtimeBindings:()=>({...life.runtimeBindings(),effects:[...life.runtimeBindings().effects,'effect.daylight_sun']}),lastDecision:()=>lastDecision,reset:()=>{state=createWorld(nav);previous=structuredClone(state);acc=0;save();},advance:n=>{for(let i=0;i<n;i++){previous=structuredClone(state);step(state,nav);life.frame(state,DT);}scene.updateMatrixWorld(true);},setPaused:v=>{state.paused=v;previous=structuredClone(state);acc=0;},setPhase:p=>{state.day_phase=p;state.dayWeights={dawn:0,day:0,dusk:0,night:0,[p]:1};previous=structuredClone(state);},poseTrain:d=>{state.train.distance=d;life.frame(state,0);scene.updateMatrixWorld(true);},render:()=>{life.frame(state,0);environment.frame(state);snowCover.frame(state);responseMarkers.frame(state);scene.updateMatrixWorld(true);renderer.shadowMap.needsUpdate=true;renderTown(true);life.renderEffects();},tryAction:id=>beginAction(state,id,applyDecision),actionLibrary:ACTION_LIBRARY,capabilities:DOMAINS,dynamicChecks:()=>life.diagnostics(),focus:(id,zoom=2)=>{const o=entities.get(id);if(!o)return;const center=o.getWorldPosition(new THREE.Vector3());center.y+=.5;const delta=center.clone().sub(controls.target);camera.position.add(delta);controls.target.add(delta);camera.zoom=zoom;controls.update();camera.updateProjectionMatrix();},audio:()=>sound.status()};
const sound=createSound(document.querySelector('#sound'));
life.farSea.onScore(sound.playhead);
// the page counts as loaded (ledge: town ready, film hand-over) once its first frame can be drawn without linking
if(firstFrameWarm)await firstFrameWarm;
