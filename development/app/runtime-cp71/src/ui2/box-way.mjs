// UI6b: the way down — the page tilts down the front of the music box and the lattice doors open onto the room where
// the tuning granny and the paper-hole sprites turn a sentence into the town's music. Loaded on first use (ledge.mjs
// imports it on a trigger, on crank hover or after 8 s idle); nothing here is part of the first load.
// - One composed move between two ends (p = 0 town, p = 1 room), about 0.9 s, interruptible and reversible mid-way
//   (a cubic Hermite from the current position AND velocity, so a reversal never stops dead), never a free scroll.
// - The town canvas, the console, the wordmark, the corner and the toast travel up by transform only; the box's wall
//   (.k2-box) comes up from under the page by the same amount. The page itself never scrolls.
// - Arriving, the doors swing open on their hinges (3D, left a beat before right, a spring with a little weight and
//   rebound) and the lamps come up from an ember; leaving, the lamps dim, the doors close, then the page travels.
// - The crank turns with the travel (one turn per trip, a lagging spring for weight, a ratchet tick per eighth).
import {createRoom} from './box-room.mjs';

const MOVE_MS=900;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// cubic-bezier(.5,0,.2,1) as a function: a firm start, a long soft landing (the camera "settles" on the box)
const bez=(x1,y1,x2,y2)=>t=>{let lo=0,hi=1,u=t;for(let i=0;i<22;i++){u=(lo+hi)/2;const x=3*(1-u)*(1-u)*u*x1+3*(1-u)*u*u*x2+u*u*u;if(x<t)lo=u;else hi=u;}return 3*(1-u)*(1-u)*u*y1+3*(1-u)*u*u*y2+u*u*u;};
const EASE=bez(.52,0,.2,1);

export function createBoxWay(host){
 const {root,audio,motion,ledge,crankEl,crankArm,onState}=host;
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./box.css',import.meta.url).href;
 const cssReady=new Promise(r=>{css.onload=r;css.onerror=r;});document.head.append(css);
 const travellers=['#world','.k2-ledge','.k2-top','.k2-corner','#toast'].map(s=>document.querySelector(s)).filter(Boolean);
 const box=document.createElement('div');box.className='k2-box';box.setAttribute('aria-hidden','true');
 box.innerHTML='<div class="k2-box__wall"></div><canvas class="k2-box__margin"></canvas><div class="k2-box__stage"></div><div class="k2-box__tint"></div><div class="k2-box__seam"></div>';
 const strip=document.createElement('button');strip.type='button';strip.className='k2-box-strip';strip.setAttribute('aria-label','Back up to the town');strip.tabIndex=-1;
 document.body.append(box,strip);
 const stage=box.querySelector('.k2-box__stage'),marginCanvas=box.querySelector('.k2-box__margin'),tint=box.querySelector('.k2-box__tint');
 const room=createRoom({stage,audio,motion,host:{...host,shellReady:()=>{if(L)drawMargin();},leave:()=>go(0,{source:'wish'})}});

 // ---------- layout at the bottom ----------
 // strip: ~10.5% of the page of the town's front stays on top; the console keeps its size; the room fills the rest,
 // scaled by height (k = CSS px per 2x canvas px) and centred; it is narrowed only if it would lose more than 10% a side.
 let L=null;
 function layout(){
  const W=innerWidth,H=innerHeight,hb=ledge.offsetHeight;
  const stripH=Math.round(clamp(H*.105,64,160));
  const D=Math.max(160,H-stripH-hb);
  let k=D/1500;if(2880*k*.8>W)k=W/(2880*.8);
  const roomW=2880*k,roomH=1500*k,left=(W-roomW)/2,top=D-roomH;
  L={W,H,hb,stripH,D,k,roomW,roomH,left,top};
  box.style.height=D+'px';
  stage.style.transform=`translate(${left.toFixed(2)}px,${top.toFixed(2)}px) scale(${k.toFixed(5)})`;
  strip.style.height=stripH+'px';
  // the outside surfaces (front frame, wall, the closed doors' wood) take the console's room tint; the arch opening
  // (x 176..2704, y 74..1468 at 2x, rounded top corners) does not: the interior has its own light
  const r=room.opening(),x0=left+r[0]*k,x1=left+r[2]*k,y0=top+r[1]*k,y1=top+r[3]*k,rr=r[4]*k;
  tint.style.clipPath=`path(evenodd,"M0 0H${W}V${D}H0Z M${x0} ${y1}V${y0+rr}Q${x0} ${y0} ${x0+rr} ${y0}H${x1-rr}Q${x1} ${y0} ${x1} ${y0+rr}V${y1}Z")`;
  room.layout(L);drawMargin();
  apply(true);
  return L;
 }
 // the walnut wall beyond the room's canvas: the front layer's own outer strip, mirrored tile by tile (the grain runs
 // across, so a mirror seam is invisible), stretched to the box's height
 function drawMargin(){
  const dpr=Math.min(2,devicePixelRatio||1),src=room.frontBitmap?.();
  marginCanvas.width=Math.round(L.W*dpr);marginCanvas.height=Math.round(L.D*dpr);
  if(!src)return;const g=marginCanvas.getContext('2d');g.clearRect(0,0,marginCanvas.width,marginCanvas.height);
  const sw=src.width/2880,sh=src.height/1500,tw=96*L.k*dpr,th=L.roomH*dpr,ty=L.top*dpr;
  const tile=(sx,x,flip)=>{g.save();g.translate(x,ty);if(flip){g.translate(tw,0);g.scale(-1,1);}g.drawImage(src,sx*sw,0,96*sw,1500*sh,0,0,tw+.5,th);g.restore();};
  const lx=L.left*dpr,rx=(L.left+L.roomW)*dpr;
  for(let i=0,x=lx-tw;x>-tw;i++,x-=tw)tile(0,x,i%2===0);
  for(let i=0,x=rx;x<marginCanvas.width;i++,x+=tw)tile(2784,x,i%2===0);
  if(L.top>0){g.drawImage(marginCanvas,0,ty,marginCanvas.width,2,0,0,marginCanvas.width,ty);}
 }

 // ---------- motion state ----------
 let restN=0,p=0,v=0,target=0,seg=null,raf=0,visible=false,arrived=false,lastT=0;
 let crankA=0,crankV=0,lastTick=0,lastCrank='',restDeg=null;   // crank: displayed angle beyond rest (deg), spring toward 360 p
 function startSeg(to){
  const dist=Math.abs(to-p);if(dist<1e-4&&Math.abs(v)<1e-3){p=to;seg=null;return;}
  const T=Math.max(.32,MOVE_MS/1000*Math.pow(dist,.7));
  seg={p0:p,v0:v,to,T,t:0};
 }
 function stepSeg(dt){
  if(!seg)return;seg.t=Math.min(seg.T,seg.t+dt);const u=seg.t/seg.T,h=u*(1-u)*(1-u);
  const e=EASE(u),de=(EASE(Math.min(1,u+1e-3))-EASE(Math.max(0,u-1e-3)))/(Math.min(1,u+1e-3)-Math.max(0,u-1e-3));
  p=seg.p0+(seg.to-seg.p0)*e+seg.v0*seg.T*h;
  v=(seg.to-seg.p0)*de/seg.T+seg.v0*(1-4*u+3*u*u);
  if(seg.t>=seg.T){p=seg.to;v=0;seg=null;}
 }
 function apply(force){
  if(!L)return;const y=-(p*L.D);
  const tf=Math.abs(y)<.01?'':`translate3d(0,${y.toFixed(2)}px,0)`;
  for(const e of travellers)if(force||e.style.transform!==tf)e.style.transform=tf;
  box.style.transform=`translate3d(0,${y.toFixed(2)}px,0)`;
  strip.classList.toggle('is-on',p>.98);
 }
 function setVisible(on){if(on===visible)return;visible=on;box.classList.toggle('is-shown',on);room.setVisible(on);}
 function frame(t){
  raf=0;const dt=lastT?Math.min(.05,(t-lastT)/1000):1/60;lastT=t;
  // going up: the doors close first; the page starts to travel once they are past a third shut
  const free=target===1||room.doorsOpen()<=.36;
  if(free&&(!seg||seg.to!==target)&&(p!==target||Math.abs(v)>1e-3))startSeg(target);
  stepSeg(dt);apply();
  arrived=target===1&&p>.82;
  room.setArrival(arrived,target===1&&p>=1&&!seg);
  room.frame(t,dt);
  // the crank follows the travel with a little lag and a settling overshoot (weight)
  const want=p*360,acc=(want-crankA)*170-crankV*15;crankV+=acc*dt;crankA+=crankV*dt;
  if(Math.abs(want-crankA)<.05&&Math.abs(crankV)<.05)crankA=want,crankV=0;
  if(crankArm){const tf=`rotate(${(rest()+crankA).toFixed(1)}deg)`;if(tf!==lastCrank){crankArm.style.transform=tf;lastCrank=tf;}}
  const notch=Math.floor((crankA+1)/45);if(notch!==lastTick){audio?.tick(0,{accent:notch===0||notch===8});lastTick=notch;}
  const moving=!!seg||Math.abs(crankV)>.05||Math.abs(want-crankA)>.05||room.busyFrame();
  if(p<=0&&!seg&&!room.doorsOpen()&&!moving){setVisible(false);lastT=0;onState?.({target,p,down:false});return;}
  setVisible(true);
  onState?.({target,p,down:target===1});
  raf=requestAnimationFrame(frame);
 }
 const rest=()=>restDeg??(restDeg=parseFloat(getComputedStyle(crankEl).getPropertyValue('--k2-crank-rest'))||0);   // read once (no style read per frame)
 function wake(){if(!raf){lastT=0;raf=requestAnimationFrame(frame);}}
  function go(to,{source=''}={}){
  to=to?1:0;if(!L)layout();
  if(to===1){host.closeDrawer?.();room.load('high');}
  target=to;strip.setAttribute('aria-hidden',to?'false':'true');
  crankEl?.setAttribute('aria-label',to?'Back up to the town':'Look inside the box');crankEl?.setAttribute('title',to?'Back up to the town':'Look inside the box');
  if(!motion()){   // reduced motion: a cut, the doors already open (or shut), lamps at their level, one tick
   seg=null;p=to;v=0;room.cut(to===1);crankA=crankV=0;lastTick=Math.floor((to*360+1)/45);apply(true);audio?.tick(0,{accent:true});
   if(crankArm)crankArm.style.transform=`rotate(${rest()+to*360}deg)`;crankA=to*360;
  }
  setVisible(true);wake();onState?.({target,p,down:to===1});
  return true;
 }
 addEventListener('resize',()=>{if(L){layout();wake();}});
 strip.addEventListener('click',()=>go(0,{source:'strip'}));
 cssReady.then(()=>{layout();});
 return{
  go,
  toggle(){return go(target?0:1);},
  restTown(){if(!(target===1&&p>=1&&!seg&&visible))return false;restN=(restN+1)%2;return restN===1;},
  get target(){return target;},
  get p(){return p;},
  prefetch(){room.load('low');},
  room,
  layout:()=>L,
  debug:()=>({p,v,target,seg:!!seg,visible,arrived,crankA,L,room:room.debug()})
 };
}
