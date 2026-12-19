// Koyoi 2.0 ledge: drives the town's existing handlers from the music-box objects.
// The tape is the real #poem input inside the real #poemForm; ema tags press the existing
// quick-wish buttons (or the existing suggestion path); the reply slip mirrors the existing
// receipt (#reactionFeedback) and toast text. Nothing here decides what the town does.
import {WISH_SUGGESTIONS} from '../wish-suggestions.mjs';
import {createPluck} from './pluck.mjs';
import {stateWeights} from '../sky-grade.mjs';

const OPENING_TEXT='Open the night market';
const INVITE='Type a wish, or pull a tag';   // UI3b: shorter, so it fits whole at the tape's full letter size
const MUTED_TIP='Voice needs microphone access — typing works just as well';
const LISTEN_TIP='Hold to speak';
const SEEN_KEY='koyoi.opening.seen.v1';
const TAG_SUGGESTION={lantern:'night'};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Rendered sprites (public/ui2, WebP). Each turns on a html.k2-s-<name> class once decoded; the SVG drawing shows
// until then. Two sets of the same renders: small (ui2/*.webp, 200 px per manifest unit) and large (ui2/hd/*.webp,
// 400 px per unit). Only the set the screen needs is fetched: the large one when a ledge unit (--k2-u) times the
// device pixel ratio times the largest drawn scale (the tape, 1.1) would exceed the small set's 200 px by more
// than 3%. Growing the window later fetches the large set then; it never steps back down. A large sprite sets
// k2-h-<name> as well, which repoints the same custom property at the hd file (ledge.css).
const SPRITES={board:['board'],'window-left':['window-left'],'window-right':['window-right'],'tag-lantern':['tag-lantern'],'tag-firework':['tag-firework'],'tag-snow':['tag-snow'],'tag-bowl':['tag-bowl'],tape:['tape-left','tape-mid'],slot:['slot'],'slot-feeding':['slot-feeding'],horn:['horn'],rack:['rack'],'slip-plate-long':['slip-plate-long']};
const ledgeUnit=()=>{const h=document.querySelector('.k2-ledge')?.getBoundingClientRect().height||innerHeight*.15;return Math.min(h,innerWidth*.105)/1.6;};
export const wantsLargeSprites=()=>ledgeUnit()*(window.devicePixelRatio||1)*1.1>206;
let spriteSet='';
function loadSprites(root){
 const set=wantsLargeSprites()?'hd':'small';
 if(spriteSet==='hd'||spriteSet===set)return;
 spriteSet=set;root.dataset.k2Sprites=set;
 for(const[name,files]of Object.entries(SPRITES))Promise.all(files.map(f=>{const img=new Image();img.src=new URL(`../../ui2/${set==='hd'?'hd/':''}${f}.webp`,import.meta.url).href;return img.decode();})).then(()=>{root.classList.add('k2-s-'+name);if(set==='hd')root.classList.add('k2-h-'+name);},()=>{});
}
// UI3c: which of the town's lighting states the page is under, for html[data-sky] (set by a hook in main.mjs on
// every environment frame). A show's sky counts once its grade is past halfway; the idle dusk town is "idle", an
// idle town in another day phase is named after that phase. The page's top band and the ledge ease between
// states in 1.5 s (style.css, ledge.css), so this coarse name never makes a visible jump.
export function skyName(s,grade){
 const show=!!grade&&grade.g>=.5,w=stateWeights(s?.dayWeights||{dusk:1},show?grade.mix||{}:{});
 let best='dusk',top=-1;for(const[k,v]of Object.entries(w))if(v>top){top=v;best=k;}
 return !show&&best==='dusk'?'idle':best;
}
const frames=n=>new Promise(r=>{const f=()=>--n<=0?r():requestAnimationFrame(f);requestAnimationFrame(f);});

export function createLedge(){
 const q=s=>document.querySelector(s);
 const probe=document.querySelector('.k2-frame-probe')||document.body.appendChild(Object.assign(document.createElement('div'),{className:'k2-frame-probe'}));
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
 // A change fades the old hint fully out, swaps the text while it is invisible, then fades the new one in. While
 // input is locked the tape rests blank. A suggestion is always shown whole, measured against the paper actually
 // available: on one line at (nearly) the letters' size if it fits (7% shrink at most); otherwise on two balanced
 // lines across the paper's full height at up to 84% of that size (UI3b: the tape now holds ~24 letters and the
 // town's suggestions are 34-56 letters long); only if even that fails is the "another idea" wheel turned.
 let invite=false,inviteUntil=0,hintShown=null,hintSwap=0;
 const HINT_FADE=180,reroll=q('#rerollWish');
 // the pale suggestion keeps (nearly) the letters' size: it may shrink 7% to fit whole, never below 15 px
 const fitMin=()=>{const f=parseFloat(getComputedStyle(input).fontSize)||16;return Math.min(1,Math.max(.93,15/f));};
 function hintWanted(){
  if(tapeIn)return performance.now()-swallowAt<400?hintShown:'';   // a sent suggestion rides into the slot, then the strip is blank
  if(input.value)return '';
  if(ready&&locked())return '';
  if(invite)return INVITE;
  return input.placeholder||WISH_SUGGESTIONS[0].en;
 }
 // two lines: the largest size from 84% down to 15 px at which the text fits the two-line box
 function fitTwo(){
  hint.classList.add('is-two');
  const f=parseFloat(getComputedStyle(input).fontSize)||16,min=Math.min(.84,Math.max(.6,15/f));
  for(let s=.84;;s=+(s-.02).toFixed(2)){hint.style.setProperty('--k2-fit',String(Math.max(min,s)));
   if(hint.scrollHeight<=hint.clientHeight+1&&hint.scrollWidth<=hint.clientWidth+1)return true;if(s<=min)break;}
  hint.classList.remove('is-two');hint.style.setProperty('--k2-fit','1');return false;
 }
 function fitHint(floor){
  hint.classList.remove('is-two');hint.style.setProperty('--k2-fit','1');
  const cw=hint.clientWidth;if(!cw||!hint.textContent)return true;
  let sw=hint.scrollWidth;if(sw<=cw)return true;
  const min=floor??fitMin();let s=Math.max(min,Math.floor(cw/sw*100)/100);
  for(;;){hint.style.setProperty('--k2-fit',String(s));sw=hint.scrollWidth;if(sw<=cw)return true;if(s<=min)return false;s=Math.max(min,+(s-.01).toFixed(2));}
 }
 function canSkip(){return ready&&reroll&&!reroll.disabled&&!input.value&&!locked();}
 function writeHint(text){
  let t=text,fits=true;
  for(let tries=0;;tries++){
   hint.textContent=t;hint.classList.toggle('is-invite',t===INVITE);
   fits=fitHint();if(!fits&&t!==INVITE)fits=fitTwo();if(fits||t===INVITE||tries>=8||!canSkip())break;
   reroll.click();reroll.querySelector('svg')?.getAnimations?.().forEach(a=>a.cancel());   // a quiet skip, not a visible wheel turn
   const next=input.placeholder;if(!next||next===t)break;t=next;
  }
  // the town's suggestion cannot be changed (poster still up, or the town is busy): let it shrink a little more
  // before it is ever cut short
  if(!fits)fits=fitHint(Math.min(1,Math.max(.7,15/(parseFloat(getComputedStyle(input).fontSize)||16))));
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

 // ---------- punched stars + plucked notes ----------
 // One five-point star is punched under each finished word (a word is finished once a space follows it),
 // centred under the word. The row follows the input's own horizontal scroll, so long sentences carry their
 // stars with them as they slide left.
 const measure=document.createElement('canvas').getContext('2d');let lastLen=0;
 function renderHoles(punchWord=-1,{last=false}={}){
  const cs=getComputedStyle(input);measure.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ls=parseFloat(cs.letterSpacing)||0,ws=parseFloat(cs.wordSpacing)||0,left=input.offsetLeft,width=input.clientWidth,scroll=input.scrollLeft,text=input.value;
  let x=0,html='',start=-1,word=0,from=0;
  for(let i=0;i<=text.length;i++){const ch=text[i]??' ';
   if(ch.trim()){if(start<0){start=i;from=x;}}
   else if(start>=0){if(i<text.length||last){const cx=left+(from+x-ls)/2-scroll;if(cx>left-4&&cx<left+width+4)html+=`<i class="k2-hole${word===punchWord?' is-new':''}" style="left:${cx.toFixed(1)}px"></i>`;}start=-1;word++;}
   if(i<text.length)x+=measure.measureText(ch).width+ls+(ch===' '?ws:0);}
  holes.innerHTML=html;strip.classList.toggle('is-scrolled',scroll>1);
  if(punchWord>=0&&motion()){strip.classList.remove('is-punched');void strip.offsetWidth;strip.classList.add('is-punched');}
 }
 // index of the word that the latest keystroke finished (a space typed right after a word), or -1
 function finishedWord(text,at){if(at<1||text[at]!==' '||!text[at-1].trim())return -1;let n=0;for(let i=1;i<=at;i++)if(text[i]===' '&&text[i-1].trim())n++;return n-1;}
 // Letters are the tape's hero: about .25 of a ledge unit (24 px at 1440 wide), sized so about 24 of them fit on
 // the paper before the text scrolls, never under 23 px at 1440 (.245u) nor under 15 px anywhere.
 const TAPE_SAMPLE='Let paper snow fall now.';
 function fitTapeFont(){
  const w=input.clientWidth;if(!w)return;
  const cs=getComputedStyle(input);measure.font=`400 100px ${cs.fontFamily}`;
  const ls=parseFloat(cs.letterSpacing)/(parseFloat(cs.fontSize)||1)*100||7.5,ws=parseFloat(cs.wordSpacing)/(parseFloat(cs.fontSize)||1)*100||32;
  let at100=0;for(const ch of TAPE_SAMPLE)at100+=measure.measureText(ch).width+ls+(ch===' '?ws:0);
  const u=ledgeUnit(),size=Math.max(15,u*.245,Math.min(u*.27,w/at100*100*.98));
  form.style.setProperty('--k2-tape-font',size.toFixed(2)+'px');
 }
 function noteFor(text,index){const ch=text[index];if(!ch||!ch.trim())return;const star=index===0||!text[index-1].trim();audio.note(ch.toLowerCase().charCodeAt(0)+index,{accent:star});}
 input.addEventListener('input',e=>{
  const text=input.value,grew=text.length>lastLen;let at=-1;
  if(grew){at=Math.min(text.length-1,Math.max(0,(input.selectionStart??text.length)-1));if(!e.isComposing&&!e.k2Silent)noteFor(text,at);}
  const punch=grew&&!e.k2Silent?finishedWord(text,at):-1;
  lastLen=text.length;if(text)endInvite();paintHint();requestAnimationFrame(()=>renderHoles(punch));
 });
 for(const type of ['scroll','keyup','select','focus'])input.addEventListener(type,()=>requestAnimationFrame(()=>renderHoles()));
 addEventListener('resize',()=>{loadSprites(root);fitTapeFont();renderHoles();refitHint();fitSlip();});
 fitTapeFont();document.fonts?.ready?.then(()=>{fitTapeFont();renderHoles();refitHint();});
 // the paper's length changes when the tape sprites arrive and with the window size
 if(window.ResizeObserver){let lastW=0;new ResizeObserver(()=>{const w=input.clientWidth;if(w===lastW)return;lastW=w;fitTapeFont();renderHoles();refitHint();}).observe(input);}
 function setTape(text,{silent=true}={}){input.value=text;const ev=new InputEvent('input',{bubbles:true,inputType:'insertText',data:text.slice(-1)||null});if(silent)ev.k2Silent=true;input.dispatchEvent(ev);}

 // ---------- slip ----------
 let slipState='in',slipKey='',pendingPrint=null,hideTimer=0,lastPhase='',awaitingReply=false;
 const slipMouth=q('.k2-reply__mouth');
 // The slip takes its natural height (so a note keeps the same bottom margin as the main line). If the
 // whole message is taller than the room below the plate, its letters step down a little until it fits.
 function fitSlip(){
  let s=1;slip.style.setProperty('--k2-slip-fit','1');slip.style.removeProperty('--k2-slip-lines');
  const room=slipMouth.clientHeight;if(!room)return;
  while(slip.offsetHeight>room&&s>.9){s=+(s-.02).toFixed(2);slip.style.setProperty('--k2-slip-fit',String(s));}
  // last resort for an unusually long receipt: one line of the main text (the full text stays in the title)
  if(slip.offsetHeight>room)slip.style.setProperty('--k2-slip-lines','1');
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
 let emptyTimer=0,arriveTimer=0,tapeIn=false,swallowAt=0,deferred=false,restoreText=null,lastWords='',lastSource='',refocus=false;
 const ledgeEl=q('.k2-ledge');let playTimer=0;
 function playWindows(){if(!motion())return;ledgeEl.classList.remove('is-playing');void ledgeEl.offsetWidth;ledgeEl.classList.add('is-playing');clearTimeout(playTimer);playTimer=setTimeout(()=>ledgeEl.classList.remove('is-playing'),1300);}
 function clickPlate(){plate.classList.remove('is-click');void plate.offsetWidth;plate.classList.add('is-click');setTimeout(()=>plate.classList.remove('is-click'),340);}
 function swallow(){
  tapeIn=true;swallowAt=performance.now();refocus=document.activeElement===input&&!coarse.matches;endInvite();
  {const words=input.value.trim().split(/\s+/).filter(Boolean).length;if(words&&/\S$/.test(input.value))renderHoles(words-1,{last:true});}
  tape.classList.add('is-in');audio.clicks();playWindows();clickPlate();clearTimeout(emptyTimer);emptyTimer=setTimeout(()=>{if(tapeIn)form.classList.add('is-empty');},Math.max(30,330*motion()));
  setTimeout(()=>{horn.classList.remove('is-puff');void horn.offsetWidth;horn.classList.add('is-puff');audio.puff();setTimeout(()=>horn.classList.remove('is-puff'),320);},Math.max(60,350*motion()));
 }
 function returnTape(){
  tapeIn=false;setTape(restoreText??'');restoreText=null;lastLen=input.value.length;
  clearTimeout(emptyTimer);form.classList.remove('is-empty');
  setTimeout(()=>{if(motion()){tape.classList.add('is-fresh','is-arriving');tape.classList.remove('is-in');void strip.offsetWidth;tape.classList.remove('is-fresh');clearTimeout(arriveTimer);arriveTimer=setTimeout(()=>tape.classList.remove('is-arriving'),440);}else tape.classList.remove('is-in');if(refocus&&!input.disabled)input.focus({preventScroll:true});refocus=false;},Math.max(16,130*motion()));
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

 // ---------- drawer: one sheet, two index tabs ----------
 // "The box" holds the town/view/quick-wish/picture controls; "Journal" is the existing #panel, which main.mjs
 // shows (Town journal, Try an activity, tapping a resident) and hides (closing it, choosing an action). The
 // panel's own hidden state is the single source of truth for which tab is showing.
 const panel=q('#panel'),boxPage=q('#k2-drawer-box'),tabBox=q('#k2-tab-box'),tabJournal=q('#k2-tab-journal');
 let journal=false,quietHide=false;
 function showTab(toJournal){journal=toJournal;if(boxPage)boxPage.hidden=toJournal;tabBox?.setAttribute('aria-selected',String(!toJournal));tabJournal?.setAttribute('aria-selected',String(toJournal));tabBox&&(tabBox.tabIndex=toJournal?-1:0);tabJournal&&(tabJournal.tabIndex=toJournal?0:-1);}
 function hidePanelQuietly(){if(panel&&!panel.hidden){quietHide=true;panel.hidden=true;}}
 function setDrawer(open){if(!open)hidePanelQuietly();drawer.hidden=!open;knob.setAttribute('aria-expanded',String(open));knob.setAttribute('aria-label',open?'Close the drawer':'Open the drawer: journal, activities, view and picture');}
 if(panel)new MutationObserver(()=>{const open=!panel.hidden;if(open===journal){quietHide=false;return;}
  const lost=()=>{const a=document.activeElement;return !a||a===document.body||(a.closest?.('#k2-drawer')&&a.closest('[hidden]'));};
  if(open){const wasLost=boxPage?.contains(document.activeElement);showTab(true);if(drawer.hidden)setDrawer(true);if(wasLost)tabJournal?.focus({preventScroll:true});}
  else{const closing=!quietHide&&!drawer.hidden;showTab(false);if(closing){const inside=drawer.contains(document.activeElement);setDrawer(false);if(inside)knob.focus({preventScroll:true});}}
  quietHide=false;}).observe(panel,{attributes:true,attributeFilter:['hidden']});
 showTab(false);
 knob.addEventListener('click',()=>setDrawer(drawer.hidden));
 tabJournal?.addEventListener('click',()=>{if(journal)return;const inspect=q('#inspect');if(ready&&inspect)inspect.click();else if(panel)panel.hidden=false;});
 tabBox?.addEventListener('click',()=>{if(!journal)return;hidePanelQuietly();showTab(false);});
 for(const t of [tabBox,tabJournal])t?.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const other=t===tabBox?tabJournal:tabBox;other.click();other.focus();}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){setDrawer(false);knob.focus();}});
 document.addEventListener('pointerdown',e=>{if(!drawer.hidden&&!e.target.closest('.k2-corner'))setDrawer(false);},{capture:true});
 drawer.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&['nearView','resetView','focusSuggestion'].includes(b.id))setDrawer(false);});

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
  strip.classList.toggle('is-resting',!input.value&&!tapeIn&&document.activeElement!==input&&!input.disabled&&!(ready&&locked()));
  if(ready){watchReceipts();const fs=q('#focusSuggestion');knob.classList.toggle('has-hint',!!fs&&!fs.hidden&&drawer.hidden);}
 }
 requestAnimationFrame(tick);
 paintHint();

 return{
  // Height of the ledge in CSS px: the town is framed in the area above it (see the resize() patch in main.mjs).
  ledgeHeight(){const l=document.querySelector('.k2-ledge');return l?l.getBoundingClientRect().height:0;},
  // Default framing of the town, defined in style.css (--k2-s, --k2-y0): s = CSS px per camera unit,
  // y0 = screen y of the camera's centre line. main.mjs resize() turns it into the orthographic frustum.
  frame(){const r=probe.getBoundingClientRect();return r.width>0?{s:r.width/100,y0:r.height}:null;},
  frameLift(){const f=this.frame();return f&&innerHeight?Math.max(0,.5-f.y0/innerHeight):0;},
  async townLoaded(){
   setProgress(.96);
   const view=q('.k2-drawer__row--view'),fs=q('#focusSuggestion');if(view&&fs)view.append(fs);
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
