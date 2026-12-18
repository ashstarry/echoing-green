import {pickup,releaseDelay} from './score-bridge.mjs';
// The opening's own WAV continues to provide the clock and the home theme.
// Cue audio is fetched only after a matching wish, and a failed request never
// pulls down the main track. Consecutive scenes cross directly without a detour through the theme.
const scores={
  umbrella_bloom:'rain', rain:'rain', paper_snow:'snow', snow:'snow',
  lantern_night:'lantern', lantern:'lantern', market:'lantern', supper:'lantern', bon_dance:'bon',
  morning:'dawn', train:'tram', reopen:'tram', far_sea:'sea', sea:'sea',
  company:'together',company_walk:'together',tea:'teapot',tea_service:'teapot',
  paper_note:'letters', paper_share:'letters', paper_hang:'letters', homecoming:'porch', reunion:'letters',
  play:'fox', spring:'bloom', shadow_play:'shadow', shadow:'shadow', sky_lanterns:'shadow',
  fireworks:'fire', festival:'fire', music:'letters', rest:'snow',quiet:'snow',
  prepare:'lantern',paper_read:'letters',paper_collect:'letters',umbrella:'rain',
  snack_service:'lantern',parcel_handoff:'tram',memory_keep:'letters',dance:'bon'
};
// Pickups are cut into the fades leading up to individual musical phrases.
// Different answers can share one recording without starting on the same bar.
const pickups={
 market:4.91,supper:4.91,bon_dance:8.63,prepare:2.54,
 paper_hang:2.11,paper_note:2.11,homecoming:4.52,reunion:12.77,tea:7.73,tea_service:7.73,
 play:4.53,spring:7.29,train:2.52,reopen:5.73,rest:3.52,quiet:3.52,sky_lanterns:10.75,
 umbrella_bloom:1.35,rain:1.35
};
export function phraseFor(q){
 const show=q?.staging?.show||q?.expectedSceneKind;
 if(q?.staging?.link?.from==='homecoming'&&show==='market')return 10.56;
 if(q?.staging?.link?.from==='paper_note'&&show==='homecoming')return 9.4;
 return Object.hasOwn(pickups,show)?pickups[show]:0;
}
export function cueFor(s){
  const q=s.inputSession;
  if(!q||q.phase!=='running'||q.keepMusic||q.staging?.guard?.othersUnchanged||q.staging?.guard?.musicUnchanged)return null;
  if(q.items?.some(item=>item.target==='music'&&item.action==='rest'))return null;
  if(q.scenery?.flight&&q.items?.some(i=>i.target==='birds'))return 'balloon';
  if(q.moment==='drizzle')return 'rain';
  if(q.moment==='eaves')return 'canopy';
  if(q.moment==='duckCall')return 'paddles';
  const paired=q.accent&&!q.accent.auto;
  if(q.moment==='coolAir')return paired?'reef':'chimes';
  if(q.moment==='celebration')return 'ribbon';
  if(q.moment==='rainbow')return 'rainbow';
  if(q.moment==='maple')return 'maple';
  if(q.moment==='comets')return 'starlace';
  if(q.moment==='stillWater')return 'slumber';
  if(q.moment==='supper'&&!paired)return 'supper';
  if(paired&&q.accent.sea?.variant==='band'&&q.staging?.show==='music')return 'band';
  if(['railsky','winter','planet','garden','gull','fair','reef','balloon','mill','firefly','band'].includes(q.staging?.wing))return q.staging.wing;
  if(q.items?.some(item=>item.target==='cloud'))return 'cloud';
  if(q.items?.some(item=>item.target==='craft'&&item.action==='company'))return 'together';
  if(q.items?.some(item=>item.target==='animal.garden_fox'&&['greet','play'].includes(item.action)))return 'fox';
  const kind=q.staging?.show || q.expectedSceneKind || (q.sceneId&&q.sceneId===s.sceneEvent?.id?s.sceneEvent.kind:null);
  if(kind==='music'&&!paired)return 'parlor';
  if(Object.hasOwn(scores,kind))return scores[kind];
  // Ordinary local actions without a full theatrical staging still have a voice.
  if(q.staging?.show==='stillness')return null;
  for(const item of q.items||[]){
   if(['feed_pond','watch_water','watch_fish'].includes(item.action))return 'sea';
   if(['deliver','board','signal_train','ride'].includes(item.action))return 'tram';
   if(['greet','share','write_letter','tea','hang','company'].includes(item.action))return 'letters';
   if(['wind','plant','hop','kite_play','water_flowers','chase','dance'].includes(item.action))return 'fox';
   if(['offer_food','warm','night'].includes(item.action))return 'lantern';
  }
  return null;
}

// A small dip at the crossing makes space for two different melodies.
// Both ends have zero slope. Neither side rises past its normal gain.
export function scoreGain(x){
 x=Math.max(0,Math.min(1,x));
 return x*x*(3-2*x+1.28*(1-x)*(1-x));
}
const ENTER=1.34,RETURN=1.80,CHANGE=1.12;
export function createSceneScore(makeAudio,clock=s=>s.time,onPhrase=()=>{},connectVoice=()=>null){
 const verses=new Map();
 let releaseAt=null;
 let phrase=0;
 let master=null,current=null,next=null,fade=null,requested=null,requestId=null;
 let blocked=null,lastTime=null,level=1,softStart=false;
 function gain(track,x){
  if(track)track.mix=x;
  if(track?.voice){track.voice.set(x);return;}
  const el=track?.audio||master;if(el&&el.volume!==x)el.volume=x;
 }
 function dispose(t){
  if(!t||t.disposed)return;
  t.disposed=true;
  const a=t.audio;
  a.pause();t.voice?.dispose();a.removeAttribute?.('src');a.load?.();
 }
 function stop(){
  dispose(next);dispose(current);
  if(master)gain(null,1);
  master=current=next=fade=requested=requestId=lastTime=blocked=null;
  softStart=false;level=1;releaseAt=null;
 }
 function load(name){
  const audio=makeAudio(new URL('../assets/score/'+name+'.mp3',import.meta.url).href);
  const t=next={name,audio,phraseKey:name+":"+phrase,start:phrase,ready:false,age:0,waiting:0,heard:false};
  audio.loop=true;audio.volume=0;audio.playbackRate=1;
  // The native master must be able to fade, even if a scene graph is available.
  if(audio.volume>.001){blocked=requestId;dispose(t);next=null;return;}
  t.mix=0;t.voice=connectVoice(audio,name);
  function fail(){if(!t.disposed){t.failed=true;t.ready=false;}}
  audio.addEventListener?.('error',fail,{once:true});
  audio.addEventListener?.('ended',fail,{once:true});
  audio.addEventListener?.('loadedmetadata',()=>{
   if(t.disposed||audio.duration<=1)return;
   // Replays move on to another phrase, never to a random cut in the
   // middle of the last note. Plan with the sound playing *now*.
   const verse=verses.get(t.phraseKey)||0;
   const other=current&&(!fade||fade.u<.5)?current:null;
   const at=(other?.audio||master)?.currentTime||0;
   t.entry=pickup(other?.name||'theme',at,name,t.start+verse*15,other?CHANGE:ENTER);
   if(t.entry>0&&Number.isFinite(audio.duration))try{audio.currentTime=t.entry%audio.duration;}catch{}
   if(audio.seeking)t.ready=false;
  },{once:true});
  audio.addEventListener?.('seeked',()=>{if(!t.disposed&&!t.failed&&!audio.paused&&audio.readyState>=3)t.ready=true;});
  audio.addEventListener?.('waiting',()=>{t.ready=false;});
  audio.addEventListener?.('playing',()=>{if(!t.disposed&&!t.failed)t.ready=true;});
  try{
   Promise.resolve(audio.play()).then(()=>{
    if(t.disposed){audio.pause();return;}
    if(!t.failed&&!audio.seeking)t.ready=true;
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
   if(requestId!==q.id){requestId=q.id;blocked=null;phrase=phraseFor(q);}
   requested=cueFor(s);
  }else if(q?.phase!=='listening')requested=null;
  if(current){
   current.waiting=current.ready&&(!current.voice||current.voice.awake())?0:current.waiting+dt;
   if(current.failed||current.waiting>.30){
    if(requested===current.name)blocked=requestId;
    if(!fade)fade={to:null,u:0,seconds:.28};
   }
  }
  if(next){
   next.age+=dt;
   next.waiting=next.ready&&(!next.voice||next.voice.awake())?0:next.waiting+dt;
   if(next.failed||next.waiting>(next.heard?.35:3)){
    if(next.name===requested)blocked=requestId;
    // A bad download or decode must never strand the theme at zero.
    if(fade?.to===next)fade={to:next,u:fade.u,seconds:.32,reverse:true};
    else{dispose(next);next=null;}
   }
  }
  const want=blocked===requestId?null:requested;
  if(want||!current)releaseAt=null;
  // If another wish arrives during the return to the theme, fetch its
  // track muted now. Finish only the shorter end of the active envelope.
  if(fade&&!fade.to&&want&&(current?.name!==want||current?.start!==phrase)&&!next)load(want);
  if(!fade){
   if(next&&(next.name!==want||next.start!==phrase)){dispose(next);next=null;}
   if(want&&(current?.name!==want||current?.start!==phrase)&&!next)load(want);
   if(next?.ready&&next.name===want)fade={to:next,u:0,seconds:current?CHANGE:ENTER};
   else if(current&&(!want||next?.age>1.6)){
    releaseAt??=now+releaseDelay(current.name,current.audio.currentTime||0,main.currentTime||0,RETURN);
    if(now>=releaseAt){fade={to:null,u:0,seconds:RETURN};releaseAt=null;}
   }
  }
  if(fade){
   const f=fade;
   const matches=x=>x?x.name===want&&x.start===phrase:!want;
   const redirected=!matches(f.to)&&!matches(current);
   const back=f.reverse||(!current?.failed&&(!current||current.ready)&&
     (matches(current)||redirected&&f.u<.5)&&!f.to?.failed);
   const seconds=redirected?Math.min(.84,f.seconds):f.seconds;
   f.u=Math.max(0,Math.min(1,f.u+(back?-1:1)*dt/seconds));
   if(f.to&&f.u>0)f.to.heard=true;
   if(f.to&&f.u>.17&&!back&&!f.to.noted&&matches(f.to)){
    f.to.noted=true;
    verses.set(f.to.phraseKey,((verses.get(f.to.phraseKey)||0)+1)%4);
    onPhrase(f.to.name,q?.tapePitch??0);
   }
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
  return {cue:track?.name??null,mix:track?.mix??0,entry:track?.entry??null,voiced:!!track?.voice,ready:!!track?.ready,
   phrase:track?.start??null,from:fade?(current?.name||'theme'):null,to:fade?(fade.to?.name||'theme'):null};
 }
 return{update,stop,status,playhead(name){
  const p=current?.name===name?current:next?.name===name?next:null;
  return p?.ready&&!p.audio.paused&&p.mix>.12&&Number.isFinite(p.audio.currentTime)?p.audio.currentTime:null;
 }};
}
