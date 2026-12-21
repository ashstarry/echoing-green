// UI6b: the room inside the music box, built from the modeller's layered renders (public/ui2/box/{1x,2x}/, synced
// from outputs/koyoi-2.0-model/box-v1/layers by scripts/sync-box-layers.mjs). Every rectangle, frame count, frame time,
// walk speed, hinge and comb tooth x comes from manifest.json at runtime; nothing here hard-codes a layer's place.
//
// Cheap by construction:
// - one <canvas> per layer, drawn once (static layers) or only when its frame changes (loops), all positioned in the
//   render's own 2x pixel space inside one scaled stage; the bitmaps are decoded once at the size the page needs
//   (createImageBitmap resize), the soft light layers at half that;
// - lamp/fire light = the "add" layers composited with mix-blend-mode:plus-lighter; flicker and breathing are WAAPI
//   opacity animations (compositor); the room's dip/ember is one dark overlay + the glows' opacity;
// - a tiny scheduler (frame(), called by box-way's rAF loop) only while the room is on screen; WAAPI loops are paused
//   when it is not.
//
// The manifest's anchor y values are not usable as screen positions in the box-v1 delivery (they come out as world
// depth: e.g. tape_contact.y = -34 above slot_mouth.y = 446, floor_path.y = 593 inside the gallery). Their x values
// are right. So: every anchor x is read from the manifest; a y is used only if it passes a screen-sanity check,
// otherwise it is derived from the layers themselves (the tape's path from 15-tape's own pixels, the comb band from the
// cylinder's rectangle). See anchorsFrom().
const BASE=new URL('../../ui2/box/',import.meta.url).href;
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const NS='http://www.w3.org/2000/svg';

export function anchorsFrom(m){
 const A=m.anchors_2x,lay=id=>m.layers.find(l=>l.id===id);
 const cyl=lay('10-cylinder').rect_2x,dl=lay('60-door-left'),dr=lay('60-door-right');
 const sane=A.tape_contact[1]>A.slot_mouth[1]&&A.floor_path[0][1]>cyl[1]+cyl[3]&&A.comb_tooth_tips[0][1]>cyl[1]+cyl[3]*.5;
 const tipsY=A.comb_tooth_tips.map(p=>p[1]);
 const combY0=sane?Math.min(...tipsY):cyl[1]+cyl[3]*.735,combY1=sane?Math.max(...tipsY)+150:cyl[1]+cyl[3]+26;
 const fs=A.granny_fork_tips?.strike;
 return{
  sane,
  combX:A.comb_tooth_tips.map(p=>p[0]),combY0,combY1,
  fork:[fs?(fs[0][0]+fs[1][0])/2:cyl[0]+100,sane&&fs?(fs[0][1]+fs[1][1])/2:combY0+8],
  floorX:A.floor_path.map(p=>p[0]),
  hingeL:(A.door_hinge_left||dl.hinge_axis_2x)[0][0],hingeR:(A.door_hinge_right||dr.hinge_axis_2x)[0][0],
  doorTop:Math.min(dl.rect_2x[1],dr.rect_2x[1]),doorBottom:Math.max(dl.rect_2x[1]+dl.rect_2x[3],dr.rect_2x[1]+dr.rect_2x[3])
 };
}

export function createRoom({stage,audio,motion,host}){
 let M=null,A=null,set='2x',sd=1,loading=null,shellReady=false,ready=false,visible=false,bytes=0,files=0;
 const lay=id=>M.layers.find(l=>l.id===id);
 const C={};        // id -> {el, canvas(es), frames}
 const anims=[];    // WAAPI loops paused while the room is hidden
 const doorsStage=document.createElement('div');doorsStage.className='k2-box__doorstage';stage.after(doorsStage);
 let L=null;

 // ---------- loading ----------
 function plan(){   // set and decode scale from the page as it is now (the same arithmetic as box-way layout())
  const H=innerHeight,hb=host.ledge.offsetHeight,D=Math.max(160,H-Math.round(Math.max(64,Math.min(160,H*.105)))-hb);
  let k=D/1500;if(2880*k*.8>innerWidth)k=innerWidth/(2880*.8);
  const dev=k*(devicePixelRatio||1);set=dev>.5*1.05?'2x':'1x';sd=Math.min(set==='2x'?1:.5,dev*1.02);
 }
 // Low priority (crank hover, 8 s idle): one file at a time, each in an idle moment of the town's frames, so the idle
 // town never drops a frame for it; once the visitor starts down (high), whatever is left is fetched all at once.
 let urgent=false;
 const idle=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(()=>r(),{timeout:1200}):setTimeout(r,60));
 function load(priority='low'){
  if(priority==='high')urgent=true;
  if(loading)return loading;
  plan();
  loading=(async()=>{
   if(!urgent)await idle();
   M=await fetch(BASE+'manifest.json',{priority:urgent?'high':'low'}).then(r=>r.json());A=anchorsFrom(M);
   if(!urgent)await idle();
   build();
   const want=[];for(const l of M.layers)l.files.forEach((f,i)=>want.push({l,f,i}));
   const shellIds=new Set(['50-front','60-door-left','60-door-right','61-door-edge']);
   const go=async({l,f,i})=>{
    const glow=l.blend==='add',s=sd*(glow?.5:1),r=l.rect_2x,w=Math.max(1,Math.round(r[2]*s)),h=Math.max(1,Math.round(r[3]*s));
    const res=await fetch(BASE+set+'/'+f+'.webp',{priority:urgent?'high':'low'});const blob=await res.blob();bytes+=blob.size;files++;
    const bmp=await createImageBitmap(blob,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'});
    if(!urgent)await idle();
    put(l.id,i,bmp);
   };
   const run=async list=>{for(let j=0;j<list.length;j++){if(urgent){await Promise.all(list.slice(j).map(go));return;}await idle();await go(list[j]);}};
   await run(want.filter(x=>shellIds.has(x.l.id)));
   shellReady=true;doorsStage.classList.add('is-ready');stage.classList.add('is-shell');host.shellReady?.();
   await run(want.filter(x=>!shellIds.has(x.l.id)));
   if(!urgent)await idle();
   prepareTape();
   ready=true;stage.classList.add('is-ready');pose='';setPose('tune',0);poseUntil=performance.now()+rnd(5000,8000);
  })().catch(e=>{console.warn('box room failed to load',e);loading=null;});
  return loading;
 }

 // ---------- DOM ----------
 function canvasFor(rect,glow){const c=document.createElement('canvas'),s=sd*(glow?.5:1);c.width=Math.max(1,Math.round(rect[2]*s));c.height=Math.max(1,Math.round(rect[3]*s));return c;}
 function place(el,r){el.style.cssText+=`;left:${r[0]}px;top:${r[1]}px;width:${r[2]}px;height:${r[3]}px`;return el;}
 function div(cls,parent=stage){const d=document.createElement('div');d.className=cls;parent.append(d);return d;}
 let dip,swell,combEls=[],glint,tapeCv,tapeG,doorL,doorR,grannyBox,poseCv=[],grannyHead,poseZ=1;
 function build(){
  stage.textContent='';doorsStage.textContent='';
  const order=M.draw_order;
  for(const id of order){
   const l=lay(id);if(!l)continue;const r=l.rect_2x;
   if(id.startsWith('60-door'))continue;
   if(l.blend==='add'){   // wrapper carries the level (plus-lighter), the canvas the flicker/breath
    const w=place(div('k2-room__glow k2-room__glow--'+id.slice(3)),r),c=canvasFor(r,true);w.append(c);C[id]={el:w,canvas:c};
    if(id==='32-lampglow-main'){const sw=place(div('k2-room__glow k2-room__glow--swell'),r),sc=canvasFor(r,true);sw.append(sc);C.swell={el:sw,canvas:sc};swell=sw;}
    continue;
   }
   if(id==='15-tape'){const c=canvasFor(r);c.className='k2-room__layer k2-room__tape';place(c,r);stage.append(c);C[id]={el:c,canvas:c,frames:[]};tapeCv=c;continue;}
   if(id==='20-granny'){
    // two canvases (the new pose fades in over the old one, then they swap; never two half-transparent figures);
    // a head piece over them for the gentle "no" (box: breath; inner: sway)
    grannyBox=place(div('k2-room__granny'),r);const inner=div('k2-room__granny-in',grannyBox);
    // one canvas per pose, drawn once; only the showing one is opaque (a new pose fades in on top, the old one then
    // drops out), so an interrupted fade can never leave two of her
    poseCv=l.files.map(()=>{const c=canvasFor(r);c.style.opacity='0';inner.append(c);return c;});
    grannyHead=canvasFor(r);grannyHead.className='k2-room__granny-head';inner.append(grannyHead);
    C[id]={el:grannyBox,canvas:poseCv[0],frames:[]};
    // comb lights sit over the cylinder and under her hand
    continue;
   }
   if(id==='50-front'){
    dip=div('k2-room__dip');   // the room's ember/dip: one dark layer over the interior, under the front
    const c=canvasFor(r);c.className='k2-room__layer';place(c,r);stage.append(c);C[id]={el:c,canvas:c,frames:[]};continue;
   }
   const c=canvasFor(r);c.className='k2-room__layer';place(c,r);stage.append(c);C[id]={el:c,canvas:c,frames:[]};
   if(id==='10-cylinder'){   // the comb's teeth light up over the cylinder layer (the comb itself is in 00-room)
    const comb=div('k2-room__comb');
    combEls=A.combX.map(x=>{const e=div('k2-room__tooth',comb);e.style.cssText=`left:${(x-36).toFixed(1)}px;top:${A.combY0-40}px;width:72px;height:${A.combY1-A.combY0+50}px`;return e;});
   }
   if(id==='40-sprite-sleep'){const c2=canvasFor(r);c2.className='k2-room__layer';place(c2,r);stage.append(c2);C[id].canvas2=c2;c2.style.opacity='0';}
  }
  glint=div('k2-room__glint');glint.style.cssText=`left:${A.fork[0]-70}px;top:${A.fork[1]-70}px;width:140px;height:140px`;
  grannyBox.after(glint);
  // the doors, in their own scaled layer above the outside tint (box-way)
  // each leaf has its own perspective, seen from its hinge line at the top of the doorway: the camera has tilted down the
  // box's front, so the viewer is above the room; a leaf swung out past square then reads as a narrow panel whose near
  // edge drops a little lower, and it never climbs over the console
  const mkDoor=(id,side)=>{
   const l=lay(id),r=l.rect_2x,hinge=side<0?A.hingeL:A.hingeR,edge=lay('61-door-edge').rect_2x;
   const persp=div('k2-box__doors',doorsStage);persp.style.perspectiveOrigin=`${hinge.toFixed(1)}px ${A.doorTop}px`;
   const pivot=place(div('k2-door k2-door--'+(side<0?'l':'r'),persp),r);pivot.style.transformOrigin=`${(hinge-r[0]).toFixed(1)}px 50%`;
   const face=canvasFor(r),back=canvasFor(r);face.className='k2-door__face';back.className='k2-door__back';
   const ed=canvasFor([0,0,edge[2],edge[3]]);ed.className='k2-door__edge';
   // the thickness at the free edge (seen as the door turns past square); its depth goes back into the box
   const free=side<0?r[2]:0;ed.style.cssText=`left:${free-(side<0?0:edge[2])}px;top:0;width:${edge[2]}px;height:${r[3]}px;transform-origin:${side<0?'0':'100%'} 50%;transform:rotateY(${side<0?90:-90}deg)`;
   // the leaf's inner side, seen once it is past square: in the shade toward the hinge, catching the room's warm light
   // toward its free edge (an ordinary gradient, no blending inside the 3D context)
   const shade=div('k2-door__shade',pivot);shade.style.background=`linear-gradient(${side<0?90:270}deg,#1a0a04b0 0,#1a0a0466 ${Math.round((hinge-r[0])/r[2]*100+(side<0?18:-18))}%,#1a0a0414 100%)`;
   pivot.prepend(back);pivot.append(face,ed);C[id]={el:pivot,canvas:face,back,edge:ed,frames:[]};
   return {el:pivot,persp,side,q:0,v:0,goal:0,prev:0,at:0,hinge,r,Wd:side<0?r[0]+r[2]-hinge:hinge-r[0]};
  };
  doorL=mkDoor('60-door-left',-1);doorR=mkDoor('60-door-right',1);
  C['61-door-edge']={el:null,canvas:null,frames:[]};
  if(L)layout(L);
 }
 function put(id,i,bmp){
  const c=C[id];if(!c)return;
  if(id==='60-door-left'||id==='60-door-right'){for(const cv of [c.canvas,c.back]){const g=cv.getContext('2d');g.drawImage(bmp,0,0,cv.width,cv.height);}bmp.close();return;}
  if(id==='61-door-edge'){for(const d of [doorL,doorR]){const cv=C[d===doorL?'60-door-left':'60-door-right'].edge;cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);}bmp.close();return;}
  const l=lay(id);
  if(id==='20-granny'){c.frames[i]=bmp;const cv=poseCv[i],g=cv.getContext('2d');g.drawImage(bmp,0,0,cv.width,cv.height);return;}
  if(l.frames>1){c.frames[i]=bmp;if(i===0)draw(c,0);if(id==='40-sprite-sleep'&&i===1){const g=c.canvas2.getContext('2d');g.drawImage(bmp,0,0);}return;}
  if(id==='15-tape'){c.frames[0]=bmp;return;}
  const g=c.canvas.getContext('2d');g.drawImage(bmp,0,0,c.canvas.width,c.canvas.height);bmp.close();
  if(id==='32-lampglow-main'&&C.swell){C.swell.canvas.getContext('2d').drawImage(c.canvas,0,0);}
  if(id==='50-front')host.frontReady?.();
 }
 function draw(c,i){if(c.cur===i||!c.frames[i])return;const g=c.canvas.getContext('2d');g.clearRect(0,0,c.canvas.width,c.canvas.height);g.drawImage(c.frames[i],0,0);c.cur=i;}

 // ---------- layout (from box-way) ----------
 function layout(l){
  L=l;doorsStage.style.transform=stage.style.transform;
  if(!M)return;
  // the doors' open angle: past square; solved per page size so the leaf (a narrow panel in its own perspective, see
  // mkDoor) sits in the wall beside the doorway, inside the page where there is room: 96..140 degrees
  for(const d of [doorL,doorR]){
   const P=d.Wd*4.2,avail=(d.side<0?l.left+d.hinge*l.k:l.W-(l.left+d.hinge*l.k))/l.k-14/l.k;
   const want=Math.max(.17*d.Wd,Math.min(.33*d.Wd,avail));
   let best=110,err=1e9;
   for(let a=96;a<=140;a+=.5){const r=a*Math.PI/180,w=Math.abs(d.Wd*Math.cos(r))*P/(P-d.Wd*Math.sin(r)),e=Math.abs(w-want);if(e<err){err=e;best=a;}}
   d.open=best;d.persp.style.perspective=P.toFixed(0)+'px';
  }
  setDoors();
 }

 // ---------- lamps, dip, doors ----------
 let lamp=.08,lampGoal=.08,dipV=0,dipGoal=0,swellV=0,arrivedAt=0,arrived=false;
 function setDoors(){
  for(const d of [doorL,doorR]){if(!d)continue;const a=d.q*(d.open||110);d.el.style.transform=`rotateY(${(d.side<0?-a:a).toFixed(2)}deg)`;}
 }
 function setArrival(isArrived,settled){
  const now=performance.now();
  if(isArrived&&!arrived){arrived=true;arrivedAt=now;}
  if(!isArrived&&arrived){arrived=false;arrivedAt=now;}
  const open=arrived&&ready;
  // opening: the left a beat before the right; closing: the right a beat before the left
  if(doorL&&doorR){
   const aim=(d,g,at)=>{if(d.goal===g)return;d.prev=d.q>.5?1:d.q>0&&d.goal===1?1:0;d.goal=g;d.at=at;};
   if(open){aim(doorL,1,now+40);aim(doorR,1,now+200);}
   else{aim(doorR,0,now+(lamp>.4?120:0));aim(doorL,0,now+(lamp>.4?250:110));}
  }
  lampGoal=open?1:.08;void settled;
 }
 function doorsOpen(){return Math.max(doorL?.q||0,doorR?.q||0);}
 function stepDoors(dt,now){
  for(const d of [doorL,doorR]){if(!d)continue;
   const goal=now>=d.at?d.goal:d.prev;
   if(!motion()){d.q=goal;d.v=0;continue;}   // reduced motion: the leaves are simply open (or shut)
   // a heavy leaf: a slow start, a little past square and back when it opens; firm when it shuts, with a small knock
   const opening=goal>d.q,w=opening?4.6:6.2,z=opening?.62:.9;
   d.v+=((goal-d.q)*w*w-2*z*w*d.v)*dt;d.q+=d.v*dt;
   if(d.q<0){d.q=0;if(d.v<-.35){d.v=-d.v*.22;if(visible&&d===doorL)audio?.tick(0,{accent:true});}else d.v=0;}
   if(Math.abs(goal-d.q)<.0005&&Math.abs(d.v)<.001){d.q=goal;d.v=0;}
  }
  setDoors();
 }
 function cut(down){
  arrived=down;if(doorL){doorL.goal=doorR.goal=down&&ready?1:0;doorL.q=doorR.q=doorL.goal;doorL.v=doorR.v=0;doorL.at=doorR.at=0;setDoors();}
  lamp=lampGoal=down&&ready?1:.08;applyLight();
 }
 function applyLight(){
  if(!M)return;
  const d=dipV,lm=lamp;
  const set=(el,v)=>{if(!el)return;const s=v.toFixed(3);if(el.style.opacity!==s)el.style.opacity=s;};
  set(C['32-lampglow-main']?.el,lm*(1-.4*d));set(C['33-lampglow-side']?.el,lm*(1-.35*d));
  set(C['31-fireglow']?.el,(.55+.45*Math.min(1,lm*1.6))*(1-.3*d));
  set(swell,swellV);
  set(dip,Math.min(.92,(1-lm)*.62+d*.18));
 }

 // ---------- the tape: one continuous strip from the ceiling slot onto the cylinder ----------
 // Prepared once from 15-tape's own pixels: the paper's edges row by row, its colour (the baked holes filled in), the
 // row where it starts to curl onto the cylinder, and the baked holes as positions on the strip. The page then draws the
 // paper and cuts the holes at their places on a strip that feeds down: s = 0 at the slot's mouth, 1 at the curl.
 let T=null,F=0,Fdrawn=-1;
 const segs=[];   // sentences on the strip: {a,b,stars:[{sig,t,rot,k}]} (sig = position on the strip)
 function prepareTape(){
  const c=C['15-tape'];const bmp=c?.frames[0];if(!bmp)return;
  const w=bmp.width,h=bmp.height,cv=new OffscreenCanvas(w,h),g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(bmp,0,0);
  const img=g.getImageData(0,0,w,h),d=img.data;
  const rows=[];for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>140){if(a<0)a=x;b=x;}rows.push(a<0?null:[a,b]);}
  const y0=rows.findIndex(r=>r);let yEnd=h-1;while(yEnd>0&&!rows[yEnd])yEnd--;
  const widths=rows.map(r=>r?r[1]-r[0]:0),top=widths.slice(y0,y0+Math.round((yEnd-y0)*.4)).filter(Boolean).sort((p,q)=>p-q),wm=top[top.length>>1]||1;
  let yc=Math.round(y0+(yEnd-y0)*.5);while(yc<yEnd&&widths[yc]<=wm*1.22)yc++;
  yc=Math.max(y0+10,yc-Math.round((yEnd-y0)*.03));
  // paper colour per row (the brighter half of the opaque pixels: holes are transparent, edges dark)
  const col=[];for(let y=y0;y<=yc;y++){const r=rows[y];if(!r){col[y]=col[y-1];continue;}const px=[];for(let x=r[0]+2;x<=r[1]-2;x++){const i=(y*w+x)*4;if(d[i+3]>230)px.push([d[i],d[i+1],d[i+2],d[i]+d[i+1]+d[i+2]]);}px.sort((p,q)=>q[3]-p[3]);const m=px[Math.floor(px.length*.3)]||col[y-1]||[220,190,160];col[y]=m;}
  // the baked holes: transparent islands inside the paper above the curl
  const inside=(x,y)=>{const r=rows[y];return r&&x>r[0]+1&&x<r[1]-1;};
  const seen=new Uint8Array(w*h),holes=[];
  for(let y=y0;y<=yc;y++)for(let x=0;x<w;x++){const i=y*w+x;if(seen[i]||!inside(x,y)||d[i*4+3]>140)continue;
   const st=[i];seen[i]=1;let n=0,sx=0,sy=0;while(st.length){const j=st.pop(),jx=j%w,jy=(j/w)|0;n++;sx+=jx;sy+=jy;for(const q of [j-1,j+1,j-w,j+w]){const qx=q%w,qy=(q/w)|0;if(q<0||q>=w*h||seen[q]||qy<y0||qy>yc||!inside(qx,qy)||d[q*4+3]>140)continue;seen[q]=1;st.push(q);}}
   if(n>=3){const cx=sx/n,cy=sy/n,r=rows[Math.round(cy)];holes.push({s:(cy-y0)/(yc-y0),t:(cx-r[0])/(r[1]-r[0])-.5,r:Math.sqrt(n/Math.PI)/(r[1]-r[0])});}
  }
  // clean paper: the baked holes and their soft rims filled with the row's own colour, above the curl only
  for(let y=y0;y<=yc;y++){const r=rows[y];if(!r)continue;const cc=col[y];for(let x=r[0]+1;x<r[1];x++){const i=(y*w+x)*4;if(d[i+3]<250){const a=d[i+3]/255;d[i]=d[i]*a+cc[0]*(1-a);d[i+1]=d[i+1]*a+cc[1]*(1-a);d[i+2]=d[i+2]*a+cc[2]*(1-a);d[i+3]=255;}}}
  g.putImageData(img,0,0);
  T={w,h,y0,yc,rows,paper:cv,holes,period:1.32};
  Fdrawn=-1;drawTape();
 }
 const tapePos=(s,t)=>{const y=T.y0+s*(T.yc-T.y0),r=T.rows[Math.max(T.y0,Math.min(T.yc,Math.round(y)))]||[0,T.w];return [r[0]+(t+.5)*(r[1]-r[0]),y,r[1]-r[0]];};
 function star(g,x,y,R,rot){g.beginPath();for(let i=0;i<10;i++){const a=rot+i*Math.PI/5,rr=i%2?R*.45:R;g.lineTo(x+Math.sin(a)*rr,y-Math.cos(a)*rr);}g.closePath();}
 function drawTape(){
  if(!T||!tapeG&&!(tapeG=tapeCv.getContext('2d')))return;
  if(Math.abs(F-Fdrawn)<.002)return;Fdrawn=F;
  const g=tapeG;g.globalCompositeOperation='source-over';g.clearRect(0,0,T.w,T.h);g.drawImage(T.paper,0,0);
  g.globalCompositeOperation='destination-out';
  const fade=s=>s<0||s>1.02?0:s>.9?1-(s-.9)/.12*.6:1;
  // the tune's holes (the render's own pattern, repeating along the strip), except where a sentence is
  for(const h of T.holes){for(let n=Math.floor((F-h.s-1.1)/T.period);;n++){const sig=-h.s+n*T.period,s=F-sig;if(s<-.05)break;if(s>1.05)continue;if(segs.some(q=>sig>=q.a&&sig<=q.b))continue;const f=fade(s);if(!f)continue;const [x,y,w]=tapePos(s,h.t);g.beginPath();g.ellipse(x,y,Math.max(.6,h.r*w*f),Math.max(.5,h.r*w*f*.8),0,0,7);g.fill();}}
  // the sentence's stars: one per word, spaced as the words were on the console's tape
  for(const q of segs)for(const st of q.stars){const s=F-st.sig;if(s<-.05||s>1.05)continue;const f=fade(s);if(!f)continue;const [x,y,w]=tapePos(s,st.t);star(g,x,y,w*.17*f*st.k,st.rot);g.fill();}
  g.globalCompositeOperation='source-over';
 }
 function addSentence(text,at){
  const words=(text||'').trim().split(/\s+/).filter(Boolean).slice(0,14);
  const n=Math.max(1,words.length);const stars=[];let sig=F+.08;
  for(let i=0;i<n;i++){const len=(words[i]||'·').length;sig+=i?.05+.012*Math.min(10,len):0;stars.push({sig,t:(i%2?.11:-.09)*(i%3?1:-.4),rot:rnd(-.4,.4),k:rnd(.9,1.08)});}
  const seg={a:F+.02,b:sig+.06,stars,at};segs.push(seg);while(segs.length>3)segs.shift();return seg;
 }

 // ---------- the granny ----------
 const POSES=['listen','look-up','strike','tune','nod'];
 let pose='tune',poseUntil=0,fading=null;
 function setPose(name,ms=300){
  const c=C['20-granny'];const i=POSES.indexOf(name);if(i<0||!c.frames[i]||name===pose)return;
  const from=poseCv[POSES.indexOf(pose)],to=poseCv[i];pose=name;if(!motion())ms=0;
  fading?.cancel();for(const cv of poseCv)if(cv!==from&&cv!==to)cv.style.opacity='0';
  to.style.zIndex=String(++poseZ);to.style.opacity='1';
  const done=()=>{if(from&&from!==to)from.style.opacity='0';fading=null;};
  if(!ms){done();return;}
  // a short dissolve reads as the figure moving (a long one would show two of her); a hair of a bob sells it
  fading=to.animate([{opacity:0},{opacity:1}],{duration:ms,easing:'cubic-bezier(.45,0,.35,1)'});fading.onfinish=done;fading.oncancel=done;
  grannyBox.lastChild?.animate?.([{transform:'none'},{transform:'scaleY(.988)',offset:.4},{transform:'none'}],{duration:Math.max(ms,320),easing:'ease-in-out',composite:'add'});
 }
 let shakeAnim=null;
 function shakeHead(){   // a gentle "no": the head piece of the neutral pose turns a little each way
  const c=C['20-granny'],i=POSES.indexOf('strike');if(!c.frames[i]||!motion())return;
  const g=grannyHead.getContext('2d');g.clearRect(0,0,grannyHead.width,grannyHead.height);g.drawImage(c.frames[i],0,0);
  grannyHead.style.zIndex=String(poseZ+5);shakeAnim?.cancel();shakeAnim=grannyHead.animate([{opacity:1,transform:'none'},{transform:'translateX(-5px) scaleX(.975)',offset:.18},{transform:'translateX(5px) scaleX(.975)',offset:.42},{transform:'translateX(-3.5px) scaleX(.985)',offset:.64},{transform:'translateX(2px)',offset:.82},{opacity:1,transform:'none'}],{duration:1400,easing:'ease-in-out'});
  shakeAnim.onfinish=()=>{grannyHead.style.opacity='0';shakeAnim=null;};grannyHead.style.opacity='1';
 }
 function idlePose(now){
  if(now<poseUntil)return;
  if(pose==='tune'){setPose('listen');poseUntil=now+rnd(4200,7200);}
  else if(pose==='listen'&&Math.random()<.4){setPose('nod',260);poseUntil=now+rnd(1500,2300);}
  else{setPose('tune');poseUntil=now+rnd(6500,10500);}
 }

 // ---------- loops (frame strips) with their own irregular rhythms ----------
 const mk=(id,o)=>({id,f:0,next:0,...o});
 let actors=[];
 function makeActors(){
  const fl=A.floorX,wl=lay('40-sprite-walk'),cl=lay('40-sprite-carry');
  actors=[
   mk('40-sprite-pin-a',{kind:'hammer',ms:lay('40-sprite-pin-a').frame_ms,burst:0,restUntil:0}),
   mk('40-sprite-pin-b',{kind:'hammer',ms:lay('40-sprite-pin-b').frame_ms*1.13,burst:0,restUntil:performance.now()+700}),
   mk('40-sprite-sweep',{kind:'hammer',ms:lay('40-sprite-sweep').frame_ms,burst:0,restUntil:performance.now()+1500,pause:[900,3200],cycles:[3,7]}),
   // the mallet walker keeps to the left (clear of the stove's tub), the roll carrier to the middle: they never cross
   // each other or the sweeper; each stops now and then at an end (frame 0) before turning back
   mk('40-sprite-walk',{kind:'walk',l:wl,foot:wl.foot_anchor_2x[0],x:wl.foot_anchor_2x[0],dir:1,lo:fl[1]+(fl[2]-fl[1])*.39,hi:fl[2]+(fl[3]-fl[2])*.54,wait:0}),
   mk('40-sprite-carry',{kind:'walk',l:cl,foot:cl.foot_anchor_2x[0],x:cl.foot_anchor_2x[0],dir:-1,lo:fl[3]-(fl[3]-fl[2])*.09,hi:fl[4]+(fl[5]-fl[4])*.29,wait:0})
  ];
 }
 let cylPos=0;
 function busyLevel(now){   // 0 idle .. 1 just struck; the town's show keeps the machine busy
  const w=host.wish?.();const l=host.lockState?.()||{};
  let b=l.inputBusy?.45:0;
  if(w?.strikeAt&&w.ok!==false){const s=(now-w.strikeAt)/1000;if(s>=0&&s<8)b=Math.max(b,s<3?1:1-(s-3)/5);}
  return b;
 }
 function stepLoops(now,dt){
  const still=!motion();
  const b=busyLevel(now);
  // the cylinder: always turning; spins up for a turn at the strike, then eases back
  const cyl=C['10-cylinder'];
  if(cyl&&!still){const w=host.wish?.(),s=w?.strikeAt&&w.ok!==false?(now-w.strikeAt)/1000:99;
   const ms=s>=0&&s<3.1?24+76*Math.max(0,1-s/.35)*(s<.35?1:0):s>=3.1&&s<6?24+(lay('10-cylinder').frame_ms-24)*((s-3.1)/2.9):lay('10-cylinder').frame_ms/(1+.5*b);
   cylPos+=dt*1000/ms;draw(cyl,Math.floor(cylPos)%cyl.frames.length);}
  // the fire never stops (not under reduced motion either): an irregular choice of its six frames
  const fire=C['30-fire'];if(fire&&now>=(fire.next||0)){let i;do i=Math.floor(Math.random()*fire.frames.length);while(i===fire.cur&&fire.frames.length>1);draw(fire,i);fire.next=now+lay('30-fire').frame_ms*rnd(.7,1.4);}
  if(still)return;
  for(const a of actors){const c=C[a.id];if(!c)continue;
   if(a.kind==='hammer'){
    const fast=b>.6&&a.id!=='40-sprite-sweep',ms=fast?a.ms*.5:a.ms*(1-.25*b);
    if(now<a.restUntil){if(c.cur!==0)draw(c,0);continue;}
    if(now>=a.next){a.f=(a.f+1)%c.frames.length;draw(c,a.f);a.next=now+ms*rnd(.88,1.15);
     if(a.f===0){a.burst--;if(a.burst<=0&&!fast){const [p0,p1]=a.pause||[500,2300];a.restUntil=now+rnd(p0,p1)*(1-.7*b);const [c0,c1]=a.cycles||[2,6];a.burst=Math.round(rnd(c0,c1));}}}
   }else{
    const sp=a.l.speed_px_per_s_2x*(1+.25*b),adv=a.l.advance_px_per_cycle_2x,n=c.frames.length;
    if(now<a.wait){if(c.cur!==0)draw(c,0);}
    else{a.x+=a.dir*sp*dt;a.dist=(a.dist||0)+sp*dt;draw(c,Math.floor(a.dist/adv*n)%n);
     if(a.x>a.hi||a.x<a.lo){a.x=Math.max(a.lo,Math.min(a.hi,a.x));a.dir*=-1;a.wait=now+rnd(900,3400);a.dist=0;}
     else if(Math.random()<dt*.05){a.wait=now+rnd(700,1800);a.dist=0;}}   // now and then a stop on the way
    const dx=a.x-a.foot,tf=a.dir<0?`translateX(${dx.toFixed(1)}px) scaleX(-1)`:`translateX(${dx.toFixed(1)}px)`;
    if(c.el.style.transform!==tf){c.el.style.transformOrigin=`${(a.foot-a.l.rect_2x[0]).toFixed(1)}px 50%`;c.el.style.transform=tf;}
   }
  }
 }
 function startLoops(){   // compositor loops: fire light flicker, lamp pool breathing, the sleeper's breath, her breath
  if(anims.length||!M)return;
  const fl=C['31-fireglow']?.canvas,ml=C['32-lampglow-main']?.canvas,sl=C['40-sprite-sleep']?.canvas2;
  const irregular=(n,lo,hi)=>{const k=[];let o=0;for(let i=0;i<n;i++){k.push({opacity:i===0||i===n-1?hi:rnd(lo,hi),offset:i===n-1?1:o});o=Math.min(.999,o+rnd(.4,1.6)/n);}k[k.length-1].offset=1;k.sort((p,q)=>p.offset-q.offset);return k;};
  if(fl)anims.push(fl.animate(irregular(17,.74,1),{duration:4700,iterations:Infinity,easing:'ease-in-out'}));
  if(!motion())return;
  if(ml)anims.push(ml.animate([{opacity:1},{opacity:.9,offset:.38},{opacity:.97,offset:.55},{opacity:.92,offset:.8},{opacity:1}],{duration:7300,iterations:Infinity,easing:'ease-in-out'}));
  if(sl)anims.push(sl.animate([{opacity:0},{opacity:1,offset:.34},{opacity:1,offset:.46},{opacity:0,offset:.78},{opacity:0,offset:.83},{opacity:1,offset:.9},{opacity:0}],{duration:6100,iterations:Infinity,easing:'ease-in-out'}));
  if(grannyBox)anims.push(grannyBox.firstChild.animate([{transform:'none'},{transform:'scaleY(1.0045)'},{transform:'none'}],{duration:4300,iterations:Infinity,easing:'ease-in-out'}));
 }

 // ---------- a wish, seen from below ----------
 // host.wish() = {id,text,source,at,answerAt,ok,fromBelow,strikeAt}; strikeAt is set here: the answer's arrival, but
 // never before the tape has come down and she has listened (MIN_STRIKE after the send).
 const MIN_STRIKE=1350;let wishSeen=null,struck=null,failed=null,leaveAt=0;
 function stepWish(now,dt){
  const w=host.wish?.();
  // the strip: the sentence feeds down from the ceiling slot as soon as it is sent
  if(w&&w.id!==wishSeen){wishSeen=w.id;struck=failed=null;
   if(visible&&motion()&&now-w.at<1200){w.F0=F;addSentence(w.text,w.at);dipGoal=1;}
   else{const s=addSentence(w.text,w.at);F=s.stars[0].sig+.62;w.F0=F;}   // sent from the top: in place already
  }
  if(w&&!w.strikeAt&&w.answerAt)w.strikeAt=Math.max(w.answerAt,w.at+(w.fromBelow?MIN_STRIKE:0));
  const t=w?(now-w.at)/1000:99;
  let rate=.012;   // the box is always playing: the tape creeps on
  if(w&&visible&&motion()){
   const seg=segs[segs.length-1],first=seg?.stars[0];
   if(w.ok===false&&w.strikeAt&&now>=w.strikeAt){   // failed: she shakes her head and the tape winds back up
    if(failed!==w.id){failed=w.id;shakeHead();dipGoal=0;}
    rate=F>w.F0-.0001?-.9:0;if(F+rate*dt<w.F0)rate=(w.F0-F)/Math.max(dt,1e-3);
    if(F<=w.F0+.001&&seg&&seg.at===w.at){segs.pop();Fdrawn=-1;}
   }else if(!w.strikeAt||now<w.strikeAt){
    if(t>.35&&first&&F-first.sig<.72)rate=.85;else if(t>.35)rate=.05;
   }else if(t-(w.strikeAt-w.at)/1000<.9)rate=.95;
  }
  F+=rate*dt*(motion()?1:0);
  // her part
  if(w&&visible){
   const sinceStrike=w.strikeAt?(now-w.strikeAt)/1000:-1;
   if(w.ok===false&&sinceStrike>=0){if(sinceStrike<1.5){if(pose!=='strike')setPose('strike',250);poseUntil=now+2000;}}
   else if(sinceStrike<0||!w.strikeAt){
    if(t<.25){}else if(t<1.05){if(pose!=='look-up')setPose('look-up',240);}
    else{const g=Math.floor((t-1.05)/3.6),glance=t>4&&((t-1.05)%3.6)>2.9&&g%2===1;const want=glance?'look-up':'listen';if(pose!==want)setPose(want,glance?240:320);}
    poseUntil=now+1500;
   }else if(sinceStrike<.6){
    if(struck!==w.id){struck=w.id;strike(w);}
   }else if(sinceStrike<2.4){if(pose!=='nod')setPose('nod',240);poseUntil=now+rnd(1800,2600);}
   if(w.fromBelow&&w.ok!==false&&w.strikeAt&&struck===w.id&&!leaveAt&&sinceStrike>=.7){leaveAt=now;host.leave?.();}
  }
  if(!w||t>12)leaveAt=0;
  // the held breath at send (lamps dip), the swell at the strike
  if(w&&(!w.strikeAt||now<w.strikeAt)&&t<30&&w.ok!==false)dipGoal=visible?1:0;else dipGoal=0;
 }
 function strike(w){
  setPose('strike',0);poseUntil=now()+600;   // a strike is a cut: a hit, not a dissolve
  if(!motion())return;
  grannyBox.lastChild?.animate([{transform:'translateY(4px)'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.3,1)',composite:'add'});
  swellV=.55;
  glint.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1)',offset:.18},{opacity:0,transform:'scale(1.25)'}],{duration:620,easing:'ease-out'});
  // the comb sounds: one tooth per word (the same note the word's first letter plucked on the console), in order
  const words=(w.text||'').trim().split(/\s+/).filter(Boolean).slice(0,12);const seq=words.length?words:['a','c','e'];
  const sound=host.soundAllowed?.()&&visible;
  seq.forEach((word,i)=>{
   const code=word.toLowerCase().charCodeAt(0)+i,deg=((code%7)+7)%7,tooth=Math.max(0,Math.min(combEls.length-1,Math.round(deg/6*(combEls.length-1)*.82+(i%3)*1.4)));
   const at=140+i*rnd(118,150);
   setTimeout(()=>{combEls[tooth]?.animate([{opacity:0},{opacity:1,offset:.08},{opacity:.5,offset:.35},{opacity:0}],{duration:880,easing:'ease-out'});if(sound)audio?.note(code,{accent:i===0});},at);
  });
 }
 const now=()=>performance.now();

 // ---------- the scheduler: called every frame while the room is on screen ----------
 let lastLight=0;
 function frame(t,dt){
  if(!M)return;
  stepDoors(dt,t);
  // lamps: up from the ember as the doors open, down before they shut
  const lg=(doorL?.goal===1&&t>=doorL.at)?1:lampGoal===1?lamp:.08;
  lamp+=(lg-lamp)*(1-Math.exp(-dt/(lg>lamp?.42:.22)));
  dipV+=(dipGoal-dipV)*(1-Math.exp(-dt/(dipGoal>dipV?.35:.3)));
  swellV*=Math.exp(-dt/.75);
  if(ready&&visible){if(!actors.length)makeActors();stepWish(t,dt);stepLoops(t,dt);idlePose(t);drawTape();}
  if(t-lastLight>0)applyLight();lastLight=t;
 }
 function setVisible(on){
  visible=on;
  if(on){startLoops();for(const a of anims)a.play();}else for(const a of anims)a.pause();
 }
 return{
  load,layout,frame,setVisible,setArrival,doorsOpen,cut,
  opening(){const a=A||{hingeL:176.8,hingeR:2703.2,doorTop:74,doorBottom:1468};return [a.hingeL,a.doorTop,a.hingeR,a.doorBottom,230];},
  frontBitmap:()=>C['50-front']?.canvas&&shellReady?C['50-front'].canvas:null,
  busyFrame:()=>!!(doorL&&(Math.abs(doorL.v)>.001||Math.abs(doorR.v)>.001||doorL.q!==doorL.goal||doorR.q!==doorR.goal))||Math.abs(lamp-lampGoal)>.01,
  get ready(){return ready;},
  debug:()=>({set,sd:+sd.toFixed(3),bytes,files,ready,shellReady,visible,pose,lamp:+lamp.toFixed(3),dip:+dipV.toFixed(3),F:+F.toFixed(3),doors:[doorL?.q,doorR?.q].map(v=>+(v||0).toFixed(3)),open:[doorL?.open,doorR?.open],segs:segs.length,sane:A?.sane,tape:T&&{y0:T.y0,yc:T.yc,holes:T.holes.length,h:T.h}})
 };
}
