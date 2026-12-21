// PL3: the easter egg opens inside the music box. The stage rises 5 units over about 1.6 s (eased),
// the jacks extend (plate-mode places them at half the lift), the workshop under the town comes into view
// (its own light, the plates' `pit` group, follows the lift: plate-sky.mjs), and the camera eases down a little so the
// gap sits in the lower middle of the page. go(1) opens, go(0) lowers. box.pitActors is the hook for flip-book crew.
// Only an explicit visitor gesture can move the stage. The edge catches
// a little light under the cursor without lifting the town or starting a timer.
export function createPlateEgg({plates,camera,controls,isBusy=()=>false}){
 const LIFT=5,MS=1600,CAM_DOWN=1.55;
 let from=0,to=0,t0=0,value=0,camOff=0,raf=0;
 const ease=x=>x*x*(3-2*x);
 function tick(){
  const u=Math.min(1,(performance.now()-t0)/MS),e=ease(u);value=from+(to-from)*e;
  plates.setLift(Math.max(0,value)*LIFT);
  // the camera follows by a fraction of the lift (moves the view down: the gap sits lower middle)
  const want=-CAM_DOWN*Math.max(0,Math.min(1.1,value)),d=want-camOff;camOff=want;
  if(d){camera.position.y+=d;controls.target.y+=d;}
  if(u<1)raf=requestAnimationFrame(tick);else raf=0;
 }
 function go(open){const target=open?1:0;if(target===to)return true;hint?.hide();from=value;to=target;t0=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);return true;}
 const hint=globalThis.document?createHint():null;
 // settled: the stage has finished rising and the view is still: the crew's "caught" waits for it
 return {go,open:()=>to===1,value:()=>value,settled:()=>to===1&&!raf&&value>=.999,pitActors:[],
  debugEdge:()=>hint?.edge()};

 // ---- the hint
 function createHint(){
  const root=document.documentElement;
  const NS='http://www.w3.org/2000/svg';
  const gap=document.createElement('div');gap.className='pe-gap';gap.setAttribute('aria-hidden','true');
  const layer=kind=>{const d=document.createElement('div');d.className='pe-gap__layer pe-gap__layer--'+kind;const svg=document.createElementNS(NS,'svg');d.append(svg);gap.append(d);return {d,svg};};
  const near=layer('near');document.body.append(gap);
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
   {const {svg}=near;svg.setAttribute('width',gw);svg.setAttribute('height',gh);svg.setAttribute('viewBox',`0 0 ${gw} ${gh}`);
    svg.replaceChildren(...STROKES.map(([sw,col,op,cls])=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',col);p.setAttribute('stroke-width',sw);p.setAttribute('stroke-opacity',op);p.setAttribute('stroke-linecap','round');if(cls)p.setAttribute('class',cls);return p;}));}
   return E;
  }
  addEventListener('resize',()=>{eKey='';setNear(false);});
  // closed, at the town's own framing, the film over and nobody zoomed in
  const atRest=()=>to===0&&!raf&&value<.001&&!root.classList.contains('pc-band-off')&&!root.classList.contains('k2-film-on')&&(camera.zoom??1)<=1.03&&!document.hidden;
  // ---- the edge glow
  let nearOn=false,lastMove=0;
  function setNear(on){if(on===nearOn)return;nearOn=on;gap.classList.toggle('is-near',on);}
  addEventListener('pointermove',e=>{
   const now=performance.now();if(now-lastMove<50)return;lastMove=now;
   if(e.pointerType==='touch'||e.buttons||isBusy()||!atRest()||!e.target?.closest?.('#world')){setNear(false);return;}
   const g=measure();if(!g){setNear(false);return;}
   // on the front of the outline (not its far sides), from a little above the edge to the console's top
   const ye=edgeY(g,e.clientX);
   setNear(Math.abs(e.clientX-g.cx)<g.a*.9&&e.clientY>ye-34&&e.clientY<Math.min(g.top,ye+16));
  },{passive:true});
  document.addEventListener('pointerleave',()=>setNear(false));
  const hide=()=>setNear(false);
  addEventListener('pointerdown',hide,{passive:true,capture:true});
  addEventListener('wheel',hide,{passive:true,capture:true});
  document.addEventListener('keydown',hide,true);
  return {hide,edge:()=>{const g=measure();return g&&{x:Math.round(g.cx),y:Math.round(g.bottom-8),top:Math.round(g.top)};}};
 }
}
