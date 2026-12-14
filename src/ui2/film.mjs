// PL3: the opening film is the loading page (plate mode). Everything is read from film/film.json, so swapping the
// film folder is the only change for a new cut. Keys this player understands (missing ones are simply not used):
//   fps, frames, movements{E_settle, orthographic_from, last}, short_cut_from_frame,
//   hold_for_click [from, to]   hold here only if town resources are still loading.
// Opening is automatic where allowed. A rejected first play invites a turn
// of the winding key before the film starts.
//   events.music_starts         the page's music begins here (fade 1.2 s); without it, at the hand-over
//   events.festival_flicker[]   faint far pops (only if sound is already allowed)
//   events.lid_cracks           a soft swell
//   last_frame_camera.frame_rect_plate_units   where the last (orthographic) frames lie over the live canvas
// First paint is the poster (frame 0) with the wordmark and the slogan, lower left. Returning visitors see the same
// whole film (only their hand-over is the softer cross-fade, because a saved town cannot match the film's cast).
// PL5: the gate opens only when the page is ready or all its network loads are done (setLoaded: the rest then takes
// about 3 s and the film still has 8 s to run), never on the 12 s timer alone: a visitor never waits AFTER the film.
// The film plays by itself for everyone, also with prefers-reduced-motion (the owner's own Mac has it on and the
// opening must still play on opening the page).
// The film carries its own effects. The WAV remains a single looping player
// across the splice. Unscored development cuts keep the procedural player.
import {windingKey} from './winding-key.mjs';
import {filmPlayback} from './film-playback.mjs?key=1';
import {spellsOf,spellAt} from './film-words.mjs';
import {instrument} from './box-audio.mjs';
import {createFilmScore} from './film-sound.mjs';
const BASE=new URL('../../film/',import.meta.url).href;
const SEEN='koyoi.film.seen.v1';
// owner's review ("opened before, now the opening does not play"): a returning visitor used to get the short cut, which
// began on a still close-up and waited there for the page. Now everyone sees the whole film from its first frame, every
// time (Skip is there for those in a hurry). ?filmcut=short brings the short cut back for comparison.
const SHORT=new URLSearchParams(globalThis.location?.search||'').get('filmcut')==='short';
export const SLOGAN='This town does whatever you say.';
export {spellsOf,spellAt} from './film-words.mjs';

export function createFilm({root=document.documentElement}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let returning=false;try{returning=localStorage.getItem(SEEN)==='1';}catch{}
 const el=document.createElement('div');el.className='k2-film';el.setAttribute('role','presentation');
 el.innerHTML=`<div class="k2-film__frame"><img class="k2-film__poster" alt="" decoding="async"><video class="k2-film__video" muted playsinline preload="auto"></video></div>
  <div class="k2-film__words"><p class="k2-film__mark">Koyoi</p></div>
  <p class="k2-film__say" aria-hidden="true"></p><p class="k2-film__creed">${SLOGAN}</p>
  <button class="k2-film__sound" type="button" aria-label="Sound" aria-pressed="false" hidden>
   <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <path d="M3 9h3l5-4v14l-5-4H3z"/>
    <path class="sound-waves" d="M15 8q3.4 4 0 8M18 5q5.7 7 0 14"/>
    <path class="sound-cross" d="m15 9 6 6m0-6-6 6"/>
   </svg>
  </button>
  <p class="k2-film__gate" hidden>Winding up…</p><button class="k2-film__skip" type="button">Skip</button>`;
 document.body.append(el);root.classList.add('k2-film-on');
 const soundButton=el.querySelector('.k2-film__sound');
 const frameEl=el.querySelector('.k2-film__frame'),video=el.querySelector('video'),poster=el.querySelector('.k2-film__poster'),gateLine=el.querySelector('.k2-film__gate'),skipBtn=el.querySelector('.k2-film__skip'),sayEl=el.querySelector('.k2-film__say'),creedEl=el.querySelector('.k2-film__creed');
 let plan=null,said={i:-2,chars:-1,out:null,creed:null};
 // ---------- the typist ----------
 // The lines type themselves like a typewriter. Owner's review: "the opening still stutters, the words above all".
 // The letters used to be set one by one from the film's frame callbacks, so every late or dropped frame showed as a
 // clump of letters. Now a line is laid out whole when it starts and each letter gets its own start time: the browser
 // strikes them on its compositor at an even pace whatever the page's script is busy with, and the last letter still
 // lands on the film's beat. The film only corrects the pace when it really stops (the gate, buffering) or drifts.
 // Measured on a first visit (perf pass): a caret on every letter (31 small glowing boxes, each with its own animation)
 // froze the display for about a second per line; there is one caret now, on the full stop, and a line is built once:
 // taking the pace again only re-times the letters that have not been struck yet.
 // Second pass (measured headless: while the film runs the page's script is busy for 150 to 800 ms at a time, loading
 // the town, and a line used to be laid out and timed at the moment it began, so a busy moment made it start late
 // and catch up in a clump): all three lines are now built once, as soon as the film runs, and every letter, and each
 // line's leaving, is given its time then. From there on the browser's compositor does it all; the script only takes
 // the pace again when the film itself stops (the gate, buffering) or runs away from the clock.
 const typist={lines:null,t0:0,n0:0,held:false,heldAt:0,timer:0};
 const filmNow=n=>video.paused||!Number.isFinite(video.currentTime)||!started?n:Math.max(n,video.currentTime*fps()+offset);
 const STRIKE=[{opacity:1,transform:'translateY(-.05em)'},{opacity:1,transform:'none'}],LEAVE=[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px)'}];
 function buildLines(){
  let html='';for(const sp of plan.spells){html+='<span class="k2-film__line">';const L=sp.text.length;for(let k=0;k<L;k++)html+=`<span class="k2-film__ch${k===L-1?' is-last':''}">${sp.text[k]}</span>`;html+='</span>';}
  sayEl.innerHTML=html;sayEl.classList.add('is-on');
  typist.lines=plan.spells.map((sp,i)=>({sp,el:sayEl.children[i],chars:[...sayEl.children[i].children],due:[],anim:[],leave:null,leaveAt:null,sent:0}));
 }
 // (re)time everything that has not happened yet, from film frame n (a fraction is fine)
 function schedule(n){
  if(!typist.lines)buildLines();
  const now=performance.now(),f=fps();typist.t0=now;typist.n0=n;typist.held=false;
  for(const ln of typist.lines){
   const sp=ln.sp,L=ln.chars.length,at=k=>sp.from+k*Math.max(1,sp.to-sp.from)/Math.max(1,L-1);
   for(let k=0;k<L;k++){
    const el=ln.chars[k];
    if(ln.due[k]!=null&&ln.due[k]<=now)continue;   // struck already: it stays exactly as it is
    ln.anim[k]?.cancel();ln.anim[k]=null;
    if(at(k)<n-.5){el.classList.add('is-set');ln.due[k]=now-1e6;continue;}
    const d=Math.max(0,(at(k)-n)/f*1000);ln.due[k]=now+d;
    ln.anim[k]=el.animate?el.animate(STRIKE,{duration:120,delay:d,fill:'forwards',easing:'cubic-bezier(.2,.8,.3,1)'}):(el.classList.add('is-set'),null);
   }
   if(ln.leaveAt!=null&&ln.leaveAt<=now)continue;
   ln.leave?.cancel();ln.leave=null;
   if(sp.out<n-.5){ln.el.style.opacity='0';ln.leaveAt=now-1e6;continue;}
   const d=Math.max(0,(sp.out-n)/f*1000);ln.leaveAt=now+d;
   if(ln.el.animate)ln.leave=ln.el.animate(LEAVE,{duration:260,delay:d,fill:'forwards',easing:'ease-out'});
  }
  if(!nativeTrack){clearInterval(typist.timer);typist.timer=setInterval(pumpKeys,70);}
 }
 // the letters' sounds go to the sound clock a little ahead of time, so they keep the same even pace as the letters
 function pumpKeys(){
  if(!typist.lines||typist.held)return;const now=performance.now();let left=0;
  typist.lines.forEach((ln,i)=>{const keys=score?.keys(i);
   for(;ln.sent<ln.due.length&&ln.due[ln.sent]-now<450;ln.sent++){const d=ln.due[ln.sent]-now,c=keys?.[ln.sent];if(c&&d>-40)score.strike(c,Math.max(0,d)/1000);}
   left+=ln.due.length-ln.sent;});
  if(!left)clearInterval(typist.timer);
 }
 function holdTyping(){if(!typist.lines||typist.held)return;typist.held=true;typist.heldAt=performance.now();
  for(const ln of typist.lines){for(const a of ln.anim)if(a&&a.playState==='running')a.pause();if(ln.leave&&ln.leave.playState==='running')ln.leave.pause();
   // what has not happened yet loses its time: schedule() gives it a new one when the film goes on
   for(let k=0;k<ln.due.length;k++)if(ln.due[k]>typist.heldAt)ln.due[k]=Infinity;if(ln.leaveAt>typist.heldAt)ln.leaveAt=Infinity;}}
 function releaseTyping(){if(!typist.held)return;schedule(filmNow(frameNo));}
 const typed=()=>{if(!typist.lines||!plan||said.i<0)return '';const ln=typist.lines[said.i],now=typist.held?typist.heldAt:performance.now();if(ln.leaveAt!=null&&ln.leaveAt+260<=now)return '';let c=0;while(c<ln.due.length&&ln.due[c]<=now)c++;return ln.sp.text.slice(0,c);};
 function say(n){
  if(!plan)return;const now=spellAt(plan,n);
  if(!typist.lines)schedule(filmNow(n));
  else if(!typist.held){ // the film ran away from the typist's clock (it stalled, or sought): take the pace again from where the film is
   const real=filmNow(n),mine=typist.n0+(performance.now()-typist.t0)*fps()/1000;if(Math.abs(real-mine)>4)schedule(real);}
  if(now.creed!==said.creed)creedEl.classList.toggle('is-on',now.creed);
  said=now;pumpKeys();
 }
 poster.src=BASE+(SHORT&&returning?'poster-gate.jpg':'poster.jpg')+'?room=2';
 let lastProgress=performance.now(),film=null,frameNo=0,offset=0,gesture=false,soundAllowed=false,pageReady=false,loaded=false,timedOut=false,cranked=false,started=false,soft=false,gated=false,gateOpen=false,gateTimer=0,ended=false,handed=false,music=null,musicTried=false,align=0;
 const canGo=()=>pageReady||loaded;
 let enabled=true;
 try{enabled=localStorage.getItem('echoing-green.sound.v1')!=='off';}catch{}
 const nativeTrackAvailable=()=>film?.audio_track==='effects-v1';
 let nativeTrack=false;
 let readyResolve;const handedOver=new Promise(r=>readyResolve=r);
 // PL5: the page's own big loads start once the film has buffered past its gate (or after 3 s), so the film's stream
 // is not starved by them on a slow line
 let bufferedResolve;const bufferedToGate=new Promise(r=>bufferedResolve=r);setTimeout(()=>bufferedResolve(),3000);
 // ---------- one speaker control from the poster through hand-over ----------
 let ctx=null,score=null,fadeId=0,musicPending=false,musicBlocked=false;
 function paintSpeaker(){
  if(handed)return;
  const on=enabled&&soundAllowed&&!musicBlocked;
  soundButton.hidden=!film||wind?.waiting()||!started;
  soundButton.setAttribute('aria-pressed',String(on));
  soundButton.setAttribute('aria-label',on?'Mute sound':'Enable sound');
  window.koyoiSoundWaiting=enabled&&!on;
 }
 let wind=null,unwind=null;
 function invite(){
  if(wind||handed||ended||!enabled||!nativeTrack||frameNo>0||gesture||innerWidth<700)return false;
  // The idle room can last longer than the film. Do not expose the hidden
  // console to keyboard navigation or let a tab focus restart the film.
  const background=[...document.body.children].filter(o=>o!==el&&!o.inert&&o.matches('div,form,button,aside,main,nav,section'));
  for(const o of background)o.inert=true;
  unwind=()=>{for(const o of background)o.inert=false;unwind=null;};
  wind=windingKey({film:el,frame:frameEl,short:offset>0,onDispose:()=>{wind=null;},onTurn(withSound){
   gesture=true;cranked=withSound;lastProgress=performance.now();
   // Removing dormancy waits for the gesture, not for the spin to finish.
   if(withSound)allowSound();
   else{
    // A quiet viewing is local to this visit. Only a deliberate speaker
    // toggle changes the visitor's saved preference.
    enabled=false;transport.choose(false);transport.play().catch(()=>{});
   }
   unwind?.();
  }});
  return true;
 }
 const transport=filmPlayback(video,{
  onBlocked:invite,
  canPlay:()=>started&&!ended&&!handed&&!(gated&&!gateOpen),
  enabled,
  onChange(status){
   if(status.native)soundAllowed=status.audible;
   paintSpeaker();
  }
 });
 function joinScore(){
  if(handed||ended||nativeTrack||ctx?.state!=='running'||!enabled||!film)return;
  soundAllowed=true;paintSpeaker();
  if(!score){score=createFilmScore(ctx,film);score.frame(frameNo);}
 }
 function allowSound(){
  if(!enabled||handed||ended)return;
  if(nativeTrack)transport.unlock()?.catch(()=>paintSpeaker());
  if(!ctx){
   ctx=instrument();
   if(!ctx)return;
   if(!nativeTrack)ctx.addEventListener('statechange',joinScore);
  }
  if(ctx.state==='running')joinScore();
  else ctx.resume().then(joinScore,()=>{});
 }
 window.koyoiAudioState=()=>({allowed:soundAllowed,enabled,nativeTrack,muted:video.muted,blocked:transport.state().blocked,
  ctx:ctx?.state||null,score:score?.state()||null,waiting:!handed&&enabled&&(!soundAllowed||musicBlocked)});
 // Preload during the lid movement so the recording can start at the first
 // lamp. A refused play() never creates a second, competing element.
 function prepareMusic(){
  if(music||!enabled)return;
  music=new Audio(new URL('../../assets/lanterns-awake-loop.wav',import.meta.url).href);
  music.loop=true;music.preload='auto';music.volume=0;music.playbackRate=1;
  window.koyoiMusic=music;
 }
 function startMusic(retry=false){
  if(!enabled||musicPending||(!retry&&musicTried)||document.hidden)return;
  if(!soundAllowed&&!handed&&!retry)return;
  prepareMusic();musicTried=true;
  if(!music.paused)return;
  const player=music,token=++fadeId;
  musicPending=true;
  player.volume=.001;
  player.play().then(()=>{
   if(token!==fadeId||!enabled)return;
   musicBlocked=false;paintSpeaker();
   const t0=performance.now();
   const up=()=>{
    if(token!==fadeId||handed||!enabled)return;
    const k=Math.min(1,(performance.now()-t0)/1200);
    player.volume=Math.max(.001,k*k*(3-2*k));
    if(k<1)requestAnimationFrame(up);
   };
   up();
  }).catch(()=>{if(token===fadeId){musicBlocked=true;paintSpeaker();}})
   .finally(()=>{if(token===fadeId)musicPending=false;});
 }
 function setSound(on){
  enabled=on;
  try{localStorage.setItem('echoing-green.sound.v1',on?'on':'off');}catch{}
  musicBlocked=false;
  transport.choose(on)?.catch(()=>paintSpeaker());
  if(on){
   allowSound();
   if(frameNo>=(film?.events?.music_starts??Infinity))startMusic(true);
  }else{
   ++fadeId;musicTried=musicPending=false;
   soundAllowed=false;score?.stop(.06);score=null;
   music?.pause();
  }
  paintSpeaker();
 }
 soundButton.addEventListener('click',()=>setSound(!(enabled&&soundAllowed&&!musicBlocked)));
 // ---------- layout: full-bleed, then aligned onto the live canvas for the orthographic last frames ----------
 // PL4: a tab opened in the background can report a 0x0 window at first: fall back to the screen, and lay out again
 // when it is shown (a 0x0 frame left the poster invisible: a black page)
 function fullBleed(){const W=innerWidth||document.documentElement.clientWidth||screen.width||1440,H=innerHeight||document.documentElement.clientHeight||screen.height||900;let w=W,h=W*.75;if(W/H>16/9){h=H*4/3;w=h*4/3;}return {x:(W-w)/2,y:(H-h)/2,w,h};}
 function aligned(){const f=film?.last_frame_camera?.frame_rect_plate_units,map=window.koyoiPlateToScreen;if(!f||!map)return null;const a=map(f[0],f[3]),b=map(f[1],f[2]);return a&&b?{x:a.x,y:a.y,w:b.x-a.x,h:b.y-a.y}:null;}
 function layout(){
  const fb=fullBleed(),al=align>0?aligned():null,k=al?align:0,r=al?{x:fb.x+(al.x-fb.x)*k,y:fb.y+(al.y-fb.y)*k,w:fb.w+(al.w-fb.w)*k,h:fb.h+(al.h-fb.h)*k}:fb;
  // measured (headless screencast, every run): the picture froze for about a quarter of a second when the settle began,
  // because the frame was given a new width and height on every film frame (the film's layer was laid out and
  // allocated again). The frame now keeps its full-bleed size and only its transform changes.
  const W=fb.w.toFixed(1)+'px',H=fb.h.toFixed(1)+'px';if(frameEl.style.width!==W)frameEl.style.width=W;if(frameEl.style.height!==H)frameEl.style.height=H;
  frameEl.style.transform=`translate(${r.x.toFixed(2)}px,${r.y.toFixed(2)}px) scale(${(r.w/fb.w).toFixed(5)},${(r.h/fb.h).toFixed(5)})`;
 }
 addEventListener('resize',layout);document.addEventListener('visibilitychange',()=>{if(!document.hidden)layout();});layout();requestAnimationFrame(layout);
 // ---------- frame clock ----------
 const fps=()=>film?.fps||30;
 function onFrame(n){
  if(n!==frameNo)lastProgress=performance.now();frameNo=n;const m=film?.movements||{},ev=film?.events||{};
  const settle=m.E_settle??m.orthographic_from,ortho=m.orthographic_from;
  // PL5c item 2: the wordmark and the slogan fade out over 0.6 s from E_settle (all cuts and reduced motion pass here)
  if(settle!=null&&n>=settle)el.classList.add('is-settling');
  if(settle!=null&&ortho!=null&&n>=settle){const u=Math.min(1,(n-settle)/Math.max(1,ortho-settle));align=u*u*(3-2*u);layout();}
  const hold=film?.hold_for_click;
  if(hold&&!gateOpen&&n>=hold[0]-1&&!gated){if(canGo())gateOpen=true;else enterGate();}
  if(ev.music_starts!=null&&soundAllowed&&n>=ev.music_starts-82&&!music)prepareMusic();
  if(ev.music_starts!=null&&n>=ev.music_starts)startMusic();
  say(n);
  if(ctx?.state==='running')score?.frame(n);
  const last=m.last??(film?.frames?film.frames-1:Infinity);
  if(n>=last-1)finishVideo();
 }
 function watch(){
  if(ended)return;
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback((now,meta)=>{onFrame(Math.round(meta.mediaTime*fps())+offset);watch();});
  else{onFrame(Math.round(video.currentTime*fps())+offset);requestAnimationFrame(watch);}
 }
 // ---------- the gate ----------
 function enterGate(){
  // the page is still loading: hold the close-up; a quiet line appears only if this lasts (a short wait shows nothing)
  gated=true;video.pause();holdTyping();gateLine.textContent='Winding up…';
  gateTimer=setTimeout(()=>{if(gated&&!gateOpen){gateLine.hidden=false;root.classList.add('k2-film-gate');}},1400);
  tryGate();
 }
 function tryGate(){if(gated&&!gateOpen&&canGo())openGate(false);}
 function openGate(byClick){
  if(gateOpen)return;gateOpen=true;clearTimeout(gateTimer);gateLine.hidden=true;root.classList.remove('k2-film-gate');
  transport.play().catch(()=>{});releaseTyping();
 }
 const inputEvents=new AbortController();
 function onGesture(e){
  if(handed)return;
  if(wind?.waiting()){
   if(e.type==='click'&&e.target===el){wind.turn(true);return;}
   if(e.type==='keydown'&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    if(e.key==='Tab'){e.preventDefault();wind.tab(e.shiftKey);return;}
    if(e.key==='Escape'){e.preventDefault();skip();}
    else if((e.key==='Enter'||e.key===' ')&&!e.target?.closest?.('button')){
     e.preventDefault();wind.turn(true);
    }
    e.stopPropagation();
   }
   return;
  }
  if(e.type==='keydown'&&e.key==='Escape'){skip();return;}
  if(e.target?.closest?.('.k2-film__skip,.k2-film__sound'))return;
  // Touch activates on release. A mouse activates on press. A click also
  // covers keyboard and accessibility activation of the picture.
  if(e.type==='pointerdown'&&e.pointerType!=='mouse'||e.type==='pointerup'&&e.pointerType==='mouse')return;
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
  gesture=true;
  allowSound();
  if(frameNo>=(film?.events?.music_starts??Infinity)&&!ended)startMusic(true);
  if(started&&!ended&&video.paused&&(!gated||gateOpen))transport.play().catch(()=>{});
 }
 for(const type of ['pointerdown','pointerup','click','keydown'])
  window.addEventListener(type,onGesture,{capture:true,signal:inputEvents.signal});
 skipBtn.addEventListener('click',()=>skip());
 function skip(){if(handed)return;wind?.dispose();unwind?.();soft=true;gesture=true;allowSound();score?.stop(.35);gated=true;gateOpen=true;clearTimeout(gateTimer);gateLine.hidden=true;ended=false;video.pause();poster.src=BASE+'last.jpg';poster.hidden=false;video.style.opacity='0';align=1;layout();finishVideo();}
 // ---------- end of the film: wait for the page, then cross-fade onto the live canvas ----------
 function finishVideo(){if(ended)return;ended=true;video.pause();if(!pageReady){gateLine.textContent='Winding up…';gateLine.hidden=false;}maybeHandOver();}
 function maybeHandOver(){
  if(handed||!ended||!pageReady)return;handed=true;
  align=1;layout();
  try{localStorage.setItem(SEEN,'1');}catch{}
  if(!film?.events?.music_starts||!music)startMusic();
  wind?.dispose();unwind?.();inputEvents.abort();soundButton.hidden=true;
  score?.stop(.55);ctx?.removeEventListener('statechange',joinScore);window.koyoiSoundWaiting=false;
  // PL5: a returning visitor (a saved town) and Skip cannot match the film's cast: a longer, softer cross-fade
  if(returning)soft=true;
  if(soft)el.classList.add('is-soft');
  root.classList.add('k2-film-handing');el.classList.add('is-leaving');
  setTimeout(()=>{el.remove();root.classList.remove('k2-film-on','k2-film-handing','k2-film-gate');root.classList.add('k2-film-done');},soft?1150:560);
  readyResolve();
 }
 // ---------- start ----------
 fetch(BASE+'film.json?effects=1').then(r=>r.json()).then(j=>{
  film=j;window.koyoiFilmInfo=j;plan=spellsOf(j);
  nativeTrack=nativeTrackAvailable();
  transport.prepare(nativeTrack);
  if(!nativeTrack)allowSound();
  const small=innerWidth*devicePixelRatio<1500;
  const useShort=SHORT&&returning&&j.short_cut_from_frame!=null;offset=useShort?j.short_cut_from_frame:0;
  video.src=BASE+(useShort?'opening-short-1600.mp4':small?'opening-1280.mp4':'opening-1600.mp4')+(nativeTrack?'?effects=1&room=2':'');
  video.addEventListener('playing',()=>{poster.hidden=true;transport.playing();});
  video.addEventListener('waiting',()=>{if(!gated||gateOpen)holdTyping();});video.addEventListener('playing',()=>{if(!gated||gateOpen)releaseTyping();});
  {const need=((j.hold_for_click?.[0]??60)-offset+45)/(j.fps||30);const check=()=>{try{const b=video.buffered;if(b.length&&b.end(b.length-1)>=need)bufferedResolve();}catch{}};
   video.addEventListener('progress',check);video.addEventListener('canplaythrough',()=>bufferedResolve(),{once:true});}
  started=true;
  // Attempt sound first. No fallback clock can consume the invitation.
  let tries=0,asked=false,retry=0;
  const rolling=()=>wind?.waiting()||!video.paused||(gated&&!gateOpen)||ended;
  const begin=()=>{if(rolling())return;transport.play().then(()=>{if(asked&&!gated)gateLine.hidden=true;asked=false;},()=>{
   if(rolling())return;tries++;clearTimeout(retry);
   if(!document.hidden&&tries>=3&&!asked){asked=true;if(!gated){gateLine.textContent='Click to wind it up';gateLine.hidden=false;}}
   if(tries<40)retry=setTimeout(begin,document.hidden?1500:400);});};
  for(const [t,e] of [[document,'visibilitychange'],[window,'focus'],[window,'pageshow'],[el,'pointerdown'],[window,'keydown']])t.addEventListener(e,()=>{if(started&&!handed)begin();},{signal:inputEvents.signal});
  // Chrome may decode a poster frame on a rejected play. Starting the
  // typist on that frame would run the subtitles over a motionless room.
  video.addEventListener('playing',watch,{once:true});
  // A direct link to the key for visitors who normally autoplay. Like
  // the usual opening this respects an explicit saved mute.
  const showKey=new URLSearchParams(location.search).get('wind')==='1';
  if(!showKey||!transport.requestTurn())begin();
 }).catch(()=>{bufferedResolve();ended=true;maybeHandOver();});
 return {
  el,handedOver,bufferedToGate,soundEnabled:()=>enabled,
  // the live page is ready (called by the ledge once the town has rendered)
  setPageReady(){pageReady=true;tryGate();maybeHandOver();},
  // every network load of the live page is done (it will be ready long before the film ends)
  setLoaded(){loaded=true;tryGate();},
  state:()=>({awaitingKey:!!wind?.waiting(),say:typed(),creed:creedEl.classList.contains('is-on'),frame:frameNo,gated,gateOpen,ended,handed,pageReady,loaded,timedOut,cranked,started,soft,gesture,music:!!music,returning,reduced,align,line:gateLine.hidden?'':gateLine.textContent}),
  skip,
 };
}
