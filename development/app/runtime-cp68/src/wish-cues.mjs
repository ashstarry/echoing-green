import {FIREWORK_BURSTS} from './firework-score.mjs';
// PL5b: the first second of the four tag wishes, as light cues on the whole house (plate-sky applies them).
// - fireworks: the house goes down to about 0.5 within 0.8 s (the blackout before the show). The show's own clock opens
//   the first shell 0.5 s after the wish (FIREWORK_BURSTS, shared with the sound; not moved), so the house holds at 0.5
//   through the first two shells, eases to 0.7 for the rest of the show (the watchers stay readable) and comes back
//   up as the show ends
// - snow: a cool sweep across the house from the lid downwards (back to front) in the first second, held for a moment
//   while the snow comes in, then handed to the snow light
// - market: the shop fronts and the station swell warm from the tree outward (peak 1.55 x rest at about 0.75 s, settling at
//   about 1.3 x rest by 2 s; plate-sky lifts them back past the market light plot's far dimming) and stay while it lasts;
//   the broad house light (sky, key, fill, sun) settles to 0.62 around them
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export const CUE={blackout:.5,blackoutIn:.8,blackoutHold:.7,blackoutOut:1.5,sweepMs:.9,sweepHold:2.2,sweepOut:2,warm:+(new URLSearchParams(globalThis.location?.search||"").get("marketwarm")??1.2),warmPeak:1.6,warmAt:.4,warmIn:.4,warmSettle:1.6,marketHouse:+(new URLSearchParams(globalThis.location?.search||"").get("markethouse")??.62),marketHold:+(new URLSearchParams(globalThis.location?.search||"").get("markethold")??.4),
 dawnMs:2.4,dawnHold:4.2,dawnOut:3.5,dawnSun:(new URLSearchParams(globalThis.location?.search||"").get("dawnsun")||"1.45,.82,.33").split(",").map(Number),dawnSunHold:8,dawnSunOut:5,dawnTint:(new URLSearchParams(globalThis.location?.search||"").get("dawntint")||"1.32,1.07,.74").split(",").map(Number),
 spotHouse:+(new URLSearchParams(globalThis.location?.search||"").get("spothouse")??.66),chase:+(new URLSearchParams(globalThis.location?.search||"").get("chase")??1.75),
 chaseLap:+(new URLSearchParams(globalThis.location?.search||"").get("chaselap")??2.4),
 chaseShade:(new URLSearchParams(globalThis.location?.search||"").get("chaseshade")||".16,.22,.42").split(",").map(Number),
 relay:+(new URLSearchParams(globalThis.location?.search||"").get("relay")??1.9),relayHouse:+(new URLSearchParams(globalThis.location?.search||"").get("relayhouse")??.56),
 hearth:+(new URLSearchParams(globalThis.location?.search||"").get("hearth")??1.6),hearthHouse:+(new URLSearchParams(globalThis.location?.search||"").get("hearthhouse")??.66),hearthHold:.55,
 helloNod:+(new URLSearchParams(globalThis.location?.search||"").get("hellonod")??.3),
 hello:+(new URLSearchParams(globalThis.location?.search||"").get("hello")??2),helloAt:1.0,helloLen:.8,helloGap:.85,helloTree:.6,helloDip:+(new URLSearchParams(globalThis.location?.search||"").get("hellodip")??.38),helloHold:.3};
// distance of each district from the tree (model units), for the outward timing of the market swell
const REACH_AT={tree:0,tea:3.2,win:4.5,station:6,west:6.5};
export function cueKind(s){
 const q=s?.inputSession;if(!q||!['running','closing'].includes(q.phase)||q.source==='resume'||!Number.isFinite(q.activeAt))return null;
 const e=s.sceneEvent,ev=e&&q.sceneId===e.id?e.kind:null,show=q.staging?.show||null;
 if(ev==='festival'||show==='fireworks')return 'fireworks';
 if(ev==='snow'||show==='paper_snow'||(q.items||[]).some(i=>i.kind==='macro'&&i.target==='weather'&&i.action==='snow'))return 'snow';
 if(ev==='market'||ev==='supper'||show==='market')return 'market';
 // first light: the morning show's dawn light looks much like dusk from afar, so the sun visibly crosses the town
 if(show==='morning'&&!q.staging?.guard?.lightsUnchanged)return 'sunrise';
 // a greeting has no tag show of its own, and at night its lantern street looks like the town at rest from afar:
 // the town answers with its lights (two warm swells from the lantern tree outward, like a hand waved twice)
 if(q.staging?.reading==='greeting'&&!q.staging.guard?.othersUnchanged&&!q.staging.guard?.lightsUnchanged)return 'greeting';
 // love, missing someone, loneliness (the reunion show): from afar the neighbours walking to each other is too small to
 // see, so the homes answer first: the house light sinks and every window beats twice like a heart, then stays lit
 // lanterns asked for by name (not a greeting): the lamps come on district by district, from the tree outward, and stay
 if(show==='lantern_night'&&!q.staging?.guard?.lightsUnchanged)return 'relay';
 if(show==='reunion'&&!q.staging?.guard?.lightsUnchanged)return 'hearth';
 // a song: from afar a guitarist under the tree is a dot, so the house goes down and the tree becomes the lit stage,
 // its pool swaying with the tune
 if(show==='music'&&!q.staging?.guard?.lightsUnchanged)return 'spot';
 // play (also what nonsense gets): a game of tag in light, the districts' lamps popping one after another round the town
 if(show==='play'&&!q.staging?.guard?.lightsUnchanged)return 'chase';
 return null;
}
export function createWishCues(){
 const none={kind:null,all:1,warm:1,tree:1,reach:{tree:1,tea:1,west:1,station:1,win:1},sweep:0,sweepFront:0,sweepBand:0,sweepTint:null,sun:null};
 let held=null;
 return function cues(s){
  const kind=cueKind(s);if(!kind){held=null;return none;}
  const q=s.inputSession,age=s.time-q.activeAt,out={...none,kind,reach:{...none.reach}};
  if(kind==='fireworks'){
   const down=1-(1-CUE.blackout)*ease(age/CUE.blackoutIn);
   const started=s.festivalStarted>=q.activeAt-.25?s.festivalStarted:null,live=started!=null&&s.festivalUntil>s.time&&s.festivalStop==null;
   const second=started==null?Infinity:started+FIREWORK_BURSTS[1];
   const mid=ease((s.time-second)/CUE.blackoutOut)*(CUE.blackoutHold-CUE.blackout);
   if(live||started==null){held=null;out.all=down+mid;}
   else{held??=s.time;out.all=Math.min(1,down+mid+(1-CUE.blackoutHold)*ease((s.time-held)/CUE.blackoutOut));}
  }else if(kind==='snow'){
   out.sweepFront=ease(age/CUE.sweepMs);
   out.sweep=1-ease((age-CUE.sweepHold)/CUE.sweepOut);
  }else if(kind==='sunrise'){
   // a band of gold light travels from the lid (the far side) to the front in about 2.4 s, stays while the town
   // wakes, then lets go into the morning light
   out.sweepFront=ease(age/CUE.dawnMs);out.sweep=ease(age/.5)*(1-ease((age-CUE.dawnHold)/CUE.dawnOut));out.sweepTint=CUE.dawnTint;
   // and the low sun itself (the baked low-sun light, with its long shadows) comes up behind the band and eases away
   {const k=ease((age-.5)/2.6)*(1-ease((age-CUE.dawnSunHold)/CUE.dawnSunOut));out.sun=CUE.dawnSun.map(v=>v*k);}
  }else if(kind==='market'){
   const closing=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1;
   // each district swells as the wave reaches it, overshoots a little (the cue lands) and settles at about 1.3
   const settle=ease((age-.9)/CUE.warmSettle);out.warm=CUE.warmPeak+(CUE.warm-CUE.warmPeak)*settle;
   // PL5c item 5: after the swell the lift keeps only CUE.marketHold of its way from the market plot back up to
   // c.warm x rest: the fronts stay warmer than the plot dims them, with steady highlights under 1.8 % (was the full way)
   const hold=1-(1-CUE.marketHold)*settle;
   for(const [k,d] of Object.entries(REACH_AT))out.reach[k]=ease((age-CUE.warmAt-d/12*.5)/CUE.warmIn)*closing*hold;
   // the broad house light settles a little lower around the lit shop fronts (contrast, not a blackout)
   out.all=1-(1-CUE.marketHouse)*ease((age-.3)/.6)*closing;out.allGlobal=true;
  }else if(kind==='hearth'){
   const closing=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1;
   const beat=u=>u>0&&u<1?Math.sin(Math.PI*u)**2:0,t=age-.9;
   // lub-dub, lub-dub: two pairs of beats, the second of each pair softer; then the windows simply stay warm
   const pulse=Math.max(beat(t/.42),.7*beat((t-.46)/.42),beat((t-1.7)/.42),.7*beat((t-2.16)/.42));
   const level=Math.max(pulse,CUE.hearthHold*ease((age-3.2)/1.4))*closing;
   out.warm=CUE.hearth;out.reach.win=level;out.reach.west=level;out.reach.tea=0;out.reach.station=0;out.reach.tree=level;
   out.tree=1+.3*pulse*closing;
   out.all=1-(1-CUE.hearthHouse)*ease((age-.3)/.9)*closing;out.allGlobal=true;
  }else if(kind==='relay'){
   const closing=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1,bump=u=>u>0&&u<1?Math.sin(Math.PI*u)**2:0;
   out.warm=CUE.relay;
   // each district arrives with a small overshoot and settles lit (one by one: about 0.4 s per model unit from the tree)
   for(const [k,d] of Object.entries(REACH_AT)){const u=(age-.8-d*.4)/.55;out.reach[k]=(ease(u)*.8+.35*bump(u*.7))*closing;}
   out.tree=1+.28*out.reach.tree;
   out.all=1-(1-CUE.relayHouse)*ease((age-.3)/1)*closing;out.allGlobal=true;
  }else if(kind==='spot'){
   const closing=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1;
   out.all=1-(1-CUE.spotHouse)*ease((age-.3)/1.2)*closing;out.allGlobal=true;
   out.tree=1+(.3+.14*(.5+.5*Math.sin((age-1.5)*Math.PI*1.6)))*ease((age-.6)/1.2)*closing;
  }else if(kind==='chase'){
   const bump=u=>u>0&&u<1?Math.sin(Math.PI*u)**2:0;
   out.warm=CUE.chase;
   ['tree','tea','station','west','win'].forEach((k,i)=>{out.reach[k]=Math.max(bump((age-.9-i*.26)/.5),bump((age-2.5-i*.26)/.5),bump((age-4.1-i*.26)/.5));});
   out.tree=1+.45*out.reach.tree;
   // by day the lamps hardly show: the same game as a soft shadow that runs across the town three times, back to front
   // (as if something large and friendly had flown over)
   {const lap=Math.floor((age-.9)/CUE.chaseLap),u=(age-.9)/CUE.chaseLap-lap;if(age>.9&&lap<3){out.sweepFront=u*1.6;out.sweep=1;out.sweepBand=6;out.sweepTint=CUE.chaseShade;}}
  }else if(kind==='greeting'){
   // after the breath (about 1 s) the town waves back three times: each wave is a swell of the lamps travelling outward
   // from the lantern tree while the broad house light dips under it (so the swell reads from afar); then the lamps
   // stay a little warmer for as long as the answer lasts, as if the town were still smiling
   const bump=u=>u>0&&u<1?Math.sin(Math.PI*u)**2:0,closing=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1;
   const waves=t0=>Math.max(bump((age-t0)/CUE.helloLen),bump((age-t0-CUE.helloGap)/CUE.helloLen),bump((age-t0-2*CUE.helloGap)/CUE.helloLen));
   const hold=CUE.helloHold*ease((age-CUE.helloAt-2*CUE.helloGap-CUE.helloLen)/1.2)*closing,w0=waves(CUE.helloAt);
   out.warm=CUE.hello;
   for(const [k,d] of Object.entries(REACH_AT))out.reach[k]=Math.max(waves(CUE.helloAt+d/12*.45),hold);
   out.tree=1+CUE.helloTree*out.reach.tree;
   // by day the lamps hardly show: the whole town nods instead (a soft dip of all its light with each wave)
   const w=s.dayWeights,day=w?(w.day||0)+(w.dawn||0):(s.day_phase==='day'||s.day_phase==='dawn'?1:0);
   if(day>.5)out.all=1-CUE.helloNod*day*w0;
   else{out.all=1-Math.max(CUE.helloDip*w0,.5*CUE.helloDip*hold/CUE.helloHold);out.allGlobal=true;}
  }
  return out;
 };
}
