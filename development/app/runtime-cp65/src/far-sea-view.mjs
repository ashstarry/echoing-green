import {cabinetEast} from './cabinet-outline.mjs';
// VF5b "far sea": a wing of the music box. A walnut drawer slides out of the plinth's east side at ground level on
// two brass runners; on it lies a folded three-panel screen and a stack of cut-paper wave strips. The screen lifts on
// its back hinge and unfolds into a paper sky (deep blue above, pale gold at the horizon, a paper moon or a low sun),
// a paper lighthouse stands up on its rock, seven wave strips stand up one behind another (back first) and slide in
// their grooves, and paper koi (or a whale) leap out of the gaps on rods from below; paper boats ride between the
// strips when the words ask for them. Everything is built once and posed each frame from the piece's clock
// (far-sea.mjs). The view also drives the camera glide (through the view director's stage offset). No text.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {farSeaPose,seaPieces,SEA_STRIPS,SEA_OPEN,WING,WING_SHIFT,deckHeight} from './far-sea.mjs';
import {seaPan} from './sky-layout.mjs';
export const farSeaIds=['effect.far_sea_screen','effect.far_sea_waves','effect.far_sea_lighthouse','effect.far_sea_fish','effect.far_sea_boats'];
const tau=Math.PI*2,clip=x=>Math.max(0,Math.min(1,x)),ease=x=>{const t=clip(x);return t*t*(3-2*t);};
const COLORS={walnut:'#80563a',walnutDark:'#4e3020',deck:'#5d3c28',brass:'#c9a25b',rock:'#3e4659',rockLight:'#59637a',
 tower:'#f2e9d4',band:'#b4423a',lamp:'#ffd383',roof:'#9f3a32',foam:'#efe7d3',
 // Wave strips from the back (paler, toward the horizon) to the front (deep Prussian blue), and their middle tone.
 deep:['#5f93b2','#5389ab','#4980a6','#3f749f','#356897','#2d5c8e','#264f84'],mid:['#a6cbd6','#9cc3d2','#90b9cd','#83adc6','#76a1bf','#6a96b8','#5f8bb0'],back:'#2e4b73',hollow:['#3d6f93','#37678d','#305e86','#2a557f','#244b77','#1f426f','#1a3966']};
function rand(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// Canvas paper is a browser nicety: anywhere a 2D context cannot really draw (tests, stubs), surfaces go untextured.
const safely=f=>(...a)=>{try{return f(...a);}catch{return null;}};
function canvas(w,h){const c=globalThis.document?.createElement?.('canvas');if(!c)return null;c.width=w;c.height=h;const x=c.getContext?.('2d');return x?.createLinearGradient&&x.getImageData?{c,x}:null;}
// Washi: warm white with long soft fibres; used as a multiply map on every paper surface of the wing.
function washi(){
 const k=canvas(512,512);if(!k)return null;const {c,x}=k,r=rand(913);x.fillStyle='#f6f1e6';x.fillRect(0,0,512,512);
 for(let i=0;i<900;i++){const px=r()*512,py=r()*512,a=r()*tau,l=8+r()*34;x.strokeStyle=`rgba(${r()<.5?'120,105,80':'255,252,240'},${.05+r()*.09})`;x.lineWidth=.6+r()*.9;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+Math.cos(a+.5)*l*.5,py+Math.sin(a+.5)*l*.5,px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke();}
 const d=x.getImageData(0,0,512,512);for(let i=0;i<d.data.length;i+=4){const n=(r()-.5)*10;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n;}x.putImageData(d,0,0);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function walnutGrain(){
 const k=canvas(256,256);if(!k)return null;const {c,x}=k,r=rand(331);x.fillStyle='#d9c8b4';x.fillRect(0,0,256,256);
 for(let i=0;i<70;i++){const y=r()*256;x.strokeStyle=`rgba(70,40,20,${.08+r()*.16})`;x.lineWidth=.6+r()*2.2;x.beginPath();x.moveTo(0,y);for(let u=0;u<=256;u+=16)x.lineTo(u,y+Math.sin(u*.03+i)*3*r());x.stroke();}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
// The screen's painted paper, as one sheet across the three panels (left third, centre, right third).
function screenPaper(kind){
 // Drawn in a 1536 x 1024 design space onto a 1152 x 768 canvas (plenty for a screen a few hundred pixels wide).
 const k=canvas(1152,768);if(!k)return null;const {c,x}=k,r=rand(kind==='moon'?71:72),H=1024,W=1536;x.save();x.scale(.75,.75);
 const g=x.createLinearGradient(0,0,0,H);
 if(kind==='moon'){g.addColorStop(0,'#16224a');g.addColorStop(.38,'#2c3f70');g.addColorStop(.6,'#7f8fa6');g.addColorStop(.7,'#e6d3a3');g.addColorStop(.76,'#c9c6b4');g.addColorStop(1,'#8ea0b2');}
 else{g.addColorStop(0,'#33406e');g.addColorStop(.36,'#8a6f8c');g.addColorStop(.58,'#e0a27a');g.addColorStop(.7,'#f4d49a');g.addColorStop(.77,'#e8c79a');g.addColorStop(1,'#b5a48f');}
 x.fillStyle=g;x.fillRect(0,0,W,H);
 // Suyari-gasumi: gold mist bands with rounded, wavy ends, broken across the panels.
 const band=(x0,x1,y,h,a)=>{x.fillStyle=`rgba(${kind==='moon'?'222,196,132':'246,214,150'},${a})`;x.beginPath();for(let u=0;u<=40;u++){const px=x0+(x1-x0)*u/40;x.lineTo(px,y-h/2+h*.18*Math.sin(u*.55+y));}for(let u=40;u>=0;u--){const px=x0+(x1-x0)*u/40;x.lineTo(px,y+h/2+h*.14*Math.sin(u*.4+y*2));}x.closePath();x.fill();};
 band(60,700,250,34,.55);band(860,1480,205,26,.5);band(380,1180,560,22,.42);band(1020,1500,610,30,.45);
 // Faint layered far waves painted at the horizon (the cut strips stand in front of them).
 x.strokeStyle=kind==='moon'?'rgba(230,226,205,.35)':'rgba(255,240,210,.4)';x.lineWidth=2;
 for(let row=0;row<3;row++){const y=742+row*22;x.beginPath();for(let px=0;px<=W;px+=6)x.lineTo(px,y+5*Math.sin(px*.045+row*1.7));x.stroke();}
 if(kind==='moon')for(let i=0;i<26;i++){const px=r()*W,py=30+r()*380,s=1+r()*1.8;x.fillStyle=`rgba(236,206,140,${.45+r()*.4})`;x.beginPath();x.arc(px,py,s,0,tau);x.fill();}
 x.restore();
 const d=x.getImageData(0,0,1152,768);for(let i=0;i<d.data.length;i+=4){const n=(r()-.5)*9;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n;}x.putImageData(d,0,0);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
// Ukiyo-e crest units for one strip: a long back slope, a sharp peak, a lip that curls forward and down, three to six
// claws cut under the lip, a hollow, and a steep face down to the next trough. Returns the top edge (left to right) as
// [x, y, crest weight (0 back slope .. 1 lip and claws), unit amplitude]. dir -1 mirrors the strip (crests lean left).
function topEdge(len,base,amp,seed,great=null,dir=1,hollows=[]){
 const r=rand(seed),pts=[];let x=0;
 pts.push([0,base*.5,0,amp]);
 while(x<len-.3){
  let w=.8+r()*.55,A=amp*(.62+r()*.6),k=3+Math.floor(r()*3);
  const gx=great&&(dir>0?great.at:len-great.at-great.w);
  if(great&&Math.abs(x+w*.6-(gx+great.w*.6))<w*.75){w=great.w;A=great.A;k=6;}
  if(x+w>len)w=len-x;if(w<.55){pts.push([len,base*.5,0,amp]);break;}
  const P=(u,y,c)=>pts.push([x+u*w,base+y*A,c,A]);
  for(let u=.07;u<.56;u+=.06){const v=u/.56;P(u,Math.pow(v*v*(3-2*v),1.3),.12+.55*v);}
  P(.58,1,1);P(.66,1.03,1);P(.74,.97,1);P(.81,.83,1);P(.85,.66,1);
  for(let j=0;j<k;j++){const q=j/(k-1||1),nx=.815-.24*q,ny=.7-.3*q,len2=.16-.06*q;P(nx-.03,ny+.04,1);P(nx+.012,ny-len2,1);}
  P(.56,.46,.85);P(.54,.33,.7);P(.6,.18,.45);P(.71,.07,.25);P(.86,.02,.1);
  // The inside of the curl, seen between the claws: a darker blue behind them.
  hollows.push([[.58,.95],[.8,.84],[.86,.62],[.8,.36],[.66,.16],[.56,.26],[.55,.46]].map(([u,y])=>[x+u*w,base+y*A]));
  x+=w;pts.push([x,base,.05,A]);
 }
 if(pts.at(-1)[0]<len)pts.push([len,base*.5,0,amp]);
 if(dir<0)for(const h of hollows)for(const p of h)p[0]=len-p[0];
 return dir>0?pts:pts.map(([x,y,c,a])=>[len-x,y,c,a]).reverse();
}
// One strip as cut layers (plain blue back, foam on top, a middle blue below it, the deep body below that), merged;
// per-vertex colour and the height above the next strip's crest (for the soft shadow that strip casts on this one).
function stripGeometry(i,len,base,amp,seed,great,frontTop,dir){
 const hollows=[],edge=topEdge(len,base,amp,seed,great,dir,hollows),layers=[[COLORS.back,0,-.004],[COLORS.foam,0,0],[COLORS.mid[i],.075,.004],[COLORS.deep[i],.19,.008]],parts=[];
 for(const h of hollows){const pts=(dir<0?h.slice().reverse():h).map(([x,y])=>new T.Vector2(x-len/2,y));const g=new T.ShapeGeometry(new T.Shape(pts),1);g.translate(0,0,-.002);
  const col=new T.Color(COLORS.hollow[i]),n=g.attributes.position.count,cs=new Float32Array(n*3),sh=new Float32Array(n);for(let k=0;k<n;k++){cs[k*3]=col.r;cs[k*3+1]=col.g;cs[k*3+2]=col.b;sh[k]=g.attributes.position.getY(k)-frontTop;}
  g.setAttribute('color',new T.BufferAttribute(cs,3));g.setAttribute('shade',new T.BufferAttribute(sh,1));parts.push(g.index?g.toNonIndexed():g);}
 for(const [color,f,z] of layers){
  const top=edge.map(([x,y,c,a])=>[x,Math.max(.02,y-f*(.2+.8*c)*Math.sqrt(a/.45))]),outline=[[0,0],[len,0],...top.slice().reverse()];
  const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x-len/2,y)));
  const g=new T.ShapeGeometry(shape,1);g.translate(0,0,z);
  const col=new T.Color(color),n=g.attributes.position.count,cs=new Float32Array(n*3),sh=new Float32Array(n);
  for(let k=0;k<n;k++){cs[k*3]=col.r;cs[k*3+1]=col.g;cs[k*3+2]=col.b;sh[k]=g.attributes.position.getY(k)-frontTop;}
  g.setAttribute('color',new T.BufferAttribute(cs,3));g.setAttribute('shade',new T.BufferAttribute(sh,1));
  parts.push(g.index?g.toNonIndexed():g);
 }
 const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());g.computeVertexNormals();return g;
}
function cut(outline,z,color){const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));const g=new T.ShapeGeometry(shape).toNonIndexed();g.translate(0,0,z);const c=new T.Color(color),cols=[];for(let i=0;i<g.attributes.position.count;i++)cols.push(c.r,c.g,c.b);g.setAttribute('color',new T.Float32BufferAttribute(cols,3));return g;}
function flat(points,color){
 const g=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
 const c=new T.Color(color),cols=[];for(let i=0;i<points.length;i++)cols.push(c.r,c.g,c.b);
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();return g;
}
const tinted=list=>{const uv=list.every(g=>g.attributes.uv);const out=list.map(g=>{if(!uv)g.deleteAttribute('uv');g.deleteAttribute('shade');return g.index?g.toNonIndexed():g;});const g=mergeGeometries(out);out.forEach(o=>o.dispose());g.computeVertexNormals();return g;};
function box(w,h,d,x,y,z,color){const g=new T.BoxGeometry(w,h,d).toNonIndexed();g.translate(x,y,z);const c=new T.Color(color),cols=[];for(let i=0;i<g.attributes.position.count;i++)cols.push(c.r,c.g,c.b);g.setAttribute('color',new T.Float32BufferAttribute(cols,3));return g;}
function fishGeometry(L,palette,whale=false){
 const v=([x,y,z])=>[x*L,y*L,z*L];
 const N=v([.5,whale?.02:0,0]),Tp=v([.06,whale?.2:.21,0]),B=v([.06,whale?-.16:-.19,0]),J=v([whale?-.36:-.34,0,0]),S=v([.06,0,.05]),S2=v([.06,0,-.05]);
 const body=tinted([flat([N,Tp,S],palette[0]),flat([N,S,B],palette[1]),flat([Tp,J,S],palette[2]),flat([S,J,B],palette[3]),
  flat([N,S2,Tp],palette[0]),flat([N,B,S2],palette[1]),flat([Tp,S2,J],palette[2]),flat([S2,B,J],palette[3]),
  flat([v([.16,.1,0]),v([-.06,whale?.26:.24,-.005]),v([-.14,.1,0])],palette[4]),
  flat([v([.33,.035,.052]),v([.36,.035,.052]),v([.345,.06,.052])],'#1d1a18'),flat([v([.33,.035,-.052]),v([.345,.06,-.052]),v([.36,.035,-.052])],'#1d1a18')]);
 const tail=tinted([flat([[0,0,0],v([-.22,.17,0]),v([-.15,0,.01])],palette[2]),flat([[0,0,0],v([-.15,0,.01]),v([-.22,-.17,0])],palette[3])]);
 const fin=tinted([flat([[0,0,0],v([-.1,-.1,.02]),v([.02,-.12,.01])],palette[4])]);
 return {body,tail,fin,joint:J,finAt:v([.2,-.07,.02])};
}
const KOI=[
 // VF6: each koi reads as one fish in the air (a pennant-like red/cream split did not): the back is the body colour,
 // the belly a paler fold of the same paper. Order: head top, head belly, back, belly, fin.
 ['#d24a2c','#f3dcc6','#c9412a','#efd2bd','#ef9f78'], // red koi with a cream belly
 ['#ea8a3c','#f6d2a2','#df7c33','#f3c48a','#f0b070'], // orange
 ['#e0b14c','#f6e6c0','#d9a640','#f2deb0','#ead193']  // gold
],WHALE=['#2a3a66','#c9d4d8','#24335c','#b7c5cb','#33467a'];
function boatGeometry(L,sail){
 return tinted([cut([[-.5*L,0],[.5*L,0],[.36*L,-.16*L],[-.36*L,-.16*L]],0,'#efe5cf'),cut([[-.5*L,0],[0,0],[-.36*L,-.16*L]],.004,'#dccfb3'),
  cut([[-.02*L,.02*L],[.02*L,.02*L],[.02*L,.46*L],[-.02*L,.46*L]],.002,'#6a4a33'),cut([[.04*L,.06*L],[.34*L,.08*L],[.04*L,.44*L]],.003,'#f4ecd9'),cut([[-.04*L,.1*L],[-.04*L,.4*L],[-.26*L,.1*L]],.003,sail)]);
}
// Strip plan: depth (z), x extent (inside the screen's open wings for the back strips), card height, crest height,
// slide amplitude/period, rock. Back strip 0 carries the great wave; strips 4-6 pass in front of the lighthouse rock.
const STRIPS=[
 {z:-3.8,x:[16.05,19.75],base:.56,amp:.56,great:{at:.35,w:2.6,A:2.0},slide:[.14,8.2],seed:11,dir:-1},
 {z:-3.15,x:[15.3,20.5],base:.52,amp:.64,slide:[.22,6.9],seed:23,dir:-1},
 {z:-2.5,x:[14.6,21.2],base:.48,amp:.62,slide:[.26,7.6],seed:37},
 {z:-1.85,x:[14.0,21.0],base:.46,amp:.6,slide:[.24,5.9],seed:41,dir:-1},
 {z:-1.2,x:[13.95,21.0],base:.43,amp:.57,slide:[.2,6.4],seed:53},
 {z:-.55,x:[14.0,20.3],base:.39,amp:.53,slide:[.2,5.3],seed:67,dir:-1},
 {z:.1,x:[14.05,20.0],base:.35,amp:.48,slide:[.18,7.2],seed:79}];
const HINGE_Y=.22,LIGHTHOUSE={x:20.7+WING_SHIFT,z:-.3,s:1.75},FACE=Math.atan2(-.2079,.9781)*-1;
// Each koi leaps in its own gap: centre x, span, height, period, leap time, phase.
const KOI_LANES=[{gap:2,x:16.1,span:3.2,H:3.4,period:6.6,leap:3.2,phase:4.6,L:1.3},{gap:4,x:17.8,span:2.8,H:2.8,period:7.3,leap:3.0,phase:3.4,L:1.08},{gap:1,x:18.4,span:2.4,H:2.9,period:5.9,leap:2.8,phase:4.7,L:1.0}];
const gapZ=g=>(STRIPS[g-1].z+STRIPS[g].z)/2;
export function createFarSeaView({scene,camera,support=null}){
 let rig=null,glide=null,lastGlide=null;const live={inFrame:0};
 const R=new T.Vector3(),U=new T.Vector3(),F=new T.Vector3();
 function basis(){camera.updateMatrixWorld(true);camera.matrixWorld.extractBasis(R,U,F);}
 function build(){
  const root=new T.Group();root.name='VF5b far sea wing';root.userData.runtime_effect_id=farSeaIds[0];root.visible=false;
  const resources=new Set(),track=x=>{resources.add(x);return x;};
  const paper=safely(washi)(),grain=safely(walnutGrain)();if(paper){paper.repeat.set(.55,.55);track(paper);}if(grain){grain.repeat.set(1,1);track(grain);}
  // Paper is lit by the town's grade like every other surface; a faint self-light in its own colour keeps it paper
  // (never black) in the moonlit grade. No glow sprites.
  const tint=(m,shade=false)=>{m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,m.userData.uniforms||{});
    if(shade){sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float shade;varying float vShade;').replace('#include <begin_vertex>','#include <begin_vertex>\nvShade=shade;');
     sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vShade;uniform float uShadeLen;uniform float uShadeDark;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(uShadeDark,1.,smoothstep(-.02,uShadeLen,vShade))*(.9+.1*smoothstep(-.1,.5,vShade));');}
    sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor;');};
   m.customProgramCacheKey=()=>'far-sea-'+(shade?'shade':'flat');return track(m);};
  const mat=(extra={},shade=false)=>tint(new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide,emissive:0xffffff,emissiveIntensity:.16,...extra}),shade);
  const shadeUniforms={uShadeLen:{value:.16},uShadeDark:{value:.8}};
  const waveMat=mat({map:paper,emissiveIntensity:.2},true);waveMat.userData.uniforms=shadeUniforms;
  const woodMat=mat({map:grain,roughness:.55,emissiveIntensity:.16}),deckMat=mat({map:grain,roughness:.7,emissiveIntensity:.1});
  const brassMat=track(new T.MeshStandardMaterial({color:COLORS.brass,roughness:.55,metalness:.55,emissive:0x5a3c10,emissiveIntensity:.45}));
  const mesh=(g,m,parent,id=farSeaIds[0])=>{track(g);const o=new T.Mesh(g,m);o.userData.runtime_effect_id=id;o.frustumCulled=false;parent.add(o);return o;};
  const W=WING,S=W.screen,cx=(W.x0+W.x1)/2,zc=(W.zBack+W.zFront)/2,len=W.x1-W.x0,depth=W.zFront-W.zBack;
  // --- Fixed on the plinth: the slot the drawer leaves through (a dark curved band on the plinth's side) and the two
  // brass runners it slides on (stubs reaching out of the slot under the drawer's long edges).
  const slot=new T.Group();root.add(slot);
  {const pos=[],col=[],c=new T.Color('#120c0a'),y0=W.bottom-.035,y1=W.lip+.012,n=18;
   const edge=()=>2.03; // liner on the recessed back wall at x=2.02
   for(let k=0;k<n;k++){const za=W.zBack-.05+(depth+.1)*k/n,zb=W.zBack-.05+(depth+.1)*(k+1)/n,xa=edge(za),xb=edge(zb);
    pos.push(xa,y0,za,xb,y0,zb,xb,y1,zb,xa,y0,za,xb,y1,zb,xa,y1,za);for(let j=0;j<6;j++)col.push(c.r,c.g,c.b);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
   mesh(g,track(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})),slot);
   for(const z of [W.zFront-.1,W.zBack+.1])mesh(box(1.4,.03,.05,cabinetEast(z)-.45,W.bottom-.018,z,COLORS.brass),brassMat,slot);}
  // --- The drawer, posed at its fully-out place; the whole group slides along x.
  const drawer=new T.Group();root.add(drawer);
  mesh(box(len,W.deck-W.bottom,depth,cx,(W.deck+W.bottom)/2,zc,COLORS.walnut),woodMat,drawer);
  mesh(box(len-.12,.004,depth-.12,cx,W.deck+.002,zc,COLORS.deck),deckMat,drawer);
  // A walnut lip along the front and the outer end, a batten at the back where the screen is hinged.
  mesh(tinted([box(len,W.lip-W.deck,.07,cx,(W.lip+W.deck)/2,W.zFront-.035,COLORS.walnut),box(.07,W.lip-W.deck,depth,W.x1-.035,(W.lip+W.deck)/2,zc,COLORS.walnut),
   box(len-.3,HINGE_Y,.14,cx,W.deck+HINGE_Y/2,S.hinge-.04,COLORS.walnutDark)]),woodMat,drawer);
  // Brass: an inlay line along the visible front edge, a ring pull on the outer end, runners under both long edges,
  // and two small wheels at the outer end that carry the drawer on the table.
  mesh(tinted([box(len-.1,.045,.01,cx,W.deck-.06,W.zFront+.005,COLORS.brass),box(.01,.045,depth-.1,W.x1+.005,W.deck-.06,zc,COLORS.brass),
   box(len,.03,.05,cx,W.bottom-.018,W.zFront-.1,COLORS.brass),box(len,.03,.05,cx,W.bottom-.018,W.zBack+.1,COLORS.brass)]),brassMat,drawer);
  {const ring=track(new T.TorusGeometry(.075,.014,8,20));const o=new T.Mesh(ring,brassMat);o.rotation.y=Math.PI/2;o.position.set(W.x1+.02,(W.deck+W.bottom)/2-.02,zc);o.userData.runtime_effect_id=farSeaIds[0];drawer.add(o);
   const wheel=track(new T.CylinderGeometry(.045,.045,.03,14).rotateX(Math.PI/2));for(const z of [W.zFront-.1,W.zBack+.1]){const w=new T.Mesh(wheel,brassMat);w.position.set(W.x1-.12,W.bottom-.045,z);w.userData.runtime_effect_id=farSeaIds[0];drawer.add(w);}}
  // A soft contact shadow on the table under the drawer (it rides on its wheels; the town's sun map does not reach out here).
  {const g=track(new T.PlaneGeometry(len+1.1,depth+1.1).rotateX(-Math.PI/2));const m=track(new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{uSize:{value:new T.Vector2(len/2,depth/2)},uAmount:{value:.42}},vertexShader:'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec2 uSize;uniform float uAmount;varying vec2 vP;void main(){vec2 d=max(abs(vP)-uSize+.18,0.);float r=length(d);gl_FragColor=vec4(.05,.04,.06,uAmount*(1.-smoothstep(0.,.62,r)));}'}));
   const o=new T.Mesh(g,m);o.position.set(cx+.22,W.bottom-.085,zc-.12);o.renderOrder=-1;o.userData.runtime_effect_id=farSeaIds[0];o.frustumCulled=false;drawer.add(o);}
  // --- The folding screen: hinged on the batten at the back, lying forward over the deck when stowed.
  const P=S.panel,Hs=S.height,screen=new T.Group();screen.position.set(S.cx,W.deck+HINGE_Y,S.hinge);drawer.add(screen);
  const papers={moon:safely(screenPaper)('moon'),sun:safely(screenPaper)('sun')};for(const t of Object.values(papers))if(t)track(t);
  const screenMat=track(new T.MeshStandardMaterial({map:papers.moon,roughness:.92,side:T.FrontSide,emissive:0xffffff,emissiveMap:papers.moon,emissiveIntensity:.42}));
  const panel=(u0,u1)=>{const g=new T.PlaneGeometry(P-.1,Hs-.1);g.translate(0,Hs/2,.012);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setX(k,u0+(u1-u0)*uv.getX(k));return g;};
  const frame=(x)=>tinted([box(P,HINGE_Y,.05,x,-HINGE_Y/2,0,COLORS.walnutDark),box(P,.06,.05,x,.03,0,COLORS.walnut),box(P,.06,.05,x,Hs-.03,0,COLORS.walnut),box(.06,Hs,.05,x-P/2+.03,Hs/2,0,COLORS.walnut),box(.06,Hs,.05,x+P/2-.03,Hs/2,0,COLORS.walnut),box(P-.06,Hs-.06,.012,x,Hs/2,-.012,COLORS.walnutDark)]);
  mesh(panel(1/3,2/3),screenMat,screen);mesh(frame(0),woodMat,screen);
  const wings=[];
  for(const side of [-1,1]){
   // Both fold flat over the centre (the left one on top), so their papers never cross while they swing.
   const g=new T.Group();g.position.set(side*P/2,0,side<0?.115:.06);screen.add(g);
   const p=mesh(panel(side<0?0:2/3,side<0?1/3:1),screenMat,g);p.position.x=side*P/2;mesh(frame(side*P/2),woodMat,g);
   wings.push({side,g});
  }
  const hinge=track(new T.CylinderGeometry(.03,.03,.2,10));for(const sx of [-1,1])for(const y of [.6,Hs-.6]){const h=new T.Mesh(hinge,brassMat);h.position.set(sx*P/2,y,.035);h.userData.runtime_effect_id=farSeaIds[0];screen.add(h);}
  // The paper moon (moonlit) high on the centre panel; the low honey sun (golden) half behind the great wave.
  const discs={};
  for(const [key,color,rim,x,y,rad] of [['moon','#efe4c6','#d4b06c',.78,4.1,.48],['sun','#f2b65a','#d98a3c',-.25,2.35,.68]]){
   const g=new T.Group();g.position.set(x,y,.03);screen.add(g);
   mesh(tinted([cut(Array.from({length:40},(_,k)=>[Math.cos(k/40*tau)*rad,Math.sin(k/40*tau)*rad]),.004,color),
    cut(Array.from({length:40},(_,k)=>[Math.cos(k/40*tau)*(rad+.035),Math.sin(k/40*tau)*(rad+.035)]),0,rim)]),mat({map:paper,emissiveIntensity:.55}),g);
   discs[key]=g;
  }
  // --- Wave strips: each hinged at its base line, lying forward when stowed; it slides in its groove and rocks.
  const strips=STRIPS.map((d,i)=>{
   const len=d.x[1]-d.x[0],front=STRIPS[i+1],frontTop=front?front.base+front.amp*.7:-1;
   const g=new T.Group();g.position.set((d.x[0]+d.x[1])/2+WING_SHIFT,W.deck,d.z);drawer.add(g);
   const slide=new T.Group();g.add(slide);
   mesh(stripGeometry(i,len,d.base,d.amp,d.seed,d.great,frontTop,d.dir||1),waveMat,slide,farSeaIds[1]);
   return {d,g,slide,i};
  });
  // --- Lighthouse: a paper rock card facing the room at the outer end (it lies forward over the front strips when
  // stowed and stands up first), and a paper tower that telescopes up out of the rock in two stages, lamp house last.
  const lhBase=new T.Group();lhBase.position.set(LIGHTHOUSE.x,W.deck,LIGHTHOUSE.z);lhBase.rotation.y=FACE;drawer.add(lhBase);
  const lh=new T.Group();lhBase.add(lh);const s=LIGHTHOUSE.s;
  const lhMat=mat({map:paper,emissiveIntensity:.24});
  mesh(tinted([cut([[-.62*s,0],[-.5*s,.22*s],[-.34*s,.36*s],[-.1*s,.42*s],[.16*s,.4*s],[.4*s,.3*s],[.58*s,.12*s],[.66*s,0]],0,COLORS.rock),cut([[-.36*s,.2*s],[-.16*s,.36*s],[.08*s,.39*s],[-.02*s,.24*s]],.003,COLORS.rockLight),
   cut([[.18*s,.06*s],[.34*s,.24*s],[.5*s,.1*s]],.003,COLORS.rockLight)]),lhMat,lh,farSeaIds[2]);
  const tower=new T.Group();tower.position.z=-.012;lh.add(tower);
  mesh(tinted([cut([[-.12*s,.38*s],[.12*s,.38*s],[.08*s,1.12*s],[-.08*s,1.12*s]],0,COLORS.tower),cut([[-.113*s,.55*s],[.113*s,.55*s],[.106*s,.66*s],[-.106*s,.66*s]],.002,COLORS.band),cut([[-.1*s,.83*s],[.1*s,.83*s],[.094*s,.93*s],[-.094*s,.93*s]],.002,COLORS.band)]),lhMat,tower,farSeaIds[2]);
  const lantern=new T.Group();lantern.position.z=-.012;tower.add(lantern);
  mesh(tinted([cut([[-.13*s,1.12*s],[.13*s,1.12*s],[.13*s,1.15*s],[-.13*s,1.15*s]],.003,COLORS.walnut),cut([[-.12*s,1.38*s],[.12*s,1.38*s],[0,1.52*s]],.002,COLORS.roof),
   cut([[-.1*s,1.15*s],[-.075*s,1.15*s],[-.075*s,1.38*s],[-.1*s,1.38*s]],.003,COLORS.walnut),cut([[.075*s,1.15*s],[.1*s,1.15*s],[.1*s,1.38*s],[.075*s,1.38*s]],.003,COLORS.walnut)]),lhMat,lantern,farSeaIds[2]);
  const lampMat=track(new T.MeshStandardMaterial({color:COLORS.lamp,emissive:0xffc35a,emissiveIntensity:0,roughness:1,side:T.DoubleSide}));
  mesh(cut([[-.075*s,1.15*s],[.075*s,1.15*s],[.075*s,1.38*s],[-.075*s,1.38*s]],.001,'#ffffff'),lampMat,lantern,farSeaIds[2]);
  const lampY=1.265*s;
  const haloMat=track(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,uniforms:{uAmount:{value:0}},
   vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float uAmount;varying vec2 vP;void main(){float r=length(vP)/${(.2*s).toFixed(4)};gl_FragColor=vec4(1.,.82,.5,uAmount*.26*pow(max(0.,1.-r),2.2));}`}));
  const halo=new T.Mesh(track(new T.CircleGeometry(.2*s,20)),haloMat);halo.position.set(0,lampY,.03);halo.layers.set(1);halo.userData.runtime_effect_id=farSeaIds[2];lantern.add(halo);
  // A narrow soft beam from the lamp: a faint horizontal wedge that sweeps slowly over the waves and, at the end of
  // its swing, across the nearest roofs. Additive and dim, fading along its length and to its edges.
  const beamYaw=new T.Group();beamYaw.position.set(LIGHTHOUSE.x,W.deck+lampY,LIGHTHOUSE.z);drawer.add(beamYaw);
  const beamTilt=new T.Group();beamTilt.rotation.z=-.13;beamYaw.add(beamTilt);
  const beamLen=10,beamHalf=.065,beamG=track(new T.BufferGeometry());
  beamG.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-beamLen,0,-beamLen*beamHalf,-beamLen,0,beamLen*beamHalf],3));
  const beamMat=track(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,uniforms:{uAmount:{value:0}},
   vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float uAmount;varying vec3 vP;void main(){float r=-vP.x/${beamLen.toFixed(1)};float lat=abs(vP.z)/max(.001,-vP.x*${beamHalf.toFixed(3)});float a=pow(max(0.,1.-r),1.6)*pow(max(0.,1.-lat),1.4)*smoothstep(0.,.04,r);gl_FragColor=vec4(1.,.88,.62,uAmount*.13*a);}`}));
  const beam=new T.Mesh(beamG,beamMat);beam.layers.set(1);beam.frustumCulled=false;beam.userData.runtime_effect_id=farSeaIds[2];beamTilt.add(beam);
  // VF6: where the beam lands in the town. A thin skin draped over the pond's water and the bridge deck (measured: the
  // water surface mesh and the deck's support triangles) shows a narrow soft warm stripe wherever the sweeping beam
  // passes, so once per sweep the light visibly crosses the pond and the bridge. Nothing else of the town is touched.
  const landing=(()=>{
   let water=null;scene.traverse(o=>{if(!water&&o.isMesh&&o.parent?.userData.name==='district/05_Water_Garden'&&o.material.name==='WEB water')water=o;});
   const tris=support?.bridge?.triangles||[],X0=4.3,X1=11.9,Z0=-1.5,Z1=2.95,st=.08,nx=Math.round((X1-X0)/st)+1,nz=Math.round((Z1-Z0)/st)+1;
   const pos=new Float32Array(nx*nz*3),mask=new Float32Array(nx*nz),idx=[];const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),from=new T.Vector3();
   if(water)water.updateWorldMatrix(true,false);
   for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,x=X0+i*st,z=Z0+j*st;let y=null;
    const deck=tris.length?deckHeight(tris,x,-z):null;if(deck!=null)y=deck+.008;
    if(y==null&&water){from.set(x,3,z);ray.set(from,down);const hit=ray.intersectObject(water,false)[0];if(hit&&hit.point.y>.5)y=hit.point.y+.006;}
    pos[k*3]=x;pos[k*3+1]=y??.62;pos[k*3+2]=z;mask[k]=y==null?0:1;}
   for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;if(mask[a]+mask[b]+mask[c]+mask[d]<1)continue;
    // Do not bridge the step between deck and water with a sloped sheet: such cells keep only their mask edge.
    const ys=[a,b,c,d].map(n=>pos[n*3+1]);if(Math.max(...ys)-Math.min(...ys)>.12)continue;idx.push(a,c,b,b,c,d);}
   const g=track(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('mask',new T.BufferAttribute(mask,1));g.setIndex(idx);
   const m=track(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{uLamp:{value:new T.Vector2(LIGHTHOUSE.x,LIGHTHOUSE.z)},uYaw:{value:0},uAmount:{value:0}},
    vertexShader:'attribute float mask;varying float vM;varying vec2 vP;void main(){vM=mask;vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec2 uLamp;uniform float uYaw;uniform float uAmount;varying float vM;varying vec2 vP;void main(){vec2 d=vP-uLamp;float a=atan(d.y,-d.x);float dist=length(d);float w=.013+.0011*dist;float band=exp(-pow((a-uYaw)/w,2.));float core=exp(-pow((a-uYaw)/(w*.4),2.));gl_FragColor=vec4(1.,.8,.52,uAmount*vM*(.085*band+.07*core));}'}));
   const o=new T.Mesh(g,m);o.layers.set(1);o.frustumCulled=false;o.renderOrder=2;o.userData.runtime_effect_id=farSeaIds[2];o.visible=false;root.add(o);return {o,m};
  })();
  // --- Fish on rods from below (three koi, or one whale), and boats in the gaps.
  const fishMat=mat({emissiveIntensity:.34}),fishes=[];
  for(let i=0;i<4;i++){
   const whale=i===3,L=whale?2.5:KOI_LANES[i].L,f=fishGeometry(L,whale?WHALE:KOI[i],whale),g=new T.Group();g.visible=false;drawer.add(g);
   const body=mesh(f.body,fishMat,g,farSeaIds[3]),tail=new T.Group();tail.position.set(...f.joint);g.add(tail);mesh(f.tail,fishMat,tail,farSeaIds[3]);
   const fin=new T.Group();fin.position.set(...f.finAt);g.add(fin);mesh(f.fin,fishMat,fin,farSeaIds[3]);
   fishes.push({g,body,tail,fin,L,whale});
  }
  // A paper spout for the whale: three cream blades that fan open at the top of its rise.
  const spout=new T.Group();spout.visible=false;drawer.add(spout);
  mesh(tinted([flat([[0,0,0],[-.16,.42,0],[-.04,.44,0]],'#eef0ea'),flat([[0,0,0],[-.03,.5,0],[.05,.5,0]],'#f7f6ef'),flat([[0,0,0],[.06,.44,0],[.18,.4,0]],'#e4e9e6')]),fishMat,spout,farSeaIds[3]);
  const rodG=track(new T.BufferGeometry());rodG.setAttribute('position',new T.BufferAttribute(new Float32Array(10*3),3).setUsage(T.DynamicDrawUsage));
  const rods=new T.LineSegments(rodG,track(new T.LineBasicMaterial({color:0x2a2119,transparent:true,opacity:.85})));rods.frustumCulled=false;rods.userData.runtime_effect_id=farSeaIds[3];drawer.add(rods);
  const boatMat=mat({emissiveIntensity:.26}),boats=[['#c4473c',1.3,3,4,.0],['#3f5f8f',1.1,5,6,2.4]].map(([sail,L,a,b,phase])=>{const o=new T.Mesh(track(boatGeometry(L,sail)),boatMat);o.visible=false;o.frustumCulled=false;o.userData.runtime_effect_id=farSeaIds[4];drawer.add(o);return {o,L,z:gapZ(b)+.06,front:b,phase};});
  scene.add(root);
  return {root,resources,landing,drawer,slot,screen,wings,discs,papers,screenMat,strips,lhBase,lh,tower,lantern,lampMat,haloMat,beamYaw,beamMat,fishes,spout,rods,boats,shadeUniforms,waveMat};
 }
 function dispose(r){r.root.removeFromParent();for(const o of r.resources)o.dispose?.();}
 // Top of a strip's crest band at x (world, before the strip's own slide) for boats riding on it.
 const ridge=(i,t)=>WING.deck+STRIPS[i].base+STRIPS[i].amp*(.55+.25*Math.sin(t*.9+i));
 function skyOf(s){const k=s.inputSession?.staging?.sky||s.day_phase;return ['golden','day','dawn'].includes(k)?'sun':'moon';}
 function frame(s){
  const pieces=seaPieces(s);live.inFrame=0;
  const p=pieces.find(x=>x.close==null)||pieces[0];
  // The glide: camera right (and up) by the page's pan distance, eased by the piece's pan beat. Zero without a piece.
  const pan=p?farSeaPose(p,s.time).pan:0;
  if(glide){basis();const {dx,dy}=seaPan({left:camera.left,right:camera.right,top:camera.top,bottom:camera.bottom});
   const v=new T.Vector3().addScaledVector(R,dx*pan).addScaledVector(U,dy*pan);if(!lastGlide||lastGlide.distanceToSquared(v)>1e-10){glide(v);lastGlide=v;}}
  if(!p){if(rig)rig.root.visible=false;return;}
  if(!rig)rig=build();
  const r=rig,t=s.time,pose=farSeaPose(p,t),W=WING;
  r.root.visible=pose.visible;if(!pose.visible)return;live.inFrame=1;
  // Drawer slide; the slot band and runner stubs only show while the drawer is out of the plinth.
  r.drawer.position.x=-(1-pose.wing)*W.travel;r.slot.visible=pose.wing>.002;
  // Screen lifts from lying forward to upright, then the side panels swing open toward the room.
  r.screen.rotation.x=(1-pose.screen)*Math.PI/2;
  const open=W.screen.open;for(const w of r.wings){const fold=Math.PI;const phi=open+(1-pose.unfold)*(fold-open);w.g.rotation.y=w.side<0?phi:-phi;}
  const sky=skyOf(s);if(r.papers[sky]&&r.screenMat.map!==r.papers[sky]){r.screenMat.map=r.papers[sky];r.screenMat.emissiveMap=r.papers[sky];r.screenMat.needsUpdate=true;}
  r.discs.moon.visible=sky==='moon';r.discs.sun.visible=sky==='sun';
  r.shadeUniforms.uShadeLen.value=sky==='sun'?.34:.16;r.shadeUniforms.uShadeDark.value=sky==='sun'?.66:.8;
  // Strips: stand up (back first), slide sideways in their grooves at their own pace, rock a little on the base.
  for(const st of r.strips){
   const up=pose.strips[st.i],d=st.d;st.g.visible=true;
   st.g.position.y=W.deck+.006*(SEA_STRIPS-st.i)*(1-up);
   st.g.rotation.x=(1-up)*Math.PI/2+up*.03*Math.sin(t*(tau/(d.slide[1]*.62))+st.i*1.3);
   st.slide.position.x=up*d.slide[0]*Math.sin(t*tau/d.slide[1]+st.i*2.1);
   st.slide.position.y=up*.012*Math.sin(t*1.1+st.i*.8);
  }
  // Lighthouse stands up on its rock; its lamp warms; the beam sweeps between the waves and the nearest roofs.
  const L=pose.lighthouse,pop=ease(L/.42),t1=ease((L-.36)/.36),t2=ease((L-.64)/.36),ls=LIGHTHOUSE.s;
  r.lh.rotation.x=(1-pop)*Math.PI/2;r.lhBase.position.y=W.deck+.05*(1-pop);
  r.tower.position.y=-(1-t1)*.74*ls;r.lantern.position.y=-(1-t2)*.42*ls;r.tower.visible=r.lantern.visible=pop>.98;
  r.lampMat.emissiveIntensity=1.5*pose.lamp;r.lampMat.color.set(pose.lamp>.02?COLORS.lamp:'#cdb48a');
  r.haloMat.uniforms.uAmount.value=pose.lamp*pose.lighthouse;
  const sweep=Math.pow(.5-.5*Math.cos(t*tau/14),2.2);r.beamYaw.rotation.y=.62-1.1*sweep;r.beamMat.uniforms.uAmount.value=pose.lamp*pose.lighthouse;
  {const L=r.landing.m.uniforms;L.uLamp.value.set(r.drawer.position.x+LIGHTHOUSE.x,LIGHTHOUSE.z);L.uYaw.value=r.beamYaw.rotation.y;L.uAmount.value=pose.lamp*pose.lighthouse*pose.wing;r.landing.o.visible=L.uAmount.value>.003;}
  // Fish: each koi leaps out of its gap in an arc and back in, turning while out of sight; the rod follows from below.
  const sea=p.sea||{fish:3},whale=!!sea.whale,count=whale?1:sea.fish??3,rod=r.rods.geometry.attributes.position;let rn=0;
  const put=(a,b)=>{rod.setXYZ(rn++,...a);rod.setXYZ(rn++,...b);};
  r.spout.visible=false;
  for(const [i,f] of r.fishes.entries()){
   const use=whale?i===3:i<count;const u=use?pose.fish[whale?0:i]??0:0;f.g.visible=use&&u>.001;if(!f.g.visible)continue;
   if(!whale){
    // The leaps are timed from the show's own clock (so the peak frame always has a koi in the air).
    const lane=KOI_LANES[i],z=gapZ(lane.gap),k=(pose.age-SEA_OPEN.fish[0]-i*SEA_OPEN.fishStep+lane.phase)/lane.period,cycle=Math.floor(k),tau0=(k-cycle)*lane.period,dir=cycle%2?-1:1;
    const v=clip(tau0/lane.leap),e=.5-.5*Math.cos(Math.PI*v),arc=Math.sin(Math.PI*e);
    // Out of sight the fish waits low in the slot (behind the strip in front and inside the drawer).
    const x=WING_SHIFT+lane.x+dir*lane.span*(e-.5),y=W.deck-.42+(lane.H+.26)*Math.pow(arc,.8)*u-(1-u)*.2;
    const dy=lane.H*Math.PI*Math.cos(Math.PI*e)*u,dx=lane.span;
    f.g.position.set(x,y,z);f.g.rotation.set(0,dir<0?Math.PI:0,Math.atan2(dy,dx)*.85);
    f.tail.rotation.y=Math.sin(t*7+i)*.5;f.fin.rotation.y=Math.sin(t*5.5+i)*.4;
    put([x-Math.sin(f.g.rotation.z)*.02*dir,y-f.L*.1,z],[WING_SHIFT+lane.x+dir*lane.span*(e-.5)*.35,W.deck,z]);
   }else{
    const z=gapZ(1)-.02,period=9.5,k=(t+1.5)/period,v=(k-Math.floor(k))*period,hump=Math.sin(Math.PI*clip(v/5.6)),x=WING_SHIFT+17.7+.5*Math.sin(t*.21);
    const y=W.deck-.4+1.9*hump*u-(1-u)*.2;f.g.position.set(x,y,z);f.g.rotation.set(0,0,.1*Math.cos(Math.PI*clip(v/5.6))*hump);
    f.tail.rotation.y=Math.sin(t*1.6)*.3;f.fin.rotation.y=Math.sin(t*1.9)*.25;
    for(const off of [-.55,.5]){const ax=x+off;put([ax,y-.3,z],[ax,W.deck,z]);}
    const blow=clip((hump-.82)/.14)*u;if(blow>.01){r.spout.visible=true;r.spout.position.set(x+.95,y+.32,z);r.spout.scale.set(blow,blow,1);}
   }
  }
  for(;rn<10;rn++)rod.setXYZ(rn,0,0,0);rod.needsUpdate=true;
  // Boats ride the gap behind a strip when the words asked for them.
  for(const [i,b] of r.boats.entries()){
   const on=i<(sea.boats||0)&&pose.strips[b.front]>.6;b.o.visible=on;if(!on)continue;
   const x=WING_SHIFT+17.4+1.5*Math.sin(t*.16+b.phase),y=ridge(b.front,t)+.04*Math.sin(t*1.4+i);
   b.o.position.set(x,y-.05,b.z);b.o.rotation.set(0,0,.09*Math.sin(t*1.2+b.phase));
  }
  r.root.updateMatrixWorld(true);
 }
 async function warm(renderer){
  if(!rig)rig=build();
  const r=rig;r.root.visible=true;r.landing.o.visible=true;for(const f of r.fishes)f.g.visible=true;for(const b of r.boats)b.o.visible=true;r.spout.visible=true;
  // Upload both screen papers now, so a golden sea does not upload its paper on the first frame of the show.
  for(const t of r.resources)if(t?.isTexture)renderer.initTexture?.(t);
  try{await renderer.compileAsync?.(r.root,camera,scene);}finally{r.root.visible=false;}
 }
 return {frame,warm,ids:farSeaIds,onGlide:fn=>{glide=fn;lastGlide=null;},state:()=>rig?{visible:rig.root.visible,drawer:rig.drawer.position.x}:null,rig:()=>rig};
}
