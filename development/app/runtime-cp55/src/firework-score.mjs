// Visual and audio accents share this simulation clock; never use wall timers.
export const FIREWORK_BURSTS=Object.freeze([.5,2.5,4.5,6.5,8.5,10.5,12.5,14.5,16.5]);
export const FIREWORK_FLIGHT=.45;
// Bursts are now spaced 2 seconds apart: each visible burst has one short sound phrase.
export const AUDIBLE_BURSTS=Object.freeze(FIREWORK_BURSTS.map((_,i)=>i));
