// PL5b item 1: while a small wish pushes the camera in by itself (view-director `auto`), the console band is cut off
// (plate-console hides it above zoom 1.03), and with it the visitor's sentence and the town's reply. For that time
// the reply (and the sent sentence above it, smaller) sits on one small paper slip pinned bottom-centre, in the same
// family as the zoomed-state "Look closer" control; the real band comes back as the camera returns. Read-only: the
// tape is locked during a wish.
export function createPinSlip({isAuto,root=document.documentElement}){
 const el=document.createElement('div');el.className='pc-pin';el.setAttribute('aria-hidden','true');
 el.innerHTML='<p class="pc-pin__said"></p><p class="pc-pin__reply"></p>';document.body.append(el);
 const said=el.querySelector('.pc-pin__said'),reply=el.querySelector('.pc-pin__reply');
 const src=()=>{const t=document.querySelector('.k2-slip__text')?.textContent?.trim()||'',n=document.querySelector('.k2-slip__title')?.textContent?.trim()||'';return t||n;};
 let on=false,lastS='',lastR='';
 function tick(){
  requestAnimationFrame(tick);
  const want=root.classList.contains('pc-band-off')&&!!isAuto();
  if(want){const s=(window.koyoiSaid?.()||window.__town?.getState?.()?.inputSession?.sourceText||'').trim(),r=src();if(s!==lastS){lastS=s;said.textContent=s?'“'+s+'”':'';said.hidden=!s;}if(r!==lastR){lastR=r;reply.textContent=r;}}
  const show=want&&!!(lastR||lastS);
  if(show!==on){on=show;root.classList.toggle('pc-pin-on',on);}
 }
 requestAnimationFrame(tick);
 return {el,state:()=>({on,said:lastS,reply:lastR})};
}
