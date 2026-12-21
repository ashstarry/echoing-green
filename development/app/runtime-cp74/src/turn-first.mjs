// CP72 (owner: "the one in red walks down the stairs backwards … and walks back backwards").
// Several authored walks (the stairs by the terrace, the first steps of the walk to an event) began to move while the
// body was still turning round from where it had stood: for the first half second or so the walker travelled with
// their back, or their side, to the way they were going. These helpers read that from the frames themselves: when a
// walk starts with the body more than about 70 degrees away from its own direction of travel, the walker first turns
// on the spot to face that direction, follows the direction of travel until the authored turn has caught up, and
// then follows the authored facing again. Positions, timing and steps of the walk are unchanged.
const cache=new WeakMap(),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const heading=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2;
export function turnFirst(frames){
 if(!frames?.length)return null;
 if(cache.has(frames))return cache.get(frames);
 let last=-1,first=null,out=null;
 for(let i=0;i+1<frames.length&&frames[i].time-frames[0].time<2.5;i++){
  const a=frames[i].root,b=frames[i+1].root;if(Math.hypot(b[0]-a[0],b[1]-a[1])<2e-4)continue;
  const off=Math.abs(wrap(heading(a,b)-a[3]));if(first===null)first=off;
  if(off>.35)last=i+1;else if(last>=0&&frames[i].time-frames[last].time>.4)break;
 }
 if(first!==null&&first>1.2&&last>0&&last<frames.length-1){
  // Direction of travel at each frame up to there, read a third of a second ahead so single steps do not show in it.
  const track=[];let previous=null;
  for(let i=0;i<=last;i++){
   let j=i+1;while(j<frames.length-1&&(frames[j].time-frames[i].time<.33||Math.hypot(frames[j].root[0]-frames[i].root[0],frames[j].root[1]-frames[i].root[1])<.05))j++;
   let yaw=heading(frames[i].root,frames[j].root);if(previous!==null)yaw=previous+wrap(yaw-previous);track.push(yaw);previous=yaw;
  }
  out={time:frames[last].time,last,track,yaw:track[0]};
 }
 cache.set(frames,out);return out;
}
// The facing to use at `time` of the walk, given the authored facing there.
export function facingAt(frames,time,authored){
 const t=turnFirst(frames);if(!t||time>=t.time+.35)return authored;
 if(time>t.time){const k=(time-t.time)/.35,e=k*k*(3-2*k),from=t.track[t.last];return from+wrap(authored-from)*e;}
 let lo=0,hi=t.last;while(lo<hi){const m=(lo+hi)>>1;if(frames[m].time<time)lo=m+1;else hi=m;}
 const j=lo,i=Math.max(0,j-1),span=frames[j].time-frames[i].time,f=span>0?Math.max(0,Math.min(1,(time-frames[i].time)/span)):0;
 return t.track[i]+(t.track[j]-t.track[i])*f;
}
// Facing to reach, standing, before the walk begins.
export const startFacing=frames=>turnFirst(frames)?.yaw??frames[0].root[3];
