// PL3: the easter egg opens inside the music box. The stage rises 5 units over about 1.6 s (eased, with a soft
// settle), the jacks extend (plate-mode places them at half the lift), the workshop under the town comes into view
// (its own light, the plates' `pit` group, follows the lift: plate-sky.mjs), and the camera eases down a little so the
// gap sits in the lower middle of the page. go(1) opens, go(0) lowers. box.pitActors is the hook for flip-book crew.
// Owner's review ("the place that opens should carry a small hint"): the hint is a physical event, never words, arrows
// or icons, and it never opens the egg, moves the page or takes focus:
//  - the peek: a few seconds after the visitor's first own wish has played out (not during a show, not while they type),
//    the stage is knocked from below twice, rises a few pixels and settles back, and warm light spills out of the gap
//    under its front edge for a moment (about 1.2 s). After that only rarely: after 90 s with nothing happening, and
//    never again once the visitor has opened the egg.
//  - the edge: with the pointer near the stage's lower edge (on the town, not on the console), the same gap glows faintly.
// The light is a thin warm line with a soft spill along the front arc of the well (box-parts.json `well`), drawn over
// the canvas below the console (plate-console.css .pe-gap), clipped at the top of the console band.
export function createPlateEgg({plates,camera,controls,isBusy=()=>false}){
 const LIFT=5,MS=1600,CAM_DOWN=1.55;
 let from=0,to=0,t0=0,value=0,camOff=0,raf=0,peekLift=0;
 // ease out with a small, soft overshoot on the way up; a plain ease on the way down
 const up=x=>{const c=1.25;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);},down=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
 function tick(){
  const u=Math.min(1,(performance.now()-t0)/MS),e=(to>from?up:down)(u);value=from+(to-from)*e;
  plates.setLift(Math.max(0,value)*LIFT+peekLift);
  // the camera follows by a fraction of the lift (moves the view down: the gap sits lower middle)
  const want=-CAM_DOWN*Math.max(0,Math.min(1.1,value)),d=want-camOff;camOff=want;
  if(d){camera.position.y+=d;controls.target.y+=d;}
  if(u<1)raf=requestAnimationFrame(tick);else raf=0;
 }
 function go(open){const target=open?1:0;if(target===to&&raf)return true;if(target)hint?.opened();from=value;to=target;t0=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);return true;}
 const hint=globalThis.document?createHint():null;
 // settled: the stage has finished rising (overshoot included) and the view is still: the crew's "caught" waits for it
 return {go,open:()=>to===1,value:()=>value,settled:()=>to===1&&!raf&&value>=.999,pitActors:[],
  peek:()=>hint?.peek(true)||false,peekState:()=>hint?.state(),debugEdge:()=>hint?.edge()};

 // ---- the hint
 function createHint(){
  const root=document.documentElement,S=globalThis.sessionStorage;
  const K_FIRST='koyoi.egg.peek.v1',K_OPEN='koyoi.egg.opened.v1';
  const get=k=>{try{return S?.getItem(k)==='1';}catch{return false;}},put=k=>{try{S?.setItem(k,'1');}catch{}};
  let firstDone=get(K_FIRST),opened=get(K_OPEN);
  const PEEK_MS=1300,PEEK_UP=.72;   // ~14 px at the page framing (8 px went unnoticed)
  // the light: one element under the console holding two layers (the faint edge glow, the peek's spill); each layer
  // is the same drawn line (a soft wide stroke, a narrower one and a thin bright core) and only its opacity changes
  const NS='http://www.w3.org/2000/svg';
  const gap=document.createElement('div');gap.className='pe-gap';gap.setAttribute('aria-hidden','true');
  const layer=kind=>{const d=document.createElement('div');d.className='pe-gap__layer pe-gap__layer--'+kind;const svg=document.createElementNS(NS,'svg');d.append(svg);gap.append(d);return {d,svg};};
  const near=layer('near'),spill=layer('spill');document.body.append(gap);
  const STROKES=[[30,'#ff8a3c',.5,'pe-blur-wide'],[10,'#ffa95c',.75,'pe-blur'],[2.2,'#ffe6b8',1,'']];
  // the stage's lower edge on screen. Its outline is rounder-cornered than an ellipse; measured on the page at
  // 1440 x 900 against the well's rim (box-parts.json `well`, projected through the page camera): a superellipse
  // (n = 3) about 3 % narrower than the well, its front 3 % of the well's height above the well's front, 40 % tall.
  const N=3;
  let E=null,eKey='';
  function edgeY(g,x){const t=Math.min(1,Math.abs(x-g.cx)/g.a);return g.cy+g.b*Math.pow(1-Math.pow(t,N),1/N);}
  function measure(){
   const P=plates.boxParts?.parts,toS=globalThis.koyoiPlateToScreen;if(!P?.well||!toS)return null;
   const key=[innerWidth,innerHeight,camera.zoom,camera.position.x,camera.position.y].map(n=>Math.round((n||0)*100)).join(',');
   if(key===eKey&&E)return E;eKey=key;
   const w=P.well,p0=toS(w.u[0],w.v[1]),p1=toS(w.u[1],w.v[0]),band=P.tape_strip||P.mechanism_glass;
   const W=p1.x-p0.x,H=p1.y-p0.y,bottom=p1.y-.03*H,b=.405*H;
   const top=band?toS(0,band.v[1]).y:bottom+12;   // the console band's top edge: the light never goes over the console
   E={cx:(p0.x+p1.x)/2,a:.485*W,b,cy:bottom-b,bottom,top};
   // the element spans the front of the outline down to the console's top edge
   const gx=E.cx-E.a-30,gy=E.cy+E.b*.25,gw=2*E.a+60,gh=Math.max(4,top-gy);
   Object.assign(gap.style,{left:gx+'px',top:gy+'px',width:gw+'px',height:gh+'px'});
   // the line lies a few px under the stage's edge, in the dark gap above the box's lip
   let d='';for(let i=0;i<=64;i++){const x=E.cx-E.a+2*E.a*i/64,y=edgeY(E,x)+4;d+=(i?'L':'M')+(x-gx).toFixed(1)+' '+(y-gy).toFixed(1);}
   for(const {svg} of [near,spill]){svg.setAttribute('width',gw);svg.setAttribute('height',gh);svg.setAttribute('viewBox',`0 0 ${gw} ${gh}`);
    svg.replaceChildren(...STROKES.map(([sw,col,op,cls])=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',col);p.setAttribute('stroke-width',sw);p.setAttribute('stroke-opacity',op);p.setAttribute('stroke-linecap','round');if(cls)p.setAttribute('class',cls);return p;}));}
   return E;
  }
  addEventListener('resize',()=>{eKey='';});
  // closed, at the town's own framing, the film over and nobody zoomed in
  const atRest=()=>to===0&&!raf&&value<.001&&!root.classList.contains('pc-band-off')&&!root.classList.contains('k2-film-on')&&(camera.zoom??1)<=1.03&&!document.hidden;
  // ---- the edge glow
  let nearOn=false,lastMove=0;
  function setNear(on){if(on===nearOn)return;nearOn=on;gap.classList.toggle('is-near',on);}
  addEventListener('pointermove',e=>{
   const now=performance.now();if(now-lastMove<50)return;lastMove=now;
   if(e.pointerType==='touch'||!atRest()||!e.target?.closest?.('#world')){setNear(false);return;}
   const g=measure();if(!g){setNear(false);return;}
   // on the front of the outline (not its far sides), from a little above the edge to the console's top
   const ye=edgeY(g,e.clientX);
   setNear(Math.abs(e.clientX-g.cx)<g.a*.9&&e.clientY>ye-34&&e.clientY<Math.min(g.top,ye+16));
  },{passive:true});
  document.addEventListener('pointerleave',()=>setNear(false));
  // ---- the peek
  let peeking=false,anim=null,warmOn=false;
  // the workshop's light layers load the first time the stage leaves its seat (a long frame); a planned peek first
  // lifts the stage by a thousandth of a unit (invisible) so they are in before it moves
  const WARM=.001,rest=()=>warmOn&&to===0&&!raf?WARM:0;
  function warm(on){if(on===warmOn)return;warmOn=on;if(!peeking&&to===0&&!raf){peekLift=rest();plates.setLift(Math.max(0,value)*LIFT+peekLift);}}
  function peek(force=false){
   if(peeking||(!force&&opened)||!atRest())return false;
   if(!measure())return false;
   peeking=true;setNear(false);
   anim=spill.d.animate([{opacity:0},{opacity:.95,offset:.12},{opacity:.55,offset:.3},{opacity:.9,offset:.42},{opacity:.35,offset:.78},{opacity:0}],{duration:PEEK_MS+250,easing:'linear'});
   const t0p=performance.now();
   // two knocks from below, then the stage settles with a small bounce
   const curve=u=>u<.12?1-Math.pow(1-u/.12,3):u<.3?1-.62*Math.sin(Math.PI/2*(u-.12)/.18):u<.42?.38+.42*Math.sin(Math.PI/2*(u-.3)/.12):u<.85?.8*(1-(1-Math.cos(Math.PI*(u-.42)/.43))/2):.07*Math.sin(Math.PI*(u-.85)/.15);
   const step=()=>{
    if(!peeking)return;
    if(to!==0||value>.001){peeking=false;anim?.cancel();return;}   // the egg itself took over
    const u=(performance.now()-t0p)/PEEK_MS;
    peekLift=u>=1?0:Math.max(rest(),PEEK_UP*curve(u));plates.setLift(Math.max(0,value)*LIFT+peekLift);
    if(u<1)requestAnimationFrame(step);else{peeking=false;warmOn=false;peekLift=0;plates.setLift(Math.max(0,value)*LIFT);}
   };
   requestAnimationFrame(step);
   return true;
  }
  // ---- when: the first time a few seconds after the visitor's first own wish has played out; then after 90 s idle
  let typedAt=-1e9,activeAt=performance.now(),lastPeek=0,sawWish=0,due=0,wasBusy=false;
  const typing=()=>{const a=document.activeElement,inp=document.querySelector('#poem');return performance.now()-typedAt<3000||(a===inp&&!!inp?.value);};
  document.addEventListener('keydown',()=>{typedAt=activeAt=performance.now();},true);
  for(const ev of ['pointerdown','wheel'])addEventListener(ev,()=>{activeAt=performance.now();},{passive:true,capture:true});
  const busy=()=>{try{return !!isBusy();}catch{return false;}};
  setInterval(()=>{
   if(opened)return;
   const now=performance.now(),b=busy(),w=globalThis.koyoiBox?.wish?.();
   if(b)activeAt=now;
   if(w&&w.source!=='opening'&&b)sawWish=w.id;
   if(!firstDone){
    if(wasBusy&&!b&&sawWish&&!due){due=now+3200;warm(true);}
    if(due&&now>=due&&!b&&!typing()){if(peek()){firstDone=true;put(K_FIRST);lastPeek=now;activeAt=now;due=0;}}
   }else{const idle=!b&&!typing()&&now-lastPeek>=90000?now-activeAt:0;warm(idle>=87000);if(idle>=90000&&peek()){lastPeek=now;activeAt=now;}}
   wasBusy=b;
  },400);
  return {peek,opened(){opened=true;put(K_OPEN);setNear(false);warmOn=false;peekLift=0;if(peeking){peeking=false;anim?.cancel();}},
   state:()=>({firstDone,opened,peeking,near:nearOn,due:due?Math.round(due-performance.now()):0,idle:Math.round(performance.now()-activeAt)}),
   edge:()=>{const g=measure();return g&&{x:Math.round(g.cx),y:Math.round(g.bottom-8),top:Math.round(g.top)};}};
 }
}
