// A single brass quaver hops down the suspended row and becomes the cursor.
// All positions are read from the projected parts, once, after camera hand-off.
const times=[360,1000,1640,2280,3090];
const pitches=[493.88,554.37,659.26,739.99,987.77];
export function pathAt(ms,points){
 let k=times.findIndex(t=>ms<t);
 if(k<0)return {...points[4],alpha:Math.max(0,1-(ms-3090)/265),angle:-4};
 const end=points[k],start=k?points[k-1]:{x:end.x-16,y:end.y-36};
 const t0=k?times[k-1]:0;
 const t=Math.max(0,Math.min(1,(ms-t0)/(times[k]-t0)));
 const u=t*t*(3-2*t),jump=4*t*(1-t);
 return {x:start.x+(end.x-start.x)*u,y:start.y+(end.y-start.y)*t-jump*(k===0?5:k===4?33:21),
  alpha:k?1:Math.min(1,t*2.5),angle:Math.sin(t*Math.PI*2)*14-7};
}
export function leadToTape(tags,caret,form,audio){
 const root=document.documentElement;
 const points=[...tags,caret].map((el,i)=>{
  const r=el.getBoundingClientRect();
  return {x:r.left+r.width*.5,y:r.top+r.height*(i===4?.55:.24)};
 });
 if(points.length!==5||!points.every(p=>Number.isFinite(p.x)))return ()=>{};
 const el=document.createElement('div');
 el.className='pc-quaver';el.ariaHidden='true';
 el.innerHTML=`<svg viewBox="0 0 28 35" fill="none"><defs><linearGradient id="k2-brass" x2=".15" y2="1"><stop stop-color="#ffdc7a"/><stop offset=".48" stop-color="#fffbdc"/><stop offset="1" stop-color="#ffbd56"/></linearGradient></defs>
 <path d="M15 23V2c5 7 16 6 9 19 2-9-4-8-6.3-10v14.2c0 6-10 10-13.1 5.1S10 20 15 23Z" fill="url(#k2-brass)" stroke="#572a0e" stroke-opacity=".78" stroke-width=".95"/>
 <path d="M6 26.8q2.3-3 6-2.7M16.1 19V5" stroke="#fffde4" stroke-width="1.25" stroke-linecap="round"/></svg>`;
 document.body.append(el);
 let start,raf,beat=-1,ended=false;
 const finish=()=>{
  if(ended)return;ended=true;cancelAnimationFrame(raf);
  el.remove();tags.forEach(tag=>tag.classList.remove('is-plucked'));
  form.classList.remove('pc-landed','pc-overture');
  window.removeEventListener('resize',finish);
  document.removeEventListener('visibilitychange',finish);
 };
 function tick(now){
  start??=now;
  const ms=now-start;
  if(ms>=3670||document.hidden||root.classList.contains('pc-band-off')||root.classList.contains('pc-turning')){finish();return;}
  const p=pathAt(ms,points);
  el.style.transform='translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,0) translate(-40%,-80%) rotate('+p.angle+'deg)';
  el.style.opacity=String(p.alpha);
  let i=beat;
  while(i+1<times.length&&times[i+1]<=ms)i++;
  if(i>beat){
   if(tags[beat])tags[beat].classList.remove('is-plucked');
   beat=i;
   if(tags[i])tags[i].classList.add('is-plucked');
   else form.classList.add('pc-landed');
   if(ms-times[i]<150)audio.tooth(pitches[i],{level:i===4?.024:.032,duration:i===4?.86:.51});
  }
  raf=requestAnimationFrame(tick);
 }
 window.addEventListener('resize',finish);
 document.addEventListener('visibilitychange',finish);
 raf=requestAnimationFrame(tick);
 return finish;
}
