// A single instrument runs from the film through the brass keys.
let shared;
export function instrument(){
 if(shared && shared.state!=='closed')return shared;
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return null;
 try{shared=new Context({latencyHint:'interactive'});}catch{return null;}
 return shared;
}

// Small struck teeth, tuned to the opening in E. The second partial
// dies before the fundamental. Nothing queues up behind a muted context.
export function tooth(ctx,out,pitch,{delay=0,level=.018,duration=.54}={}){
 if(!ctx||ctx.state!=='running')return;
 const t=ctx.currentTime+.006+delay;
 for(const [ratio,g,d] of [[1,level,duration],[2.006,level*.18,duration*.46],[3.011,level*.055,duration*.26]]){
  const tone=ctx.createOscillator(),env=ctx.createGain();
  tone.frequency.value=pitch*ratio;
  env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(g,t+.008);
  env.gain.exponentialRampToValueAtTime(.00002,t+d);
  tone.connect(env);env.connect(out);
  tone.start(t);tone.stop(t+d+.018);
 }
}
