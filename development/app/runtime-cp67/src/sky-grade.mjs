import {SKY_BASE} from './show-palettes.mjs';
import {FIREWORK_BURSTS} from './firework-score.mjs';
export {SKY_BASE,SKY_STATES} from './show-palettes.mjs';
// VF2: each sky is a lighting state of the whole town while a show plays. The idle town keeps its own
// profiles (environment-view); a show blends toward these over about two seconds and releases the same way
// after its bow. Values are absolute light levels, chosen by eye against the 1440x900 whole-town view.
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export const GRADE_SECONDS=2;
export const BOW_SECONDS=1.6;
// hemi/key/fill/bounce/ambient intensities, local point-lamp factor, key and sky colours, hemisphere ground,
// lamp (lanterns) and window emission factors, and the key light direction (null keeps the idle direction).
export const SHOW_SKIES={
 // A show at dusk deepens the idle dusk a little and warms its key; glow, wind and air then carry the difference.
 dusk:{hemi:.66,key:1.9,fill:.54,bounce:.36,ambient:.07,local:1.1,keyColor:0xffc58c,sky:0xaab8db,ground:0xa8643a,lamps:1,windows:1,stars:1,dir:null,shadow:3},
 night:{hemi:.46,key:.80,fill:.50,bounce:.07,ambient:.045,local:1.0,keyColor:0xa8bcef,sky:0x7f97cf,ground:0x3a3446,lamps:1.18,windows:1.22,stars:1.45,dir:[6,15,6],shadow:3},
 day:{hemi:1.22,key:3.05,fill:.66,bounce:.22,ambient:.10,local:.18,keyColor:0xfff3e0,sky:0xdbe6f2,ground:0x9c8a76,lamps:.22,windows:.12,stars:.2,dir:[-5,19,4],shadow:1.4},
 // VF3: dawn now rises in the east (right of the view) and stays pale rose, so it never reads as the golden afternoon.
 dawn:{hemi:1.3,key:3.4,fill:.56,bounce:.24,ambient:.085,local:.42,keyColor:0xffc8a4,sky:0xe6d4e2,ground:0x8e7276,lamps:.45,windows:.32,stars:.55,dir:[15,7,5],shadow:2.2},
 // VF3 refinements. Golden: late afternoon, a low honey sun from the west, long soft shadows, lamps just waking.
 golden:{hemi:1.0,key:5.6,fill:.34,bounce:.5,ambient:.08,local:.50,keyColor:0xffb766,sky:0xf2cfa6,ground:0xb47844,lamps:.62,windows:.55,stars:.12,dir:[-14,8.5,2],shadow:2.4,windowFrac:.5},
 // Festival: a lit festive night, warm paving, every lamp and window on; brighter than night, still night.
 festival:{hemi:.60,key:.95,fill:.50,bounce:.16,ambient:.055,local:1.35,keyColor:0xffb88c,sky:0xa98aa8,ground:0x6e4434,lamps:1.38,windows:1.32,stars:1,dir:[4,15,8],shadow:3,windowFrac:2},
 // Moonlit: a clear cold night. Silver light from behind the town, few windows, low lamps; warm things glow against it.
 moonlit:{hemi:.52,key:1.2,fill:.42,bounce:.04,ambient:.05,local:.55,keyColor:0xd2e2ff,sky:0x86bccf,ground:0x2c3947,lamps:.55,windows:.48,stars:1.8,dir:[-3,12,-12],shadow:2.4,windowFrac:.38,moon:1.45,moonGlow:1.8}
};
export const SKY_VARIANTS=['golden','festival','moonlit'];
// Snow (and rain, a little) flattens the light into an overcast: no hard shadows, bright soft sky.
export const OVERCAST={hemi:1.55,key:.75,fill:.62,bounce:.18,ambient:.12,keyColor:0xf2f4f8,sky:0xe7ecf3,ground:0xb5b0b0,shadow:5};
// Backdrop tint per sky, multiplied into the paper room behind the town.
export const BACKDROP_TINT={dusk:[.94,.9,.97],night:[.62,.72,1.02],day:[1.18,1.2,1.22],dawn:[1.5,1.24,1.1],
 golden:[1.58,1.12,.74],festival:[1.34,.70,.80],moonlit:[.5,1.0,1.12]};
// A faint amber haze low behind the festival town (colour, amount).
export const HAZE={festival:[[1,.62,.30],.34],golden:[[1,.78,.52],.16]};
// Glow: how far lamp pools reach and how many windows are lit. Bright means more lamps, not more exposure.
export const GLOW={soft:{reach:.80,windows:.50,lamps:.82,global:.88},warm:{reach:1,windows:.80,lamps:1,global:1},bright:{reach:1.18,windows:1,lamps:1,global:1.02}};
export function gradeTarget(s){
 const q=s.inputSession,st=q?.staging;
 // "Only this" and an explicit lights lock keep the surroundings exactly as they are.
 if(!q||!['running','closing'].includes(q.phase))return 0;
 if(st?.guard?.othersUnchanged||st?.guard?.lightsUnchanged)return 0;
 // A ledge tag or trial has no staging; it counts as a show when it opened a scene or a set piece of its own.
 if(!st&&!(s.sceneEvent&&q.sceneId&&s.sceneEvent.id===q.sceneId)&&!(q.id&&[s.setPiece,s.retiringPiece].some(p=>p&&String(p.id).startsWith(q.id))))return 0;
 if(q.phase==='closing'&&s.time-(q.closingAt??s.time)>BOW_SECONDS)return 0;
 return 1;
}
export function createGrade(){
 let value=0,last=null,target=0;
 return {frame(s){
  target=gradeTarget(s);
  // Interpolated frames can step a fraction of a tick backwards; only a real reset snaps.
  if(last===null||s.time<last-1||s.time-last>5){value=target;last=s.time;}
  else if(s.time>last){value=Math.max(0,Math.min(1,value+Math.sign(target-value)*Math.min(Math.abs(target-value),(s.time-last)/GRADE_SECONDS)));last=s.time;}
  return ease(value);
 },value:()=>ease(value)};
}
// Stable per-window choice: which windows stay lit for a given glow.
export function windowLit(index,fraction){const u=((index*0.6180339887)+.137)%1;return u<fraction?1:0;}
// VF2 breath: the instant a sentence is sent the house lights dip (0.3 s down), hold until the answer arrives
// (at most 1.2 s) and come back; the lantern tree's lamps pulse once. At night the lamps carry the response while the sky stays legible.
export const BREATH={dip:.5,down:.3,minHold:.55,maxHold:1.2,up:.45};
export function breathAmount(s){
 const q=s.inputSession;if(!q?.listenStarts||!Number.isFinite(q.started))return {dip:0,pulse:0};
 const age=s.time-q.started;if(age<0||age>BREATH.maxHold+BREATH.up)return {dip:0,pulse:0};
 const answered=q.phase==='listening'?null:(q.activeAt??s.time)-q.started;
 const release=Math.min(BREATH.maxHold,Math.max(BREATH.minHold,answered??Infinity));
 const down=ease(age/BREATH.down),up=age<release?0:ease((age-release)/BREATH.up);
 const p=Math.max(0,Math.min(1,(age-.22)/.7));
 // Use the visible sky, including while the wish is still being heard.
 // Switching at the instant a dawn answer arrives would cause a flash.
 const dark=(s.dayWeights?.night||0)+.70*(s.dayWeights?.dusk||0);
 return {dip:BREATH.dip*(1-.78*dark)*down*(1-up),pulse:Math.sin(Math.PI*p)};
}

// VF3: a show's refined sky (golden / festival / moonlit) blends in over GRADE_SECONDS on top of its base phase.
// Between shows the mix holds, so the release back to idle (grade 0) is the only change and nothing snaps.
// A ledge tag or trial has no staging: its show is read from the scene or set piece it opened.
export function showOf(s){
 const st=s.inputSession?.staging;if(st)return st.show||null;
 if([s.setPiece,s.retiringPiece].some(p=>p?.kind==='sea'))return 'far_sea';
 if([s.setPiece,s.retiringPiece].some(p=>p?.kind==='sky'))return 'sky_lanterns';
 return ({market:'market',supper:'market',festival:'fireworks',lantern:'lantern_night'})[s.sceneEvent?.kind]||null;
}
const TAG_SKY={market:'festival',sky_lanterns:'moonlit',far_sea:'moonlit'};
export function variantTarget(s){
 if(!gradeTarget(s))return null;
 const st=s.inputSession?.staging,sky=st?st.sky:TAG_SKY[showOf(s)];
 return SKY_VARIANTS.includes(sky)?sky:'';
}
export function createVariantMix(){
 const mix={golden:0,festival:0,moonlit:0};let last=null;
 return {frame(s){
  const target=variantTarget(s);
  if(last===null||s.time<last-1||s.time-last>5){if(target!==null)for(const k of SKY_VARIANTS)mix[k]=Number(k===target);last=s.time;}
  else if(s.time>last){const d=(s.time-last)/GRADE_SECONDS;last=s.time;if(target!==null)for(const k of SKY_VARIANTS){const t=Number(k===target);mix[k]+=Math.sign(t-mix[k])*Math.min(Math.abs(t-mix[k]),d);}}
  return mix;
 },mix:()=>({...mix})};
}
// The four day-phase weights spread over the seven lighting states: a variant takes its share from its base.
export function stateWeights(dayWeights,mix){
 const w={dawn:0,day:0,dusk:0,night:0,golden:0,festival:0,moonlit:0,...dayWeights};
 const night=(mix.festival||0)+(mix.moonlit||0),scale=night>1?1/night:1;
 for(const v of SKY_VARIANTS){const b=SKY_BASE[v],m=(mix[v]||0)*(b==='night'?scale:1),moved=(dayWeights[b]||0)*m;w[v]+=moved;w[b]-=moved;}
 return w;
}

// VF3 light plots: each night show lights the town its own way, so two shows under the same backdrop still differ.
// Factors multiply lamps (lantern paper), windows and the local point lamps; `near` keeps one place lit.
// Positions are three.js world x/z. Applied with the show grade, so idle is untouched.
export const LIGHT_PLOTS={
 // VF5: the far screen is the stage; the town steps back a little (lamps and windows lower, never dark).
 far_sea:{windows:.62,lamps:.72,local:.66,tree:.6,global:.94},
 // The lantern strings are the light: an even chain of warm points, windows low, pools modest.
 lantern_night:{windows:.3,lamps:.85,local:.5,tree:.7,global:.82},
 // The town nearly silver; the rising lanterns (their own lamp) are the warm things.
 sky_lanterns:{windows:.55,lamps:.42,local:.36,tree:.5},
 // The restaurant street blazes, the far side of the plaza stays calmer.
 // VF4: the paving between the tree and the counters blew out where the restaurant and tree pools overlap; the
 // blaze now lives more in the lamps and windows and less in the flat pool light on the paving.
 market:{windows:.5,lamps:.72,local:.5,tree:.66,near:{at:[-1.7,-4.258281338],r:3.6,windows:1.5,lamps:1.7,local:1.35}},
 // One window and one doorway warm, everything else low.
 homecoming:{windows:.1,lamps:.24,local:.16,tree:.28,global:.72,near:{at:[-6.4,1.226291549],r:3,windows:1.5,lamps:1.3,local:1.7}},
 // VF4: tea is the warm centre against the cool rain: the counter's awning lamps and windows by the cup glow, the
 // tree and the far side step back.
 tea:{windows:.55,lamps:.6,local:.5,tree:.36,global:.86,near:{at:[-2.4,-2.558281338],r:2.8,windows:1.35,lamps:1.7,local:1.15}},
 // "Quiet": the town holds its breath. Lamps down to embers, most windows dark, the house at about 0.6: the moon and
 // the tree's low pool carry the picture, so the hush reads from across the room (it used to look like the town at rest).
 stillness:{windows:.2,lamps:.36,local:.3,tree:.55,global:.6},
 // House lights and lamps at about half while bursts are in the air; the sky is the stage.
 fireworks:{windows:.5,lamps:.5,local:.45,tree:.5,global:.7,air:true}
};
// 0..1 while bursts are in the air (the score is dense, so one envelope over the whole volley).
export function fireworksAir(s){
 if(!(s.festivalUntil>s.time)||!Number.isFinite(s.festivalStarted))return 0;
 const age=s.time-s.festivalStarted,stop=s.festivalStop==null?Infinity:s.festivalStop-s.festivalStarted;
 const last=Math.min(stop,FIREWORK_BURSTS[FIREWORK_BURSTS.length-1])+3.2;
 return ease((age+.2)/.8)*(1-ease((age-last)/1.6));
}
// VF6: tea in the rain is one warm corner on a cold wet evening: away from the counter the town sinks further and
// cools (lamps, windows and pools lower), while the counter's awning lamps and windows by the cup burn brighter.
export const TEA_RAIN={windows:.36,lamps:.42,local:.3,tree:.22,global:.68,near:{at:[-2.4,-2.558281338],r:2.7,windows:1.55,lamps:2.1,local:1.4}};
export function wetness(s){return Math.max(s.eventWeather?.rain??0,s.weather==='rain'?1:0);}
function mixPlot(a,b,k){const m=(x,y)=>x+(y-x)*k;return {...a,windows:m(a.windows,b.windows),lamps:m(a.lamps,b.lamps),local:m(a.local,b.local),tree:m(a.tree??a.local,b.tree),global:m(a.global??1,b.global),near:{at:b.near.at,r:m(a.near.r,b.near.r),windows:m(a.near.windows,b.near.windows),lamps:m(a.near.lamps,b.near.lamps),local:m(a.near.local,b.near.local)}};}
export function lightPlot(s){
 let plot=LIGHT_PLOTS[showOf(s)];if(!plot)return null;
 if(showOf(s)==='tea'){const wet=Math.min(1,wetness(s));if(wet>0)plot=mixPlot(plot,TEA_RAIN,wet);}
 const k=plot.air?fireworksAir(s):1;if(!k)return null;
 const at=(f)=>1+(f-1)*k;
 return {windows:at(plot.windows),lamps:at(plot.lamps),local:at(plot.local),tree:at(plot.tree??plot.local),global:at(plot.global??1),
  near:plot.near&&{...plot.near,windows:at(plot.near.windows),lamps:at(plot.near.lamps),local:at(plot.near.local)}};
}
// Factor for something at world x/z under a plot (kind: windows | lamps | local).
export function plotFactor(plot,kind,x,z){
 if(!plot)return 1;const far=plot[kind];if(!plot.near)return far;
 const d=Math.hypot(x-plot.near.at[0],z-plot.near.at[1]),r=plot.near.r,w=1-ease((d-r*.55)/(r*.45));
 return far+(plot.near[kind]-far)*w;
}
// VF3 wind: the stronger, show-specific wind look (lean, quicker sway, slanted drift) belongs to shows only, so
// the idle town keeps its old gentle motion exactly. Each view owns one of these and mixes old -> new by it.
export function createShowWind(){
 const g=createGrade();
 return s=>g.frame(s);
}
