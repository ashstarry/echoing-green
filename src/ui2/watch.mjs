// The film button in the top-right corner. It opens a plain player over the page and nothing else: the town is not
// part of it. While the player is open the town rests (as it does in a hidden tab) and the page's own music waits,
// so the film has the whole machine and only one soundtrack is heard.
const VIDEO='QDdXDD5vQgc';
const button=document.querySelector('#watchFilm'),layer=document.querySelector('#k2-watch');
if(button&&layer){
 const frame=layer.querySelector('.k2-watch__frame'),close=layer.querySelector('.k2-watch__close');
 let rested=[];
 const tell=()=>window.dispatchEvent(new Event('koyoi-watch'));
 function open(){
  const c=document.documentElement.classList;
  if(!layer.hidden||c.contains('k2-film-on')&&!c.contains('k2-film-handing'))return;   // not over the opening
  const player=document.createElement('iframe');
  player.src=`https://www.youtube-nocookie.com/embed/${VIDEO}?autoplay=1&rel=0&playsinline=1`;
  player.title='Koyoi, the film';player.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';
  player.referrerPolicy='strict-origin-when-cross-origin';
  frame.replaceChildren(player);
  rested=[...document.body.children].filter(el=>el!==layer&&!el.inert);for(const el of rested)el.inert=true;
  layer.hidden=false;c.add('k2-watching');window.koyoiWatching=true;tell();
  button.setAttribute('aria-expanded','true');close.focus({preventScroll:true});
 }
 function shut(){
  if(layer.hidden)return;
  frame.replaceChildren();layer.hidden=true;for(const el of rested)el.inert=false;rested=[];
  document.documentElement.classList.remove('k2-watching');window.koyoiWatching=false;tell();
  button.setAttribute('aria-expanded','false');button.focus({preventScroll:true});
 }
 button.addEventListener('click',open);close.addEventListener('click',shut);
 layer.addEventListener('pointerdown',e=>{if(e.target===layer)shut();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layer.hidden){e.stopPropagation();shut();}},true);
 window.koyoiWatch={open,shut,isOpen:()=>!layer.hidden};
}
