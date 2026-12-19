import {sceneVoice} from './score-bridge.mjs';
import {instrument} from './ui2/box-audio.mjs';
import {createSceneScore} from './scene-score.mjs';
import {createEventSfx} from './event-sfx.mjs';
import {writeText} from './i18n.mjs';

// Preserve the approved opening master. Let the wish control its companion cue.
// Three reflections on the brass comb, only once the incoming recording
// is actually audible. Never another control or another music player.
function glint(name,pitch){
 const glass=document.querySelector?.('.pc-glass');
 if(!glass||!glass.animate)return;
 const mirrored=['rain','snow','sea','letters'].includes(name);
 const rhythm=['fire','lantern','fox'].includes(name)?[0,155,380]:[0,245,540];
 const tint=['rain','sea','snow'].includes(name)?'#d4f2ed':'#ffdead';
 glass.querySelectorAll('.pc-tooth').forEach(el=>el.remove());
 for(let i=0;i<3;i++){
  const dot=document.createElement('i');
  dot.className='pc-tooth';
  dot.style.left=(12+(mirrored?2-i:i)*26+pitch*2.8)+'%';
  dot.style.color=tint;
  dot.setAttribute('aria-hidden','true');glass.appendChild(dot);
  const a=dot.animate([{opacity:0,transform:'scaleY(.16)'},{opacity:.82,transform:'scaleY(1)',offset:.18},{opacity:0,transform:'scaleY(.42)'}],{duration:520,delay:rhythm[i],easing:'ease-out',fill:'both'});
  a.onfinish=a.oncancel=()=>dot.remove();
 }
}
export function createSound(button){
 const effects=createEventSfx();
 const score=createSceneScore(src=>new window.Audio(src),()=>performance.now()/1000,glint,
  (audio,name)=>sceneVoice(instrument(),audio,name));
 let enabled=true,audio=null,worldPaused=false,blocked=false,pending=null,shouldPlay=false;
 try{enabled=localStorage.getItem('echoing-green.sound.v1')!=='off';}catch{}
 // while the film player is open (ui2/watch.mjs) the page's own music and event sounds wait
 const watching=()=>typeof window!=='undefined'&&!!window.koyoiWatching;
 function wanted(){return enabled&&!worldPaused&&!document.hidden&&!watching();}
 function stop(){score.stop();audio?.pause();effects.setEnabled(false);effects.stop();}
 // PL4: while the opening film is on, the film owns the music (it starts the same loop at its own cue, so the 29 MB
 // file is not fetched during loading and never plays twice); after the hand-over this module adopts that element
 // (the film has handed over once the page carries k2-film-handing: a returning visitor's longer cross-fade used to
 // keep this module out past its one try, so the event sounds stayed off until the next click)
 const filmOwns=()=>{const c=typeof document!=='undefined'&&document.documentElement?.classList;return !!c?.contains?.('k2-film-on')&&!c.contains('k2-film-handing');};
 // The mixer alone writes volume after handover. Two independent frame
 // callbacks used to fight on the first wish after the sound was unlocked.
 const MUSIC=typeof window!=='undefined'?new URL('../assets/lanterns-awake-loop.wav',import.meta.url).href:'';
 // The loop must never end. A host that cannot answer a partial request leaves the track unseekable, and the jump back
 // to the start then fails with an error (owner's report: "after a while the background music is gone"): the element
 // says it is playing and stays silent at 0. Whatever the cause (error, a stream that ends, a stall at the seam), the
 // track is taken up again from the start on a fresh element, softly.
 let revived=0,revivals=0;   // a file that is truly gone is not asked for for ever: six tries in a row, then silence
 function revive(){
  if(!audio||!wanted()||revivals>=6)return;const now=typeof performance!=='undefined'?performance.now():0;if(now-revived<4000)return;revived=now;revivals++;
  score.stop();try{audio.pause();}catch{}
  const a=new window.Audio(MUSIC);a.loop=true;a.preload='auto';a.playbackRate=1;a.volume=0;audio=a;if(typeof window!=='undefined')window.koyoiMusic=a;guard(a);
  Promise.resolve(a.play()).then(()=>{blocked=false;if(!wanted())stop();}).catch(error=>{blocked=error?.name==='NotAllowedError';show();});
 }
 function guard(a){
  if(!a||a.koyoiGuarded||!a.addEventListener)return;a.koyoiGuarded=true;
  a.addEventListener('error',()=>{if(a===audio)revive();});
  a.addEventListener('ended',()=>{if(a===audio)revive();});
  // a seam that never completes: playing, not paused, and the clock does not move for 6 s
  let at=-1,since=0;const watch=()=>{if(a!==audio)return;const t=a.currentTime,now=performance.now();if(a.paused||!wanted()||t!==at){if(t>at&&t>2)revivals=0;at=t;since=now;}else if(now-since>6000){since=now;revive();}setTimeout(watch,1500);};
  if(typeof setTimeout==='function'&&typeof performance!=='undefined')setTimeout(watch,1500);
 }
 function start(fromGesture=false){
  if(!wanted())return;
  if(filmOwns())return;
  if(fromGesture)blocked=false;
  effects.arm(fromGesture);
  effects.setEnabled(true);
  if(blocked||pending)return;
  if(!audio&&window.koyoiMusic){audio=window.koyoiMusic;}
  if(!audio){audio=new window.Audio(MUSIC);audio.loop=true;audio.preload='auto';audio.playbackRate=1;}
  guard(audio);
  if(!audio.paused)return;
  if(fromGesture)audio.volume=0;
  try{pending=Promise.resolve(audio.play()).then(()=>{blocked=false;if(!wanted())stop();}).catch(error=>{blocked=error?.name==='NotAllowedError';}).finally(()=>{pending=null;show();});}catch(error){blocked=error?.name==='NotAllowedError';show();}
 }
 // while the browser still refuses sound (no click or key yet) the pill says what to do instead of claiming 'on'
 function show(){const waiting=enabled&&blocked;writeText(button,!enabled?'声音关':waiting?'点一下开声音':'声音开');button.setAttribute('aria-pressed',String(enabled));button.classList?.toggle?.('is-waiting',waiting);}
 button.onclick=()=>{if(enabled&&blocked){start(true);return;}enabled=!enabled;try{localStorage.setItem('echoing-green.sound.v1',enabled?'on':'off');}catch{}show();shouldPlay=wanted();if(shouldPlay)start(true);else stop();};
 function unlock(event){if(event.target?.closest?.('#sound'))return;if(wanted())start(true);}
 document.addEventListener('pointerdown',unlock,{passive:true});
 document.addEventListener('pointerup',e=>{if(blocked||e.pointerType==='touch')unlock(e);},{passive:true});
 document.addEventListener('keydown',unlock);
 document.addEventListener('visibilitychange',()=>{shouldPlay=wanted();if(shouldPlay)start();else stop();});
 if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('koyoi-watch',()=>{shouldPlay=wanted();if(shouldPlay)start();else stop();});
 show();shouldPlay=wanted();if(shouldPlay)start();
 window.koyoiFilm?.handedOver?.then(()=>{
  // The visitor can change the switch while town assets are loading.
  enabled=window.koyoiFilm.soundEnabled?.()??enabled;
  shouldPlay=wanted();
  if(shouldPlay)start();else stop();
  show();
 });
 const status=()=>({enabled,state:!audio?'not_started':blocked?'awaiting_gesture':audio.paused?'paused':'playing',title:'灯火未眠',loop:true,playbackRate:1,currentTime:audio?.currentTime||0,theme:'lanterns-awake-game-loop',bgmIndependentOfGuitar:true,eventSounds:effects.status(),arrangement:score.status()});
 if(typeof window!=='undefined')window.koyoiSoundStatus=status;
 return{
  sync(s){worldPaused=!!s.paused;const next=wanted();if(next!==shouldPlay){shouldPlay=next;if(next)start();else stop();}},
  update(s){effects.update(s);if(shouldPlay&&!filmOwns()&&!blocked)score.update(s,audio);},
  playhead:name=>shouldPlay&&!blocked?score.playhead(name):null,
  muteNow(){shouldPlay=false;stop();},
  status
 };
}
