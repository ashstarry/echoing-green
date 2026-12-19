// Koyoi 2.0 ledge: drives the town's existing handlers from the music-box objects.
// The tape is the real #poem input inside the real #poemForm; ema tags press the existing
// quick-wish buttons (or the existing suggestion path); the reply slip mirrors the existing
// receipt (#reactionFeedback) and toast text. Nothing here decides what the town does.
import {WISH_SUGGESTIONS} from '../wish-suggestions.mjs';
import {createPluck} from './pluck.mjs';

const OPENING_TEXT='Open the night market';
const INVITE='Now you — type anything, or pull a tag';
const MUTED_TIP='Voice needs microphone access — typing works just as well';
const LISTEN_TIP='Hold to speak';
const SEEN_KEY='koyoi.opening.seen.v1';
const TAG_SUGGESTION={lantern:'night'};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Rendered sprites (public/ui2). Each turns on a html.k2-s-<name> class once decoded; the SVG drawing shows until then.
const SPRITES={board:['board'],'window-left':['window-left'],'window-right':['window-right'],'tag-lantern':['tag-lantern'],'tag-firework':['tag-firework'],'tag-snow':['tag-snow'],'tag-bowl':['tag-bowl'],tape:['tape-left','tape-mid'],slot:['slot'],'slot-feeding':['slot-feeding'],horn:['horn'],rack:['rack'],'slip-plate':['slip-plate']};
function loadSprites(root){for(const[name,files]of Object.entries(SPRITES))Promise.all(files.map(f=>{const img=new Image();img.src=new URL(`../../ui2/${f}.png`,import.meta.url).href;return img.decode();})).then(()=>root.classList.add('k2-s-'+name),()=>{});}
const frames=n=>new Promise(r=>{const f=()=>--n<=0?r():requestAnimationFrame(f);requestAnimationFrame(f);});

export function createLedge(){
 const q=s=>document.querySelector(s);
 const root=document.documentElement,form=q('#poemForm'),input=q('#poem'),tape=q('.k2-tape'),strip=q('.k2-tape__strip'),hint=q('.k2-tape__hint'),holes=q('.k2-tape__holes'),
  plate=q('.k2-slot__plate'),horn=q('.k2-horn'),tip=q('#k2-horn-tip'),slip=q('.k2-slip'),slipTitle=q('.k2-slip__title'),slipText=q('.k2-slip__text'),slipNote=q('.k2-slip__note'),
  tagsBox=q('.k2-tags'),tags=[...document.querySelectorAll('.k2-tag')],knob=q('.k2-knob'),drawer=q('#k2-drawer'),progress=q('.k2-progress'),soundPill=q('#sound');
 loadSprites(root);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer: coarse)');
 const motion=()=>reduced.matches?0:1;
 let ready=false;
 const soundOn=()=>{if(ready)return soundPill.getAttribute('aria-pressed')!=='false';try{return localStorage.getItem('echoing-green.sound.v1')!=='off';}catch{return true;}};
 const audio=createPluck({enabled:soundOn});
 const hooks=()=>window.koyoi;
 const lockState=()=>ready&&hooks()?.lock?hooks().lock():{pending:false,inputBusy:false,paused:false};
 const locked=()=>{const l=lockState();return !!(l.pending||l.inputBusy||l.paused);};

 // ---------- sound pill label before the town wires it ----------
 if(!soundOn()){soundPill.textContent='Sound off';soundPill.setAttribute('aria-pressed','false');}

 // ---------- progress line ----------
 function setProgress(p){progress.style.setProperty('--k2-p',String(Math.max(.03,Math.min(1,p))));}
 setProgress(.05);
 const loadText=q('#loadText');
 if(loadText)new MutationObserver(()=>{const m=/(\d+)%/.exec(loadText.textContent);if(m)setProgress(.12+.78*Number(m[1])/100);}).observe(loadText,{childList:true,characterData:true,subtree:true});

 // ---------- hint (pale suggestion or the opening invitation) ----------
 // The tape only ever carries one line. A change fades the old line fully out, swaps the text while it is
 // invisible, then fades the new line in. While input is locked the tape rests blank. A suggestion is always
 // shown whole: it is measured against the paper actually available, its letters shrink to 85% at most, and
 // if it still cannot fit the existing "another idea" wheel is turned until the town offers one that fits.
 let invite=false,inviteUntil=0,hintShown=null,hintSwap=0;
 const HINT_FADE=180,FIT_MIN=.85,reroll=q('#rerollWish');
 function hintWanted(){
  if(tapeIn)return performance.now()-swallowAt<400?hintShown:'';   // a sent suggestion rides into the slot, then the strip is blank
  if(input.value)return '';
  if(ready&&locked())return '';
  if(invite)return INVITE;
  return input.placeholder||WISH_SUGGESTIONS[0].en;
 }
 function fitHint(){
  hint.style.setProperty('--k2-fit','1');
  const cw=hint.clientWidth;if(!cw||!hint.textContent)return true;
  let sw=hint.scrollWidth;if(sw<=cw)return true;
  let s=Math.max(FIT_MIN,Math.floor(cw/sw*100)/100);
  for(;;){hint.style.setProperty('--k2-fit',String(s));sw=hint.scrollWidth;if(sw<=cw)return true;if(s<=FIT_MIN)return false;s=Math.max(FIT_MIN,+(s-.01).toFixed(2));}
 }
 function canSkip(){return ready&&reroll&&!reroll.disabled&&!input.value&&!locked();}
 function writeHint(text){
  let t=text,fits=true;
  for(let tries=0;;tries++){
   hint.textContent=t;hint.classList.toggle('is-invite',t===INVITE);
   fits=fitHint();if(fits||t===INVITE||tries>=8||!canSkip())break;
   reroll.click();reroll.querySelector('svg')?.getAnimations?.().forEach(a=>a.cancel());   // a quiet skip, not a visible wheel turn
   const next=input.placeholder;if(!next||next===t)break;t=next;
  }
  if(!fits){const words=t.split(' ');while(words.length>2&&hint.scrollWidth>hint.clientWidth){words.pop();hint.textContent=words.join(' ').replace(/[,;:—–-]+$/,'')+'…';}}
  hintShown=t;
 }
 function swapHint(text){
  // jump to invisible without a transition, write, then fade in on the next frames
  hint.style.transition='none';hint.classList.add('is-swapping');void hint.offsetWidth;hint.style.transition='';
  writeHint(text);
  if(!text){hint.classList.remove('is-swapping');return;}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!hintSwap)hint.classList.remove('is-swapping');}));
 }
 function paintHint(){
  strip.classList.toggle('has-value',!!input.value);
  if(hintSwap)return;                                  // a fade-out is in flight; it reads the newest wish when it ends
  const want=hintWanted();if(want===hintShown)return;
  const showing=!!hintShown&&!input.value&&!hint.classList.contains('is-swapping');
  if(!showing){swapHint(want);return;}             // (an opacity fade only, so it is kept under reduced motion too)
  hint.classList.add('is-swapping');                   // fade the old line fully out first
  hintSwap=setTimeout(()=>{hintSwap=0;swapHint(hintWanted());},HINT_FADE+30);
 }
 function refitHint(){if(hintShown&&!hintSwap)writeHint(hintShown);}
 function startInvite(){invite=true;inviteUntil=performance.now()+14000;paintHint();if(motion()){tagsBox.classList.remove('is-inviting');void tagsBox.offsetWidth;tagsBox.classList.add('is-inviting');setTimeout(()=>tagsBox.classList.remove('is-inviting'),1900);}const a=document.activeElement;if(!coarse.matches&&!input.disabled&&(!a||a===document.body||a===input))input.focus({preventScroll:true});}
 function endInvite(){if(!invite)return;invite=false;paintHint();}

 // ---------- punched holes + plucked notes ----------
 const measure=document.createElement('canvas').getContext('2d');let lastLen=0;
 function renderHoles(newIndex=-1){
  const cs=getComputedStyle(input);measure.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ls=parseFloat(cs.letterSpacing)||0,ws=parseFloat(cs.wordSpacing)||0,left=input.offsetLeft,width=input.clientWidth,scroll=input.scrollLeft,text=input.value;
  let x=0,html='';
  for(let i=0;i<text.length;i++){const ch=text[i],w=measure.measureText(ch).width;
   if(ch.trim()){const cx=left+x+w/2-scroll;if(cx>left-3&&cx<left+width+3){const star=i===0||!text[i-1].trim();html+=`<i class="k2-hole${star?' k2-hole--star':''}${i===newIndex?' is-new':''}" style="left:${cx.toFixed(1)}px"></i>`;}}
   x+=w+ls+(ch===' '?ws:0);}
  holes.innerHTML=html;
 }
 function noteFor(text,index){const ch=text[index];if(!ch||!ch.trim())return;const star=index===0||!text[index-1].trim();audio.note(ch.toLowerCase().charCodeAt(0)+index,{accent:star});}
 input.addEventListener('input',e=>{
  const text=input.value,grew=text.length>lastLen;let at=-1;
  if(grew){at=Math.min(text.length-1,Math.max(0,(input.selectionStart??text.length)-1));if(!e.isComposing&&!e.k2Silent)noteFor(text,at);}
  lastLen=text.length;if(text)endInvite();paintHint();requestAnimationFrame(()=>renderHoles(at));
 });
 for(const type of ['scroll','keyup','select','focus'])input.addEventListener(type,()=>requestAnimationFrame(()=>renderHoles()));
 addEventListener('resize',()=>{renderHoles();refitHint();fitSlip();});
 function setTape(text,{silent=true}={}){input.value=text;const ev=new InputEvent('input',{bubbles:true,inputType:'insertText',data:text.slice(-1)||null});if(silent)ev.k2Silent=true;input.dispatchEvent(ev);}

 // ---------- slip ----------
 let slipState='in',slipKey='',pendingPrint=null,hideTimer=0,lastPhase='',awaitingReply=false;
 const slipMouth=q('.k2-reply__mouth');
 // The slip takes its natural height (so a note keeps the same bottom margin as the main line). If the
 // whole message is taller than the room below the plate, its letters step down a little until it fits.
 function fitSlip(){
  let s=1;slip.style.setProperty('--k2-slip-fit','1');slip.style.removeProperty('--k2-slip-lines');
  const room=slipMouth.clientHeight;if(!room)return;
  while(slip.offsetHeight>room&&s>.8){s=+(s-.04).toFixed(2);slip.style.setProperty('--k2-slip-fit',String(s));}
  // last resort for an unusually long receipt: fewer lines of the main text (the full text stays in the title)
  for(let n=4;slip.offsetHeight>room&&n>=2;n--)slip.style.setProperty('--k2-slip-lines',String(n));
 }
 function applySlip(c){slipTitle.textContent=c.title||'';slipText.textContent=c.text||'';slipNote.textContent=c.note||'';slip.title=[c.title,c.text,c.note].filter(Boolean).join(' — ');fitSlip();}
 function slideOut(){slip.classList.remove('is-hiding');slip.classList.add('is-out');slipState='out';}
 function retractSlip(){slipKey='';pendingPrint=null;if(slipState!=='out')return;slip.classList.add('is-hiding');slip.classList.remove('is-out');slipState='hiding';clearTimeout(hideTimer);hideTimer=setTimeout(()=>{slipState='in';if(pendingPrint){applySlip(pendingPrint);pendingPrint=null;requestAnimationFrame(slideOut);}},300*motion()+20);}
 function printSlip(c){if(slipState==='hiding'){pendingPrint=c;return;}applySlip(c);if(slipState==='in')requestAnimationFrame(slideOut);}
 function sayOnSlip(text,title=''){slipKey='local|'+text;printSlip({title,text});}
 function watchReceipts(){
  const fb=q('#reactionFeedback'),toast=q('#toast');
  const f=fb&&{phase:fb.dataset.phase||'',visible:fb.classList.contains('visible'),title:fb.querySelector('strong')?.textContent||'',text:fb.querySelector('p')?.textContent||''};
  const note=toast?.classList.contains('show')?toast.textContent.trim():'';
  const play=hooks()?.pieceReceipt?.();
  if(play&&f?.phase!=='error'){
   const offline=f?.text?.match(/[^.!?]*offline[^.!?]*[.!?]?|[^.!?]*not connected[^.!?]*[.!?]?/i)?.[0]?.trim();
   const key=play.id+'|'+play.text+'|'+(offline||note);
   if(key!==slipKey){slipKey=key;awaitingReply=false;printSlip({text:play.text,note:offline||note});}
   return;
  }
  if(f&&f.visible&&f.phase&&f.phase!=='pending'){
   const key=[f.phase,f.title,f.text,note].join('|');
   if(key!==slipKey){slipKey=key;lastPhase=f.phase;awaitingReply=false;
    if(f.phase==='error'&&lastSource==='words'&&lastWords&&!restoreText)restoreText=lastWords;
    const body=f.text&&f.text!==f.title?f.text:'',caption=['error','unavailable','already'].includes(f.phase)||!body;printSlip({title:caption&&body?f.title:'',text:body||f.title,note});}
  }else if(note&&!slipKey.endsWith('|'+note)){slipKey=(slipKey||'toast')+'|'+note;printSlip({title:slipTitle.textContent,text:slipText.textContent,note});}
 }

 // ---------- tape: swallow and return ----------
 let emptyTimer=0,tapeIn=false,swallowAt=0,deferred=false,restoreText=null,lastWords='',lastSource='',refocus=false;
 function clickPlate(){plate.classList.remove('is-click');void plate.offsetWidth;plate.classList.add('is-click');setTimeout(()=>plate.classList.remove('is-click'),340);}
 function swallow(){
  tapeIn=true;swallowAt=performance.now();refocus=document.activeElement===input&&!coarse.matches;endInvite();
  tape.classList.add('is-in');audio.clicks();clickPlate();clearTimeout(emptyTimer);emptyTimer=setTimeout(()=>{if(tapeIn)form.classList.add('is-empty');},Math.max(30,330*motion()));
  setTimeout(()=>{horn.classList.remove('is-puff');void horn.offsetWidth;horn.classList.add('is-puff');audio.puff();setTimeout(()=>horn.classList.remove('is-puff'),320);},Math.max(60,350*motion()));
 }
 function returnTape(){
  tapeIn=false;setTape(restoreText??'');restoreText=null;lastLen=input.value.length;
  clearTimeout(emptyTimer);form.classList.remove('is-empty');
  setTimeout(()=>{tape.classList.remove('is-in');if(refocus&&!input.disabled)input.focus({preventScroll:true});refocus=false;},Math.max(16,130*motion()));
  if(opening?.phase==='wish'){opening.phase='done';setTimeout(startInvite,Math.max(80,420*motion()));}
 }
 function doSubmit(){
  if(tapeIn)return;
  const text=input.value.trim();
  if(invite&&!text){endInvite();return;}
  if(opening?.phase==='typing')handover();
  if(!ready){deferred=true;lastWords=text;lastSource=text?'words':'suggestion';userActed=true;swallow();return;}
  if(locked())return;
  try{form.requestSubmit();}catch{form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
 }
 // Every submission (Enter, slot, voice, the hidden #send button) passes through here first.
 form.addEventListener('submit',e=>{
  if(!ready||!hooks()){e.preventDefault();e.stopImmediatePropagation();return;}
  if(locked())return;
  lastWords=input.value.trim();lastSource=lastWords?'words':'suggestion';userActed=true;awaitingReply=true;retractSlip();
  if(!tapeIn)swallow();
 },true);
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();doSubmit();return;}
  if(e.key==='Escape'&&input.value&&!input.disabled){setTape('');}
 });
 plate.addEventListener('click',()=>doSubmit());
 strip.addEventListener('pointerdown',e=>{if(e.target!==input&&!input.disabled){e.preventDefault();input.focus({preventScroll:true});}});

 // ---------- typing anywhere goes to the tape ----------
 document.addEventListener('keydown',e=>{
  if(e.isTrusted&&opening?.phase==='typing'&&e.target!==horn)handover();
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.key.length!==1)return;
  const a=document.activeElement;if(a===input)return;
  const free=!a||a===document.body||a===document.documentElement||a.tagName==='CANVAS'||(a.closest?.('.k2-tags,.k2-slot,.k2-wheel')&&e.key!==' ');
  if(!free||input.disabled||tapeIn)return;
  input.focus({preventScroll:true});
 });
 document.addEventListener('pointerdown',e=>{if(e.isTrusted&&opening?.phase==='typing')handover();},{capture:true,passive:true});

 // ---------- ema tags ----------
 function animatePull(tag){
  if(!motion())return;const swing=tag.querySelector('.k2-tag__swing');
  swing.animate([{transform:'translateY(0) scaleY(1)'},{transform:'translateY(14px) scaleY(1.015)',offset:.32},{transform:'translateY(-1.5px) scaleY(1)',offset:.7},{transform:'translateY(0) scaleY(1)'}],{duration:440,easing:'cubic-bezier(.3,.6,.3,1)'});
 }
 let earlyTag=null;   // the latest tag pulled while the poster is still up; it plays once at ready instead of the opening
 function pull(tag){
  if(!ready){userActed=true;earlyTag=tag;animatePull(tag);return;}
  if(tag.disabled||locked())return;
  userActed=true;endInvite();animatePull(tag);
  const id=tag.dataset.k2Wish;retractSlip();awaitingReply=true;lastSource='tag';
  if(TAG_SUGGESTION[id]){const s=WISH_SUGGESTIONS.find(w=>w.id===TAG_SUGGESTION[id]);if(s)hooks()?.suggest?.({id:s.id,text:s.en,items:s.items.map(x=>({...x})),focus:s.focus});}
  else{const b=q(`.examples [data-wish="${id}"]`);if(b&&!b.disabled)b.click();}
 }
 for(const tag of tags){
  let start=null,dy=0;const swing=tag.querySelector('.k2-tag__swing');
  const follow=d=>{dy=d;swing.style.transform=d?`translateY(${d}px)`:'';};
  tag.addEventListener('pointerdown',e=>{if(tag.disabled||e.button>0)return;start=e.clientY;dy=0;tag.setPointerCapture?.(e.pointerId);tag.classList.add('is-dragging');});
  tag.addEventListener('pointermove',e=>{if(start===null)return;follow(Math.max(0,Math.min(18,e.clientY-start)));});
  const end=(e,cancel)=>{if(start===null)return;const r=tag.getBoundingClientRect(),inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top-4&&e.clientY<=r.bottom+24;const d=dy;start=null;tag.classList.remove('is-dragging');follow(0);if(!cancel&&(inside||d>8)){pull(tag);if(e.pointerType!=='keyboard')tag.blur();}};
  tag.addEventListener('pointerup',e=>end(e,false));tag.addEventListener('pointercancel',e=>end(e,true));
  tag.addEventListener('click',e=>{if(e.detail===0)pull(tag);});
 }

 // ---------- horn: hold to speak ----------
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 let rec=null,heard='',released=false,muted=false,listening=false;
 function setMuted(){muted=true;listening=false;horn.classList.remove('is-listening');horn.classList.add('is-muted');horn.setAttribute('aria-label','Voice is unavailable — typing works just as well');tip.textContent=MUTED_TIP;}
 if(!SR)setMuted();
 function startListening(){
  if(muted){horn.classList.add('show-tip');setTimeout(()=>horn.classList.remove('show-tip'),2600);sayOnSlip(MUTED_TIP);return;}
  if(listening||tapeIn||input.disabled)return;
  if(opening?.phase==='typing')handover();
  userActed=true;endInvite();heard='';released=false;
  try{rec=new SR();}catch{setMuted();return;}
  rec.lang='en-US';rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
  rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;heard=t.replace(/\s+/g,' ').trim();if(heard)setTape(heard);};
  rec.onerror=e=>{if(['not-allowed','service-not-allowed','audio-capture'].includes(e.error))setMuted();};
  rec.onend=()=>{listening=false;horn.classList.remove('is-listening');rec=null;if(released&&heard&&!muted)doSubmit();};
  try{rec.start();listening=true;horn.classList.add('is-listening');}catch{setMuted();}
 }
 function stopListening(){released=true;if(rec){try{rec.stop();}catch{}}}
 horn.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();horn.setPointerCapture?.(e.pointerId);startListening();});
 horn.addEventListener('pointerup',stopListening);horn.addEventListener('pointercancel',stopListening);
 horn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)startListening();}});
 horn.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();stopListening();}});
 horn.addEventListener('contextmenu',e=>e.preventDefault());
 tip.textContent=muted?MUTED_TIP:LISTEN_TIP;

 // ---------- drawer ----------
 function setDrawer(open){drawer.hidden=!open;knob.setAttribute('aria-expanded',String(open));knob.setAttribute('aria-label',open?'Close the drawer':'Open the drawer: journal, activities, view and picture');}
 knob.addEventListener('click',()=>setDrawer(drawer.hidden));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){setDrawer(false);knob.focus();}});
 document.addEventListener('pointerdown',e=>{if(!drawer.hidden&&!e.target.closest('.k2-corner'))setDrawer(false);},{capture:true});
 drawer.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&['inspect','tryActions','nearView','resetView','focusSuggestion'].includes(b.id))setDrawer(false);});

 // ---------- opening ----------
 let opening=null,userActed=false;
 function handover(){if(!opening||opening.phase!=='typing')return;opening.phase='handed';userActed=true;if(!tapeIn)setTape('');}
 async function runOpening(){
  let seen=false;try{seen=sessionStorage.getItem(SEEN_KEY)==='1';}catch{}
  const l=lockState();
  if(seen||userActed||l.pending||l.inputBusy||l.paused||input.value.trim()){if(!userActed&&!l.paused&&!input.value.trim()&&!l.inputBusy)startInvite();return;}
  try{sessionStorage.setItem(SEEN_KEY,'1');}catch{}
  opening={phase:'typing'};
  await wait(600);
  for(const ch of OPENING_TEXT){if(opening.phase!=='typing')return;input.value+=ch;lastLen=input.value.length;const ev=new InputEvent('input',{bubbles:true,inputType:'insertText',data:ch});input.dispatchEvent(ev);await wait(55);}
  await wait(420);if(opening.phase!=='typing')return;
  const market=q('.examples [data-wish="market"]');
  if(!market||market.disabled||locked()){opening.phase='done';setTape('');startInvite();return;}
  opening.phase='wish';retractSlip();awaitingReply=true;lastSource='opening';swallow();
  market.click();
 }

 // ---------- per-frame bookkeeping ----------
 function tick(){
  requestAnimationFrame(tick);
  const l=lockState(),busy=!!(l.pending||l.inputBusy);
  form.classList.toggle('is-locked',ready&&(busy||l.paused));
  form.classList.toggle('is-breathing',tapeIn&&(!ready||busy)||ready&&busy);
  for(const tag of tags){const off=ready&&(busy||l.paused);if(tag.disabled!==off)tag.disabled=off;}
  const hornOff=ready&&(busy||l.paused)&&!muted;if(horn.disabled!==hornOff&&!listening)horn.disabled=hornOff;
  if(tapeIn&&ready&&!deferred&&!busy&&!l.paused&&performance.now()-swallowAt>650)returnTape();
  if(invite&&(performance.now()>inviteUntil||ready&&busy))endInvite();   // the invitation is spent once something plays
  paintHint();
  if(ready){watchReceipts();const fs=q('#focusSuggestion');knob.classList.toggle('has-hint',!!fs&&!fs.hidden&&drawer.hidden);}
 }
 requestAnimationFrame(tick);
 paintHint();

 return{
  // Height of the ledge in CSS px: the town is framed in the area above it (see the resize() patch in main.mjs).
  ledgeHeight(){const l=document.querySelector('.k2-ledge');return l?l.getBoundingClientRect().height:0;},
  frameLift(){const lift=parseFloat(getComputedStyle(root).getPropertyValue('--k2-lift'))||.12;const h=Math.min(150,Math.max(96,innerHeight*.14));return innerHeight?lift*h/innerHeight:0;},
  async townLoaded(){
   setProgress(.96);
   const view=q('.k2-drawer__row--view'),fs=q('#focusSuggestion');if(view&&fs)view.append(fs);
   const panel=q('#panel');if(panel)new MutationObserver(()=>{if(!panel.hidden)setDrawer(false);}).observe(panel,{attributes:true,attributeFilter:['hidden']});
   // Hold the still until the live canvas has actually presented frames, then lift it quickly (see .k2-poster).
   await frames(3);
   ready=true;setProgress(1);root.classList.add('k2-live');setTimeout(()=>root.classList.add('k2-gone'),420);
   if(earlyTag&&!deferred){const tag=earlyTag;earlyTag=null;try{sessionStorage.setItem(SEEN_KEY,'1');}catch{}
    const until=performance.now()+8000;const play=()=>{if(!locked()&&!tag.disabled)pull(tag);else if(performance.now()<until)setTimeout(play,100);else startInvite();};setTimeout(play,0);return;}
   if(deferred){deferred=false;awaitingReply=true;retractSlip();if(!locked())try{form.requestSubmit();}catch{}return;}
   setTimeout(runOpening,0);
  },
  townFailed(){setProgress(1);sayOnSlip('The town could not unfold in this browser. Please reload, or try another browser.');},
  debug:()=>({ready,tapeIn,invite,hint:hint.textContent,hintShown,hintFit:hint.style.getPropertyValue('--k2-fit'),hintSwapping:hint.classList.contains('is-swapping'),opening:opening?.phase||null,slipState,muted,listening,deferred,lock:lockState()})
 };
}
