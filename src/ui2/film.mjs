// PL3: the opening film is the loading page (plate mode). Everything is read from film/film.json, so swapping the
// film folder is the only change for a new cut. Keys this player understands (missing ones are simply not used):
//   fps, frames, movements{E_settle, orthographic_from, last}, short_cut_from_frame,
//   hold_for_click [from, to]   the held breath. The film never asks for a click (owner's review: "it plays as soon as
//                                the page opens, no button"): it runs straight through; only if the page's own loads
//                                are not done yet it waits here, on the still close-up, and goes on by itself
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
// SOUND. The film has its own score (film-sound.mjs: room, dive, box, lid, ribbons, lamps), fired by film frame, and
// the page's music at its cue. No browser lets a page make sound before the visitor's first click or key unless it
// already trusts the site, so: a silent probe at the start asks; if the browser says yes, the sound runs from frame 0;
// if not, the film plays on in silence, a quiet line says "Click anywhere for sound", and the first click or key (here
// or later in the page) brings the sound in at that very frame (owner's review: "after a refresh there is no sound",
// "the fly-through has no sound, no effects").
import {spellsOf,spellAt} from './film-words.mjs';
import {createFilmScore} from './film-sound.mjs';
const BASE=new URL('../../film/',import.meta.url).href;
const SEEN='koyoi.film.seen.v1';
// owner's review ("opened before, now the opening does not play"): a returning visitor used to get the short cut, which
// began on a still close-up and waited there for the page. Now everyone sees the whole film from its first frame, every
// time (Skip is there for those in a hurry). ?filmcut=short brings the short cut back for comparison.
const SHORT=new URLSearchParams(globalThis.location?.search||'').get('filmcut')==='short';
export const SLOGAN='This town does whatever you say.';
export const SUBLINE='Type anything — a whole paper town drops everything to make it happen.';
export {spellsOf,spellAt} from './film-words.mjs';

export function createFilm({root=document.documentElement}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let returning=false;try{returning=localStorage.getItem(SEEN)==='1';}catch{}
 const el=document.createElement('div');el.className='k2-film';el.setAttribute('role','presentation');
 el.innerHTML=`<div class="k2-film__frame"><img class="k2-film__poster" alt="" decoding="async"><video class="k2-film__video" muted playsinline preload="auto"></video></div>
  <div class="k2-film__words"><p class="k2-film__mark">Koyoi</p></div>
  <p class="k2-film__say" aria-hidden="true"></p><p class="k2-film__creed">${SLOGAN}</p>
  <p class="k2-film__gate" hidden>Winding up…</p><p class="k2-film__sound" hidden><span class="k2-film__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="k2-film__soundtext">Click anywhere for sound</span></p><button class="k2-film__skip" type="button">Skip</button>`;
 document.body.append(el);root.classList.add('k2-film-on');
 const frameEl=el.querySelector('.k2-film__frame'),video=el.querySelector('video'),poster=el.querySelector('.k2-film__poster'),gateLine=el.querySelector('.k2-film__gate'),soundLine=el.querySelector('.k2-film__sound'),skipBtn=el.querySelector('.k2-film__skip'),sayEl=el.querySelector('.k2-film__say'),creedEl=el.querySelector('.k2-film__creed');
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
  clearInterval(typist.timer);typist.timer=setInterval(pumpKeys,70);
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
 poster.src=BASE+(SHORT&&returning?'poster-gate.jpg':'poster.jpg');
 let lastProgress=performance.now(),film=null,frameNo=0,offset=0,gesture=false,soundAllowed=false,pageReady=false,loaded=false,timedOut=false,cranked=false,started=false,soft=false,gated=false,gateOpen=false,gateTimer=0,ended=false,handed=false,music=null,musicTried=false,align=0;
 const canGo=()=>pageReady||loaded;
 const soundPref=()=>{try{return localStorage.getItem('echoing-green.sound.v1')!=='off';}catch{return true;}};
 let readyResolve;const handedOver=new Promise(r=>readyResolve=r);
 // PL5: the page's own big loads start once the film has buffered past its gate (or after 3 s), so the film's stream
 // is not starved by them on a slow line
 let bufferedResolve;const bufferedToGate=new Promise(r=>bufferedResolve=r);setTimeout(()=>bufferedResolve(),3000);
 // ---------- sound: the film's own score, once the browser allows any ----------
 let ctx=null,score=null;
 function allowSound(){
  // the invitation was up: it answers ("Sound on") and leaves; otherwise it never shows
  if(!soundAllowed&&!soundLine.hidden){soundLine.querySelector('.k2-film__soundtext').textContent='Sound on';soundLine.classList.add('is-on');setTimeout(()=>{soundLine.hidden=true;},1300);}else if(!soundLine.classList.contains('is-on'))soundLine.hidden=true;
  soundAllowed=true;window.koyoiSoundWaiting=false;el.classList.remove('is-waiting-sound');
  if(!soundPref())return;
  if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(A)try{ctx=new A();}catch{}}
  ctx?.resume?.().catch?.(()=>{});
  if(ctx&&film&&!score&&!ended){score=createFilmScore(ctx,film);score.frame(frameNo);}
 }
 // a silent tenth of a second: play() resolves only where sound is allowed without a gesture
 function probeSound(){
  if(!soundPref())return;
  try{const n=800,b=new Uint8Array(44+n),dv=new DataView(b.buffer),w=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};w(0,'RIFF');dv.setUint32(4,36+n,true);w(8,'WAVEfmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,8000,true);dv.setUint32(28,8000,true);dv.setUint16(32,1,true);dv.setUint16(34,8,true);w(36,'data');dv.setUint32(40,n,true);b.fill(128,44);
   const url=URL.createObjectURL(new Blob([b],{type:'audio/wav'})),a=new Audio(url),done=ok=>{URL.revokeObjectURL(url);if(ok)allowSound();else if(!soundAllowed&&!handed){soundLine.hidden=false;window.koyoiSoundWaiting=true;el.classList.add('is-waiting-sound');}};
   Promise.resolve(a.play()).then(()=>{a.pause();done(true);},()=>done(false));
  }catch{soundLine.hidden=false;}
 }
 window.koyoiAudioState=()=>({allowed:soundAllowed,ctx:ctx?.state||null,score:score?.state()||null,waiting:!soundLine.hidden&&!soundAllowed});
 // the page's own music (sound.mjs reuses window.koyoiMusic when it starts)
 function startMusic(){
  // without a gesture one try only (a browser that knows the visitor may allow it); a refusal is retried on a gesture
  if(music||!soundPref()||(!soundAllowed&&musicTried))return;musicTried=true;
  music=new Audio(new URL('../../assets/lanterns-awake-loop.wav',import.meta.url).href);music.loop=true;music.volume=0;music.playbackRate=1;window.koyoiMusic=music;
  music.play().then(()=>{const t0=performance.now();const up=()=>{const k=Math.min(1,(performance.now()-t0)/1200);music.volume=k;if(k<1)requestAnimationFrame(up);};up();}).catch(()=>{music=null;window.koyoiMusic=null;});
 }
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
  if(ev.music_starts!=null&&n>=ev.music_starts)startMusic();
  say(n);
  score?.frame(n);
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
  video.play().catch(()=>{});releaseTyping();
 }
 function onGesture(e){
  if(e?.target?.closest?.('.k2-film__skip'))return;
  if(!gesture){gesture=true;allowSound();}
  // the film is not advancing (autoplay refused, a background tab, a stalled stream): a click never leaves the visitor
  // waiting: it starts the film, or, if the page is already there, goes to it
  // the first gesture allows sound: if the music's cue has passed, it begins now
  if(film?.events?.music_starts!=null&&frameNo>=film.events.music_starts&&!ended)startMusic();
  if(!gated&&!ended&&started&&performance.now()-lastProgress>1500){if(pageReady){skip();return;}video.play().catch(()=>{});}
 }
 el.addEventListener('pointerdown',onGesture);addEventListener('keydown',e=>{if(handed)return;if(e.key==='Escape'){skip();return;}onGesture(e);},true);
 skipBtn.addEventListener('click',()=>skip());
 function skip(){if(handed)return;soft=true;gesture=true;allowSound();score?.stop(.35);gated=true;gateOpen=true;clearTimeout(gateTimer);gateLine.hidden=true;ended=false;video.pause();poster.src=BASE+'last.jpg';poster.hidden=false;video.style.opacity='0';align=1;layout();finishVideo();}
 // ---------- end of the film: wait for the page, then cross-fade onto the live canvas ----------
 function finishVideo(){if(ended)return;ended=true;video.pause();if(!pageReady){gateLine.textContent='Winding up…';gateLine.hidden=false;}maybeHandOver();}
 function maybeHandOver(){
  if(handed||!ended||!pageReady)return;handed=true;
  align=1;layout();
  try{localStorage.setItem(SEEN,'1');}catch{}
  if(!film?.events?.music_starts||!music)startMusic();
  score?.stop(1.1);soundLine.hidden=true;
  // PL5: a returning visitor (a saved town) and Skip cannot match the film's cast: a longer, softer cross-fade
  if(returning)soft=true;
  if(soft)el.classList.add('is-soft');
  root.classList.add('k2-film-handing');el.classList.add('is-leaving');
  setTimeout(()=>{el.remove();root.classList.remove('k2-film-on','k2-film-handing','k2-film-gate');root.classList.add('k2-film-done');},soft?1150:560);
  readyResolve();
 }
 // ---------- start ----------
 probeSound();
 fetch(BASE+'film.json').then(r=>r.json()).then(j=>{
  film=j;window.koyoiFilmInfo=j;plan=spellsOf(j);
  if(soundAllowed)allowSound();
  const small=innerWidth*devicePixelRatio<1500;
  const useShort=SHORT&&returning&&j.short_cut_from_frame!=null;offset=useShort?j.short_cut_from_frame:0;
  video.src=BASE+(useShort?'opening-short-1600.mp4':small?'opening-1280.mp4':'opening-1600.mp4');
  video.addEventListener('playing',()=>{poster.hidden=true;},{once:true});
  video.addEventListener('waiting',()=>{if(!gated||gateOpen)holdTyping();});video.addEventListener('playing',()=>{if(!gated||gateOpen)releaseTyping();});
  {const need=((j.hold_for_click?.[0]??60)-offset+45)/(j.fps||30);const check=()=>{try{const b=video.buffered;if(b.length&&b.end(b.length-1)>=need)bufferedResolve();}catch{}};
   video.addEventListener('progress',check);video.addEventListener('canplaythrough',()=>bufferedResolve(),{once:true});}
  started=true;
  // everyone's film starts by itself (a returning visitor's short cut too). A silent picture may always start; the
  // refusals seen were a page opened in the background or not yet shown: it is tried again by itself when the page is
  // shown or focused and a few times after, and the invitation only appears if a visible page still refuses
  video.muted=true;video.defaultMuted=true;
  let tries=0,asked=false,retry=0;
  const rolling=()=>!video.paused||gated||ended;
  const begin=()=>{if(rolling())return;video.play().then(()=>{if(asked&&!gated)gateLine.hidden=true;asked=false;},()=>{
   if(rolling())return;tries++;clearTimeout(retry);
   if(!document.hidden&&tries>=3&&!asked){asked=true;if(!gated){gateLine.textContent='Click to wind it up';gateLine.hidden=false;}}
   if(tries<40)retry=setTimeout(begin,document.hidden?1500:400);});};
  for(const [t,e] of [[document,'visibilitychange'],[window,'focus'],[window,'pageshow'],[el,'pointerdown'],[window,'keydown']])t.addEventListener(e,()=>{if(started&&!handed)begin();});
  begin();
  watch();
 }).catch(()=>{bufferedResolve();ended=true;maybeHandOver();});
 return {
  el,handedOver,bufferedToGate,
  // the live page is ready (called by the ledge once the town has rendered)
  setPageReady(){pageReady=true;tryGate();maybeHandOver();},
  // every network load of the live page is done (it will be ready long before the film ends)
  setLoaded(){loaded=true;tryGate();},
  state:()=>({say:typed(),creed:creedEl.classList.contains('is-on'),frame:frameNo,gated,gateOpen,ended,handed,pageReady,loaded,timedOut,cranked,started,soft,gesture,music:!!music,returning,reduced,align,line:gateLine.hidden?'':gateLine.textContent}),
  skip,
 };
}
