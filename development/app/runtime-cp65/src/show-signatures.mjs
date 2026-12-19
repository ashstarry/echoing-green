// The tape plays D E G A B (across octaves). Keep those actual pitches.
const D=293.665,E=329.625,G=391.995,A=440,B=493.885;
const voice=(color,pitch,at,length,level=.068,end=pitch)=>({color,pitch,at,length,level,end});
const wood=(...p)=>voice('wood',...p),bell=(...p)=>voice('glass',...p);
const air=(...p)=>voice('air',...p),hum=(...p)=>voice('hum',...p);
// frequency, peak gain, start delay and decay time from the existing bell cues.
export const marketBell=[[523.25,.15,0,.68],[1046.5,.025,0,.38],[783.99,.115,.22,.82],[1567.98,.016,.22,.4]];
export const tramBell=[[1174.66,.07,0,.95],[2349.3,.012,0,.42],[1174.66,.055,.30,1.05],[2349.3,.01,.30,.45]];
export const bellScore=rows=>rows.map(([pitch,level,at,decay])=>voice('tram',pitch,at,decay+.025,level));
export const signatureScores={
 market:[wood(D,0,.13),wood(A/2,.16,.14),bell(D*2,.33,.68,.067)],
 lantern_night:[bell(D*2,0,.55),bell(E*2,.22,.60),bell(A*2,.47,.82)],
 sky_lanterns:[air(950,0,1.36,.045,1450),hum(D,0,.80,.047),hum(A,.46,.97,.056)],
 bon_dance:[voice('drum',D/4,0,.55,.09),voice('drum',D/4,.59,.34,.065),voice('drum',D/4,.81,.56,.083)],
 shadow_play:[wood(B,0,.115,.09),hum(D/2,.17,1.03,.046)],
 umbrella_bloom:[air(1800,0,1.04,.085,420),hum(G/2,.50,.76,.044)],
 paper_snow:[voice('felt',B*2,0,1.72,.061)],
 reunion:[wood(B/2,0,.56),wood(D,.36,.71)],
 paper_note:[air(2200,0,.34,.072,820),voice('string',E,.30,.84,.078)],
 tea:[air(1700,0,.67,.077,480),bell(A*2,.64,.23,.051)],
 homecoming:[air(1000,0,.49,.078,560),wood(D/2,.47,.10),hum(D/2,.53,.82,.048)],
 spring:[D,E,G,A,B].map((f,i)=>voice('string',f*2,i*.093,.36,.052)),
 morning:[bell(D*2,0,.76),voice('chirp',A*2,.59,.16,.046,B*2),voice('chirp',B*2,.81,.20,.042,D*4)],
 rest:[voice('bowl',D/2,0,1.78,.077)],
 play:[voice('hop',E,0,.24),voice('hop',A,.20,.24),voice('hop',G,.44,.34)],
 far_sea:[air(440,0,1.67,.09,780),hum(A/4,.43,1.23,.058)],
 // Same four frequencies, envelopes, delays and levels as the tram cue.
 train:bellScore(tramBell),
 music:[],stillness:[],fireworks:[]
};
const attacks={drum:.026,wood:.007,glass:.016,string:.009,felt:.052,bowl:.09,hop:.017};
export const SIGNATURE_RATE=24000;
export function synthesizeScore(score,rate){
 const duration=score.length?Math.max(...score.map(v=>v.at+v.length)):0;
 const pcm=new Float32Array(Math.ceil(rate*duration));
 for(const [v,{color,pitch,at,length,level,end}] of score.entries()){
  let phase=0,noise=0,seed=13007+v*731;
  const start=Math.round(at*rate),attack=attacks[color];
  for(let i=start;i<Math.min(pcm.length,start+length*rate);i++){
   const t=(i-start)/rate,u=t/length,f=pitch+(end-pitch)*u;

   const sine=Math.sin(phase),second=Math.sin(2*phase);
   let wave=sine,env=0;
   if(color==='air'){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    noise+=(1-Math.exp(-2*Math.PI*f/rate))*(seed/2147483648-1-noise);
    wave=noise;env=Math.sin(Math.PI*u)**1.3;
   }else if(color==='hum'||color==='chirp'){
    wave=.88*sine+.12*second;env=Math.sin(Math.PI*u)**1.4;
   }else if(color==='tram'){
    const decay=length-.025;
    env=t<.025?t/.025:t<decay?(.0001/level)**((t-.025)/(decay-.025)):.0001/level*(length-t)/.025;
   }else{
    env=Math.min(1,t/attack)*Math.exp(-(color==='wood'?7:color==='bowl'?2.8:4.8)*u)*Math.min(1,(length-t)/.035);
    if(color==='wood')wave=.70*sine+.23*Math.sin(phase*2.71)+.07*Math.sin(phase*4.07);
    if(color==='glass'||color==='bowl')wave=.78*sine+.16*Math.sin(phase*2.01)+.06*Math.sin(phase*3.02);
    if(color==='string')wave=.76*sine+.16*second+.08*Math.sin(3*phase);
    if(color==='drum')wave=.9*sine+.1*second*Math.exp(-8*u);
    if(color==='hop')wave=.83*sine+.17*Math.sin(3*phase);
   }
   pcm[i]+=level*env*wave;
   phase+=2*Math.PI*f/rate;
  }
 }
 return pcm;
}
const cache=new WeakMap();
function copyPcm(ctx,pcm){
 const buffer=ctx.createBuffer(1,pcm.length,SIGNATURE_RATE);
 buffer.getChannelData(0).set(pcm);return buffer;
}
// Warm the small score library off the animation thread. Restricted worker
// environments and immediate first inputs can synthesize the same PCM locally.
export function prepareSignatures(ctx){
 if(cache.has(ctx)||typeof Worker==='undefined')return;
 const buffers=new Map();cache.set(ctx,buffers);
 try{
  const worker=new Worker(new URL('./signature-worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{
   if(!data||ctx.state==='closed'){worker.terminate();return;}
   if(!buffers.has(data.show))buffers.set(data.show,copyPcm(ctx,data.pcm));
  };
  worker.onerror=()=>worker.terminate();
 }catch{/* Browser worker policy permits the synchronous fallback. */}
}
// The openings were synthesised very quietly (bus peaks 0.012–0.03, against 0.28 for the fireworks). An earlier review found
// effects at that level inaudible over the background track, so playback lifts them to about 0.04–0.09 on the bus.
export const SIGNATURE_PLAYBACK_GAIN=3.2;
export function playSignature(ctx,destination,show,at){
 const score=signatureScores[show];if(!score?.length)return null;
 let buffers=cache.get(ctx);if(!buffers)cache.set(ctx,buffers=new Map());
 if(!buffers.has(show)){
  buffers.set(show,copyPcm(ctx,synthesizeScore(score,SIGNATURE_RATE)));
 }
 const source=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=SIGNATURE_PLAYBACK_GAIN;
 source.buffer=buffers.get(show);source.connect(gain);gain.connect(destination);
 source.onended=()=>{source.disconnect();gain.disconnect();};source.start(at);
 let stopped=false;
 return {voices:[source],stop(){
  if(stopped)return;stopped=true;
  const t=ctx.currentTime;gain.gain.setValueAtTime(SIGNATURE_PLAYBACK_GAIN,t);gain.gain.linearRampToValueAtTime(0,t+.060);source.stop(t+.060);
 }};
}
