// CP68: the town makes room for a visitor from the side stage. Lamps and windows go down one after another as the
// visitor's front passes them (nearest the drawer first) and come back the same way. Written by crossings.mjs each
// frame, read by plate-sky.mjs. amount 0 = the town's own light, untouched.
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
// how far the house goes down, and what colour the remaining sky leans to
export const MOOD={firefly:{dim:.86,tint:[.62,.86,1.10]},reef:{dim:.56,tint:[.50,1.02,1.16]},planet:{dim:.70,tint:[.80,.82,1.18]},railsky:{dim:.46,tint:[.80,.82,1.20]},
 mill:{dim:.24,tint:[1.05,.95,.92]},gull:{dim:.22,tint:[.86,.98,1.12]},balloon:{dim:.46,tint:[1.06,.96,.94]},winter:{dim:.42,tint:[.86,.96,1.12]},band:{dim:.34,tint:[1.04,.94,.96]},fair:{dim:.40,tint:[.98,.90,1.06]}};
export const mood={kind:null,t:0,amount:0,tint:[1,1,1]};
// t: seconds since the visitors came out; back: seconds since the town takes its light back; out: cut short (1..0)
export function setMood(kind,t=0,back=-1,out=1){
 const m=MOOD[kind];if(!m){mood.kind=null;mood.amount=0;return mood;}
 mood.kind=kind;mood.t=t;mood.back=back;mood.out=out;mood.amount=m.dim*ease((t+.7)/2.4)*(1-ease(back/3.2))*out;mood.tint=m.tint;return mood;
}
// One lamp or window at (x,z): 1 = its own light. The front crosses the town (about 24 units) in 2.2 s.
export function lampHush(x,z){
 const m=MOOD[mood.kind];if(!m)return 1;const d=Math.hypot(x-13,z+1);
 const down=ease((mood.t+.8-d*.095)/.7),up=ease((mood.back-d*.095)/.9);
 return 1-Math.min(.92,m.dim*1.22)*down*(1-up)*mood.out;
}
