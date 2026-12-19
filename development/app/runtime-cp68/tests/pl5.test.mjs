// PL5 acceptance fixes (spec outputs/koyoi-2.0-frontend/opus-pl5-acceptance-fixes-spec.md): pure-function checks of the
// breath wave, small-wish classification, rim light table, film surround ease, local fallback scenes, the governor's
// patience, and static checks of the shipped files (reduced motion, gate, pixel ratio, MSAA, DoF front gate, hand-over).
// Pictures and timings: outputs/koyoi-2.0-frontend/pl5/.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createWishCues,CUE} from '../src/wish-cues.mjs';
import {breathWave,wishAge,BREATH_WAVE,RIM,RIM_RADII,RIM_TINT,RIM_EASE_MS,FILM_BOX,BOX_EASE_MS} from '../src/plates/plate-sky.mjs';
import {smallWish,smallWishEnvelope,SMALL_SHOWS,SMALL_HOUSE,SMALL_ZOOM,SMALL_SPOT_RADIUS} from '../src/small-wish.mjs';
import {localStaging} from '../src/sheet-v2.mjs';
import {createGovernor} from '../src/render-perf.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');

test('PL5b: the breath eases down to about 0.7 (never a blink), swells to 1.15, travels outward from the tree and is over by 1.5 s',()=>{
 let lo=1,hi=1,loAt=0;for(let a=0;a<=1.5;a+=.005){const v=breathWave(a,0);if(v<lo){lo=v;loAt=a;}hi=Math.max(hi,v);}
 assert(Math.abs(lo-.7)<.01&&Math.abs(hi-1.15)<.01,`centre ${lo} ${hi}`);
 assert(loAt>.25&&loAt<.5,'deepest near 0.38 s at the tree');
 // never above 1.15 anywhere: no white flash
 for(let d=0;d<=16;d+=2)for(let a=0;a<=1.6;a+=.01)assert(breathWave(a,d)<=1.1501);
 // the rim lamp dips later than the tree lamp (outward travel)
 let rimLoAt=0,rimLo=1;for(let a=0;a<=1.6;a+=.005){const v=breathWave(a,12);if(v<rimLo){rimLo=v;rimLoAt=a;}}
 assert(rimLoAt-loAt>.15,'wave reaches the rim later');
 assert.equal(breathWave(BREATH_WAVE.dur+BREATH_WAVE.spread+.01,12),1);assert.equal(breathWave(-1,0),1);
 assert(BREATH_WAVE.dur+BREATH_WAVE.spread<=1.5001);
 // the plaza's own pool breathes too (lamp groups by distance), not only the broad light and windows
 const sky=read('src/plates/plate-sky.mjs');assert(/BREATH_REACH=\{tree:0/.test(sky)&&/for\(const \[k,d\] of Object\.entries\(BREATH_REACH\)\)/.test(sky));
});

test('PL5b tag cues: fireworks blackout, snow sweep from the lid, market swell from the tree outward',()=>{
 const c=createWishCues();
 const fw=t=>c({time:10+t,inputSession:{phase:'running',activeAt:10,sceneId:'e'},sceneEvent:{id:'e',kind:'festival'},festivalStarted:10.05,festivalUntil:34,festivalStop:null});
 assert(fw(0).all>.99&&fw(.8).all<=.501&&fw(2).all<=.501,'down to 0.5 by 0.8 s, held through the opening shells');
 assert(Math.abs(fw(6).all-CUE.blackoutHold)<.01&&fw(20).kind==='fireworks');
 const after=c({time:36,inputSession:{phase:'running',activeAt:10,sceneId:'e'},sceneEvent:{id:'e',kind:'festival'},festivalStarted:10.05,festivalUntil:34,festivalStop:null});
 const later=c({time:38,inputSession:{phase:'running',activeAt:10,sceneId:'e'},sceneEvent:{id:'e',kind:'festival'},festivalStarted:10.05,festivalUntil:34,festivalStop:null});
 assert(after.all<1&&later.all===1,'back up as the show ends');
 const c2=createWishCues(),sn=t=>c2({time:5+t,inputSession:{phase:'running',activeAt:5,sceneId:'s'},sceneEvent:{id:'s',kind:'snow'}});
 assert(sn(.1).sweepFront<.1&&sn(1).sweepFront===1&&sn(1).sweep===1&&sn(6).sweep===0,'the sweep crosses the house within 1 s, then hands over');
 const c3=createWishCues(),mk=t=>c3({time:5+t,inputSession:{phase:'running',activeAt:5,sceneId:'m'},sceneEvent:{id:'m',kind:'market'}});
 const r=mk(.7).reach;assert(r.tree>r.tea&&r.tea>r.station&&r.station>=r.west,'outward from the tree');
 assert(mk(.9).warm>1.5&&Math.abs(mk(4).warm-CUE.warm)<1e-9&&Math.abs(mk(4).reach.west-CUE.marketHold)<1e-9&&mk(4).allGlobal&&Math.abs(mk(4).all-CUE.marketHouse)<1e-9,'swells, settles and stays');
 assert.equal(createWishCues()({time:3,inputSession:{phase:'running',activeAt:1,source:'resume'},sceneEvent:{kind:'market'}}).kind,null);
 const sky=read('src/plates/plate-sky.mjs');assert(/plates\.setSweep\?\.\(c\.sweepFront,c\.sweep,c\.sweepBand\|\|0\)/.test(sky));
 const sh=read('src/plates/plate-shaders.mjs');assert(/vec3 plSweepF\(vec3 w\)/.test(sh)&&/\*plSweepF\(world\)/.test(sh)&&/\*plSweepF\(vWorld\)/.test(sh));
});

test('PL5b small wishes: the reply stays on a pinned paper slip during the automatic push-in; spot and lamps capped',()=>{
 const pin=read('src/plates/pin-slip.mjs'),css=read('src/ui2/plate-console.css'),main=read('src/main.mjs'),led=read('src/ui2/ledge.mjs');
 assert(/pc-band-off/.test(pin)&&/isAuto\(\)/.test(pin)&&/pc-pin-on/.test(pin));
 assert(/html\.k2-plates:not\(\.pc-band-off\) \.pc-pin\{display:none\}/.test(css)&&/\.pc-pin-on \.pc-pin\{opacity:1;/.test(css));
 assert(/pin:createPinSlip\(\{isAuto:\(\)=>viewDirector\?\.state\?\.\(\)\.auto\}\)/.test(main));
 assert(/window\.koyoiSaid=/.test(led));
 assert(/get\('spotgain'\)\?\?4\)/.test(read('src/follow-spot.mjs')));
 assert(/SMALL_LAMPS\*e/.test(read('src/plates/plate-sky.mjs')));
});

test('PL5b: faded dressing keeps its shader hooks; plate light never wraps a hook twice',()=>{
 const f=read('src/plates/handover-fade.mjs'),l=read('src/plates/plate-lit.mjs');
 assert(/const c=m\.clone\(\);keepHooks\(m,c\);/.test(f)&&/c\.onBeforeCompile=m\.onBeforeCompile/.test(f));
 assert(/if\(m\.onBeforeCompile\?\.plateLit\)\{hooked\.add\(m\);return;\}/.test(l)&&/\{plateLit:true\}\)/.test(l));
});

test('PL5b live light: no crown shade under the tree, fine probe steps (no banded coats)',()=>{
 const sh=read('src/plates/plate-shaders.mjs');
 assert(/smoothstep\(plLiveTree\.x,plLiveTree\.y,length\(W\.xz-plRimC\)\)/.test(sh));
 assert(/float st=float\(i\)<fine\?plProbeStep:\.22;t\+=st;/.test(sh));
 const m=read('src/plates/plate-mode.mjs');assert(/get\('probestep'\)\?\?\.02/.test(m));
});

test('wishAge starts at the accepted wish, ignores resumed sessions and ends after the wave',()=>{
 const s={time:10.2,inputSession:{phase:'running',source:'decision',activeAt:10}};
 assert(Math.abs(wishAge(s)-.2)<1e-9);
 assert.equal(wishAge({...s,time:11.6}),-1);
 assert.equal(wishAge({...s,inputSession:{...s.inputSession,source:'resume'}}),-1);
 assert.equal(wishAge({...s,inputSession:{...s.inputSession,phase:'idle'}}),-1);
});

test('Small wishes: one object or up to three residents are small; town events, weather and big shows are not',()=>{
 const q=(items,extra={})=>({time:5,inputSession:{phase:'running',source:'decision',activeAt:4,id:'w1',items,...extra}});
 assert.deepEqual(smallWish(q([{kind:'object',target:'animal.garden_fox',action:'greet'}])),{ids:['animal.garden_fox']});
 assert(smallWish(q([{kind:'resident',target:'resident.elder',action:'sip_tea'},{kind:'macro',target:'light',action:'warm'}])));
 assert(smallWish(q([{kind:'macro',target:'cloud',action:'drift'}]))?.ids.includes('weather.cp02_paper_cloud'));
 assert.equal(smallWish(q([{kind:'macro',target:'weather',action:'rain'}])),null);
 assert.equal(smallWish(q([{kind:'macro',target:'festival',action:'fireworks'}])),null);
 assert.equal(smallWish(q([{kind:'object',target:'a'},{kind:'object',target:'b'}])),null);
 assert.equal(smallWish(q([{kind:'resident',target:'r1'},{kind:'resident',target:'r2'},{kind:'resident',target:'r3'},{kind:'resident',target:'r4'}])),null);
 // staged shows are judged by kind
 assert(smallWish(q([{kind:'object',target:'x'},{kind:'macro',target:'day_phase',action:'night'}],{staging:{show:'tea'}})));
 assert.equal(smallWish(q([{kind:'object',target:'x'}],{staging:{show:'fireworks'}})),null);
 // a town event belonging to this input is never small
 assert.equal(smallWish({...q([{kind:'object',target:'x'}],{sceneId:'e1'}),sceneEvent:{id:'e1',kind:'market'}}),null);
 // a guarded wish with nothing precise is left alone; resumed sessions too
 assert.equal(smallWish(q([{kind:'object',target:'x'}],{staging:{show:'tea',guard:{othersUnchanged:true},precise:[]}})),null);
 assert.equal(smallWish(q([{kind:'object',target:'x'}],{source:'resume'})),null);
 for(const k of ['tea','paper_note','homecoming','train'])assert(SMALL_SHOWS.has(k));
 assert.equal(SMALL_HOUSE,.6);assert.equal(SMALL_ZOOM,1.4);assert.equal(SMALL_SPOT_RADIUS,2.2);
 // the envelope eases in over 1.2 s
 const e=t=>smallWishEnvelope({...q([{kind:'object',target:'animal.garden_fox'}]),time:t});
 assert.equal(e(4),0);assert(e(4.6)>0&&e(4.6)<1);assert.equal(e(5.3),1);
});

test('Night rim light: cool moonlight toward the rim and brighter outer districts; day states untouched',()=>{
 assert(RIM.night.k>=1.6&&RIM.night.station>=1.4&&RIM.night.hill>=1.4);
 for(const k of ['festival','moonlit','snow'])assert(RIM[k].k>0&&RIM[k].k<RIM.night.k,k);
 for(const k of ['dusk','day','dawn','golden','asleep'])assert.equal(RIM[k].k,0,k);
 assert(RIM_RADII[0]<RIM_RADII[1]);assert.deepEqual(RIM_TINT,[.85,1,1.35]);assert.equal(RIM_EASE_MS,2500);
 // live things share the factor (shader), and the box plate is not lit by it
 const sh=read('src/plates/plate-shaders.mjs');assert(/plRimF/.test(sh));
});

test('The surround starts at the film\'s darker level and eases up over 2 s',()=>{
 assert(FILM_BOX>0&&FILM_BOX<1);assert.equal(BOX_EASE_MS,2000);
 assert(/FILM_BOX\+\(1-FILM_BOX\)/.test(read('src/plates/plate-sky.mjs')));
});

test('Local fallback: times of day and supper get their own scenes, noise rotates among gentle scenes',()=>{
 const show=t=>localStaging(t,{history:[]});
 assert.equal(show('turn it to evening').sky,'dusk');
 assert.equal(show('let the night fall').show,'lantern_night');
 assert.equal(show('make it a bright sunny day').sky,'day');
 assert.equal(show('clear skies please').sky,'day');
 const supper=show('let us all have supper together');assert.equal(supper.show,'market');assert(/supper/i.test(supper.line));
 const seen=new Set();for(const t of ['42','asdf','???','zzz qq','7 7 7','..','xyzzy','0'])for(let n=0;n<4;n++)seen.add(localStaging(t,{history:Array(n).fill({})}).show);
 assert(seen.size>=3,'noise varies: '+[...seen]);assert(!seen.has('fireworks'));
});

test('Governor in plate mode: steps down only after sustained slow seconds',()=>{
 const applied=[];const g=createGovernor({apply:s=>applied.push(s),low:22.2,high:19,patience:2});
 let t=0;const run=(ms,secs)=>{for(let k=0;k<secs*1000/ms;k++){t+=ms;g.sample(t,ms);}};
 run(16.7,6);assert.equal(applied.length,0);
 run(30,1.2);assert.equal(applied.length,0,'one slow second does not step down');
 run(30,3);assert(applied.length>=1);
 const main=read('src/main.mjs');assert(/plateMode\?\{low:22\.2,high:19,patience:2\}/.test(main));
 assert(/plateMode\?Math\.min\(devicePixelRatio,2\)/.test(main),'plate mode renders at min(DPR,2)');
});

test('Pipeline: no MSAA at DPR >= 1.5 by default; DoF front gate keeps the tram sharp',()=>{
 const p=read('src/plates/plate-pipeline.mjs');assert(/devicePixelRatio>=1\.5\?0:4/.test(p));
 assert(/frontFrom/.test(p)&&/smoothstep\(frontFrom,frontTo,front\(uv,z\)\)/.test(p));
 const m=read('src/plates/plate-mode.mjs');assert(/dofff'\)\?\?7\.15/.test(m)&&/dofft'\)\?\?7\.6/.test(m));
});

test('Reduced motion only holds the poster; the gate waits for loads, not a 12 s timer',()=>{
 const f=read('src/ui2/film.mjs');assert(/Click to wind it up/.test(f));assert(/Winding up/.test(f));
 assert(/canGo/.test(f));
 assert(!/matchMedia\('\(prefers-reduced-motion[^]*k2-opening/.test(read('index.html')),'k2-opening no longer depends on reduced motion');
});

test('Hand-over: wardrobe skipped on actors-hd variety; runtime dressing and sky fade in',()=>{
 const m=read('src/main.mjs');assert(/hdReport\?\.variety\?\{skipped:'actors-hd variety'\}/.test(m));
 assert(/createHandoverFade/.test(m));
 const h=read('src/plates/handover-fade.mjs');assert(/DRESS_DELAY=300,DRESS_MS=1000,SKY_MS=1500/.test(h));
 assert(/variety===true/.test(read('src/plates/hd-actors.mjs')));
});

test('Item 9: live things get a directional non-key light, a stable per-part probe, gentler pond floaters',()=>{
 const sh=read('src/plates/plate-shaders.mjs');
 assert(/uniform vec4 plForm,plTone/.test(sh)&&/vPlateOrigin/.test(sh));
 assert(/all=max\(all,\(plPondLight\+kp\)\*plTone\.z\)/.test(sh));
 assert(/plForm\.y>0\.&&!pond/.test(sh));
 const lit=read('src/plates/plate-lit.mjs');assert(/vPlateOrigin=\(modelMatrix\*plO\)\.xyz/.test(lit)&&/plate-lit-3/.test(lit));
 const m=read('src/plates/plate-mode.mjs');assert(/'\.35,\.9,\.15,1\.4'/.test(m)&&/wscale'\)\?\?1\.6/.test(m)&&/bgScale/.test(m));
 const hd=read('src/plates/hd-actors.mjs');assert(/LIVE_ALBEDO=\{'boat\.pond_boat':\.52\}/.test(hd)&&/droppedTown/.test(hd));
});
