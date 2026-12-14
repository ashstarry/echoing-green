// Koyoi 2.0 page boot. Runs before the town: draws the ledge, decides between the town and the
// small-screen card, keeps the page English, then loads the existing town (../main.mjs).
// UI5: the first screen's promise needs only the CSS and one font file. On a slow connection the ledge's script
// would share the line with that font, so it is fetched once the promise's face has arrived (at most 700 ms of
// waiting; on a fast machine the font is already there and nothing waits).
// PL3: in plate mode the opening film is the loading page: it starts before anything else (poster first)
if(document.documentElement.classList.contains('k2-plates')){window.koyoiFilmHold=true;const {createFilm}=await import('./film.mjs?wing=1&room=2');window.koyoiFilm=createFilm();
 // PL5: what the hand-over picture needs (town.glb, the plates, the actors) is requested now, once the film has its
 // first seconds, instead of one after another deep inside main.mjs
 window.koyoiFilm.bufferedToGate.then(()=>import('../plates/prefetch.mjs')).then(m=>m.prefetchFirstFrame()).catch(()=>{});}
const promiseFace=[...(document.fonts||[])].find(f=>/K Cormorant/.test(f.family)&&f.style==='normal');
if(promiseFace&&promiseFace.status!=='loaded')await Promise.race([document.fonts.load('500 1em "K Cormorant"'),new Promise(r=>setTimeout(r,700))]).catch(()=>{});
const {createLedge,skyName}=await import('./ledge.mjs');

const SMALL='(max-width: 699.98px)';           // keep in sync with the .k2-phone media query in style.css
try{if(localStorage.getItem('afterwords.locale.v1')!=='en')localStorage.setItem('afterwords.locale.v1','en');}catch{}

const ledge=createLedge();
window.koyoiUI={visibleLine:()=>ledge.visibleLine(),frameHook:()=>ledge.frameHook(),restTown:()=>ledge.restTown(),afterRender:r=>ledge.afterRender(r),skyName,frame:()=>ledge.frame(),frameLift:()=>ledge.frameLift(),ledgeHeight:()=>ledge.ledgeHeight(),debug:()=>ledge.debug(),say:(t,title)=>ledge.say(t,title)};

// ---------- UI5: real loading progress for the first screen ----------
// main.mjs does not report progress, so it is observed here without touching it: the bytes of the script modules as
// they complete (Resource Timing), and the bytes of every fetch() the town makes while it loads (its data files and
// town.glb) as they stream in: each response body is passed through a counting stream, so the town receives exactly
// the same bytes. Measured on CP64: about 3.6 MB of modules and 7.0 MB of data before the 15.4 MB model. Bytes take
// the tape to 78%; the rest (decoding, first frames) is estimated, see report(). A hook from main.mjs would be simpler.
const MODULES_EST=3.6e6,DATA_EST=7e6,MODEL_EST=15.4e6;
let modules=0,data=0,model=0,modelTotal=0,modelDone=false,watching=true;
// After the model has arrived the town still decodes it and compiles its first frames (about 2-3 s on a fast
// machine), which cannot be observed from here: the tape keeps creeping toward 96% on a slowing curve meanwhile (an
// estimate), and the last star is punched when the town is really ready (ledge.townLoaded).
let settleAt=0;
function report(){
 const total=MODULES_EST+DATA_EST+(modelTotal||MODEL_EST),done=Math.min(modules,MODULES_EST)+Math.min(data,DATA_EST)+model;
 if(!modelDone){ledge.loadProgress(Math.min(.77,.03+.75*done/total));return;}
 if(!settleAt){settleAt=performance.now();const creep=()=>{if(window.__town?.ready)return;report();setTimeout(creep,250);};setTimeout(creep,250);}
 ledge.loadProgress(.78+.18*(1-Math.exp(-(performance.now()-settleAt)/1400)));
}
try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.initiatorType!=='fetch'&&/\.m?js(\?|$)/.test(e.name))modules+=e.encodedBodySize||e.transferSize||0;report();}).observe({type:'resource',buffered:true});}catch{}
{
 const pass=window.fetch;
 const counting=function(input,init){
  const p=pass.call(this,input,init);
  if(!watching||(init?.method&&init.method!=='GET'))return p;
  const isModel=/\/town\.glb(\?|$)/.test(typeof input==='string'?input:input?.url||'');
  return p.then(res=>{
   if(!res.ok||!res.body||!watching)return res;
   if(isModel)modelTotal=res.headers.get('content-encoding')?0:Number(res.headers.get('content-length'))||0;
   const reader=res.body.getReader();
   const body=new ReadableStream({async pull(ctrl){const {done,value}=await reader.read();if(done){if(isModel){modelDone=true;report();}ctrl.close();return;}if(isModel)model+=value.byteLength;else data+=value.byteLength;report();ctrl.enqueue(value);},cancel(r){return reader.cancel(r);}});
   return new Response(body,{status:res.status,statusText:res.statusText,headers:res.headers});
  });
 };
 window.fetch=counting;
 // once the town is up nothing is counted any more and later requests (wishes, saves) go straight through
 ledge.onReady=()=>{watching=false;if(window.fetch===counting)window.fetch=pass;};
}

const small=matchMedia(SMALL);
let started=false;
function start(){
 if(started||small.matches)return;
 started=true;
 import('../main.mjs').then(()=>{ledge.onReady?.();return ledge.townLoaded();},error=>{ledge.onReady?.();ledge.townFailed(error);throw error;});
}
start();
small.addEventListener('change',start);
