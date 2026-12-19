// UI6a: draws the console's top edge as the music box's lip (geometry: rim.mjs) and keeps it on the 3D body.
// - update(): when the camera or the page size changed, reads window.__town.boxProfile(), cuts the board to the arc
//   (clip-path), places the corner feather (mask vars) and redraws the moulding bands in .k2-rim. Nothing is done on a
//   frame where the camera did not move, so the ledge stays static between interactions.
// - tone(): the colours of the drawn moulding and of the board's corners come from the town's own pixels: a few small
//   patches of the 3D lip and wall just outside each junction are read back from the WebGL canvas asynchronously (a
//   pixel-pack buffer and a fence: no stall), a few times a second, and the page only repaints when a colour really
//   changed. Until the first read (and if WebGL2 readback is unavailable) the measured idle-dusk colours are used.
import {rimShape,straightRim,bandPath,boardPath,underPath,yAt,LIP_BANDS,BAND_TOP,BAND_BOTTOM} from './rim.mjs';
const NS='http://www.w3.org/2000/svg';
// idle dusk at 1440x900, left corner (outputs/koyoi-2.0-qa/cp64/ui6a/m-skies/lip-measure.json)
const DEFAULT={round:[138,69,43],wall:[106,46,24],low:[100,44,24]};
const BOARD=[73,39,27];   // board.webp's mean colour in the top of the visible board (sRGB)
const hex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const mul=(a,k)=>a.map((v,i)=>v*(Array.isArray(k)?k[i]:k));
// The moulding's slices as multiples of the sampled roundover colour (measured on the 3D lip: the lit roundover, its
// top edge a touch lighter, the turn under it darker, the cove dark, the brass inlay dim and yellower, the fillet as
// the wall). The inlay keeps a little of its own brass so it reads as metal even in the darkest sky.
function bandColours(round,wall){
 const brass=[201,154,70];
 return {top:mul(round,.8),round,turn:mul(round,.84),groove:mul(round,.52),inlay:mix(mul(round,[1,.98,.62]),brass,.16),fillet:mix(wall,round,.25)};
}
export function createRimView({ledge,root=document.documentElement}){
 const svg=ledge.querySelector('.k2-rim'),defs=svg?.querySelector('defs'),bandsG=svg?.querySelector('.k2-rim__bands'),shadeG=svg?.querySelector('.k2-rim__shade');
 const horn=ledge.querySelector('.k2-horn'),rack=ledge.querySelector('.k2-rack');
 const ABOVE=170,BELOW=90;
 if(svg){ledge.style.setProperty('--k2-rim-above',ABOVE+'px');ledge.style.setProperty('--k2-rim-below',BELOW+'px');}
 const el=(name,attrs={},parent)=>{const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent?.appendChild(e);return e;};
 // gradients (one per tone, left colour -> right colour), the end fade, and the band paths
 const grads={},stops={};
 const tones=['top','round','turn','groove','inlay','fillet'];
 if(svg){for(const t of tones){const g=el('linearGradient',{id:'k2r-'+t,gradientUnits:'userSpaceOnUse',x1:0,x2:1,y1:0,y2:0},defs);grads[t]=g;stops[t]=[0,1,2,3,4,5].map(()=>el('stop',{offset:0},g));}}
 const fadeGrad=svg&&el('linearGradient',{id:'k2r-fade',gradientUnits:'userSpaceOnUse',x1:0,x2:1,y1:0,y2:0},defs);
 const fadeStops=svg?[0,1,2,3].map(()=>el('stop',{},fadeGrad)):[];
 const fadeMask=svg&&el('mask',{id:'k2r-mask',maskUnits:'userSpaceOnUse',x:-50,y:-50,width:99999,height:99999},defs);
 const fadeRect=svg&&el('rect',{x:-50,y:-50,width:99999,height:99999,fill:'url(#k2r-fade)'},fadeMask);
 if(bandsG)bandsG.setAttribute('mask','url(#k2r-mask)');
 const bandEls=svg?LIP_BANDS.map(b=>el('path',{fill:`url(#k2r-${b.tone})`},bandsG)):[];
 // the soft shadow under the lip onto the wall (the board), and a faint settling shade above it onto the planting
 const UNDER=[[4.2,6.5,.34],[6.5,9.5,.2],[9.5,14,.09]],OVER=[[-19,-16.5,.05],[-16.5,-14,.11]];
 const underEls=svg?UNDER.map(()=>el('path',{fill:'#0f0503'},bandsG)):[];
 const overEls=svg?OVER.map(()=>el('path',{fill:'#0f0503'},shadeG)):[];
 // straight tails of moulding past the box's silhouettes (only when the box is glided aside), fading in from it
 const tailGrad=svg&&el('linearGradient',{id:'k2r-tailfade',gradientUnits:'userSpaceOnUse',x1:0,x2:1,y1:0,y2:0},defs);
 const tailStops=svg?[0,1,2,3].map(()=>el('stop',{'stop-color':'#fff'},tailGrad)):[];
 const tailMask=svg&&el('mask',{id:'k2r-tailmask',maskUnits:'userSpaceOnUse',x:-50,y:-50,width:99999,height:99999},defs);
 svg&&el('rect',{x:-50,y:-50,width:99999,height:99999,fill:'url(#k2r-tailfade)'},tailMask);
 const tailG=svg&&el('g',{mask:'url(#k2r-tailmask)'},svg);
 const tailEls=svg?LIP_BANDS.map(b=>el('path',{fill:`url(#k2r-${b.tone})`},tailG)):[];
 const tailUnder=svg?UNDER.map(([,,o])=>el('path',{fill:'#0f0503','fill-opacity':o},tailG)):[];
 if(shadeG)shadeG.setAttribute('mask','url(#k2r-mask)');
 let shape=null,wasStraight=false,last='',lip=null,colours={l:{...DEFAULT},r:{...DEFAULT}},painted='',toned='';
 const opts={dip:20,blend:60,ext:46,feather:30,jr:46,jt:190};
 function geometryKey(T){const c=T.camera;c.updateMatrixWorld();const e=c.matrixWorld.elements,p=c.projectionMatrix.elements;return [innerWidth,innerHeight,ledge.offsetHeight,e[12],e[13],e[14],p[0],p[5],p[12],p[13]].map(v=>Math.round(v*1e4)).join(',');}
 // Colours of the drawn moulding: the 3D lip's own (sampled) outside the junctions, where the extension lies on the
 // town; between them the same colours pre-compensated for the room tint that covers the console (inverse of the
 // multiply by --k2-room and of the pale-sky desaturation), with a hard step exactly at each junction, where the room
 // layers' clip steps too, so the two meet without a line.
 function paintColours(){
  if(!shape||!svg)return;
  const L=bandColours(colours.l.round,colours.l.wall),R=bandColours(colours.r.round,colours.r.wall),tint=tintNow();
  const Lc={},Rc={};for(const t of tones){Lc[t]=uncompensate(L[t],tint);Rc[t]=uncompensate(R[t],tint);}
  const key=tones.map(t=>hex(L[t])+hex(R[t])+hex(Lc[t])+hex(Rc[t])).join('')+stopsAt;if(key===painted)return;painted=key;
  for(const t of tones){const cols=[L[t],L[t],Lc[t],Rc[t],R[t],R[t]];stops[t].forEach((st,i)=>{st.setAttribute('offset',stopOffsets[i]);st.setAttribute('stop-color',hex(cols[i]));});}
 }
 let stopOffsets=[0,0,0,1,1,1],stopsAt='';
 // While the opening pushes in, the console keeps the shape it will land with (taken at the default framing): no
 // per-frame work, and the moulding's extension along the 3D lip waits until the box is there to meet it.
 let frozen=false,extOn=true;
 function freeze(on){frozen=!!on;extOn=!frozen;update(true);}
 function update(force=false){
  const T=window.__town;if(!T?.boxProfile||!svg||(frozen&&!force))return false;
  const key=geometryKey(T);if(!force&&key===last)return false;last=key;
  const prof=T.boxProfile();if(!prof)return false;lip=prof.lip;
  const W=innerWidth,H=ledge.offsetHeight,top=innerHeight-H,scale=(window.koyoiUI?.frame?.()?.s||49.08)*T.camera.zoom;
  shape=rimShape(prof.lip,{top,width:W,scale,...opts});
  if(!shape.ok)shape=straightRim({top,width:W,scale});
  // arc <-> straight (zoomed far in or out): the moulding fades back in rather than jumping
  if(!!shape.straight!==wasStraight){wasStraight=!!shape.straight;svg.classList.add('is-swapping');void svg.getBoundingClientRect();requestAnimationFrame(()=>svg.classList.remove('is-swapping'));}
  const k=shape.k,oy=top-ABOVE;
  const s=ledge.style;
  s.setProperty('--k2-board-clip',`path("${boardPath(shape,{top,width:W,h:H})}")`);
  const F=shape.straight?0:Math.round(opts.feather*k);
  s.setProperty('--k2-under-clip',`path("${underPath(shape,{top,width:W,h:H,feather:F})}")`);
  if(shape.straight){s.setProperty('--k2-j1','-999px');s.setProperty('--k2-j2','99999px');s.setProperty('--k2-feather','0px');}
  else{s.setProperty('--k2-j1',shape.j[0].toFixed(1)+'px');s.setProperty('--k2-j2',shape.j[1].toFixed(1)+'px');s.setProperty('--k2-feather',F+'px');}
  // the box's silhouettes (the ends of its front lip): the corner fade lives between them and the junctions
  const sl=lip[0][0],sr=lip[lip.length-1][0];
  s.setProperty('--k2-sl',(shape.straight?-999:sl).toFixed(1)+'px');s.setProperty('--k2-sr',(shape.straight?99999:sr).toFixed(1)+'px');
  {const tails=[];if(!shape.straight){if(sl>4)tails.push([[-4,shape.jy],[sl+40,shape.jy]]);if(sr<W-4)tails.push([[sr-40,shape.jy],[W+4,shape.jy]]);}
   LIP_BANDS.forEach((b,i)=>tailEls[i].setAttribute('d',tails.map(t=>bandPath({line:t,k},b.a,b.b,0,oy)).join(' ')));
   UNDER.forEach(([a,b2],i)=>tailUnder[i].setAttribute('d',tails.map(t=>bandPath({line:t,k},a,b2,0,oy)).join(' ')));
   const x0=Math.min(-10,sl-30),x1=Math.max(W+10,sr+30);tailGrad.setAttribute('x1',x0.toFixed(1));tailGrad.setAttribute('x2',x1.toFixed(1));
   const o=x=>((x-x0)/(x1-x0)).toFixed(4);[[o(sl-6),1],[o(sl+24),0],[o(sr-24),0],[o(sr+6),1]].forEach(([off,a],i)=>{tailStops[i].setAttribute('offset',off);tailStops[i].setAttribute('stop-opacity',a);});}
  s.setProperty('--k2-jr',(opts.jr*k).toFixed(1)+'px');s.setProperty('--k2-jt',(opts.jt*k).toFixed(1)+'px');
  LIP_BANDS.forEach((b,i)=>bandEls[i].setAttribute('d',bandPath(shape,b.a,b.b,0,oy)));
  UNDER.forEach(([a,b,o],i)=>{underEls[i].setAttribute('d',bandPath(shape,a,b,0,oy));underEls[i].setAttribute('fill-opacity',o);});
  // the settling shade above the lip only along the arc (never on the 3D wall in the corners)
  const arcOnly=shape.straight?shape:{...shape,line:shape.line.slice(shape.arc[0],shape.arc[1]+1)};
  OVER.forEach(([a,b,o],i)=>{overEls[i].setAttribute('d',bandPath(arcOnly,a,b,0,oy));overEls[i].setAttribute('fill-opacity',o);});
  // the drawn moulding carries on along the 3D lip past each junction, fading into it
  const E=opts.ext*k,j1=shape.j[0],j2=shape.j[1];
  for(const t of tones){grads[t].setAttribute('x1',(j1-E).toFixed(1));grads[t].setAttribute('x2',(j2+E).toFixed(1));}
  fadeGrad.setAttribute('x1',(j1-E).toFixed(1));fadeGrad.setAttribute('x2',(j2+E).toFixed(1));
  const span=j2-j1+2*E,at=x=>Math.max(0,Math.min(1,(x-(j1-E))/span)).toFixed(4);
  stopOffsets=shape.straight?[0,0,0,1,1,1]:[0,at(j1),at(j1),at(j2),at(j2),1];stopsAt=stopOffsets.join();
  (extOn?[[at(j1-E),0],[at(j1-E*.25),1],[at(j2+E*.25),1],[at(j2+E),0]]:[[at(j1-2),0],[at(j1),1],[at(j2),1],[at(j2+2),0]]).forEach(([o,a],i)=>{fadeStops[i].setAttribute('offset',o);fadeStops[i].setAttribute('stop-color',shape.straight?'#fff':'#fff');fadeStops[i].setAttribute('stop-opacity',shape.straight?1:a);});
  // objects that rise above the box top take their own room tint down to the moulding's top at their place
  const under=x=>{const y=yAt(shape.line,x);return y==null?0:Math.max(0,y+BAND_TOP*k-top);};
  for(const [o,v] of [[horn,'--k2-arc-horn'],[rack,'--k2-arc-rack']]){if(!o)continue;const r=o.getBoundingClientRect();s.setProperty(v,under(r.left+r.width/2).toFixed(1)+'px');}
  paintColours();
  return true;
 }
 // ---------- tone: the board's corners take the colour of the 3D wall above them ----------
 // P: the colour the board must have before the room tint (multiply by --k2-room) and the pale-sky desaturation (a
 // saturation blend with grey at --k2-desat) so that it ends as the wall's colour T; then the multiply/screen pair
 // that takes the board's own mean colour to P (multiply where P is darker, screen where it is lighter).
 const roomEl=ledge.querySelector('.k2-ledge__room'),airEl=ledge.querySelector('.k2-ledge__air');
 const parseRGB=c=>{const m=/rgba?\(([^)]+)\)/.exec(c||'');return m?m[1].split(',').slice(0,3).map(Number):[255,255,255];};
 function tintNow(){return {room:roomEl?parseRGB(getComputedStyle(roomEl).backgroundColor):[255,255,255],d:airEl?Math.min(.95,+getComputedStyle(airEl).opacity||0):0};}
 // the colour that ends as T once the room multiply and the desaturation have been applied
 function uncompensate(T,{room,d}){const lum=.3*T[0]+.59*T[1]+.11*T[2],pre=T.map(v=>(v-d*lum)/(1-d));return pre.map((v,i)=>Math.max(0,Math.min(255,v*255/Math.max(1,room[i]))));}
 function boardTone(T){
  const P=uncompensate(T,tintNow());
  // a multiply/screen pair taking colour `from` to `to`, channel by channel
  const pair=(from,to)=>{const m=[],sc=[];for(let i=0;i<3;i++){if(to[i]<=from[i]){m.push(255*to[i]/Math.max(1,from[i]));sc.push(0);}else{m.push(255);sc.push(255*(to[i]-from[i])/Math.max(1,255-from[i]));}}return {m:hex(m),s:hex(sc)};};
  const below=pair(BOARD,P),band=pair(P,T);
  return {m:below.m,s:below.s,bm:band.m,bs:band.s};
 }
 function paintTone(){
  if(!shape||shape.straight)return;
  const L=boardTone(colours.l.low),R=boardTone(colours.r.low),key=Object.values(L).join('')+Object.values(R).join('');if(key===toned)return;toned=key;
  const st=ledge.style;
  st.setProperty('--k2-tone-ml',L.m);st.setProperty('--k2-tone-sl',L.s);st.setProperty('--k2-tone-mr',R.m);st.setProperty('--k2-tone-sr',R.s);
  st.setProperty('--k2-band-ml',L.bm);st.setProperty('--k2-band-sl',L.bs);st.setProperty('--k2-band-mr',R.bm);st.setProperty('--k2-band-sr',R.bs);
 }
 // ---------- reading the town's pixels (asynchronous) ----------
 const S=3;let tintKey='',reading=null,gl=null,buf=null,fence=null,bytes=0,want=null,lastAsk=0,smooth=null,lastTone=0;
 function points(){
  if(!shape||shape.straight||!lip)return null;
  const k=shape.k,E=opts.ext*k,top=innerHeight-ledge.offsetHeight,[j1,j2]=shape.j,out=[];
  for(const [side,j,dir] of [['l',j1,-1],['r',j2,1]]){
   for(const d of [8,18,28]){const x=j+dir*(E+d*k),y=yAt(lip,x);if(y!=null)out.push([side,'round',x,y-7*k]);}
   for(const d of [45,60,75]){const x=j+dir*d*k,y=yAt(lip,x);if(y!=null&&y+8*k<top-3)out.push([side,'wall',x,y+8*k]);}
   for(const d of [18,34,50]){const x=j+dir*d*k,y=yAt(lip,x);if(y!=null&&y+14*k<top-4*k)out.push([side,'low',x,top-4*k]);}
  }
  const sl=lip[0][0]+4,sr=lip[lip.length-1][0]-4;
  return out.filter(p=>p[2]>=Math.max(2,sl)&&p[2]<=Math.min(innerWidth-3,sr)&&p[3]>=2);
 }
 // called by main.mjs right after the frame was drawn (the canvas still holds it)
 function afterRender(renderer){
  if(frozen)return;
  try{
   if(!gl){const g=renderer.getContext();if(typeof WebGL2RenderingContext==='undefined'||!(g instanceof WebGL2RenderingContext)){gl=false;return;}gl=g;buf=gl.createBuffer();}
   if(gl===false)return;
   if(fence){
    const r=gl.clientWaitSync(fence,0,0);if(r===gl.TIMEOUT_EXPIRED)return;
    gl.deleteSync(fence);fence=null;if(r===gl.WAIT_FAILED){want=null;return;}
    const data=new Uint8Array(bytes);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,data);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    take(want,data);want=null;return;
   }
   const now=performance.now();if(now-lastAsk<240)return;lastAsk=now;
   const pts=points();if(!pts?.length)return;
   const cw=gl.drawingBufferWidth,ch=gl.drawingBufferHeight,rx=cw/innerWidth,ry=ch/innerHeight;
   bytes=pts.length*S*S*4;renderer.setRenderTarget(null);
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes,gl.STREAM_READ);
   pts.forEach((p,i)=>{const x=Math.max(0,Math.min(cw-S,Math.round(p[2]*rx)-1)),y=Math.max(0,Math.min(ch-S,ch-Math.round(p[3]*ry)-2));gl.readPixels(x,y,S,S,gl.RGBA,gl.UNSIGNED_BYTE,i*S*S*4);});
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();want=pts;
  }catch(e){gl=false;}
 }
 const median=list=>{if(!list.length)return null;return [0,1,2].map(i=>{const v=list.map(c=>c[i]).sort((a,b)=>a-b);return v[v.length>>1];});};
 function take(pts,data){
  if(!pts)return;const got={l:{round:[],wall:[],low:[]},r:{round:[],wall:[],low:[]}};
  pts.forEach((p,i)=>{let r=0,g=0,b=0;for(let j=0;j<S*S;j++){const o=(i*S*S+j)*4;r+=data[o];g+=data[o+1];b+=data[o+2];}got[p[0]][p[1]].push([r/9,g/9,b/9]);});
  const now=performance.now(),dt=smooth?Math.min(1,(now-lastTone)/450):1;lastTone=now;
  // the smoothed reading follows the town; the drawn colours only move when it has drifted by more than ~2 levels,
  // so an idle town (a resident passing a sample, the bloom's shimmer) never repaints the console
  const next={l:{},r:{}};let drift=0;
  for(const side of ['l','r'])for(const key of ['round','wall','low']){const m=median(got[side][key]),prev=(reading||colours)[side][key];next[side][key]=m?(smooth?mix(prev,m,dt):m):prev;
   for(let i=0;i<3;i++)drift=Math.max(drift,Math.abs(next[side][key][i]-colours[side][key][i]));}
  const tk=JSON.stringify(tintNow());reading=next;if(smooth&&drift<2.2&&tk===tintKey)return;tintKey=tk;
  smooth=true;colours=next;paintColours();paintTone();
 }
 return {update,freeze,afterRender,shape:()=>shape,opts,colours:()=>colours,points};
}
