// The film button in the top-right corner. It opens a plain player over the page and nothing else: the town is not
// part of it. While the player is open the town rests (as it does in a hidden tab) and the page's own music waits,
// so the film has the whole machine and only one soundtrack is heard.
// Opening is one soft move: the page dims and the frame eases in already showing the film's first picture; the
// player is fetched behind that picture and is shown only once the film is really playing, so there is no black
// box and no jump in between.
const VIDEO='QDdXDD5vQgc',HOST='https://www.youtube-nocookie.com',FIRST=new URL('../../ui2/watch-first.jpg',import.meta.url).href;
const button=document.querySelector('#watchFilm'),layer=document.querySelector('#k2-watch');
if(button&&layer){
 const frame=layer.querySelector('.k2-watch__frame'),close=layer.querySelector('.k2-watch__close');
 let rested=[],visit=0,warmed=false,closing=0;
 const away=document.createElement('a');away.className='k2-watch__away';away.href='https://youtu.be/'+VIDEO;away.target='_blank';away.rel='noopener';away.textContent='Watch on YouTube ↗';away.hidden=true;frame.after(away);
 const tell=()=>window.dispatchEvent(new Event('koyoi-watch'));
 // the first picture and the player's address are prepared before the click: when the pointer nears the button,
 // or a while after the town has settled
 function warm(){
  if(warmed)return;warmed=true;
  const still=new Image();still.decoding='async';still.src=FIRST;frame.style.backgroundImage=`url("${FIRST}")`;
  for(const href of [HOST,'https://i.ytimg.com']){const l=document.createElement('link');l.rel='preconnect';l.href=href;l.crossOrigin='';document.head.append(l);}
 }
 button.addEventListener('pointerenter',warm,{passive:true});button.addEventListener('focus',warm);
 const later=window.requestIdleCallback||(f=>setTimeout(f,1));setTimeout(()=>later(warm),9000);
 function open(){
  const c=document.documentElement.classList;
  if(!layer.hidden&&!closing||c.contains('k2-film-on')&&!c.contains('k2-film-handing'))return;   // not over the opening
  warm();clearTimeout(closing);closing=0;const mine=++visit;
  frame.replaceChildren();frame.classList.remove('is-playing');away.hidden=true;
  rested=[...document.body.children].filter(el=>el!==layer&&!el.inert);for(const el of rested)el.inert=true;
  layer.hidden=false;void layer.offsetWidth;layer.classList.add('is-open');
  c.add('k2-watching');window.koyoiWatching=true;tell();
  button.setAttribute('aria-expanded','true');close.focus({preventScroll:true});
  // the player is asked for once the move has begun, so fetching it cannot hold the first frames of the move
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(mine!==visit||layer.hidden)return;
   const player=document.createElement('iframe');
   player.src=`${HOST}/embed/${VIDEO}?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
   player.title='Koyoi, the film';player.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';
   player.referrerPolicy='strict-origin-when-cross-origin';
   const show=()=>{if(mine===visit)frame.classList.add('is-playing');};
   let asking=0,heard=false;
   const ask=()=>{try{player.contentWindow?.postMessage(JSON.stringify({event:'listening',id:mine,channel:'widget'}),HOST);}catch{}};
   const hear=e=>{
    if(mine!==visit){removeEventListener('message',hear);return;}
    if(e.origin!==HOST||e.source!==player.contentWindow)return;
    let d=e.data;try{if(typeof d==='string')d=JSON.parse(d);}catch{return;}
    heard=true;const state=d?.event==='onStateChange'?d.info:d?.info?.playerState;
    if(state===1){removeEventListener('message',hear);clearInterval(asking);setTimeout(show,140);}   // really playing: a few frames in
   };
   addEventListener('message',hear);
   player.addEventListener('load',()=>{ask();asking=setInterval(()=>{if(mine!==visit||frame.classList.contains('is-playing')){clearInterval(asking);return;}ask();},250);
    // a browser that holds the film until a click on the player itself: show the player, with its own play button
    setTimeout(()=>{if(heard){clearInterval(asking);show();}},3500);});
   // a player that never answers (the film's host cannot be reached from here): the first picture stays, with a way out
   setTimeout(()=>{if(mine===visit&&!heard&&!frame.classList.contains('is-playing'))away.hidden=false;},7000);
   frame.append(player);
  }));
 }
 function shut(){
  if(layer.hidden||closing)return;visit++;
  frame.replaceChildren();frame.classList.remove('is-playing');away.hidden=true;layer.classList.remove('is-open');   // the sound stops at once
  for(const el of rested)el.inert=false;rested=[];
  document.documentElement.classList.remove('k2-watching');window.koyoiWatching=false;tell();
  button.setAttribute('aria-expanded','false');button.focus({preventScroll:true});
  closing=setTimeout(()=>{closing=0;layer.hidden=true;},240);
 }
 button.addEventListener('click',open);close.addEventListener('click',shut);
 layer.addEventListener('pointerdown',e=>{if(e.target===layer)shut();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layer.hidden&&!closing){e.stopPropagation();shut();}},true);
 window.koyoiWatch={open,shut,isOpen:()=>!layer.hidden&&!closing,playing:()=>frame.classList.contains('is-playing')};
}
