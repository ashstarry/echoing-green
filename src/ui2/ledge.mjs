// Koyoi 2.0 ledge: drives the town's existing handlers from the music-box objects.
// The tape is the real #poem input inside the real #poemForm; ema tags press the existing
// quick-wish buttons (or the existing suggestion path); the reply slip mirrors the existing
// receipt (#reactionFeedback) and toast text. Nothing here decides what the town does.
import {WISH_SUGGESTIONS} from '../wish-suggestions.mjs';
import {tagForText,TAPE_LINES} from '../tape-lines.mjs';
import {leadToTape} from './first-notes.mjs';
import {createPluck} from './pluck.mjs';
import {stateWeights} from '../sky-grade.mjs';
import {createRimView} from './rim-view.mjs';

const OPENING_TEXT='Open the night market';
// The original non-plate opening keeps its invitation. In the music box
// the first sentence is playable as soon as the film hands over.
const INVITE='Say anything \u2014 the town will answer';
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
const SPRITES={board:['board'],'window-left':['window-left'],'window-right':['window-right'],'tag-lantern':['tag-lantern'],'tag-firework':['tag-firework'],'tag-snow':['tag-snow'],'tag-bowl':['tag-bowl'],tape:['tape-left','tape-mid'],slot:['slot','slot-lip'],'slot-feeding':['slot-feeding'],horn:['horn'],rack:['rack'],'slip-plate-long':['slip-plate-long'],'loading-slot':['loading-slot']};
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
 const plates=document.documentElement.classList.contains('k2-plates');   // PL3: the console is the box's own parts (plate-console.mjs)
 const root=document.documentElement,form=q('#poemForm'),input=q('#poem'),tape=q('.k2-tape'),strip=q('.k2-tape__strip'),hint=q('.k2-tape__hint'),holes=q('.k2-tape__holes'),caret=q('.k2-tape__caret'),
  plate=q('.k2-slot__plate'),horn=q('.k2-horn'),tip=q('#k2-horn-tip'),slip=q('.k2-slip'),slipTitle=q('.k2-slip__title'),slipText=q('.k2-slip__text'),slipNote=q('.k2-slip__note'),
  tagsBox=q('.k2-tags'),tags=[...document.querySelectorAll('.k2-tag')],knob=q('.k2-knob'),drawer=q('#k2-drawer'),progress=q('.k2-progress'),soundPill=q('#sound');
 loadSprites(root);
 // UI6a: the console's top edge is the box's lip (rim-view.mjs); it follows the 3D body when the camera moves
 const rim=plates?{update(){},freeze(){},afterRender(){}}:createRimView({ledge:q('.k2-ledge')});window.koyoiRim=rim;
 const coarse=matchMedia('(pointer: coarse)');
 // PL5: Koyoi is a motion piece: prefers-reduced-motion only keeps the opening film from starting before the visitor
 // asks (ui2/film.mjs); everything else moves as without the setting (motion() stays as the one switch, always on)
 const motion=()=>1;
 let ready=false;
 const soundOn=()=>{if(ready)return soundPill.getAttribute('aria-pressed')!=='false';try{return localStorage.getItem('echoing-green.sound.v1')!=='off';}catch{return true;}};
 const audio=createPluck({enabled:soundOn});
 const hooks=()=>window.koyoi;
 const lockState=()=>ready&&hooks()?.lock?hooks().lock():{pending:false,inputBusy:false,paused:false};
 const locked=()=>{const l=lockState();return !!(l.pending||l.inputBusy||l.paused);};

 // ---------- sound pill label before the town wires it ----------
 if(!soundOn()){soundPill.textContent='Sound off';soundPill.setAttribute('aria-pressed','false');}

 // ---------- UI5: the first screen's punch-tape feeder (real loading progress) ----------
 // boot.mjs reports progress (bytes of the modules and of town.glb as they arrive, then the town's first frames) to
 // loadProgress(). The tape feeds out of the brass slot in proportion; one star is punched per tenth of the way (the tenth when the town is really ready), each
 // at the moment its place on the tape passes the slot's mouth, so it then travels out with the paper.
 const veil=q('#k2-veil'),feedTape=q('.k2-feeder__tape'),feedHoles=q('.k2-feeder__holes'),loadText=q('#loadText');
 const STARS=10,starAt=k=>k/STARS;let fed=0,punched=0,holeEls=[];
 function layoutHoles(){
  if(!feedHoles)return;const gate=feedHoles.parentElement.parentElement,slotEl=q('.k2-feeder__slot');
  const W=gate.clientWidth,S=slotEl?slotEl.clientWidth:0;if(!W)return;
  // UI5b: the tape's left end runs from A (the render's short tongue end, .72 of the slot's width inside the window's right
  // end) to B as progress goes 0..1 (style.css .k2-feeder__tape); a star is punched as its place comes out past the plate's left edge
  // (.53 of the slot's width inside the window's right end), so its hole is seen against the sheet, not the brass
  const A=W-.72*S,B=.08*W,punchAt=W-.53*S-Math.max(3,W*.01);
  if(!holeEls.length){feedHoles.innerHTML=Array.from({length:STARS},()=>'<i class="k2-feeder__hole"></i>').join('');holeEls=[...feedHoles.children];}
  holeEls.forEach((h,i)=>{h.style.left=(punchAt-A+(A-B)*starAt(i+1)).toFixed(1)+'px';});   // at progress p the tape is shifted A-(A-B)p
 }
 function loadProgress(p){
  p=Math.max(fed,Math.min(1,p));if(p===fed&&p>0)return;fed=p;
  if(!holeEls.length)layoutHoles();
  feedTape?.style.setProperty('--fp',p.toFixed(4));
  const n=holeEls.filter((_,i)=>p>=starAt(i+1)-1e-6).length;
  for(let i=punched;i<n;i++)holeEls[i]?.classList.add('is-punched');
  if(n!==punched&&loadText){punched=n;loadText.textContent=n>=STARS?'The town is ready.':`Unfolding the paper town \u2014 ${Math.round(p*100)}%`;}
 }
 addEventListener('resize',()=>{if(holeEls.length)layoutHoles();});
 requestAnimationFrame(()=>{layoutHoles();loadProgress(.02);});
 function setProgress(){}

 // ---------- hint (pale suggestion or the opening invitation) ----------
 // A change rolls the old line away and prints the new one while the tape is empty. While
 // input is locked the tape rests blank. A suggestion is always shown whole, measured against the paper actually
 // available: on one line at (nearly) the letters' size if it fits (7% shrink at most); otherwise on two balanced
 // lines across the paper's full height at up to 84% of that size (UI3b: the tape now holds ~24 letters and the
 // town's suggestions are 34-56 letters long); only if even that fails is the "another idea" wheel turned.
 let invite=false,inviteUntil=0,hintShown=null,hintSwap=0,wished=false;
 const HINT_FADE=180,reroll=q('#rerollWish');
 // the pale suggestion keeps (nearly) the letters' size: it may shrink 7% to fit whole, never below 15 px
 const fitMin=()=>{const f=parseFloat(getComputedStyle(input).fontSize)||16;return Math.min(1,Math.max(.93,15/f));};
 function hintWanted(){
  if(tapeIn)return performance.now()-swallowAt<400?hintShown:'';   // a sent suggestion rides into the slot, then the strip is blank
  if(input.value)return '';
  if(ready&&locked())return '';
  if(plates)return preview?.[root.lang.startsWith('zh')?'zh':'en']||input.placeholder;
  if(invite||!wished)return INVITE;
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
  if(plates){
   // The projected paper has room for one line. The plate console fits
   // the ink to that projection. Never reroll or truncate to make it fit.
   hint.classList.remove('is-two','is-invite');
   hint.textContent=text;hintShown=text;
   alignHint();
   return;
  }
  let t=text,fits=true;
  for(let tries=0;;tries++){
   hint.textContent=t;hint.classList.toggle('is-invite',t===INVITE);
   fits=t===INVITE?fitHint(.8):fitHint();if(!fits&&t!==INVITE)fits=fitTwo();if(fits||t===INVITE||tries>=8||!canSkip())break;
   reroll.click();reroll.querySelector('svg')?.getAnimations?.().forEach(a=>a.cancel());   // a quiet skip, not a visible wheel turn
   const next=input.placeholder;if(!next||next===t)break;t=next;
  }
  // the town's suggestion cannot be changed (poster still up, or the town is busy): let it shrink a little more
  // before it is ever cut short
  if(!fits)fits=fitHint(Math.min(1,Math.max(.7,15/(parseFloat(getComputedStyle(input).fontSize)||16))));
  if(!fits){const words=t.split(' ');while(words.length>2&&hint.scrollWidth>hint.clientWidth){words.pop();hint.textContent=words.join(' ').replace(/[,;:—–-]+$/,'')+'…';}}
  hintShown=t;alignHint();
 }
 // UI7: one origin. The hint's first letter stands exactly where the first typed letter will: the same left edge
 // (ledge.css) and the same baseline, so the resting caret sits just before it. The input's baseline follows from
 // its centred line box, top + h/2 + (ascent - descent)·size/2; the hint's is read from its own first character
 // (that letter's box top + ascent), so the italic face, a fitted size and the two-line layout all land on the
 // typed line. Only a long two-line suggestion may sit higher, and only if its second line would leave the paper.
 function faceMetrics(cs){measure.font=`${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;const m=measure.measureText('Hg');return{a:m.fontBoundingBoxAscent/100,d:m.fontBoundingBoxDescent/100};}
 function alignHint(){
  const node=hint.firstChild,old=parseFloat(hint.style.getPropertyValue('--k2-hint-dy'))||0;
  if(!node||!node.length){alignKey=alignState();return;}
  const at=input.getBoundingClientRect();if(!at.height)return;     // not laid out yet: tick() tries again
  // in CSS px of the tape's own layout: in plate mode the whole tape is squashed (scaleY .682), and screen rects are
  // scaled by it while font metrics and the lift are not
  const ci=getComputedStyle(input),ch=getComputedStyle(hint),ri=faceMetrics(ci),rh=faceMetrics(ch),h=parseFloat(ci.height)||at.height,sy=at.height/h||1;
  const lift=ch.transform&&ch.transform!=='none'?new DOMMatrix(ch.transform).m42:0;   // a slip mid-lift is measured where it rests
  const r=document.createRange();r.setStart(node,0);r.setEnd(node,1);const first=r.getBoundingClientRect();
  if(!first.height)return;
  let dy=old+(h/2+(ri.a-ri.d)*parseFloat(ci.fontSize)/2)-((first.top-at.top)/sy-lift+rh.a*parseFloat(ch.fontSize));
  if(hint.classList.contains('is-two')&&!plates){
   r.setEnd(node,node.length);const sr=strip.getBoundingClientRect(),sheet=root.classList.contains('k2-s-tape')&&root.classList.contains('k2-s-slot-feeding');
   const over=(r.getBoundingClientRect().bottom-(sr.bottom-(sheet?sr.height*.158:0)))/sy-lift+(dy-old);if(over>0)dy-=over;   // tape-mid's paper ends at 84.2%
  }
  if(Math.abs(dy-old)>.01)hint.style.setProperty('--k2-hint-dy',dy.toFixed(2)+'px');
  alignKey=alignState();
 }
 // re-aligned whenever anything that moves either baseline changes: the words, the fitted sizes (plate-console.mjs
 // fits the hint a few frames after it is written), the tape's size; checked from tick() with no layout reads
 let alignKey='';
 const alignState=()=>[hint.textContent,hint.className,hint.style.getPropertyValue('--pc-fit'),hint.style.getPropertyValue('--k2-fit'),root.style.getPropertyValue('--pc-tape-font'),root.style.getPropertyValue('--pc-tape-h'),form.style.getPropertyValue('--k2-tape-font'),innerWidth,innerHeight].join('|');
 function swapHint(text,roll=false){
  if(plates&&roll&&text){
   hint.classList.add('pc-feed-in');
   presentNote(text);
  }else hint.classList.remove('pc-feed-in');
  // jump to invisible without a transition, write, then fade in on the next frames
  hint.style.transition='none';hint.classList.add('is-swapping');void hint.offsetWidth;hint.style.transition='';
  writeHint(text);
  if(!text){hint.classList.remove('is-swapping');return;}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!hintSwap)hint.classList.remove('is-swapping','pc-feed-in');}));
 }
 // UI7: the first letter typed lifts the hint off the paper like a slip (ledge.css .has-value: it rises and fades,
 // while the typed letters show at once). Its words stay in place, unseen, while the tape holds text, so an emptied
 // tape lets the same slip settle back down (a deletion mid-lift simply reverses it); if the town changed its
 // suggestion meanwhile, the new words come down instead. Only if nothing should come back (the tape went into the
 // slot, or input is locked) are the lifted words cleared, unseen.
 let hintLifted=false;
 function paintHint(){
  const typed=!!input.value;
  strip.classList.toggle('has-value',typed);
  if(typed&&!tapeIn){
   if(hintSwap){clearTimeout(hintSwap);hintSwap=0;hint.classList.remove('is-swapping','pc-feed-in');}
   if(!hintLifted){hintLifted=true;hintShown='';}
   return;
  }
  if(hintSwap)return;                                  // a fade-out is in flight; it reads the newest wish when it ends
  const want=hintWanted();
  if(hintLifted&&!typed){hintLifted=false;
   if(!want||tape.classList.contains('is-in')){swapHint(want);return;}   // a sent tape coming back keeps its plain fade-in
   hint.classList.remove('is-swapping');writeHint(want);return;
  }
  if(want===hintShown)return;
  const showing=!!hintShown&&!input.value&&!hint.classList.contains('is-swapping');
  if(!showing){swapHint(want);return;}             // (an opacity fade only, so it is kept under reduced motion too)
  hint.classList.add('is-swapping');                   // fade the old line fully out first
  hintSwap=setTimeout(()=>{
   hintSwap=0;
   if(!input.value||tapeIn)hintLifted=false;
   swapHint(hintWanted(),plates&&!tapeIn&&!input.value&&!locked());
  },HINT_FADE+30);
 }
 function refitHint(){if(hintShown&&!hintSwap)writeHint(hintShown);}
 let stopLead=null,introduction=0,preview=null,previewTimer=0,noteTimer=0;
 function presentNote(text){
  clearTimeout(noteTimer);
  const id=preview?null:tagForText.get(text);
  for(const tag of tags)tag.classList.toggle('is-on-tape',!!id&&tag.dataset.k2Wish===id);
  if(id)noteTimer=setTimeout(()=>presentNote(''),2460);
 }
 function focusForTyping(){
  if(plates)input.dataset.invitedFocus='true';
  input.focus({preventScroll:true});
 }
 function startInvite(){
  if(plates){
   root.classList.add('pc-tape-ready');
   if(input.value||tapeIn||locked()||userActed)return;
   paintHint();
   form.classList.add('pc-overture');
   stopLead=leadToTape(tags,caret,form,audio);
   introduction=setTimeout(endInvite,3900);
  }else{
   invite=true;inviteUntil=performance.now()+14000;paintHint();
   if(motion()){tagsBox.classList.add('is-inviting');setTimeout(()=>tagsBox.classList.remove('is-inviting'),1900);}
  }
  const a=document.activeElement;
  if(!coarse.matches&&!input.disabled&&(!a||a===document.body))focusForTyping();
 }
 function endInvite(){
  if(plates){
   stopLead?.();stopLead=null;
   if(introduction)clearTimeout(introduction);introduction=0;
   form.classList.remove('pc-overture');
   tagsBox.classList.remove('is-inviting');
   presentNote('');
  }
  if(!invite)return;invite=false;paintHint();
 }
 // Lifting a plaque auditions its words without editing the draft or
 // changing the place in the rotation. Pull / Enter is the only commit.
 function putBack(){
  clearTimeout(previewTimer);
  if(!preview)return;
  preview=null;delete input.dataset.previewTag;
  paintHint();
 }
 function showTag(tag){
  clearTimeout(previewTimer);
  if(!ready||locked()||tapeIn||input.value||input.dataset.composing)return;
  previewTimer=setTimeout(()=>{
   if(locked()||tapeIn||input.value||input.dataset.composing||!root.classList.contains('pc-tape-ready'))return;
   const entry=TAPE_LINES.find(line=>line.tag===tag.dataset.k2Wish);
   if(!entry)return;
   endInvite();
   preview=entry;input.dataset.previewTag=entry.tag;paintHint();
  },120);
 }
 function takeTape(){
  userActed=true;delete input.dataset.invitedFocus;
  if(plates){endInvite();putBack();}
 }
 input.addEventListener('pointerdown',takeTape);
 input.addEventListener('blur',()=>{delete input.dataset.invitedFocus;delete input.dataset.composing;});
 input.addEventListener('compositionstart',()=>{input.dataset.composing='true';takeTape();});
 input.addEventListener('compositionend',()=>{delete input.dataset.composing;});
 if(plates){

  for(const tag of tags){
   tag.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showTag(tag);});
   tag.addEventListener('pointerleave',()=>{if(!tag.matches(':focus-visible'))putBack();});
   tag.addEventListener('focus',()=>{if(tag.matches(':focus-visible'))showTag(tag);});
   tag.addEventListener('blur',putBack);
  }
  reroll?.addEventListener('click',()=>{putBack();endInvite();});
  tagsBox.addEventListener('pointerdown',endInvite);
  form.querySelector('.pc-play')?.addEventListener('click',doSubmit);
 }

 // ---------- punched stars + plucked notes ----------
 // One five-point star is punched under each finished word (a word is finished once a space follows it),
 // centred under the word. The row follows the input's own horizontal scroll, so long sentences carry their
 // stars with them as they slide left.
 const measure=document.createElement('canvas').getContext('2d');let lastLen=0;
 // Width of text.slice(0,i) as the input draws it: the canvas measures whole prefixes (kerning included) with the
 // input's own letter- and word-spacing where the browser supports it; otherwise letter by letter.
 const spacedCanvas='letterSpacing' in measure&&'wordSpacing' in measure;
 function prepMeasure(){const cs=getComputedStyle(input);measure.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;measure.fontKerning='normal';
  const ls=parseFloat(cs.letterSpacing)||0,ws=parseFloat(cs.wordSpacing)||0;if(spacedCanvas){measure.letterSpacing=ls+'px';measure.wordSpacing=ws+'px';}return{ls,ws};}
 function widthTo(text,i,{ls,ws}){const t=text.slice(0,i);if(spacedCanvas)return measure.measureText(t).width;let x=0;for(const ch of t)x+=measure.measureText(ch).width+ls+(ch===' '?ws:0);return x;}
 function renderHoles(punchWord=-1,{last=false}={}){
  const sp=prepMeasure(),left=input.offsetLeft,width=input.clientWidth,scroll=input.scrollLeft,text=input.value;
  let html='',start=-1,word=0;
  for(let i=0;i<=text.length;i++){const ch=text[i]??' ';
   if(ch.trim()){if(start<0)start=i;}
   else if(start>=0){if(i<text.length||last){const a=widthTo(text,start,sp),b=widthTo(text,i,sp)-sp.ls,cx=left+(a+b)/2-scroll;if(cx>left-4&&cx<left+width+4)html+=`<i class="k2-hole${word===punchWord?' is-new':''}" style="left:${cx.toFixed(1)}px"></i>`;}start=-1;word++;}}
  holes.innerHTML=html;strip.classList.toggle('is-scrolled',scroll>1);
  if(punchWord>=0&&motion()){strip.classList.remove('is-punched');void strip.offsetWidth;strip.classList.add('is-punched');}
  placeCaret();
 }
 // the drawn caret follows the insertion point (only on input events, never per frame); hidden over a selection
 let keyedTimer=0,autoTyping=false;   // autoTyping: the box itself is writing (the opening), so its caret shows too
 function placeCaret(){
  const focused=document.activeElement===input||autoTyping,collapsed=input.selectionStart===input.selectionEnd;
  strip.classList.toggle('is-typing',focused&&collapsed&&!input.disabled);
  if(!focused){caret.style.setProperty('--k2-cx','0px');return;}
  const x=widthTo(input.value,input.selectionStart??input.value.length,prepMeasure())-input.scrollLeft;
  caret.style.setProperty('--k2-cx',Math.max(0,Math.min(input.clientWidth,x)).toFixed(1)+'px');
 }
 function keyed(){strip.classList.add('is-keyed');clearTimeout(keyedTimer);keyedTimer=setTimeout(()=>strip.classList.remove('is-keyed'),650);}
 // index of the word that the latest keystroke finished (a space typed right after a word), or -1
 function finishedWord(text,at){if(at<1||text[at]!==' '||!text[at-1].trim())return -1;let n=0;for(let i=1;i<=at;i++)if(text[i]===' '&&text[i-1].trim())n++;return n-1;}
 // Letters are the tape's hero: about .25 of a ledge unit (24 px at 1440 wide), sized so about 24 of them fit on
 // the paper before the text scrolls, never under 23 px at 1440 (.245u) nor under 15 px anywhere.
 const TAPE_SAMPLE='a letter for someone far away.';
 function fitTapeFont(){
  if(plates)return;
  const w=input.clientWidth;if(!w)return;
  const cs=getComputedStyle(input);measure.font=`400 100px ${cs.fontFamily}`;
  const ls=parseFloat(cs.letterSpacing)/(parseFloat(cs.fontSize)||1)*100||7.5,ws=parseFloat(cs.wordSpacing)/(parseFloat(cs.fontSize)||1)*100||32;
  let at100=0;for(const ch of TAPE_SAMPLE)at100+=measure.measureText(ch).width+ls+(ch===' '?ws:0);
  const u=ledgeUnit(),size=Math.max(15,u*.2,Math.min(u*.26,w/at100*100*.97));
  form.style.setProperty('--k2-tape-font',size.toFixed(2)+'px');
 }
 function noteFor(text,index){const ch=text[index];if(!ch||!ch.trim())return;const star=index===0||!text[index-1].trim();audio.note(ch.toLowerCase().charCodeAt(0)+index,{accent:star});}
 input.addEventListener('input',e=>{
  if(plates&&!e.keepExample)delete input.dataset.heldLine;
  const text=input.value,grew=text.length>lastLen;let at=-1;
  if(grew){at=Math.min(text.length-1,Math.max(0,(input.selectionStart??text.length)-1));if(!e.isComposing&&!e.k2Silent)noteFor(text,at);}
  const punch=grew&&!e.k2Silent?finishedWord(text,at):-1;
  lastLen=text.length;if(text){if(plates&&!e.k2Silent)takeTape();else endInvite();}if(!e.k2Silent)keyed();paintHint();requestAnimationFrame(()=>renderHoles(punch));
 });
 for(const type of ['scroll','keyup','select','focus'])input.addEventListener(type,()=>requestAnimationFrame(()=>renderHoles()));
 for(const type of ['blur','pointerup','selectionchange'])input.addEventListener(type,()=>requestAnimationFrame(placeCaret));
 document.addEventListener('selectionchange',()=>{if(document.activeElement===input)requestAnimationFrame(placeCaret);});
 addEventListener('resize',()=>{loadSprites(root);fitTapeFont();renderHoles();refitHint();fitSlip();});
 fitTapeFont();document.fonts?.ready?.then(()=>{fitTapeFont();renderHoles();refitHint();});
 // the paper's length changes when the tape sprites arrive and with the window size
 if(window.ResizeObserver){let lastW=0;new ResizeObserver(()=>{const w=input.clientWidth;if(w===lastW)return;lastW=w;fitTapeFont();renderHoles();refitHint();}).observe(input);}
 function setTape(text,{silent=true,keepExample=false}={}){input.value=text;const ev=new InputEvent('input',{bubbles:true,inputType:'insertText',data:text.slice(-1)||null});if(silent)ev.k2Silent=true;if(keepExample)ev.keepExample=true;input.dispatchEvent(ev);}

 // ---------- slip ----------
 let slipState='in',slipKey='',pendingPrint=null,hideTimer=0,lastPhase='',awaitingReply=false;
 const slipMouth=q('.k2-reply__mouth');
 // The slip takes its natural height (so a note keeps the same bottom margin as the main line). If the
 // whole message is taller than the room below the plate, its letters step down a little until it fits.
 // UI5: the reply never clips mid-word: two lines at most; if the words need more, the letters step down once (to
 // 90%); if they still need more, the second line ends in an ellipsis (the whole reply stays in the slip's title).
 // The slip also never grows past the room below the plate (the same single step, then the clamp).
 function fitSlip(){
  slip.style.setProperty('--k2-slip-fit','1');slip.style.removeProperty('--k2-slip-lines');
  const room=slipMouth.clientHeight;
  const over=()=>slipText.scrollHeight>slipText.clientHeight+1||(room&&slip.offsetHeight>room);
  if(over())slip.style.setProperty('--k2-slip-fit','.9');
  if(room&&slip.offsetHeight>room)slip.style.setProperty('--k2-slip-lines','1');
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
 let emptyTimer=0,arriveTimer=0,tapeIn=false,swallowAt=0,deferred=false,restoreText=null,lastWords='',lastSource='',refocus=false,lastHint='';
 // PL5b: the sentence the visitor last sent (or the hint the empty tape carried), for the pinned slip of a pushed-in wish
 window.koyoiSaid=()=>lastWords||lastHint;
 const ledgeEl=q('.k2-ledge');let playTimer=0;
 function playWindows(){if(!motion())return;ledgeEl.classList.remove('is-playing');void ledgeEl.offsetWidth;ledgeEl.classList.add('is-playing');clearTimeout(playTimer);playTimer=setTimeout(()=>ledgeEl.classList.remove('is-playing'),1300);}
 function clickPlate(){plate.classList.remove('is-click');void plate.offsetWidth;plate.classList.add('is-click');setTimeout(()=>plate.classList.remove('is-click'),340);}
 function swallow(){
  noteWish(input.value.trim()||hintShown||'',lastSource||'words');tapeIn=true;swallowAt=performance.now();refocus=document.activeElement===input&&!coarse.matches;endInvite();
  {const words=input.value.trim().split(/\s+/).filter(Boolean).length;if(words&&/\S$/.test(input.value))renderHoles(words-1,{last:true});}
  tape.classList.add('is-in');audio.clicks();playWindows();clickPlate();clearTimeout(emptyTimer);emptyTimer=setTimeout(()=>{if(tapeIn)form.classList.add('is-empty');},Math.max(30,330*motion()));
  setTimeout(()=>{horn.classList.remove('is-puff');void horn.offsetWidth;horn.classList.add('is-puff');audio.puff();setTimeout(()=>horn.classList.remove('is-puff'),320);},Math.max(60,350*motion()));
 }
 function returnTape(){
  tapeIn=false;setTape(restoreText??'');restoreText=null;lastLen=input.value.length;
  clearTimeout(emptyTimer);form.classList.remove('is-empty');
  setTimeout(()=>{if(motion()){tape.classList.add('is-fresh','is-arriving');tape.classList.remove('is-in');void strip.offsetWidth;tape.classList.remove('is-fresh');clearTimeout(arriveTimer);arriveTimer=setTimeout(()=>tape.classList.remove('is-arriving'),440);}else tape.classList.remove('is-in');if(refocus&&!input.disabled)focusForTyping();refocus=false;},Math.max(16,130*motion()));
  if(opening?.phase==='wish'){opening.phase='done';setTimeout(startInvite,Math.max(80,420*motion()));}
 }
 function doSubmit(){
  if(tapeIn||input.dataset.composing)return;
  const text=input.value.trim();
  if(!plates&&(invite||!wished)&&!text){endInvite();input.focus({preventScroll:true});return;}
  if(opening?.phase==='typing')handover();
  if(!ready){deferred=true;lastWords=text;lastSource=text?'words':'suggestion';userActed=true;wished=true;swallow();return;}
  if(locked())return;
  try{form.requestSubmit();}catch{form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
 }
 // Every submission (Enter, slot, voice, the hidden #send button) passes through here first.
 form.addEventListener('submit',e=>{
  if(!ready||!hooks()||input.dataset.composing){e.preventDefault();e.stopImmediatePropagation();return;}
  if(locked())return;
  lastWords=input.value.trim();lastSource=lastWords?'words':'suggestion';lastHint=lastWords?'':(hintShown||input.placeholder||'').trim();userActed=true;wished=true;awaitingReply=true;retractSlip();
  if(!tapeIn)swallow();
 },true);
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&!input.dataset.composing&&e.keyCode!==229){e.preventDefault();doSubmit();return;}
  if(e.key==='Escape'&&input.value&&!input.disabled){setTape('');}
 });
 plate.addEventListener('click',()=>doSubmit());q('.k2-slot__lip')?.addEventListener('click',()=>doSubmit());   // UI5b: the lip (above the paper) is the slot's click target
 strip.addEventListener('pointerdown',e=>{if(e.target!==input&&!input.disabled){e.preventDefault();input.focus({preventScroll:true});}});

 // One unmodified Tab accepts the visible example. The very next Tab
 // advances normally. An edited example immediately becomes free text.
 if(plates)document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||
    e.isComposing||e.repeat||input.dataset.composing||input.disabled||input.value||!ready||locked()||tapeIn||
    !hintShown||!drawer.hidden||!root.classList.contains('pc-tape-ready')||
    root.classList.contains('k2-film-on')||root.classList.contains('pc-band-off'))return;
  const a=document.activeElement;
  if(a!==input&&a!==document.body&&a!==document.documentElement&&a?.tagName!=='CANVAS')return;
  e.preventDefault();
  const text=hintShown;
  takeTape();input.focus({preventScroll:true});
  input.dataset.heldLine=text;
  setTape(text,{keepExample:true});
  input.setSelectionRange(text.length,text.length);keyed();placeCaret();
  audio.tooth(659.26,{level:.028,duration:.38});
 });
 // ---------- typing anywhere goes to the tape ----------
 document.addEventListener('keydown',e=>{
  if(e.isTrusted&&opening?.phase==='typing'&&e.target!==horn)handover();
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.key.length!==1)return;
  const a=document.activeElement;if(a===input)return;
  const free=!a||a===document.body||a===document.documentElement||a.tagName==='CANVAS'||(a.closest?.('.k2-tags,.k2-slot,.k2-wheel')&&e.key!==' ');
  if(!free||input.disabled||tapeIn)return;
  if(plates)takeTape();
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
  if(!ready){userActed=true;wished=true;earlyTag=tag;animatePull(tag);return;}
  if(tag.disabled||locked())return;
  userActed=true;wished=true;endInvite();animatePull(tag);
  noteWish((tag.getAttribute('aria-label')||'').replace(/^[^:]*:\s*/,''),'tag');
  const id=tag.dataset.k2Wish;putBack();retractSlip();awaitingReply=true;lastSource='tag';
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


 // ---------- UI6b: the crank, the peek windows and the way down into the box ----------
 // Down: wheel/trackpad down (when the town is at its own framing), a swipe up from the console, ↓/PageDown off the
 // tape, the crank, a peek window. Up: wheel up, a swipe down, ↑/PageUp/Esc, the town strip, the crank. The move, the
 // doors and the room live in box-way.mjs / box-room.mjs (+ box.css), imported on first use: on a trigger, on crank or
 // window hover, or 8 s after the town is up; the room's pictures are fetched by them, never with the first load.
 const crankEl=q('.k2-crank'),crankArm=q('.k2-crank__arm'),peeks=[...document.querySelectorAll('.k2-window')];
 let way=null,wayLoading=null,downTarget=0,wish=null,wishN=0,watchWord=null;
 const wayHost={root,audio,motion,ledge:q('.k2-ledge'),crankEl,crankArm,closeDrawer:()=>setDrawer(false),wish:()=>wish,lockState,soundAllowed:()=>audio.allowed(),
  onState:s=>{downTarget=s.target;root.classList.toggle('k2-down',s.p>.001);}};
 const loadWay=()=>wayLoading||(wayLoading=import('./box-way.mjs').then(m=>way=m.createBoxWay(wayHost)));
 const canTravel=()=>ready&&!root.classList.contains('k2-opening')&&!root.classList.contains('k2-rising');
 function travel(to){if(plates){if(!ready||!window.koyoiEgg)return false;downTarget=to?1:0;root.classList.toggle('k2-down',!!to);window.koyoiEgg.go(downTarget);return true;}if(!canTravel()||(!to&&!way))return false;downTarget=to?1:0;loadWay().then(w=>w.go(downTarget));return true;}
 const prefetch=()=>{if(ready&&!plates)loadWay().then(w=>w.prefetch());};
 window.koyoiBox={travel,prefetch,wish:()=>wish,wobble:()=>wobble(),debug:()=>way?.debug()||{loaded:!!wayLoading,downTarget},
  failNext:()=>{if(wish){watchWord=null;wish.ok=false;wish.answerAt=performance.now();}}};   // QA: replay the room's failure path
 // the town hears a wish: the room below replays how (sent from down here it is watched; from the top, silently)
 function noteWish(text,source){
  wish={id:++wishN,text,source,at:performance.now(),answerAt:0,ok:null,fromBelow:downTarget===1&&!!way&&way.p>.98};
  if(source==='words'){watchWord={id:wish.id,saw:false};}else{wish.answerAt=wish.at;wish.ok=true;watchWord=null;}
 }
 if(crankEl){let down=null;
  crankEl.addEventListener('pointerdown',e=>{if(e.button>0)return;down={x:e.clientX,y:e.clientY,turned:false};crankEl.setPointerCapture?.(e.pointerId);});
  crankEl.addEventListener('pointermove',e=>{if(!down||down.turned)return;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6){down.turned=true;travel(downTarget?0:1);}});
  crankEl.addEventListener('pointerup',()=>{if(down&&!down.turned)travel(downTarget?0:1);down=null;});crankEl.addEventListener('pointercancel',()=>{down=null;});
  crankEl.addEventListener('click',e=>{if(e.detail===0)travel(downTarget?0:1);});   // keyboard (Enter/Space) and assistive clicks
  crankEl.addEventListener('pointerenter',prefetch);crankEl.addEventListener('focus',prefetch);
 }
 for(const w of peeks){w.addEventListener('click',()=>travel(1));w.addEventListener('pointerenter',prefetch);}
 // wheel: down leaves the town only from its own framing (zoomed in, the wheel still zooms out first; a gesture that
 // began zoomed in never carries on into the descent); the rest of a gesture that travelled is swallowed (trackpad
 // inertia must not zoom the town after coming back up)
 let wAcc=0,wLast=0,wSwallow=false,wHome=true;
 addEventListener('wheel',e=>{
  if(!canTravel()||e.ctrlKey||e.target.closest?.('#k2-drawer'))return;
  const now=performance.now(),fresh=now-wLast>240;wLast=now;const T=window.__town;
  const home=!T||(T.camera.zoom<=1.002&&!T.viewDirector?.state?.().transitioning);
  if(fresh){wAcc=0;wSwallow=false;wHome=home;}
  if(!wSwallow&&!downTarget&&!(e.deltaY>0&&home&&wHome))return;   // the town's own zoom
  e.preventDefault();e.stopImmediatePropagation();if(wSwallow)return;
  wAcc+=e.deltaMode===1?e.deltaY*16:e.deltaY;
  if(wAcc>46&&!downTarget){wSwallow=true;travel(1);}else if(wAcc<-46&&downTarget){wSwallow=true;travel(0);}
 },{capture:true,passive:false});
 document.addEventListener('keydown',e=>{
  if(!canTravel()||e.ctrlKey||e.metaKey||e.altKey)return;
  const a=document.activeElement,field=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  if((e.key==='ArrowDown'||e.key==='PageDown')&&!downTarget&&!field&&drawer.hidden){e.preventDefault();travel(1);}
  else if((e.key==='ArrowUp'||e.key==='PageUp')&&downTarget&&!field){e.preventDefault();travel(0);}
  else if(e.key==='Escape'&&downTarget&&drawer.hidden&&!(e.target===input&&input.value))travel(0);   // Esc on a written tape clears it first
 },true);
 let ts=null;
 addEventListener('touchstart',e=>{const t=e.touches[0];ts=e.touches.length===1?{x:t.clientX,y:t.clientY,at:performance.now(),box:!!e.target.closest?.('.k2-ledge,.k2-box,.k2-box-strip')}:null;},{capture:true,passive:true});
 addEventListener('touchend',e=>{if(!ts)return;const t=e.changedTouches[0],dx=t.clientX-ts.x,dy=t.clientY-ts.y,ok=Math.abs(dy)>48&&Math.abs(dy)>1.4*Math.abs(dx)&&performance.now()-ts.at<900;
  if(ok&&dy<0&&!downTarget&&ts.box)travel(1);else if(ok&&dy>0&&downTarget)travel(0);ts=null;},{capture:true,passive:true});
 // the only announcement: after the visitor's first own show ends, the crank gives one small eager wobble (once a visit)
 const HINT_KEY='koyoi.box.hint.v1';let hintArmed=true,wasBusy=false;try{hintArmed=sessionStorage.getItem(HINT_KEY)!=='1';}catch{}
 function wobble(){
  // plate mode hides the crank: its hint is the stage's own peek (plate-egg), so no orphan ticks here
  if(document.documentElement.classList.contains('k2-plates')){if(!downTarget&&canTravel())prefetch();return;}
  if(!crankArm||!motion()||downTarget||!canTravel())return;const r=parseFloat(getComputedStyle(crankEl).getPropertyValue('--k2-crank-rest'))||0;
  crankArm.animate([{transform:`rotate(${r}deg)`},{transform:`rotate(${r+17}deg)`,offset:.2},{transform:`rotate(${r-7}deg)`,offset:.46},{transform:`rotate(${r+4}deg)`,offset:.7},{transform:`rotate(${r}deg)`}],{duration:950,easing:'cubic-bezier(.3,.7,.4,1)'});
  audio.tick(.1);audio.tick(.34);prefetch();
 }
 function watchWish(l){
  if(watchWord&&wish?.id===watchWord.id){if(l.pending)watchWord.saw=true;else if(watchWord.saw||performance.now()-wish.at>900){wish.answerAt=performance.now();wish.ok=q('#reactionFeedback')?.dataset.phase!=='error';watchWord=null;}}
  const busy=!!(l.pending||l.inputBusy);
  if(hintArmed&&wasBusy&&!busy&&wish&&wish.source!=='opening'){hintArmed=false;try{sessionStorage.setItem(HINT_KEY,'1');}catch{}setTimeout(wobble,700);}
  wasBusy=busy;
 }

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
  autoTyping=true;
  for(const ch of OPENING_TEXT){if(opening.phase!=='typing'){autoTyping=false;return;}input.value+=ch;lastLen=input.value.length;const ev=new InputEvent('input',{bubbles:true,inputType:'insertText',data:ch});input.dispatchEvent(ev);await wait(55);}
  await wait(420);autoTyping=false;placeCaret();if(opening.phase!=='typing')return;
  const market=q('.examples [data-wish="market"]');
  if(!market||market.disabled||locked()){opening.phase='done';setTape('');startInvite();return;}
  opening.phase='wish';retractSlip();awaitingReply=true;lastSource='opening';swallow();
  market.click();
 }

 // ---------- per-frame bookkeeping ----------
 function tick(){
  requestAnimationFrame(tick);
  if(hint.firstChild&&alignState()!==alignKey)alignHint();
  const l=lockState(),busy=!!(l.pending||l.inputBusy);
  if(plates&&(busy||l.paused)&&preview)putBack();
  form.classList.toggle('is-locked',ready&&(busy||l.paused));
  form.classList.toggle('is-breathing',tapeIn&&(!ready||busy)||ready&&busy);
  for(const tag of tags){const off=ready&&(busy||l.paused);if(tag.disabled!==off)tag.disabled=off;}
  const hornOff=ready&&(busy||l.paused)&&!muted;if(horn.disabled!==hornOff&&!listening)horn.disabled=hornOff;
  if(tapeIn&&ready&&!deferred&&!busy&&!l.paused&&performance.now()-swallowAt>650)returnTape();
  if(invite&&(performance.now()>inviteUntil||ready&&busy))endInvite();   // the invitation is spent once something plays
  paintHint();
  strip.classList.toggle('is-resting',!input.value&&!tapeIn&&document.activeElement!==input&&!input.disabled&&!(ready&&locked()));
  if(ready){watchWish(l);watchReceipts();const fs=q('#focusSuggestion');knob.classList.toggle('has-hint',!!fs&&!fs.hidden&&drawer.hidden);}
 }
 requestAnimationFrame(tick);
 paintHint();
 // ---------- UI6a: the opening push-in ----------
 // After the hand-over the whole box holds for about half a second, then the camera pushes in to the default framing
 // over 1.6 s, landing softly, while the console rises from below the page (transform only, its shape already final)
 // and arrives on the same frame. A click, key or wheel finishes it at once; whatever it was then goes on as usual (a
 // tag pulled, a letter typed into the tape). The opening auto-typing starts only after the landing.
 const PUSH_MS=1600,HOLD_MS=500,RISE_MS=1000;
 const pushEase=(()=>{const b=(x1,y1,x2,y2)=>t=>{let lo=0,hi=1,u=t;for(let i=0;i<24;i++){u=(lo+hi)/2;const x=3*(1-u)*(1-u)*u*x1+3*(1-u)*u*u*x2+u*u*u;if(x<t)lo=u;else hi=u;}return 3*(1-u)*(1-u)*u*y1+3*(1-u)*u*u*y2+u*u*u;};return b(.42,0,.16,1);})();
 function pushIn(){
  const T=window.__town,ledgeBox=q('.k2-ledge');
  return new Promise(done=>{
   let ended=false,glide=null,holdTimer=0;
   const finish=()=>{if(ended)return;ended=true;clearTimeout(holdTimer);for(const [t,f] of evs)removeEventListener(t,f,true);
    T.finishPushIn?.();ledgeBox.style.transition='none';root.classList.remove('k2-opening','k2-rising');void ledgeBox.offsetWidth;ledgeBox.style.transition='';land();};
   const land=()=>{rim.freeze(false);rim.update(true);done();};
   const now=()=>finish();
   const evs=[['pointerdown',now],['keydown',now],['wheel',now]];for(const [t,f] of evs)addEventListener(t,f,{capture:true,passive:true});
   holdTimer=setTimeout(()=>{if(ended)return;
    glide=T.pushIn({duration:PUSH_MS,from:'current',ease:pushEase});
    // the console rises over the push-in's last RISE_MS, decelerating into place
    ledgeBox.style.setProperty('--k2-rise-ms',RISE_MS+'ms');ledgeBox.style.setProperty('--k2-rise-delay',(PUSH_MS-RISE_MS)+'ms');
    root.classList.add('k2-rising');root.classList.remove('k2-opening');
    glide.then(()=>{if(ended)return;ended=true;for(const [t,f] of evs)removeEventListener(t,f,true);root.classList.remove('k2-rising');land();});
   },HOLD_MS);
  });
 }
 // ---------- UI5: hand-over from the first screen to the live town ----------
 let handed=null;
 function handOver(){
  if(handed)return handed;
  handed=(async()=>{
   const returning=root.classList.contains('k2-return'),m=motion();
   const hold=returning?0:Math.max(0,1200-performance.now());
   if(hold)await wait(hold);
   const big=q('.k2-veil__mark'),small=q('.k2-top .k2-mark');
   if(big&&small&&m){const a=big.getBoundingClientRect(),b=small.getBoundingClientRect();if(a.width&&b.width){const k=b.width/a.width;big.style.transform=`translate(${(b.left-a.left).toFixed(1)}px,${(b.top-a.top).toFixed(1)}px) scale(${k.toFixed(4)})`;}}
   root.classList.add('k2-handing');
   await wait(m?380:0);root.classList.add('k2-live');
   await wait(m?230:0);root.classList.add('k2-veil-gone','k2-gone');
   if(veil)veil.setAttribute('aria-hidden','true');
  })();
  return handed;
 }

 return{
  rim,
  // UI6a: called by main.mjs once the camera has moved for the frame (cheap when it did not)
  frameHook(){if(plates)window.koyoiConsole?.frame();else rim.update();},
  afterRender(renderer){if(plates)window.koyoiConsole?.afterRender(renderer);else rim.afterRender(renderer);},
  // UI6b: with the room open and still, only a strip of the town shows: main.mjs draws it every other frame (the
  // simulation still steps every frame) so the room's compositing keeps 60 FPS on large pages
  restTown(){return !plates&&!!way&&way.restTown();},
  // Height of the ledge in CSS px: the town is framed in the area above it (see the resize() patch in main.mjs).
  ledgeHeight(){if(plates)return 0;const l=document.querySelector('.k2-ledge');return l?l.getBoundingClientRect().height:0;},
  // Default framing of the town, defined in style.css (--k2-s, --k2-y0): s = CSS px per camera unit,
  // y0 = screen y of the camera's centre line. main.mjs resize() turns it into the orthographic frustum.
  frame(){if(plates)return null;const r=probe.getBoundingClientRect();return r.width>0?{s:r.width/100,y0:r.height}:null;},
  frameLift(){const f=this.frame();return f&&innerHeight?Math.max(0,.5-f.y0/innerHeight):0;},
  loadProgress,
  // UI5 hand-over: the first screen holds the promise for at least 1.2 s from navigation on a first visit (none for a
  // returning visitor in the same tab), then in <=700 ms: the lines rise and thin away, the sheet lifts, the still
  // under it sharpens and gives way to the live frame, and the mark glides into the corner, where the page's own
  // wordmark takes over. Only transforms, opacity and the still's one-time filter transition are animated.
  async townLoaded(){
   loadProgress(.97);
   const view=q('.k2-drawer__row--view'),fs=q('#focusSuggestion');if(view&&fs&&!plates)view.append(fs);
   // UI6a: a first visit opens on the whole music box (the still under the loading page shows it too): the console's
   // final shape is taken at the default framing, then the camera jumps out to the whole box.
   if(plates){
    // PL3: the opening film is the loading page: the town holds still until the film hands over, then the residents
    // start about half a second later and the first line appears on the tape
    await frames(3);ready=true;loadProgress(1);root.classList.add('k2-live','k2-veil-gone','k2-gone');veil?.setAttribute('aria-hidden','true');
    const film=window.koyoiFilm;if(film){film.setPageReady();await film.handedOver;}
    setTimeout(()=>{window.koyoiFilmHold=false;},500);
    if(earlyTag||deferred)root.classList.add('pc-tape-ready');
    if(earlyTag&&!deferred){const tag=earlyTag;earlyTag=null;setTimeout(()=>pull(tag),600);return;}
    if(deferred){deferred=false;awaitingReply=true;retractSlip();if(!locked())try{form.requestSubmit();}catch{}return;}
    setTimeout(startInvite,600);return;
   }
   const T=window.__town,open=root.classList.contains('k2-opening')&&motion()>0&&!!T?.boxView&&!!T?.musicBox;
   if(open){rim.update(true);rim.freeze(true);T.boxView({stage:false});}
   else root.classList.remove('k2-opening');
   // Hold the still until the live canvas has actually presented frames.
   await frames(3);
   ready=true;loadProgress(1);
   await handOver();
   if(open)await pushIn();
   setTimeout(()=>(window.requestIdleCallback||setTimeout)(prefetch),8000);
   if(earlyTag&&!deferred){const tag=earlyTag;earlyTag=null;try{sessionStorage.setItem(SEEN_KEY,'1');}catch{}
    const until=performance.now()+8000;const play=()=>{if(!locked()&&!tag.disabled)pull(tag);else if(performance.now()<until)setTimeout(play,100);else startInvite();};setTimeout(play,0);return;}
   if(deferred){deferred=false;awaitingReply=true;retractSlip();if(!locked())try{form.requestSubmit();}catch{}return;}
   setTimeout(runOpening,0);
  },
  townFailed(){
   root.classList.add('k2-failed');const box=q('.k2-veil__fail');if(box){box.hidden=false;const b=box.querySelector('button');b?.addEventListener('click',()=>location.reload(),{once:true});b?.focus({preventScroll:true});}
   if(loadText)loadText.textContent='The town could not unfold this time. Try again.';
  },
  say:(text,title)=>sayOnSlip(text,title),
  visibleLine:()=>hintShown,
  debug:()=>({ready,tapeIn,invite,hint:hint.textContent,hintShown,hintFit:hint.style.getPropertyValue('--k2-fit'),hintSwapping:hint.classList.contains('is-swapping'),opening:opening?.phase||null,slipState,muted,listening,deferred,lock:lockState()})
 };
}
