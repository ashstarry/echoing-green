import {recording} from './music-map.mjs';

// The recording clock, not the animation clock, tells us which notes
// will be audible at the crossing. No decoding or FFT in the render loop.
function chord(name,time){
 const s=recording[name].frames;
 const i=Math.round(Math.max(0,time-.25)/.3)%(s.length/4)*4;
 const n=parseInt(s.slice(i,i+4),16);
 return {root:n>>12,second:(n>>8)&15,level:(n>>4)&15,attack:n&15};
}
// Prefer a held common note, then a fifth or a third. Avoid a semitone
// rubbing between two exposed melodies. The scores all share the same key.
const dissonance=[0,6,2.5,1,.9,.5,5,.5,.9,1,2.5,6];
function fit(a,b){
 const interval=(i,j)=>dissonance[(i-j+12)%12];
 const tension=interval(a.root,b.root)+.35*(interval(a.second,b.root)+interval(a.root,b.second));
 return tension+.54*Math.abs(b.level-a.level)+.6*Math.abs(b.level-8)+.41*b.attack+.12*Math.min(a.attack,b.attack);
}
export function pickup(from,at,to,anchor,seconds){
 const middle=seconds*.5,a=chord(from,at+middle);
 let best=Infinity,start=anchor;
 // Keep the character of the authored phrase. Find a softer pickup
 // either side of it that leads to a clear first note at full volume.
 for(let i=-7;i<=10;i++){
  const t=anchor+i*.3;if(t<0)continue;
  const b=chord(to,t+middle),arrival=chord(to,t+seconds);
  const cost=fit(a,b)+.24*Math.abs(i)+.52*Math.abs(arrival.level-8)+.18*Math.max(0,arrival.attack-10);
  if(cost<best){best=cost;start=t;}
 }
 return Math.round(start*100)/100;
}
// The original WAV keeps looping at its original speed. On the way
// home wait at most one short breath, never seek the opening master.
export function releaseDelay(from,at,home,seconds){
 let best=Infinity,delay=0;
 for(const d of [0,.15,.30,.45]){
  const t=seconds*.5+d,a=chord(from,at+t),b=chord('theme',home+t);
  const cost=fit(a,b)+.22*a.attack+4*d;
  if(cost<best){best=cost;delay=d;}
 }
 return delay;
}

// Only the scene recordings enter this graph. A browser without unlocked
// Web Audio can use the same phrase choices with element volume alone.
// The opening and its always-running home theme stay on their native path.
export function sceneVoice(ctx,media,name){
 if(ctx?.state!=='running'||!ctx.createMediaElementSource)return null;
 let source,voice;
 try{
  voice=bridgeFilter(ctx,name,ctx.destination);
  source=ctx.createMediaElementSource(media);
  source.connect(voice.input);
  media.volume=1;
  return {set:voice.set,awake:()=>ctx.state==='running',
   dispose(){source.disconnect();voice.dispose();}};
 }catch{
  voice?.dispose();
  // Once bound, a media element cannot be detached from Web Audio.
  if(source){source.disconnect();source.connect(ctx.destination);}
  return null;
 }
}

export function bridgeFilter(ctx,name,out){
 const shade=ctx.createBiquadFilter(),volume=ctx.createGain();
 shade.type='highshelf';shade.frequency.value=825;shade.gain.value=-19;
 volume.gain.value=0;
 shade.connect(volume);volume.connect(out);
 const trim=recording[name].gain;
 let last=0;
 function set(x,now=ctx.currentTime){
  if(x===last)return;
  last=x;
  // Low notes carry the crossing. The bright attacks come into focus
  // only as the previous melody lets go. Smooth over slow render frames.
  const u=Math.max(0,(x-.31)/.69),clarity=u*u*(3-2*u);
  shade.gain.setTargetAtTime(-19*(1-clarity),now,.032);
  volume.gain.setTargetAtTime(x*trim*(1+.47*(1-x)),now,.026);
 }
 return {input:shade,set,dispose(){shade.disconnect();volume.disconnect();}};
}
