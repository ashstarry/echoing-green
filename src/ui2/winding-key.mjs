import {instrument,tooth} from './box-audio.mjs';

// The spindle, the pools of lamplight and the old lid are painted in a
// single coordinate system. Both cuts use the same 4:3 plate.
const front=new URL('../../ui2/winding-key.webp',import.meta.url).href;
const turns=new URL('../../ui2/winding-atlas.webp',import.meta.url).href;
const N=56; // one half-turn. The lacquer inset faces both ways.

function soundOfWinding(){
 const ctx=instrument();
 if(!ctx)return;
 const pressed=performance.now();
 const tap=()=>{
  if(ctx.state!=='running'||performance.now()-pressed>190||document.hidden)return;
  // A sprung click, then the first overtone of the box, leaving space for
  // the clock and the distant festival already in the recording.
  const n=ctx.currentTime+.009;
  for(const [step,attack] of [[0,.056],[.085,.037],[.184,.028],[.316,.017]]){
   const voice=ctx.createOscillator(),level=ctx.createGain();
   voice.type='triangle';
   voice.frequency.setValueAtTime(1090,n+step);voice.frequency.exponentialRampToValueAtTime(398,n+step+.028);
   level.gain.setValueAtTime(0,n+step);level.gain.linearRampToValueAtTime(attack,n+step+.003);
   level.gain.exponentialRampToValueAtTime(.00001,n+step+.069);
   voice.connect(level);level.connect(ctx.destination);voice.start(n+step);voice.stop(n+step+.071);
  }
  tooth(ctx,ctx.destination,493.88,{delay:.037,level:.051,duration:.84});
  tooth(ctx,ctx.destination,739.99,{delay:.19,level:.018,duration:.69});
 };
 if(ctx.state==='running')tap();else ctx.resume().then(tap,()=>{});
}

export function windingKey({film,frame,short,onTurn,onDispose}){
 let disposed=false,turned=false,raf=0,exitTimer=0,angle=0,goal=0,drag=null,atlasReady=false,previous=-1;
 const start=performance.now();
 const key=document.createElement('button');
 key.className='k2-wind';key.type='button';
 key.setAttribute('aria-label','Turn the key to play Koyoi with sound');
 if(short)key.classList.add('is-close');
 key.innerHTML=`<span class="k2-wind__light"></span>
  <span class="k2-wind__seat">
   <span class="k2-wind__glow"></span>
   <span class="k2-wind__hush"></span>
   <span class="k2-wind__thread"></span>
   <span class="k2-wind__bow">
    <span class="k2-wind__metal"><span></span></span>
    <span class="k2-wind__spark"></span>
   </span>
   <span class="k2-wind__song" aria-hidden="true">
    <svg viewBox="0 0 24 32"><path d="M13.5 2q1 4 5.6 6.7 5.8 3.7.9 10Q21.7 12 15 10v12.6c0 7-12 10-12 3.5 0-4.2 6.4-6.9 10.5-5.3Z"/></svg>
    <svg viewBox="0 0 30 32"><path d="M9 8.6 26 4v17c0 6.3-8 8.1-8.8 4.4-.7-3.1 4.2-5.7 7.1-4.8v-12L11 12.2v12.1c0 6.2-8.3 8.6-9.1 4.6-.6-3.3 4-6 7.1-5Z"/></svg>
   </span>
   <span class="k2-wind__words"><span>Turn the key</span></span>
  </span>`;
 const seat=key.querySelector('.k2-wind__seat'),metal=key.querySelector('.k2-wind__metal');
 const quiet=document.createElement('button');
 quiet.className='k2-wind-quiet';quiet.type='button';quiet.textContent='Play quietly';
 quiet.setAttribute('aria-label','Watch without sound');
 const motes=document.createElement('span');motes.className='k2-wind__motes';
 motes.ariaHidden='true';
 for(let j=0;j<22;j++){
  const p=document.createElement('i');
  const t=j*2.39996;
  p.style.cssText='left:'+(Math.cos(t)*(.21+(j%7)*.119))+'em;bottom:'+(.09+1.36*(j*.381966%1))+'em;--time:'+(2.35+(j%8)*.41)+'s;--early:'+(-j*.637)+'s;--dx:'+(Math.sin(t)*.2)+'em;--s:'+(j%6===0?3.3:1.7)+'px';
  motes.append(p);
 }
 seat.prepend(motes);
 frame.append(key);
 const skip=film.querySelector('.k2-film__skip');
 film.insertBefore(quiet,skip);
 film.classList.add('is-unwound');
 const sprite=metal.firstElementChild;
 const sheet=new Image(),face=new Image();
 face.fetchPriority='high';face.src=front;
 sprite.style.backgroundImage='url("'+front+'")';
 sheet.src=turns;
 sheet.decode().then(()=>{
  if(disposed||turned)return;
  atlasReady=true;sprite.style.backgroundImage='url("'+turns+'")';sprite.classList.add('key-atlas');draw(0);
 },()=>{});
 // Keep the real perspective of the bow. A single texture translated in
 // discrete steps keeps turning even during the town's shader compilation.
 const faceAt=deg=>(Math.round(deg*N/180)%N+N)%N;
 const offset=k=>'translate3d('+(-100*(k%8)/8)+'%,'+(-100*Math.floor(k/8)/7)+'%,0)';
 function draw(degrees){
  if(!atlasReady)return;
  const k=faceAt(degrees);
  if(k===previous)return;
  previous=k;sprite.style.transform=offset(k);
 }
 function lean(e){
  if(turned)return;
  if(drag){
   if(e.pointerId===drag.id){
    const d=e.clientX-drag.x;
    goal=drag.angle+Math.max(-135,Math.min(d*1.16,135));drag.moved||=Math.abs(d)>7;
   }
   return;
  }
  if(e.pointerType==='touch')return;
  const b=seat.getBoundingClientRect(),w=seat.offsetWidth||parseFloat(getComputedStyle(seat).fontSize);
  const x=(e.clientX-b.left)/w,y=(e.clientY-b.top)/w;
  const hot=Math.abs(x)<1.1&&y> -1.95&&y<.48;
  key.classList.toggle('is-near',hot);
  goal=hot?Math.min(21,Math.max(-23,x*29))-4:0;
 }
 function leave(){if(drag)return;goal=0;key.classList.remove('is-near');}
 key.addEventListener('pointerdown',e=>{
  if(turned||!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,angle,moved:false};
  key.setPointerCapture?.(e.pointerId);
 });
 key.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const moved=drag.moved;drag=null;
  if(moved)turn(true);
 });
 key.addEventListener('pointercancel',()=>{drag=null;leave();});
 key.addEventListener('pointermove',lean);
 key.addEventListener('pointerleave',leave);
 let last=start;
 function hover(now){
  if(disposed||turned)return;
  const dt=Math.min(80,Math.max(0,now-last));last=now;
  angle+=((goal+Math.sin((now-start)/1040)*4)-angle)*(1-Math.exp(-dt*.012));
  draw(angle);
  raf=requestAnimationFrame(hover);
 }
 raf=requestAnimationFrame(hover);
 function dispose(){
  if(disposed)return;
  disposed=true;
  clearTimeout(exitTimer);cancelAnimationFrame(raf);
  key.remove();quiet.remove();film.classList.remove('is-unwound','is-winding');sheet.removeAttribute('src');onDispose();
 }
 function turn(withSound){
  if(disposed||turned)return;
  turned=true;cancelAnimationFrame(raf);
  // Unlock on the original gesture. Do not wait for an animation, a
  // decoded sprite, an audio context or a second input before calling play.
  onTurn(withSound);
  if(withSound)soundOfWinding();
  film.classList.add('is-winding');
  key.disabled=quiet.disabled=true;
  if(atlasReady){
   const stops=Array.from({length:54},(_,i)=>{
    const d=1-Math.pow(1-i/53,1.83);
    return {transform:offset(faceAt(angle+(360-angle)*d)),easing:'steps(1,end)'};
   });
   sprite.animate(stops,{duration:846,fill:'forwards'});
  }else sprite.animate([{transform:'rotate(-9deg)'},{transform:'rotate(8deg)'},{transform:'rotate(0)'}],{duration:610});
  exitTimer=setTimeout(dispose,1170);
 }
 key.addEventListener('click',()=>turn(true));
 quiet.addEventListener('click',()=>turn(false));
 function tab(back){
  const order=[key,quiet,skip],index=order.indexOf(document.activeElement);
  order[index<0?(back?2:0):(index+(back?2:1))%3].focus({preventScroll:true});
 }
 return {turn,dispose,tab,waiting:()=>!turned&&!disposed};
}
