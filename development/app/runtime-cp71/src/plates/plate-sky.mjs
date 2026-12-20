import {mood,lampHush} from '../crossing-mood.mjs';
import {relay,district} from '../district-relay.mjs';
// PL2: every sky on the plates. The classic machinery keeps its timing and state (day-phase weights, the show
// grade and sky variants, overcast, house dimming and breath, light plots, glow, window on/off, lamp waves,
// lantern night, backdrop tint/haze/wish ink); this module replaces its OUTPUT (light intensities and emissive
// writes) by plate group weights and per-lamp / per-window factors.
//   group weights = sum over the seven lighting states of (state weight x preset)            (PRESETS below)
//                   x overcast (sky toward grey and up, suns to a quarter)
//                   x ceremony (the narrow warm key: up for set pieces, down for intimate scenes)
//                   x house dimming, breath and plot.global on sky/key/fill/suns (lamps keep burning)
//                   x plot.local / plot.tree / glow.reach on the lamp districts
//   per window  = the classic window factor (windowLit pattern, sky and plot)                (manifest positions)
//   per lamp    = the classic lamp-paper factor (sky, glow, plot, tree pulse, lantern night, street-lamp wave);
//                 lamps that belong to a registry entity follow that entity's own paper (object controls)
import * as THREE from 'three';
import {windowResponse,momentLevel} from '../season-moments.mjs';
import {smallWishEnvelope} from '../small-wish.mjs';import {createWishCues} from '../wish-cues.mjs';
import {SHOW_SKIES,SKY_BASE,stateWeights,GLOW,windowLit,breathAmount,lightPlot,plotFactor,wetness,showOf} from '../sky-grade.mjs';
import {streetLampWave} from '../wish-scenery.mjs';
import {lanternLightFactor} from '../lantern-scene.mjs';

// PL2 table, tuned in the browser: every sky keeps a part of the stage clearly brighter and warmer than the rest
// (the warm key on the plaza by day, dawn and golden light; the lamps at night), never an even wash.
export const PRESETS={
 night:   {sky:1,key:1,sunL:0,sunH:0,fill:1,win:1,lamps:1},
 asleep:  {sky:1,key:0,sunL:0,sunH:0,fill:0,win:0,lamps:0},
 dusk:    {sky:[2.2,1.7,1.5],key:.6,sunL:[1.0,.62,.36],sunH:0,fill:1,win:1,lamps:1},
 // Daylight combines a warm rake over the paving, a cooler skylight
 // under the eaves and a little colour in the shop windows.
 day:     {sky:[.68,.96,1.52],key:.79,sunL:[.28,.167,.084],sunH:[1.54,1.19,.79],fill:.22,win:.37,lamps:.29},
 dawn:    {sky:[2.1,1.87,2.14],key:.62,sunL:[1.42,.87,.52],sunH:0,fill:.48,win:.53,lamps:.45},
 golden:  {sky:[1.75,1.3,.95],key:.8,sunL:[2.5,1.3,.45],sunH:0,fill:.6,win:.4,lamps:.45},
 festival:{sky:.8,key:1.6,sunL:0,sunH:0,fill:1.2,win:1.2,lamps:1.35},
 moonlit: {sky:[1.6,1.9,2.6],key:.3,sunL:0,sunH:0,fill:.3,win:.6,lamps:.5},
};
// PL5c: ?p_day=sky:2.6/2.5/2.4,key:1 ... overrides groups of a preset (tuning knob; '/' separates r/g/b)
for(const k of Object.keys(PRESETS)){const v=new URLSearchParams(globalThis.location?.search||'').get('p_'+k);if(!v)continue;
 for(const [g,n] of v.split(',').map(x=>x.split(':')).filter(x=>x.length===2)){const a=n.split('/').map(Number);PRESETS[k][g]=a.length===3?a:a[0];}}
// PL3 snow: never an even wash: a dim, bluish-grey winter afternoon in which the lamps and windows (almost fully on)
// and the half-strength key pool on the plaza carry the picture
const SNOW={sky:[1.6,1.7,1.95],key:.5,sunL:0,sunH:0,fill:.62,win:.92,lamps:.9};
// PL5c item 3: on the box plate only (the lacquer frame, the lid, the console band), the daylight groups are held at
// about their night level: the box is lit by the room, so under a bright sky it does not glare orange-red past the town.
// ?bgcap=sky:1,sunL:0 ... ('none' = PL5b)
// PL5c item 4: on live things only, the daylight groups are held at these weights: under a bright sky a red tram or a
// coat keeps its paint (the plates keep the full sky). Night's groups (sky 1, key 1, no sun) are below every cap.
// ?livecap=sky:1.6,sunH:1.17/.985/.71 ('none' = PL5b; '/' separates r/g/b). The high sun is held to about two thirds of the
// PL5b day sun on them: the stronger PL5c day sun (item 7) lights the plates, the paint of the figures stays deep
const capTable=(name,def)=>{const v=new URLSearchParams(globalThis.location?.search||'').get(name)??def;if(v==='none')return null;
 return Object.fromEntries(v.split(',').map(x=>x.split(':')).filter(x=>x.length===2).map(([k,n])=>{const a=n.split('/').map(Number);return [k,a.length===3?a:a[0]];}).filter(([,n])=>[].concat(n).every(Number.isFinite)));};
export const LIVE_CAP=capTable('livecap','sky:1.6,sunH:1.17/.985/.71');
const BG_CAP=capTable('bgcap','sky:1.4,key:1.6,fill:1.2,sunL:.15,sunH:.15');
// PL3b: the console band's own light (the box group, on the box plate only), warm, strongest at night so the brass
// under the glass gleams and the tape is the brightest paper at the bottom of the page in every sky
const BOX_GAIN={night:12.5,asleep:1,dusk:9.5,day:3,dawn:6,golden:6,festival:10,moonlit:10,snow:7};
const BOX_TINT=[1.22,1,.74];
// PL5 item 4: the share of the box plate's light (every group) the film's last frame shows outside the stage ellipse
// (measured, pl5), and how long the page takes to bring it up to its own level after the hand-over
export const FILM_BOX=+(new URLSearchParams(globalThis.location?.search||'').get('filmbox')??.25),BOX_EASE_MS=+(new URLSearchParams(globalThis.location?.search||'').get('boxease')??2000);
const LAMP_GROUPS=['tree','tea','west','station','garden','hill'];
// PL5: night light at the edges. The warm pool on the plaza and the dark-to-light order stay; the rim of the stage
// gets cool moonlight (k: the sky group's per-pixel gain toward the rim, plate-shaders plRimF) and the outer lamp
// districts burn brighter, so the corners read "dark but readable" with small warm pools of their own.
// Per lighting state, blended by the state weights like the presets (snow by its weather amount). Tuned by measuring
// (pl5 rim sheet); ?rimk= scales every k (0 = the PL4 picture).
export const RIM={
 night:   {k:2.7,west:1.3,station:1.7,garden:1.4,hill:1.9},
 festival:{k:1.6,west:1.2,station:1.45,garden:1.3,hill:1.6},
 moonlit: {k:.8,west:1.1,station:1.3,garden:1.2,hill:1.4},
 snow:    {k:.7,west:1.1,station:1.3,garden:1.2,hill:1.4},
 dusk:    {k:0},day:{k:0},dawn:{k:0},golden:{k:0},asleep:{k:0},
};
export const RIM_RADII=[6.5,14],RIM_TINT=[.85,1,1.35],RIM_EASE_MS=2500;
const RIM_GROUPS=['west','station','garden','hill'];
// PL5 item 6: the box takes a breath on every accepted wish (decision or local guess): from the lantern tree outward
// the lamps and windows dip to about 0.7 and swell back through 1.15 (each lamp over `dur`, the wave front reaching
// the rim after `spread`; about 0.9 s in all), then the show's own light takes over. Never above 1.15: no white flash.
// PL5b: a real theatre cue: deeper (to 0.55), the plaza's own pool (tree lamps, the key, fill and sky) included, the
// deepest point on the plaza at about 0.25-0.3 s, the swell through 1.15, settled at the rim by 1.0 s.
// distance of each lamp group's pool from the lantern tree (model units), for the outward breath and cue timing
const TREE_WARM=(new URLSearchParams(globalThis.location?.search||'').get('treewarm')??'1,.93,.74').split(',').map(Number);
export const TREE_PULSE_CAP=+(new URLSearchParams(globalThis.location?.search||'').get('treecap')??1.25);
const BREATH_REACH={tree:0,tea:3.2,win:4.5,garden:5,station:6,west:6.5,hill:7.5};
export const BREATH_WAVE={dur:1.25,spread:.25,rmax:12,dip:+(new URLSearchParams(globalThis.location?.search||"").get("breathdip")??.3),swell:.15,split:.6};
export function breathWave(age,d){
 if(!(age>=0))return 1;const W=BREATH_WAVE,u=(age-W.spread*Math.min(1,Math.max(0,d)/W.rmax))/W.dur;
 if(u<=0||u>=1)return 1;return u<W.split?1-W.dip*Math.sin(Math.PI*u/W.split):1+W.swell*Math.sin(Math.PI*(u-W.split)/(1-W.split));
}
export function wishAge(s){const q=s?.inputSession;if(!q||!['running','closing'].includes(q.phase)||q.source==='resume'||!Number.isFinite(q.activeAt))return -1;const a=s.time-q.activeAt;return a<=BREATH_WAVE.dur+BREATH_WAVE.spread?a:-1;}
const rimTune=+(new URLSearchParams(globalThis.location?.search||'').get('rimk')??1);
// ceremony: the warm stage spot follows the kind of moment (graded with the show)
const CEREMONY={sky_lanterns:1.7,bon:1.7,shadow:1.3,shadow_play:1.3,far_sea:1.4,sea:1.4,fireworks:1.5,market:1.35,lantern_night:1.25,festival:1.5,reunion:1.3,music:1.3,
 tea:.5,homecoming:.45,stillness:.45,paper_note:.5,rest:.5,train:.7,string:.8,play:1.1};
const rgb=v=>Array.isArray(v)?v:[v,v,v];
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];

// QA: ?boxgain=0 restores the PL3 band light (box weight 1), other values scale the new gain
let boxTune=+(new URLSearchParams(globalThis.location?.search||'').get('boxgain')??1);
// PL3b: the workshop's own light at weight 1 blew the white crew out; PIT_GAIN keeps them cream paper with shape
const PIT_GAIN=+(new URLSearchParams(globalThis.location?.search||'').get('pitgain')??.7);
export function createPlateSky({plates,environment,entities}){
 const items=plates.lamps.items,manifest=plates.manifest;
 const cues=createWishCues(),NO_CUE=cues({}),CUE_GROUPS=(new URLSearchParams(globalThis.location?.search||'').get('cuegroups')??'tea,west,station,win').split(',').filter(Boolean),CUES_ON=new URLSearchParams(globalThis.location?.search||'').get('cues')!=='0',SMALL_LAMPS=+(new URLSearchParams(globalThis.location?.search||'').get('smalllamps')??.25);
 const tree=entities?.get('tree.lantern_tree');const treePos=tree?new THREE.Box3().setFromObject(tree).getCenter(new THREE.Vector3()):new THREE.Vector3();
 // entity lamps: their paper materials (written by life-view / object actions), reference = first frame
 const paper=new Map();
 for(const it of items){if(it.kind!=='lamp'||!it.entity||it.entity==='tree.lantern_tree')continue;const o=entities?.get(it.entity);if(!o)continue;
  if(!paper.has(it.entity)){const ms=[];o.traverse(m=>{if(!m.isMesh)return;for(const x of [].concat(m.userData.plateOriginalMaterial||m.material))if(x?.emissiveIntensity>0)ms.push(x);});paper.set(it.entity,{ms,ref:null});}}
 const zone=it=>Math.max(0,Math.min(11,(it.world.x+7)*.65));
 const isTree=it=>it.group==='tree'&&Math.hypot(it.world.x-treePos.x,it.world.z-treePos.z)<2.2;
 const stats={entityLamps:paper.size,frames:0};let ready=false,lastSnow=-1,lastWet=-1;
 // the film's last frame has the old dark rim: the page starts there and the moonlight arrives over 2.5 s after the
 // hand-over (with the moon and stars coming out); without a film it is simply on
 let rimFrom=window.koyoiFilm&&!window.koyoiFilm.state?.().handed?null:-1e9,rimAmt=0;
 window.koyoiFilm?.handedOver?.then(()=>{rimFrom=performance.now();});
 plates.setRim({k:0,r0:RIM_RADII[0],r1:RIM_RADII[1],center:[treePos.x,treePos.z],tint:RIM_TINT});
 return {
  stats:()=>({...stats,ready}),
  frame(s,{enabled=true}={}){
   if(!enabled)return;stats.frames++;
   if(!ready&&stats.frames>1){for(const p of paper.values())p.ref=p.ms.map(m=>m.emissiveIntensity||1e-6);ready=true;}
   const G=environment.grade(),g=G.g||0,mix=G.mix||{golden:0,festival:0,moonlit:0};
   // the refined sky leaves with the show grade: it used to be dropped whole in the frame the grade reached zero
   const states=stateWeights(G.weights||s.dayWeights||{night:1},{golden:(mix.golden||0)*g,festival:(mix.festival||0)*g,moonlit:(mix.moonlit||0)*g});
   const entries=Object.entries(states).filter(([,w])=>w>1e-6);
   // 1. presets by lighting state
   const out={};const groups=manifest.groups;
   const pick=(k,g2)=>{const P=k==='snow'?SNOW:PRESETS[k]||PRESETS.night;return g2==='box'||g2==='pit'?[1,1,1]:rgb(P[g2]??(LAMP_GROUPS.includes(g2)?P.lamps:0));};
   for(const g2 of groups){const acc=[0,0,0];for(const [k,w] of entries){const v=pick(k,g2);for(let i=0;i<3;i++)acc[i]+=w*v[i];}out[g2]=acc;}
   // the workshop's own light only matters once the town is lifted out of the well (its layers then load)
   {const k=Math.min(1,plates.lift()/.3)*PIT_GAIN;out.pit=out.pit.map(v=>v*k);}
   // asleep (the opening's hand-over), set by the page
   const asleep=plates.asleep();if(asleep>0)for(const g2 of groups){const v=pick('asleep',g2);for(let i=0;i<3;i++)out[g2][i]+=(v[i]-out[g2][i])*asleep;}
   // 2. weather: snow blends toward the SNOW preset; rain lowers the sky and fills and greys them (lamps unchanged)
   const w=G.weights||s.dayWeights||{};const snow=s.eventWeather?.snow??(s.weather==='snow'?1:0),rain=s.eventWeather?.rain??(s.weather==='rain'?1:0);
   // rain also takes light away: a wet evening, the sky and the broad fills lower, the lamps unchanged
   if(rain>0){for(const k of ['sky','fill','sunL','sunH'])out[k]=out[k].map(v=>v*(1-.42*rain));}
   if(snow>0){for(const g2 of groups){const v=pick('snow',g2);for(let i=0;i<3;i++)out[g2][i]+=(v[i]-out[g2][i])*snow;}}
   {let b=entries.reduce((n,[k,x])=>n+x*(BOX_GAIN[k]??BOX_GAIN[SKY_BASE[k]]??1),0);if(asleep>0)b+=(1-b)*asleep;b+=(BOX_GAIN.snow-b)*snow;
    // PL5 item 4: the film's last frame has a much darker surround; the page starts there and eases up over BOX_EASE_MS
    const bt=rimFrom==null?0:Math.min(1,Math.max(0,(performance.now()-rimFrom)/BOX_EASE_MS)),be=bt*bt*(3-2*bt);const bs=FILM_BOX+(1-FILM_BOX)*be;out.bgScale=bs;stats.box={gain:+b.toFixed(2),bgScale:+bs.toFixed(3),ease:+be.toFixed(3)};
    if(boxTune>0)out.boxBG=BOX_TINT.map(t=>t*b*boxTune);}
   const overR=Math.min(1,.45*rain);
   if(overR>0){const l=lum(out.sky)*1.15;out.sky=out.sky.map((v,i)=>v+(l*[.96,.99,1.06][i]-v)*overR);for(const k of ['sunL','sunH'])out[k]=out[k].map(v=>v*(1-.75*overR));out.key=out.key.map(v=>v*(1-.4*overR));}
   // PL5 rim: blended table, eased in after the hand-over, gone while asleep
   let rimK=0,rimD={};{const t=rimFrom==null?0:Math.min(1,Math.max(0,(performance.now()-rimFrom)/RIM_EASE_MS));rimAmt=t*t*(3-2*t)*(1-asleep)*rimTune;
    const r={k:0};for(const g2 of RIM_GROUPS)r[g2]=0;let wsum=0;
    for(const [k,x] of entries){const R=RIM[k]||RIM[SKY_BASE[k]]||{k:0};wsum+=x;r.k+=x*R.k;for(const g2 of RIM_GROUPS)r[g2]+=x*(R[g2]??1);}
    if(wsum>0){r.k/=wsum;for(const g2 of RIM_GROUPS)r[g2]/=wsum;}else for(const g2 of RIM_GROUPS)r[g2]=1;
    if(snow>0){r.k+=(RIM.snow.k-r.k)*snow;for(const g2 of RIM_GROUPS)r[g2]+=(RIM.snow[g2]-r[g2])*snow;}
    rimK=r.k*rimAmt;rimD=r;}
   // 3. ceremony: the narrow warm key follows the moment
   const show=showOf(s),cer=CEREMONY[show]??1;const kc=1+(cer-1)*g;out.key=out.key.map(v=>v*kc);
   // 4. house dimming and breath (globals), plot (globals, local, tree), glow reach (lamps)
   const h=environment.houseLights?.()??1,breath=breathAmount(s),plot=g?lightPlot(s):null;
   const glow=GLOW[s.inputSession?.staging?.glow||s.light]||GLOW.warm,glowGlobal=1+(glow.global-1)*g;
   const globalF=h*(1-breath.dip)*(plot?1+(plot.global-1)*g:1)*glowGlobal;
   // PL5 rim, applied here: shows that dim the house on purpose keep doing so (the rim's extra fades with the dimming)
   {const hd=Math.max(0,Math.min(1,globalF));stats.rim={k:+(rimK*hd*hd).toFixed(3),amount:+rimAmt.toFixed(3),house:+hd.toFixed(3)};
    for(const g2 of RIM_GROUPS){const f=1+(rimD[g2]-1)*rimAmt*hd;out[g2]=out[g2].map(v=>v*f);stats.rim[g2]=+f.toFixed(3);}
    plates.setRim({k:rimK*hd*hd});}
   for(const k of ['sky','key','fill','sunL','sunH'])out[k]=out[k].map(v=>v*globalF);
   // house dimming cools what is left of the sky (the classic shift of key and sky toward blue)
   if(h<1){const c=(1-h)*.42;out.sky=out.sky.map((v,i)=>v*(1-c+c*[.72,.8,.98][i]/.83));}
   const reach=1+(glow.reach-1)*g;
   const local=(environment.localFactor?.()??1)*(plot?1+(plot.local-1)*g:1)*(1+(reach-1)*.8);
   for(const k of LAMP_GROUPS)out[k]=out[k].map(v=>v*local);
   const treeF=plot?(1+(plot.tree-1)*g)/(1+(plot.local-1)*g):1;
   // lead: the tree's "heard you" pulse never lifts its pool past TREE_PULSE_CAP (in a lit scene such as the night market the
   // full x2.1 burned the plaza white for half a second: 5 % of the picture above 245)
   const treePulse=Math.max(1,Math.min(1+1.1*breath.pulse,TREE_PULSE_CAP/Math.max(.001,Math.max(...out.tree)*treeF)));
   out.tree=out.tree.map(v=>v*treeF*treePulse);
   // PL5b breath: the plaza's own pool and the broad light dip with the lamps (the lamps wave outward in setMany)
   // The first response remains visible at dawn, without a second near-black
   // dip just as the daylight textures come in.
   const f=s.dayFade;
   const dawn=f&&(f.to==='day'||f.to==='dawn')?f.from.night+f.from.dusk:0;
   const waveAt=(age,d)=>1+(breathWave(age,d)-1)*(1-.76*dawn);
   const age=wishAge(s);if(age>=0){const b=waveAt(age,2.5);for(const k of ['sky','key','fill','sunL','sunH'])out[k]=out[k].map(v=>v*b);
    // the plaza's own pool breathes too: each lamp group by its distance from the tree (the wave goes outward)
    for(const [k,d] of Object.entries(BREATH_REACH))if(out[k])out[k]=out[k].map(v=>v*waveAt(age,d));}
   // PL5b small wishes: the lamp districts come down a little with the house, so the pushed-in picture keeps its
   // highlights (under 1.5 % above 245 at 1.4x)
   {const e=smallWishEnvelope(s);if(e>0){const f=1-SMALL_LAMPS*e;for(const k of LAMP_GROUPS)out[k]=out[k].map(v=>v*f);if(out.win)out.win=out.win.map(v=>v*f);}}
   // PL5b tag cues (wish-cues.mjs): festival blackout, snow sweep, market shop-front swell
   const c=CUES_ON?cues(s):NO_CUE;{stats.cue=c.kind?{kind:c.kind,all:+c.all.toFixed(3),warm:+c.warm.toFixed(3),sweep:+c.sweep.toFixed(3)}:null;
    if(c.all!==1)for(const k of (c.allGlobal?['sky','key','fill','sunL','sunH']:Object.keys(out).filter(k=>k!=='boxBG')))if(Array.isArray(out[k]))out[k]=out[k].map(v=>v*c.all);
    // market: the shop fronts, station and windows go to about 1.3 x their REST level (the market's light plot dims
     // the far lamp groups by `local`; the cue lifts them back past rest, warmer), each as the wave reaches it
     if(c.warm!==1)for(const k of CUE_GROUPS)if(out[k]){const r=k==='win'?1:local;out[k]=out[k].map((v,i)=>v+(v/r*(1+(c.warm-1)*[1,.8,.5][i])-v)*c.reach[k]);}
    // the wave starts at the tree: its pool turns warmer (hue, not brighter) as the market opens
     if(c.kind==='market')out.tree=out.tree.map((v,i)=>v*(1+(TREE_WARM[i]-1)*c.reach.tree));
    // greeting: the tree's own pool leads each swell
     if(c.tree!==1)out.tree=out.tree.map(v=>v*c.tree);
    // sunrise: the low sun group rises over its dawn level
     if(c.sun&&Array.isArray(out.sunL))out.sunL=out.sunL.map((v,i)=>v+c.sun[i]);
    plates.setSweepTint?.(c.sweepTint||null);plates.setSweep?.(c.sweepFront,c.sweep,c.sweepBand||0);}
   // Follow the actors from the source of the wish to its destination.
   const response=relay(s);
   if(response?.light){
    for(const group of response.route){
     const extra=district(response,group);
     if(!out[group]||!extra)continue;
     const tint=response.sea||response.rain?[.38,.80,1]:[1,.65,.28];
     out[group]=out[group].map((v,i)=>v+extra*tint[i]*Math.max(v,.24));
    }
   }
   const moment=s.inputSession,accent=momentLevel(moment,s.time);
   const mAge=s.time-(moment?.activeAt??s.time);
   const season=moment?.moment==='maple'?accent:0;
   plates.setSeason?.(season,-17+Math.min(1,mAge/4.75)*36);
   if(season>0){
    const w=season*Math.min(1,mAge/2.8);
    out.sunL=out.sunL.map((v,i)=>v+w*[.57,.23,.026][i]);
    out.sky=out.sky.map((v,i)=>v*(1-w*[.15,.29,.26][i]));
   }
   if(moment?.moment==='stillWater'&&accent>0){
    const w=accent*Math.min(1,mAge/2.45);
    for(const k of ['sky','key','fill','sunH','sunL'])out[k]=out[k].map(x=>x*(1-w*.33));
    for(const k of ['tea','station','hill','west'])out[k]=out[k].map(x=>x*(1-w*.22));
   }
   if(c.kind==='sunrise'||c.kind==='market'){
    // The original window light and the district response overlap for
    // a beat. Reduce that extra lift without changing the idle exposure.
    const peak=Math.min(1,Math.max(0,mAge/.85))*Math.max(0,Math.min(1,(4.9-mAge)/2.6));
    for(const k of ['station','win','tea'])out[k]=out[k].map(v=>v*(1-peak*(k==='station'?.24:.145)));
   }
   if(moment?.moment==='coolAir'&&accent>0){
    const u=accent*Math.min(1,mAge/1.5);
    out.sky=out.sky.map((v,i)=>v*(1+u*[-.32,.08,.36][i]));
    out.garden=out.garden.map((v,i)=>v*(1+u*[.04,.42,.78][i]));
   }
   // CP68: visitors from the side stage (crossings.mjs) are seen because the town goes quiet for them
   if(mood.amount>.001){
    const a=mood.amount*(1-.6*Math.min(1,(states.day||0)+.5*(states.dawn||0)));stats.hush=+a.toFixed(3);
    for(const k of Object.keys(out)){if(!Array.isArray(out[k])||k==='boxBG')continue;const own=k==='tree'?.86:LAMP_GROUPS.includes(k)||k==='win'?.62:k==='sky'?.50:1;out[k]=out[k].map((v,i)=>v*(1-a*own)*(k==='sky'||k==='fill'?1+(mood.tint[i]-1)*Math.min(1,a*1.4):1));}
    if(Array.isArray(out.boxBG))out.boxBG=out.boxBG.map(v=>v*(1-.35*a));
   }else stats.hush=0;
   if(BG_CAP)out.bgCap=BG_CAP;
   if(LIVE_CAP)out.liveCap=LIVE_CAP;
   stats.tree=+Math.max(...out.tree).toFixed(3);
   const day=((states.day||0)+.52*(states.dawn||0))*(1-overR);
   plates.setDaylight?.(day,environment.skyBody?.());
   plates.setWeights(out);
   // 5. per window and per lamp, as the classic code wrote their paper
   const windowSky=entries.reduce((n,[k,x])=>n+x*SHOW_SKIES[k].windows,0),lampSky=entries.reduce((n,[k,x])=>n+x*SHOW_SKIES[k].lamps,0);
   const windowShare=entries.reduce((n,[k,x])=>n+x*(SHOW_SKIES[k].windowFrac??1),0),litShare=Math.min(1,glow.windows*(g?1+(windowShare-1)*g:1));
   const plotted=(kind,x,z)=>plot?1+(plotFactor(plot,kind,x,z)-1)*g:1;
   const wave=it=>age<0?1:waveAt(age,Math.hypot(it.world.x-treePos.x,it.world.z-treePos.z));stats.breath=age<0?null:+age.toFixed(2);
   // PL5b market cue: shop windows and lamps beyond the market's near pool come up past the light plot's far dimming to
   // about c.warm (x their rest), each as the wave from the tree reaches it; the near pool and the tree keep theirs
   const lift=(it,kind)=>{if(c.kind!=='market'||age<0)return 1;const pf=plotted(kind,it.world.x,it.world.z);if(pf>=c.warm)return 1;
    const d=Math.hypot(it.world.x-treePos.x,it.world.z-treePos.z),t=Math.max(0,Math.min(1,(age-d/12*.6)/.45)),e=t*t*(3-2*t)*c.reach.tea;return 1+(c.warm/pf-1)*e;};
   const lampPath=response?.light&&response.age<6?response:null;
   const responseAt=it=>{
    if(!lampPath)return 1;
    const {x,z}=it.world;
    const zone=z>5?'station':x<-4.3?'west':z< -3.1&&x<2?'tea':x>3&&z< -5?'hill':x>3?'garden':'tree';
    return 1+district(lampPath,zone)*.8;
   };
   plates.lamps.setMany(it=>{
    if(it.kind==='window'){const lit=windowLit(it.index,litShare);const f=(1+((windowSky*(.16+.84*lit))-1)*g)*plotted('windows',it.world.x,it.world.z)*wave(it)*lift(it,'windows')*responseAt(it)*windowResponse(s.inputSession,s.time,it.world.x,it.world.z,it.index)*lampHush(it.world.x,it.world.z);return Math.round(f*128)/128;}
    const p=paper.get(it.entity);
    if(p&&p.ref){let r=0;p.ms.forEach((m,i)=>r=Math.max(r,(m.emissiveIntensity||0)/p.ref[i]));return Math.round(r*wave(it)*lampHush(it.world.x,it.world.z)*128)/128;}
    const pos=[it.world.x,it.world.y,it.world.z];
    let f=(1+(lampSky*glow.lamps-1)*g)*plotted(isTree(it)?'local':'lamps',it.world.x,it.world.z)*lanternLightFactor(s,pos)*(1+.48*streetLampWave(s,zone(it)));
    if(isTree(it))f*=1+.82*(treePulse-1);else f*=lift(it,'lamps');
    f*=wave(it)*responseAt(it)*(isTree(it)?1:lampHush(it.world.x,it.world.z));
    return Math.round(f*128)/128;
   });
   // 6. weather on the paint
   const cover=Math.round((s.eventWeather?.cover||0)*200)/200;if(cover!==lastSnow){lastSnow=cover;plates.setSnow(cover);}
   const wet=Math.round(Math.min(1,wetness(s))*100)/100;if(wet!==lastWet){lastWet=wet;plates.setWet(wet);}
   // 7. the box lining (BG sky) takes the backdrop's tint, haze and wish ink
   const u=environment.uniforms;if(u)plates.setBackdrop({tint:u.skyTint.value.toArray(),haze:u.hazeAmount.value,hazeColor:u.hazeColor.value.toArray(),ink:u.wishInk.value.toArray(),inkAmount:u.wishAmount.value});
  },
 };
}
