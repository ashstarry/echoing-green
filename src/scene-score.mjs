// The opening's own WAV continues to provide the clock and the home theme.
// Cue audio is fetched only after a matching wish, and a failed request never
// pulls down the main track. Consecutive scenes cross directly without a detour through the theme.
const scores={
  umbrella_bloom:'rain', rain:'rain', paper_snow:'snow', snow:'snow',
  lantern_night:'lantern', lantern:'lantern', market:'lantern', supper:'lantern', bon_dance:'lantern',
  morning:'tram', train:'tram', reopen:'tram', far_sea:'sea', sea:'sea',
  company:'letters',company_walk:'letters',tea:'letters',tea_service:'letters',
  paper_note:'letters', paper_share:'letters', paper_hang:'letters', homecoming:'letters', reunion:'letters',
  play:'fox', spring:'fox', shadow_play:'shadow', shadow:'shadow', sky_lanterns:'shadow',
  fireworks:'fire', festival:'fire'
};
export function cueFor(s){
  const q=s.inputSession;
  if(!q||q.phase!=='running'||q.staging?.guard?.othersUnchanged||q.staging?.guard?.musicUnchanged)return null;
  if(q.items?.some(item=>item.target==='music'&&item.action==='rest'))return null;
  if(q.items?.some(item=>item.target==='animal.garden_fox'&&['greet','play'].includes(item.action)))return 'fox';
  const kind=q.staging?.show || q.expectedSceneKind || (q.sceneId&&q.sceneId===s.sceneEvent?.id?s.sceneEvent.kind:null);
  return Object.hasOwn(scores,kind)?scores[kind]:null;
}

// A small dip at the crossing makes space for two different melodies.
// Both ends have zero slope. Neither side rises past its normal gain.
export function scoreGain(x){
 x=Math.max(0,Math.min(1,x));
 return x*x*(3-2*x+1.28*(1-x)*(1-x));
}
const ENTER=1.32,RETURN=1.58,CHANGE=1.04;
export function createSceneScore(makeAudio,clock=s=>s.time){
 const resume=new Map();
 let master=null,current=null,next=null,fade=null,requested=null,requestId=null;
 let blocked=null,lastTime=null,level=1,softStart=false;
 const gain=(track,x)=>{const el=track?.audio||master;if(el&&el.volume!==x)el.volume=x;};
 function dispose(t){
  if(!t||t.disposed)return;
  t.disposed=true;
  const a=t.audio;
  if(a.currentTime>0&&t.heard)resume.set(t.name,a.currentTime);
  a.pause();a.removeAttribute?.('src');a.load?.();
 }
 function stop(){
  dispose(next);dispose(current);
  if(master)gain(null,1);
  master=current=next=fade=requested=requestId=lastTime=blocked=null;
  softStart=false;level=1;
 }
 function load(name){
  const audio=makeAudio(new URL('../assets/score/'+name+'.mp3',import.meta.url).href);
  const t=next={name,audio,ready:false,age:0,waiting:0,heard:false};
  audio.loop=true;audio.volume=0;audio.playbackRate=1;
  // Safari may refuse per-element gain changes. Keep the theme alone in that case.
  if(audio.volume>.001){blocked=requestId;dispose(t);next=null;return;}
  function fail(){if(!t.disposed){t.failed=true;t.ready=false;}}
  audio.addEventListener?.('error',fail,{once:true});
  audio.addEventListener?.('ended',fail,{once:true});
  audio.addEventListener?.('loadedmetadata',()=>{
   if(!t.disposed&&resume.has(name)&&audio.duration>1){
    try{audio.currentTime=resume.get(name)%audio.duration;}catch{}
   }
  },{once:true});
  audio.addEventListener?.('waiting',()=>{t.ready=false;});
  audio.addEventListener?.('playing',()=>{if(!t.disposed&&!t.failed)t.ready=true;});
  try{
   Promise.resolve(audio.play()).then(()=>{
    if(t.disposed){audio.pause();return;}
    if(!t.failed)t.ready=true;
   },fail);
  }catch{fail();}
 }
 function update(s,main){
  if(!main||main.paused||s.paused){if(master)stop();return;}
  if(master&&main!==master)stop();
  const now=clock(s);
  const dt=Math.max(0,Math.min(.065,now-(lastTime??now)));
  lastTime=now;
  if(!master){
   master=main;level=Number.isFinite(main.volume)?main.volume:1;
   softStart=level<1;
  }
  if(softStart){level=Math.min(1,level+dt/.82);softStart=level<1;}
  const q=s.inputSession;
  if(q?.phase==='running'){
   if(requestId!==q.id){requestId=q.id;blocked=null;}
   requested=cueFor(s);
  }else if(q?.phase!=='listening')requested=null;
  if(current){
   current.waiting=current.ready?0:current.waiting+dt;
   if(current.failed||current.waiting>.30){
    if(requested===current.name)blocked=requestId;
    if(!fade)fade={to:null,u:0,seconds:.28};
   }
  }
  if(next){
   next.age+=dt;
   next.waiting=next.ready?0:next.waiting+dt;
   if(next.failed||next.waiting>(next.heard?.35:3)){
    if(next.name===requested)blocked=requestId;
    // A bad download or decode must never strand the theme at zero.
    if(fade?.to===next)fade={to:next,u:fade.u,seconds:.32,reverse:true};
    else{dispose(next);next=null;}
   }
  }
  const want=blocked===requestId?null:requested;
  // If another wish arrives during the return to the theme, fetch its
  // track muted now. Finish only the shorter end of the active envelope.
  if(fade&&!fade.to&&want&&current?.name!==want&&!next)load(want);
  if(!fade){
   if(next&&next.name!==want){dispose(next);next=null;}
   if(want&&current?.name!==want&&!next)load(want);
   if(next?.ready&&next.name===want)fade={to:next,u:0,seconds:current?CHANGE:ENTER};
   else if(current&&(!want||next?.age>1.6))fade={to:null,u:0,seconds:RETURN};
  }
  if(fade){
   const f=fade;
   const redirected=want!==(f.to?.name??null)&&want!==(current?.name??null);
   const back=f.reverse||(!current?.failed&&(!current||current.ready)&&
     ((current?.name??null)===want||redirected&&f.u<.5)&&!f.to?.failed);
   const seconds=redirected?Math.min(.84,f.seconds):f.seconds;
   f.u=Math.max(0,Math.min(1,f.u+(back?-1:1)*dt/seconds));
   if(f.to&&f.u>0)f.to.heard=true;
   // With two cues the running master stays silent. There is no third melody.
   gain(current,scoreGain(1-f.u)*level);
   gain(f.to,scoreGain(f.u)*level);
   if(f.u>=1-1e-9){
    dispose(current);current=f.to;if(f.to)next=null;
    fade=null;
   }else if(back&&f.u===0){
    if(f.to){dispose(next);next=null;}
    fade=null;
   }
  }else{
   gain(current,level);
  }
 }
 function status(){
  const track=next||current;
  return {cue:track?.name??null,mix:track?.audio.volume??0,ready:!!track?.ready,
   from:fade?(current?.name||'theme'):null,to:fade?(fade.to?.name||'theme'):null};
 }
 return{update,stop,status};
}
