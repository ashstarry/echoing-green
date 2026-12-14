// PL3: the console is the box's own parts (box-parts.json, plate units). The BG plate already paints the tags, the
// paper tape, the glass over the cylinder and comb, and the horn; this module glues the page's existing controls onto
// them: every frame it projects the parts' plate rectangles through the page camera (the box is drawn with the true
// camera, not the lifted one) and writes CSS px into variables on <html> (plate-console.css places the elements).
// It also: cuts a live picture of a tag on hover (so the tag swings), adds the glass (the egg's door, with a glint
// while the town performs: box.setCylinder) and the journal tab, hides the console when the band is cut off (zoomed
// or panned), and exposes window.koyoiPlateToScreen for the opening film's hand-over.
import * as THREE from 'three';
import {getLocale,onLocaleChange} from '../i18n.mjs';

export function createPlateConsole({camera,parts,onGlass,isBusy,pipeline,lift}){
 const root=document.documentElement,P=parts||{},v=new THREE.Vector3();
 let R=null,U=null;
 function basis(){if(R)return;camera.updateMatrixWorld(true);R=new THREE.Vector3();U=new THREE.Vector3();const F=new THREE.Vector3();camera.matrixWorld.extractBasis(R,U,F);}
 // plate (u, v) on the plane d = 0 -> CSS px (orthographic: depth does not matter)
 function toScreen(u,w){basis();v.copy(R).multiplyScalar(u).addScaledVector(U,w).project(camera);return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight};}
 window.koyoiPlateToScreen=toScreen;
 function rect(p){if(!p)return null;const u=p.u,w=p.v;const a=toScreen(u[0],w[1]),b=toScreen(u[1],w[0]);return {x:a.x,y:a.y,w:b.x-a.x,h:b.y-a.y};}
 const set=(k,val)=>root.style.setProperty(k,val.toFixed(1)+'px');
 const put=(name,r)=>{if(!r)return;set(`--pc-${name}-x`,r.x);set(`--pc-${name}-y`,r.y);set(`--pc-${name}-w`,r.w);set(`--pc-${name}-h`,r.h);};
 // extra controls
 const glass=document.createElement('button');glass.type='button';glass.className='pc-glass';glass.setAttribute('aria-label','Open the box: look under the town');glass.title='Look under the town';
 glass.addEventListener('click',()=>onGlass?.());document.body.append(glass);
 const journal=document.createElement('button');journal.type='button';journal.className='pc-journal';journal.setAttribute('aria-label','Open the town journal');
 journal.setAttribute('aria-controls','panel');
 journal.innerHTML=`<svg viewBox="0 0 30 40" fill="none" aria-hidden="true">
 <path d="M2 2h26v36L15 32 2 38Z" fill="#742f25" stroke="#351a13"/>
 <path d="M4 3v32l11-5 11 5V3M1 3h28" stroke="#e3b56b" stroke-width="1.2"/>
 <path d="M7 12q4-1 8 2 4-3 8-2v11q-4-1-8 1.8Q11 22 7 23ZM15 14v10" stroke="#ffe5b0" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M19 11v7l1.5-1.7L22 18v-7" fill="#eac17e"/>
 </svg><span aria-hidden="true">Journal</span>`;
 journal.addEventListener('click',()=>{const knob=document.querySelector('.k2-knob'),drawer=document.querySelector('#k2-drawer');if(drawer?.hidden)knob?.click();document.querySelector('#k2-tab-journal')?.click();});
 document.body.append(journal);
 // PL4: keyboard order follows the console: tape, tags, horn (then the glass), sound, journal; everything is placed
 // by fixed positions, so moving the elements in the DOM changes only the Tab order
 {const tagsEl=document.querySelector('.k2-tags'),form=document.querySelector('.k2-tapeform'),horn=document.querySelector('.k2-horn'),snd=document.querySelector('#sound');
  if(tagsEl&&form&&form.parentNode===tagsEl.parentNode)form.after(tagsEl);
  // the "another idea" arrow lived inside the squashed (transformed) tape, so its fixed position was taken from the
  // tape box and it landed off the page; it now sits beside the tape
  const rr=document.querySelector('#rerollWish'),tape=document.querySelector('.k2-tape');if(rr&&tape&&rr.parentNode===tape)tape.after(rr);if(horn)horn.after(glass);if(snd)snd.after(journal);}
 // live cut-outs of the tags (taken from the canvas right after a frame was drawn)
 const tags=[...document.querySelectorAll('.k2-tag')].map(el=>{const name=[...el.classList].find(c=>c.startsWith('k2-tag--'))?.slice(8);const cv=document.createElement('canvas');cv.className='pc-cut';el.querySelector('.k2-tag__swing')?.append(cv);
  const t={el,name,cv,want:true};el.addEventListener('pointerenter',()=>{t.want=true;});el.addEventListener('focus',()=>{t.want=true;});return t;});
 const tagPart={lantern:'tag_lantern',firework:'tag_firework',snow:'tag_snow',bowl:'tag_bowl'};
 // PL3b: each tag's name shows just above it on hover (the page's face; the band is not a resident's head)
 const CAPS={en:{lantern:'Lanterns',firework:'Fireworks',snow:'Snow',bowl:'Market'},zh:{lantern:'灯笼',firework:'烟花',snow:'雪',bowl:'集市'}};
 const caption=()=>{const c=CAPS[getLocale?.()==='zh'?'zh':'en'];for(const t of tags)if(t.name)t.el.dataset.pcCap=c[t.name]||'';};caption();onLocaleChange?.(caption);
 let last='',bandOff=false,turning=false,tapeFont=0,hintKey='',hintFit=1,hintMeasure=0;const hint=document.querySelector('.k2-tape__hint');
 function frame(){
  camera.updateMatrixWorld(true);
  const tape=P.tape_top_corners_uv?{u:[P.tape_top_corners_uv[0][0],P.tape_top_corners_uv[1][0]],v:[P.tape_top_corners_uv[0][1],P.tape_top_corners_uv[2][1]]}:P.tape_strip;
  const rt=rect(tape),rh=rect(P.horn),rg=rect(P.mechanism_glass);
  const key=[rt?.x,rt?.y,rt?.w,innerWidth,innerHeight].map(n=>Math.round((n||0)*10)).join(',');
  if(key!==last){last=key;
   put('tape',rt);put('horn',rh);put('glass',rg);
   for(const t of tags){const r=rect(P[tagPart[t.name]]);if(r){put('tag-'+t.name,r);t.r=r;t.want=true;}}
   // the slip lies on the box's lip above the glass
   if(rg)put('slip',{x:rg.x+rg.w*.04,y:rg.y+rg.h*.08,w:rg.w*.92,h:rg.h});
   // letters: about half of the paper's (unsquashed) height
   const f=Math.max(11,rt?rt.h/.682*.5:16);if(Math.abs(f-tapeFont)>.2){tapeFont=f;set('--pc-tape-font',f);}
  }
  // a long line on the tape (the town's suggestions) shrinks to fit the paper instead of being cut
  if(hint){const k=hint.textContent+'|'+tapeFont;if(k!==hintKey){hintKey=k;hintFit=1;hint.style.setProperty('--pc-fit','1');hintMeasure=2;}
   else if(hintMeasure&&!--hintMeasure&&hint.clientWidth&&hint.scrollWidth>hint.clientWidth+1){hintFit=Math.max(.62,hint.clientWidth/hint.scrollWidth*.98);hint.style.setProperty('--pc-fit',hintFit.toFixed(3));}}
  // the band is cut off when zoomed in or panned so that the tape or tags leave the page
  const band=rect({u:[(P.tags_rail?.u[0]??-14.4),(P.horn?.u[1]??13.4)],v:[(P.tape_strip?.v[0]??-8.2),(P.tags_rail?.v[1]??-6)]});
  // the band is kept out of the tilt-shift (uv y of its top edge, a little above the rail)
  // with the egg open the workshop below the lifted town is kept sharp too (the crew read as paper, not glow)
  if(pipeline&&band){const lf=Math.max(0,Math.min(1,(lift?.()||0)/5));let y=band.y-band.h*.06;
   if(lf>0){const top=toScreen(0,(P.tags_rail?.v[1]??-6)+2.9*lf).y;y=Math.min(y,top);}
   pipeline.uniforms.sharpBelow.value=1-y/innerHeight;pipeline.uniforms.clampBelow.value=bandOff?-1:1-(band.y-band.h*.06)/innerHeight;}
  const off=!band||camera.zoom>1.03||band.x<-4||band.x+band.w>innerWidth+4||band.y+band.h>innerHeight+2||band.y<0;
  if(off!==bandOff){bandOff=off;root.classList.toggle('pc-band-off',off);}
  const busy=!!isBusy?.();if(busy!==turning&&!manualTurn){turning=busy;root.classList.toggle('pc-turning',busy);}
 }
 let manualTurn=null;
 function afterRender(renderer){
  // a tag's cut-out is refreshed from the just-drawn canvas (when it was asked for and the band is visible)
  if(bandOff)return;const c=renderer.domElement,sx=c.width/innerWidth,sy=c.height/innerHeight;
  for(const t of tags){if(!t.want)continue;t.want=false;const r=t.r?{left:t.r.x,top:t.r.y,width:t.r.w,height:t.r.h}:null;if(!r?.width)continue;
   const w=Math.max(2,Math.round(r.width*sx)),h=Math.max(2,Math.round(r.height*sy));if(t.cv.width!==w||t.cv.height!==h){t.cv.width=w;t.cv.height=h;}
   try{t.cv.getContext('2d').drawImage(c,Math.round(r.left*sx),Math.round(r.top*sy),w,h,0,0,w,h);}catch{}}
 }
 return {frame,afterRender,toScreen,rect,
  // box.setCylinder(turning): the cylinder turns and the comb glints (null hands it back to "while the town performs")
  setCylinder(on){manualTurn=on===null||on===undefined?null:!!on;if(manualTurn!==null){turning=manualTurn;root.classList.toggle('pc-turning',turning);}},
  state:()=>({bandOff,turning,tape:rect(P.tape_strip)})};
}
