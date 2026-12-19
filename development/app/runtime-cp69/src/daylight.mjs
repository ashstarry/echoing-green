// Daylight is part of the saved simulation clock. The world can react
// immediately; sunlight and lamps take a few seconds to arrive together.
const phases=['night','dawn','day','dusk'];
const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=unit(x);return t*t*(3-2*t);};

export function daylightBlend(from,to,t){
 const daylight=(from.day||0)+(from.dawn||0);
 const morning=to==='day'||to==='dawn';
 const crossing=morning?1-daylight:daylight;
 const v=ease(t);
 // Linear radiance becomes bright very early on a dark scene. Introduce
 // the low, peach-coloured sun first and hold the high sun back.
 const finish=morning?v*(1-crossing+crossing*v):v;
 const middle=morning?'dawn':'dusk';
 const weight=(to==='day'||to==='night')?crossing*.36*ease(t*2)*(1-finish):0;
 const out={};
 for(const p of phases)out[p]=(from[p]||0)*(1-finish-weight)+(p===to?finish:0)+(p===middle?weight:0);
 return out;
}
export function advanceDaylight(s,dt){
 const w=s.dayWeights,to=s.day_phase;
 if(!w||!phases.includes(to))return;
 let f=s.dayFade;
 if(!f||f.to!==to){
  if(w[to]===1){if(f)delete s.dayFade;return;}
  const sky=(w.day||0)+(w.dawn||0);
  const crossing=to==='day'||to==='dawn'?1-sky:sky;
  const duration=3.3+crossing*(to==='day'?2.3:to==='dawn'?1.7:1.25);
  f=s.dayFade={from:{...w},to,start:s.time-dt,duration};
 }
 const t=unit((s.time-f.start)/f.duration);
 s.dayWeights=daylightBlend(f.from,to,t);
 if(t>=1)delete s.dayFade;
}
export function validDayFade(f,now){
 if(f==null)return true;
 return Number.isFinite(f.start)&&f.start<=now&&Number.isFinite(f.duration)&&f.duration>0&&f.duration<=6&&
  phases.includes(f.to)&&phases.every(k=>Number.isFinite(f.from?.[k])&&f.from[k]>=0&&f.from[k]<=1)&&
  Math.abs(phases.reduce((n,k)=>n+f.from[k],0)-1)<1e-5;
}
// When a plate arrives late, fade in those actual photons independently.
// The sky, its reflection and the figures share this ramp.
export function layerGain(elapsedMs){return ease(elapsedMs/1050);}
