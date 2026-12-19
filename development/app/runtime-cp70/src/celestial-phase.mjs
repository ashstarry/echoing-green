const clamp=x=>Math.max(0,Math.min(1,x));
const fade=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function celestialVisibility(weights){
 const daylight=clamp((weights.day||0)+.85*(weights.dawn||0));
 // A brief handover gap prevents the crescent showing through the paper sun.
 return {sun:fade((daylight-.52)/.32),moon:fade((.48-daylight)/.32),stars:Math.max(.08,1-daylight)};
}
