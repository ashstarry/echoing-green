// VF7: the walnut music box the town sits in. A drum that follows the town's outline (music-box-shape.mjs): a moulded
// top lip with a fine brass inlay line, a tall frame-and-panel wall with recessed kumiko (asanoha) panels lit dimly
// from inside, brass straps with screws on the stiles, a base moulding and six turned feet on the dark ground, with a
// soft contact shadow. Everything static is ONE mesh with ONE material (walnut, brass, lattice and paper are told
// apart by a per-vertex `kind`), so the body costs one draw in each pass and sits in the static shadow/normal caches
// (render-perf.mjs) like the rest of the still town. The far-sea drawer's bow front is a second small mesh with the
// same material (the far-sea view slides it); the contact shadow is the third. Nothing here casts a sun shadow.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BOX,MOUTH,BOX_GLOW,wallLoop,wallAt,wallBays,boxGlow,boxBounce,drawerApex} from './music-box-shape.mjs';
const KIND={wood:0,brass:1,lattice:2,paper:3,steel:4,cylinder:5};
const tau=Math.PI*2,SQ3=Math.sqrt(3);
function seeded(seed){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
// ---------- textures ----------
// Walnut: straight grain running round the drum (u wraps every 6 world units, v spans the 4.8-unit height), slow
// figure bands, fine pores. Same red-brown family as the console board (public/ui2/board.webp).
function grainTexture(){
 const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true}),img=x.createImageData(W,H),d=img.data;
 const r=seeded(7),T=4096,tab=Float32Array.from({length:T},()=>r());
 const n1=t=>{const i=Math.floor(t),f=t-i,a=tab[((i%T)+T)%T],b=tab[(((i+1)%T)+T)%T],s=f*f*(3-2*f);return a+(b-a)*s;};
 const dark=[50,30,25],mid=[106,68,54],light=[146,98,76];
 // the grain is a function of one coordinate (height, warped round the drum): tabulate it once, then look it up
 const N=16384,lo=-.02,span=1.04,lut=new Uint8ClampedArray(N*3);
 for(let k=0;k<N;k++){const t=lo+span*k/N,fig=n1(t*7+3),line=n1(t*95+11),fine=n1(t*310+5),band=Math.pow(Math.abs(Math.sin((t*38+fig*1.7)*Math.PI)),6);
  let q=.34+.26*fig+.22*line+.12*fine-.12*band;q=Math.max(0,Math.min(1,q));
  for(let j=0;j<3;j++)lut[k*3+j]=q<.5?dark[j]+(mid[j]-dark[j])*q*2:mid[j]+(light[j]-mid[j])*(q-.5)*2;}
 const warp=new Float32Array(W),s17=new Float32Array(W),c17=new Float32Array(W),sv=new Float32Array(H),cv=new Float32Array(H);
 for(let u=0;u<W;u++){const p=u/W*tau;warp[u]=.0045*Math.sin(p*2+1.3)+.0028*Math.sin(p*5+.4)+.0016*Math.sin(p*11+2.2);s17[u]=.0018*Math.sin(p*17);c17[u]=.0018*Math.cos(p*17);}
 for(let y=0;y<H;y++){sv[y]=Math.cos(y/H*40);cv[y]=Math.sin(y/H*40);}
 for(let y=0;y<H;y++){const v=y/H;let i=y*W*4;
  for(let u=0;u<W;u++,i+=4){const t=v+warp[u]+s17[u]*sv[y]+c17[u]*cv[y],k=Math.max(0,Math.min(N-1,((t-lo)/span*N)|0))*3;d[i]=lut[k];d[i+1]=lut[k+1];d[i+2]=lut[k+2];d[i+3]=255;}}
 x.putImageData(img,0,0);
 // pores: short dark dashes along the grain
 x.globalAlpha=.22;x.strokeStyle='#1c0b06';x.beginPath();for(let k=0;k<2600;k++){const px=r()*W,py=r()*H,l=3+r()*12;x.moveTo(px,py);x.lineTo(px+l,py+(r()-.5)*.8);if(px+l>W){x.moveTo(px-W,py);x.lineTo(px+l-W,py);}}x.lineWidth=1;x.stroke();
 x.globalAlpha=1;
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.MirroredRepeatWrapping;t.anisotropy=4;return t;
}
// Asanoha (hemp-leaf) kumiko: the triangle grid and the spokes from each corner to the centre, cut strips with an eased
// top edge (light) and a shaded lower edge; transparent between. One period: 2a wide, a*sqrt(3) tall.
function kumikoTexture(){
 const a=128,W=2*a,H=Math.round(a*SQ3),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});
 const h=a*SQ3/2,pt=(i,j)=>[i*a+(j&1?a/2:0),j*h*(H/(a*SQ3))];
 const segs=[];
 for(let j=-2;j<=3;j++)for(let i=-2;i<=3;i++){const o=j&1;
  for(const tri of [[pt(i,j),pt(i+1,j),pt(i+o,j+1)],[pt(i+o,j+1),pt(i+1+o,j+1),pt(i+1,j)]]){
   const cx=(tri[0][0]+tri[1][0]+tri[2][0])/3,cy=(tri[0][1]+tri[1][1]+tri[2][1])/3;
   for(let k=0;k<3;k++){segs.push([tri[k],tri[(k+1)%3],1]);segs.push([tri[k],[cx,cy],0]);}}}
 const pass=(w,col,dy)=>{x.strokeStyle=col;x.lineCap='round';for(const [p,q,edge] of segs){x.lineWidth=w*(edge?1:.72);x.beginPath();x.moveTo(p[0],p[1]+dy);x.lineTo(q[0],q[1]+dy);x.stroke();}};
 pass(14,'#4a2c18',1.6);pass(11,'#a3754a',0);pass(4.5,'#d6ae7c',-2.2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}
// ---------- geometry ----------
function grid(nI,nJ,fn,expect,kind,shade=1){
 const pos=new Float32Array(nI*nJ*3),uv=new Float32Array(nI*nJ*2),idx=[];
 for(let i=0;i<nI;i++)for(let j=0;j<nJ;j++){const q=fn(i,j),k=i*nJ+j;pos.set([q.x,q.y,q.z],k*3);uv.set([q.u,q.v],k*2);}
 for(let i=0;i<nI-1;i++)for(let j=0;j<nJ-1;j++){const a=i*nJ+j,b=(i+1)*nJ+j,c=b+1,d=a+1;idx.push(a,b,d,b,c,d);}
 // face the expected way (checked on the middle quad)
 const mi=Math.floor((nI-1)/2),mj=Math.floor((nJ-1)/2),A=mi*nJ+mj,B=(mi+1)*nJ+mj,D=A+1,P=k=>new THREE.Vector3(pos[k*3],pos[k*3+1],pos[k*3+2]);
 const fnorm=P(B).sub(P(A)).cross(P(D).sub(P(A)));if(fnorm.dot(expect)<0)for(let k=0;k<idx.length;k+=3){const t=idx[k+1];idx[k+1]=idx[k+2];idx[k+2]=t;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 g.setAttribute('kind',new THREE.BufferAttribute(new Float32Array(nI*nJ).fill(kind),1));g.setAttribute('shade',new THREE.BufferAttribute(new Float32Array(nI*nJ).fill(shade),1));
 return g;
}
const steps=(a,b,step)=>{const n=Math.max(1,Math.ceil(Math.abs(b-a)/step));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);};
// wall-following point: arc length s, outward offset d, height y
function W(s,d,y){const w=wallAt(s);return {x:w.p[0]+w.n[0]*d,y,z:w.p[1]+w.n[1]*d,n:w.n};}
const OUT=s=>{const w=wallAt(s);return new THREE.Vector3(w.n[0],0,w.n[1]);};
// a sweep of a (d, y) profile along the wall between arc lengths s0 and s1
function sweep(s0,s1,prof,{kind=0,shade=1,step=.09,uv='h',expect,v0=0}={}){
 const S=steps(s0,s1,step),mid=(s0+s1)/2;
 return grid(S.length,prof.length,(i,j)=>{const [d,y]=prof[j],q=W(S[i],d,y);
  const [u,v]=uv==='h'?[S[i]/6,(y-BOX.ground)/BOX.grainSpan+v0]:uv==='v'?[(y-BOX.ground)/6+v0,(S[i]-s0)/BOX.grainSpan+.31]:uv(S[i],d,y);return {...q,u,v};},expect||OUT(mid),kind,shade);
}
export function createMusicBox({scene,camera}){
 const t0=performance.now();
 const group=new THREE.Group();group.name='VF7 walnut music box';group.userData.static_decoration=true;
 camera.updateMatrixWorld(true);const fwd=camera.getWorldDirection(new THREE.Vector3());const face=[-fwd.x,-fwd.z];{const l=Math.hypot(...face);face[0]/=l;face[1]/=l;}
 // the front centre as the viewer sees it: the lowest point of the lip on screen
 let screenFront=null;{const L=wallLoop(),v=new THREE.Vector3();let best=Infinity;for(let i=0;i<L.n;i+=2){const p=L.pts[i];v.set(p[0],BOX.top,p[1]).project(camera);if(v.y<best){best=v.y;screenFront=i*L.ds;}}}
 const layout=wallBays(face,screenFront),[A0,A1]=layout.arc;
 const rnd=seeded(23),parts=[],front=[],stats={};let tag='misc';
 const add=g=>{parts.push(g);stats[tag]=(stats[tag]||0)+(g.index?g.index.count:g.attributes.position.count)/3;return g;};
 const {top,lipLow,wallLow,baseLow,ground,panelTop,panelBottom,recess,latticeFront,latticeBack,kumiko}=BOX;
 // --- moulded lip (ogee roundover, cove, bead carrying the brass inlay, fillet into the wall) and its top face
 const lipProf=[[-.55,top-.005],[.10,top-.005],[.14,top-.03],[.148,top-.07],[.118,top-.112],[.094,top-.15],[.104,top-.17],[.104,top-.198],[.055,top-.25],[0,lipLow]];
 tag='lip';add(sweep(A0-.6,A1+.6,lipProf,{step:.2}));
 add(sweep(A0-.6,A1+.6,[[.1065,top-.172],[.1065,top-.196]],{kind:KIND.brass,step:.15,uv:(s,d,y)=>[s,y]}));
 // --- base moulding (bead, cove, torus, plinth step)
 const baseProf=[[0,wallLow],[.028,wallLow-.03],[.034,wallLow-.08],[.11,wallLow-.17],[.172,wallLow-.26],[.17,wallLow-.35],[.198,wallLow-.43],[.19,wallLow-.53],[.16,baseLow]];
 tag='base';add(sweep(A0-.6,A1+.6,baseProf,{step:.2,v0:.13}));
 // --- UI6a: the waist between the panel band and the taller plain plinth: a small bead over a fillet, a hair of brass
 const {waist}=BOX,waistProf=[[0,waist+.07],[.018,waist+.06],[.046,waist+.03],[.054,waist],[.046,waist-.03],[.02,waist-.055],[0,waist-.065]];
 tag='waist';add(sweep(A0-.6,A1+.6,waistProf,{step:.2,v0:.05}));
 add(sweep(A0-.6,A1+.6,[[.0555,waist+.008],[.0555,waist-.008]],{kind:KIND.brass,step:.15,uv:(s,d,y)=>[s,y]}));
 // --- frame-and-panel wall
 const panel=(s0,s1,yT,yB,list,{faceTop=lipLow,faceBottom=wallLow,glowSeed=0,depth=recess,lattice=true,level=1}={})=>{
  const vb=0,ko=[rnd(),rnd()];// one continuous grain round the wall: the panels are cut into it
  if(faceTop>yT)list.push(sweep(s0,s1,[[0,faceTop],[0,yT]],{v0:vb}));
  if(yB>faceBottom)list.push(sweep(s0,s1,[[0,yB],[0,faceBottom]],{v0:vb}));
  // recess: chamfer then a step down to the paper, mitred at the corners (offsets per profile row)
  const off=[0,.03,.036],dep=[0,-.02,-depth],nS=Math.max(2,Math.ceil((s1-s0)/.16)+1),nY=Math.max(2,Math.ceil((yT-yB)/.3)+1),lerp=(a,b,t)=>a+(b-a)*t;
  for(const [yE,sgy,sh] of [[yT,-1,.8],[yB,1,.95]])list.push(grid(nS,3,(i,j)=>{const S=lerp(s0+off[j],s1-off[j],i/(nS-1)),q=W(S,dep[j],yE+sgy*off[j]);return {...q,u:S/6,v:(q.y-ground)/BOX.grainSpan};},new THREE.Vector3(0,sgy,0).add(OUT((s0+s1)/2)),0,sh));
  for(const side of [0,1]){const se=side?s1:s0,sg=side?-1:1,w=wallAt(se),t=new THREE.Vector3(-w.n[1],0,w.n[0]).multiplyScalar(sg).add(OUT(se).multiplyScalar(.3));
   list.push(grid(3,nY,(i,j)=>{const S=se+sg*off[i],y=lerp(yB+off[i],yT-off[i],j/(nY-1)),q=W(S,dep[i],y);return {...q,u:(y-ground)/6,v:S/BOX.grainSpan};},t,0,.7));}
  const i0=s0+off[2],i1=s1-off[2],y0=yB+off[2],y1=yT-off[2];
  // paper backing (glows) and the lattice in two layers: lit front strips, and a darker layer behind that shows
  // the strips' depth at an angle.
  list.push(sweep(i0,i1,[[-depth,y1],[-depth,y0]],{kind:KIND.paper,shade:level,step:.15,uv:(s,d,y)=>[(s-i0)/(i1-i0),(y-y0)/(y1-y0)+glowSeed]}));
  if(!lattice)return {i0,i1,y0,y1};
  const ku=(s,d,y)=>[(s-i0)/(2*kumiko)+ko[0],(y-y0)/(kumiko*SQ3)+ko[1]];
  list.push(sweep(i0,i1,[[-latticeFront,y1],[-latticeFront,y0]],{kind:KIND.lattice,uv:ku,step:.12}));
  list.push(sweep(i0,i1,[[-latticeBack,y1],[-latticeBack,y0]],{kind:KIND.lattice,shade:.42,uv:(s,d,y)=>{const[u,v]=ku(s,d,y);return [u+.004,v-.006];},step:.12}));
 };
 // --- brass hardware: screws, L-shaped corner brackets on panel frames, hinges and a knob on the door-like panels
 const screw=(S,y,shade=.8)=>{const w=wallAt(S),n=new THREE.Vector3(w.n[0],0,w.n[1]),c=new THREE.Vector3(w.p[0],y,w.p[1]).addScaledVector(n,.014);
  const g=new THREE.SphereGeometry(.026,6,2,0,tau,0,Math.PI/2);g.rotateX(Math.PI/2);g.scale(1,1,.55);
  const m=new THREE.Matrix4().lookAt(new THREE.Vector3(),n.clone().negate(),new THREE.Vector3(0,1,0));g.applyMatrix4(m);g.translate(c.x,c.y,c.z);
  g.deleteAttribute('uv');g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));tagged(g,KIND.brass,shade);add(g);};
 const plate=(sa,sb,ya,yb,shade)=>add(grid(2,2,(i,j)=>{const S=i?Math.max(sa,sb):Math.min(sa,sb),y=j?Math.min(ya,yb):Math.max(ya,yb),q=W(S,.012,y);return {...q,u:S,v:y};},OUT((sa+sb)/2),KIND.brass,shade));
 // corner (sE,yE) of a panel opening; sx: +1 at the low-s edge, -1 at the high-s edge; sy: -1 at the top, +1 at the bottom
 const bracket=(sE,yE,sx,sy,shade=.86)=>{tag='hardware';const g=.03,w=.055,Lh=.3,Lv=.26,so=sE-sx*g,yo=yE-sy*g;
  plate(so-sx*w,so+sx*Lh,yo,yo-sy*w,shade);plate(so,so-sx*w,yo,yo+sy*Lv,shade);screw(so-sx*w/2,yo-sy*w/2,shade*.9);};
 const brackets=(s0,s1,yT,yB,which=[1,1,1,1])=>{const c=[[s0,yT,1,-1],[s1,yT,-1,-1],[s0,yB,1,1],[s1,yB,-1,1]];c.forEach((q,i)=>{if(which[i])bracket(...q,.8+.14*rnd());});};
 // a door-like panel: two hinges (leaf on the frame, knuckle barrel at the edge) on its hinge side, a knob opposite
 const doorHardware=(b,yT,yB)=>{tag='hardware';const low=b.door==='low',sh=low?b.s0:b.s1,out=low?-1:1,sk=low?b.s1:b.s0;
  for(const y of [yT-.42,yB+.42]){plate(sh+out*.03,sh+out*.2,y+.15,y-.15,.9);screw(sh+out*.13,y+.08,.8);screw(sh+out*.13,y-.08,.8);
   place(new THREE.CylinderGeometry(.03,.03,.32,8),sh+out*.012,.03,y,KIND.brass,.95);}
  const sKn=sk-out*.13,yK=(yT+yB)/2;plate(sKn-.045,sKn+.045,yK+.13,yK-.13,.85);
  place(lathe([[0,0],[.035,0],[.035,.02],[.02,.04],[.045,.08],[.04,.11],[0,.115]],10).rotateX(Math.PI/2),sKn,.012,yK,KIND.brass,1);};
// placed solids: a geometry built around the origin (x along the wall tangent, y up, z outward) set on the wall
 const place=(g,S,d,y,kind,shade=1)=>{const w=wallAt(S),n=new THREE.Vector3(w.n[0],0,w.n[1]),t=new THREE.Vector3(w.n[1],0,-w.n[0]),m=new THREE.Matrix4().makeBasis(t,new THREE.Vector3(0,1,0),n);// right-handed: x = up x n
  m.setPosition(w.p[0]+w.n[0]*d,y,w.p[1]+w.n[1]*d);g.applyMatrix4(m);if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));tagged(g,kind,shade);return add(g);};
 const lathe=(prof,seg)=>new THREE.LatheGeometry(prof.map(([r,y])=>new THREE.Vector2(r,y)),seg);
 // the winding crank on the west side: a brass boss and shaft, a flat brass arm, a turned walnut handle
 const crank=(b)=>{tag='crank';const S=b.crank,y=-2.95,K1=2.4;const cplace=(g,...a)=>place(g.scale(K1,K1,K1),...a);
  cplace(lathe([[0,0],[.17,0],[.17,.025],[.13,.05],[.07,.06],[.05,.07],[.048,.36],[0,.37]],14).rotateX(Math.PI/2),S,.012,y,KIND.brass,.95);
  const arm=new THREE.BoxGeometry(.075,.7,.045);arm.translate(0,-.31,0);arm.rotateZ(-.42);arm.translate(0,0,.36);cplace(arm,S,.012,y,KIND.brass,.9);
  const end=new THREE.Vector3(0,-.62,0).applyAxisAngle(new THREE.Vector3(0,0,1),-.42),hx=end.x,hy=end.y;
  cplace(lathe([[0,0],[.045,0],[.05,.03],[.075,.1],[.085,.18],[.07,.25],[.035,.28],[0,.285]],12).rotateX(Math.PI/2).translate(hx,hy,.385),S,.012,y,KIND.wood,.85);
  cplace(lathe([[0,.36],[.055,.36],[.055,.39],[0,.39]],12).rotateX(Math.PI/2).translate(hx,hy,.0),S,.012,y,KIND.brass,1);};
 // the front window onto the mechanism: a deep recess lit from behind, the pinned cylinder on brass bearings and the
 // steel comb under it, a brass bezel; plain walnut below
 const windowBay=(b)=>{tag='window';const wt=-1.46,wb=-3.62,dep=.62;
  panel(b.s0,b.s1,wt,wb,{push:add},{faceBottom:wb,depth:dep,lattice:false,glowSeed:.08});
  add(sweep(b.s0,b.s1,[[0,wb],[0,wallLow]],{}));
  add(sweep(b.s0-.04,b.s1+.04,[[.009,wt+.045],[.009,wt]],{kind:KIND.brass,uv:(S,d,y)=>[S,y]}));add(sweep(b.s0-.04,b.s1+.04,[[.009,wb],[.009,wb-.045]],{kind:KIND.brass,uv:(S,d,y)=>[S,y]}));
  for(const [se,sg] of [[b.s0,-1],[b.s1,1]])add(sweep(Math.min(se,se+sg*.04),Math.max(se,se+sg*.04),[[.009,wt],[.009,wb]],{kind:KIND.brass,uv:(S,d,y)=>[S,y],step:.02}));
  const S=(b.s0+b.s1)/2,len=b.s1-b.s0-.62,cy=(wt+wb)/2+.06,cd=-.3,r=.31;
  const cyl=new THREE.CylinderGeometry(r,r,len,24,1,true).rotateZ(Math.PI/2);{const uv=cyl.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k),uv.getY(k));}place(cyl,S,cd,cy,KIND.cylinder,1);
  for(const sx of [-1,1]){place(new THREE.CylinderGeometry(r*1.06,r*1.06,.05,24).rotateZ(Math.PI/2).translate(sx*len/2,0,0),S,cd,cy,KIND.brass,.85);
   place(new THREE.BoxGeometry(.09,.5,.42).translate(sx*(len/2+.09),-.12,0),S,cd-.03,cy,KIND.brass,.7);}
  const comb=new THREE.BoxGeometry(len*.86,.07,.34);comb.translate(0,-r-.17,.05);place(comb,S,cd,cy,KIND.steel,.5);
  const teeth=[];const nT=36;for(let k=0;k<nT;k++){const t=new THREE.BoxGeometry(len*.86/nT*.62,.035,.26-.1*(k/nT));t.translate(-len*.43+len*.86*(k+.5)/nT,-r-.12,-.14+.05*(k/nT));teeth.push(t);}
  place(mergeGeometries(teeth),S,cd,cy,KIND.steel,1);};
 for(const b of layout.bays){tag='wall';
  if(b.type==='field'){add(sweep(b.s0,b.s1,[[0,lipLow],[0,wallLow]],{step:.16}));if(b.crank!=null)crank(b);continue;}
  if(b.type==='panel'){const door=!!b.door,yT=door?panelTop:BOX.sidePanelTop,yB=door?panelBottom:BOX.sidePanelBottom;tag='panels';
   panel(b.s0,b.s1,yT,yB,{push:add},{level:b.level??1});
   if(door){doorHardware(b,yT,yB);brackets(b.s0,b.s1,yT,yB,b.door==='low'?[0,1,0,1]:[1,0,1,0]);}else brackets(b.s0,b.s1,yT,yB);continue;}
  if(b.type==='window'){windowBay(b);continue;}
  // the drawer bay: the mouth under the lip; plain walnut below
  const [m0,m1]=[b.s0,b.s1];
  add(sweep(m0,m1,[[0,MOUTH.bottom],[0,wallLow]],{}));
  // the cavity behind the drawer front (seen only while the drawer is out): dark walnut floor, ceiling, ends, back
  tag='drawerbay';const dIn=-1.25;
  add(sweep(m0,m1,[[0,MOUTH.bottom],[dIn,MOUTH.bottom]],{shade:.32,expect:new THREE.Vector3(0,1,0)}));
  add(sweep(m0,m1,[[0,MOUTH.top],[dIn,MOUTH.top]],{shade:.2,expect:new THREE.Vector3(0,-1,0)}));
  add(sweep(m0,m1,[[dIn,MOUTH.top],[dIn,MOUTH.bottom]],{shade:.12}));
  for(const [se,sg] of [[m0,1],[m1,-1]]){const w=wallAt(se),t=new THREE.Vector3(-w.n[1],0,w.n[0]).multiplyScalar(sg);add(grid(2,2,(i,j)=>{const q=W(se,i?dIn:0,j?MOUTH.bottom:MOUTH.top);return {...q,u:i,v:j};},t,0,.25));}
  // brass: the mouth's edge (sill and both jambs) and two runner rails on the cavity floor
  add(sweep(m0-.03,m1+.03,[[.006,MOUTH.bottom+.004],[.006,MOUTH.bottom-.032],[-.0,MOUTH.bottom-.032]],{kind:KIND.brass,uv:(s,d,y)=>[s,y]}));
  add(sweep(m0,m1,[[.006,MOUTH.bottom+.004],[-.09,MOUTH.bottom+.004]],{kind:KIND.brass,uv:(s,d,y)=>[s,d],expect:new THREE.Vector3(0,1,0)}));
  for(const [se,sg] of [[m0,-1],[m1,1]])add(sweep(se+sg*.0,se+sg*.032,[[.006,MOUTH.top],[.006,MOUTH.bottom]],{kind:KIND.brass,uv:(s,d,y)=>[s,y],step:.02}));
  for(const z of [MOUTH.zFront-.07-.1,MOUTH.zBack+.07+.1]){const x1=wallEastX(z),g=new THREE.BoxGeometry(1.3,.03,.06);g.translate(x1-.7,MOUTH.bottom+.015,z);tagged(g,KIND.brass,.85);add(g);}
  layout.mouthBay={m0,m1};
 }
 // --- six turned feet (bun feet with a brass collar)
 tag='feet';const FH=baseLow-ground,fy=o=>baseLow-o/.52*FH;   // the VF7 bun (0.52 tall) scaled to the new foot height
 const footProf=[[.30,baseLow+.012],[.30,fy(.05)],[.245,fy(.07)],[.225,fy(.10)],[.27,fy(.15)],[.33,fy(.23)],[.345,fy(.30)],[.32,fy(.38)],[.27,fy(.44)],[.255,ground+.025],[.265,ground+.01],[.255,ground]].map(([r,y])=>[r*1.42,y]);
 const feet=[];
 for(const deg of [62,118,8,172,232,308]){
  const a=deg*Math.PI/180,s=nearestS(BOX.cx+Math.cos(a)*20,BOX.cz+Math.sin(a)*20),w=wallAt(s),c=[w.p[0]-w.n[0]*.24,w.p[1]-w.n[1]*.24];feet.push(c);
  const g=new THREE.LatheGeometry(footProf.slice().reverse().map(([r,y])=>new THREE.Vector2(r,y)),14);g.translate(c[0],0,c[1]);tagged(g,KIND.wood,.82);
  const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*.35+deg/360,(g.attributes.position.getY(k)-ground)/BOX.grainSpan*3+.2);add(g);
  const ring=new THREE.TorusGeometry(.232*1.42,.022,4,16).rotateX(Math.PI/2);ring.translate(c[0],fy(.085),c[1]);ring.deleteAttribute('uv');ring.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(ring.attributes.position.count*2),2));tagged(ring,KIND.brass,.9);add(ring);
 }
 // --- the drawer's bow front, closed (a separate mesh the far-sea view slides out)
 if(layout.mouthBay){const {m0,m1}=layout.mouthBay,c=MOUTH.clear,f0=m0+c,f1=m1-c,yT=MOUTH.top-c,yB=MOUTH.bottom+c,fr=.1,mid=(f0+f1)/2,cw=.5,T=MOUTH.front;
  const L=[];
  panel(f0+fr,mid-cw/2,yT-fr,yB+fr,L,{faceTop:yT,faceBottom:yB});panel(mid+cw/2,f1-fr,yT-fr,yB+fr,L,{faceTop:yT,faceBottom:yB});
  L.push(sweep(f0,f0+fr,[[0,yT],[0,yB]],{uv:'v',v0:.21,step:.05}),sweep(f1-fr,f1,[[0,yT],[0,yB]],{uv:'v',v0:.37,step:.05}));
  L.push(sweep(mid-cw/2,mid+cw/2,[[0,yT],[0,yB]],{uv:'v',v0:.55}));
  L.push(sweep(f0,f1,[[0,yT],[-T,yT]],{expect:new THREE.Vector3(0,1,0),shade:.9}));
  L.push(sweep(f0,f1,[[0,yB],[-T,yB]],{expect:new THREE.Vector3(0,-1,0),shade:.6}));
  for(const [se,sg] of [[f0,-1],[f1,1]]){const w=wallAt(se),t=new THREE.Vector3(-w.n[1],0,w.n[0]).multiplyScalar(sg);L.push(grid(2,2,(i,j)=>{const q=W(se,i?-T:0,j?yB:yT);return {...q,u:i*.02,v:j*.1};},t,0,.75));}
  // a brass ring pull on a round rose at the centre block
  {const w=wallAt(mid),n=new THREE.Vector3(w.n[0],0,w.n[1]),cy=(yT+yB)/2+.04,c=new THREE.Vector3(w.p[0],cy,w.p[1]),m=new THREE.Matrix4().lookAt(new THREE.Vector3(),n.clone().negate(),new THREE.Vector3(0,1,0));
   const rose=new THREE.CylinderGeometry(.075,.085,.02,18).rotateX(Math.PI/2);rose.applyMatrix4(m);rose.translate(...c.clone().addScaledVector(n,.01).toArray());rose.deleteAttribute('uv');rose.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(rose.attributes.position.count*2),2));tagged(rose,KIND.brass,.95);L.push(rose);
   const ring=new THREE.TorusGeometry(.085,.014,6,20);ring.translate(0,-.085,0);ring.rotateX(-.35);ring.applyMatrix4(m);ring.translate(...c.clone().addScaledVector(n,.03).toArray());ring.deleteAttribute('uv');ring.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(ring.attributes.position.count*2),2));tagged(ring,KIND.brass,1);L.push(ring);}
  front.push(...L);
 }
 // ---------- material ----------
 const grain=grainTexture(),kumi=kumikoTexture();
 const uniforms={uKumiko:{value:kumi},uGlow:{value:.5},uGlowColor:{value:new THREE.Color(1,.42,.12)},uGlint:{value:.75},uBounce:{value:.12},uBounceColor:{value:new THREE.Color(1,.62,.38)},uGlintDir:{value:[new THREE.Vector3(0,1,0),new THREE.Vector3(0,1,0)]},
  uBrass:{value:new THREE.Color('#c7984a')},uPatina:{value:new THREE.Color('#6b4f2c')},uLattice:{value:new THREE.Color('#8a5c38')},uPaper:{value:new THREE.Color('#7d6a52')}};
 const material=new THREE.MeshStandardMaterial({name:'VF7 music box',map:grain,bumpMap:grain,bumpScale:1.6,roughness:.62,metalness:0,alphaTest:.5,alphaToCoverage:true});
 material.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float kind;attribute float shade;varying float vKind;varying float vShade;varying vec2 vRawUv;varying float vWorldY;')
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvKind=kind;vShade=shade;vRawUv=uv;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvWorldY=(modelMatrix*vec4(transformed,1.)).y;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying float vKind;varying float vShade;varying vec2 vRawUv;varying float vWorldY;uniform sampler2D uKumiko;uniform float uGlow,uGlint,uBounce;uniform vec3 uBounceColor,uGlowColor,uBrass,uPatina,uLattice,uPaper;uniform vec3 uGlintDir[2];
float vfHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vfNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vfHash(i),vfHash(i+vec2(1,0)),f.x),mix(vfHash(i+vec2(0,1)),vfHash(i+vec2(1,1)),f.x),f.y);}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
float vfGrain=dot(diffuseColor.rgb,vec3(.3,.5,.2));
if(vKind<.5){diffuseColor.rgb*=vShade;}
else if(vKind<1.5){float n=vfNoise(vRawUv*vec2(9.,9.))*.6+vfNoise(vRawUv*vec2(41.,37.))*.4;float wear=(1.-vShade);diffuseColor.rgb=mix(uBrass,uPatina,clamp(wear*(.55+.7*n)-.1,0.,1.))*(.9+.2*n);}
else if(vKind<2.5){vec4 k=texture2D(uKumiko,vRawUv);diffuseColor.rgb=uLattice*k.rgb*1.6*vShade;diffuseColor.a=k.a;}
else if(vKind<3.5){diffuseColor.rgb=mix(vec3(.80,.74,.62),uPaper,clamp(uGlow*3.,0.,1.))*(.92+.08*vfNoise(vRawUv*vec2(60.,40.)));}
else if(vKind<4.5){diffuseColor.rgb=vec3(.52,.53,.55)*vShade;}
else{vec2 q=vRawUv*vec2(46.,30.);vec2 c=floor(q);float pin=step(.6,vfHash(c))*(1.-smoothstep(.16,.26,length(fract(q)-.5)));diffuseColor.rgb=mix(uBrass*.95,vec3(.86,.84,.78),pin);}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=vKind<.5?mix(.74,.5,smoothstep(.04,.2,vfGrain)):vKind<1.5?mix(.30,.62,1.-vShade):vKind<2.5?.66:vKind<3.5?.92:vKind<4.5?.28:.32;`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
metalnessFactor=(vKind>.5&&vKind<1.5)?mix(.62,.35,1.-vShade):vKind>3.5?.7:0.;`)
   .replace('#include <normal_fragment_maps>',`if(vKind<.5){normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
if(vKind>2.5&&vKind<3.5){vec2 q=(vRawUv-vec2(.5,.3))*vec2(1.25,1.);float d=length(q);float shape=(.18+.82*exp(-d*d*4.2))*(.8+.2*vfNoise(vRawUv*vec2(5.,4.)+vShade*7.))*(1.-.25*smoothstep(.55,1.,vRawUv.y));totalEmissiveRadiance=uGlowColor*uGlow*1.05*vShade*shape;}
else if(vKind>1.5&&vKind<2.5){totalEmissiveRadiance=uGlowColor*uGlow*.06*vShade+diffuseColor.rgb*uBounceColor*uBounce*.35;}
else if(vKind<.5){vec3 vfV=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);float rim=pow(1.-clamp(dot(normal,vfV),0.,1.),2.5);totalEmissiveRadiance=diffuseColor.rgb*uBounceColor*uBounce*((.5+.5*smoothstep(-6.4,-.9,vWorldY))+.9*rim);}
else if(vKind>.5&&(vKind<1.5||vKind>3.5)){vec3 vfV=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);vec3 R=(vec4(reflect(-vfV,normal),0.)*viewMatrix).xyz;
 float g=pow(max(0.,dot(R,uGlintDir[0])),90.)+pow(max(0.,dot(R,uGlintDir[1])),90.);float room=(smoothstep(-.7,.5,R.y)*.42+.12)*(.75+.5*vfNoise(vRawUv*vec2(3.,17.)));
 totalEmissiveRadiance=diffuseColor.rgb*(room+g*uGlint*2.2)*vec3(1.,.82,.58);if(vKind>3.5)totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.),uGlowColor*1.6,.6)*max(uGlow,.3)*.8;}`);
 };
 material.customProgramCacheKey=()=>'vf7-music-box';
 const body=new THREE.Mesh(mergeGeometries(parts),material);body.name='VF7 music box body';body.receiveShadow=true;body.castShadow=false;group.add(body);
 let drawerFront=null;if(front.length){drawerFront=new THREE.Mesh(mergeGeometries(front),material);drawerFront.name='VF7 music box drawer front';drawerFront.receiveShadow=true;drawerFront.castShadow=false;group.add(drawerFront);}
 for(const g of [...parts,...front])g.dispose();
 // --- soft contact shadow on the ground: the footprint blurred, slightly away from the key light, darker under each foot
 const L0=wallLoop();let xmin=1e9,xmax=-1e9,zmin=1e9,zmax=-1e9;for(const p of L0.pts){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);zmin=Math.min(zmin,p[1]);zmax=Math.max(zmax,p[1]);}
 const pad=2.6;xmin-=pad;xmax+=pad;zmin-=pad;zmax+=pad;
 let shadowMesh=null;{const S=512,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true}),X=v=>(v-xmin)/(xmax-xmin)*S,Z=v=>(v-zmin)/(zmax-zmin)*S;
  x.fillStyle='#000';x.fillRect(0,0,S,S);x.filter='blur(22px)';x.fillStyle='rgb(150,150,150)';x.beginPath();L0.pts.forEach((p,i)=>{const px=X(p[0]+.25),pz=Z(p[1]-.18);i?x.lineTo(px,pz):x.moveTo(px,pz);});x.closePath();x.fill();
  x.filter='blur(5px)';x.fillStyle='rgb(230,230,230)';for(const f of feet){x.beginPath();x.ellipse(X(f[0]+.04),Z(f[1]-.03),.36/(xmax-xmin)*S*1.25,.36/(zmax-zmin)*S*1.25,0,0,tau);x.fill();}
  const t=new THREE.CanvasTexture(c);const m=new THREE.MeshBasicMaterial({color:0x07050b,transparent:true,opacity:.78,alphaMap:t,depthWrite:false});
  const g=new THREE.PlaneGeometry(xmax-xmin,zmax-zmin).rotateX(-Math.PI/2);shadowMesh=new THREE.Mesh(g,m);shadowMesh.position.set((xmin+xmax)/2,ground+.002,(zmin+zmax)/2);shadowMesh.name='VF7 music box contact shadow';shadowMesh.renderOrder=-1;shadowMesh.layers.set(1);group.add(shadowMesh);}
 scene.add(group);
 // --- glints: one warm highlight on the brass lip in each lower corner of the default view (a reflection of the
 // lit room, aimed through the moulding's roundover at the arc lengths the corners show)
 const V=new THREE.Vector3(-fwd.x,-fwd.y,-fwd.z).normalize();
 function aimGlint(k,s,tilt){const w=wallAt(s),n=new THREE.Vector3(w.n[0]*Math.cos(tilt),Math.sin(tilt),w.n[1]*Math.cos(tilt)).normalize();uniforms.uGlintDir.value[k].copy(V.clone().negate().reflect(n)).normalize();}
 const corner={left:null,right:null};
 // ---------- grade (called by the environment view every frame) ----------
 // The wall's and the lattice's average screen colour (sRGB) under each lighting state, measured from actual renders
 // of the front wall at 1440x900 (outputs/koyoi-2.0-qa/cp64/vf7/scripts/skies.mjs + measure.sh): the idle town's four
 // phases, and the seven show skies (grade 1). Blended like the lights (linear, by the same weights); the idle part
 // follows the house-light dip. Used only by boxProfile() for the console. Re-measure if the walnut or the lighting changes.
 const PALETTE={idle:{dawn:['#531c0e','#7b432c'],day:['#502112','#794c36'],dusk:['#4c1c0e','#723d22'],night:['#37140d','#592f16']},
  show:{dawn:['#61291b','#87523e'],day:['#462116','#6e4c3c'],dusk:['#40170c','#663721'],night:['#34130c','#542d17'],golden:['#471a0c','#704029'],festival:['#3e150a','#652e14'],moonlit:['#301008','#4d2c18']}};
 const linPal=Object.fromEntries(Object.entries(PALETTE).map(([k,t])=>[k,Object.fromEntries(Object.entries(t).map(([s,c])=>[s,c.map(h=>new THREE.Color(h))]))]));
 const state={glow:0,wood:'#57270e',lattice:'#8b5c38',weights:null};
 const lin=new THREE.Color(),lin2=new THREE.Color(),mixc=new THREE.Color(),acc=[new THREE.Color(),new THREE.Color()];
 const GLOW_TINT={festival:new THREE.Color(1,.36,.11),moonlit:new THREE.Color(1,.5,.2),golden:new THREE.Color(1,.46,.15)};
 function grade(weights,{house=1,g=0,phases=null}={}){
  const gl=boxGlow(weights)*(.55+.45*house);uniforms.uGlow.value=gl;state.glow=+Math.min(1,gl/BOX_GLOW.festival).toFixed(3);state.weights=weights;
  lin.setRGB(1,.42,.12);let tw=0;mixc.setRGB(0,0,0);for(const [k,c] of Object.entries(GLOW_TINT)){const w=weights?.[k]||0;if(w>0){mixc.r+=c.r*w;mixc.g+=c.g*w;mixc.b+=c.b*w;tw+=w;}}tw=Math.min(1,tw);lin.multiplyScalar(1-tw);lin.r+=mixc.r;lin.g+=mixc.g;lin.b+=mixc.b;uniforms.uGlowColor.value.copy(lin);
  uniforms.uBounce.value=boxBounce(weights)*(.7+.3*house);
  // the show palettes were measured with each show's own house lights; only the idle part follows the house dip
  const blend=(table,ws,i,out)=>{out.setRGB(0,0,0);let n=0;for(const [st,w] of Object.entries(ws||{})){const c=table[st];if(!c||!(w>0))continue;out.r+=c[i].r*w;out.g+=c[i].g*w;out.b+=c[i].b*w;n+=w;}return n>0?out.multiplyScalar(1/n):out.copy(table.dusk[i]);};
  for(let i=0;i<2;i++){blend(linPal.idle,phases||weights,i,acc[i]).multiplyScalar(house*(1-g));if(g>0)acc[i].add(blend(linPal.show,weights,i,lin2).multiplyScalar(g));}
  state.wood='#'+acc[0].getHexString();state.lattice='#'+acc[1].getHexString();
 }
 grade({dusk:1});
 // the warm glint on the brass inlay in each lower corner of the default view: the inlay's normal is horizontal, so
 // the glint direction is the view reflected about the wall normal at the corner panel's middle
 {const bl=layout.bays.find(b=>b.corner==='left'),br=layout.bays.find(b=>b.corner==='right');if(bl)aimGlint(0,(bl.s0+bl.s1)/2+.4,0);if(br)aimGlint(1,(br.s0+br.s1)/2,0);}
 // ---------- the console hook ----------
 const lipPts=[],basePts=[];{
  const f=s=>{const w=wallAt(s);return w.n[0]*face[0]+w.n[1]*face[1];};
  // the front half: between the two silhouettes (where the wall turns edge-on)
  let sBest=A0,best=-2;for(let s=A0;s<=A1;s+=.05){const v=f(s);if(v>best){best=v;sBest=s;}}
  let a=sBest,b=sBest;while(a>A0&&f(a-.02)>0)a-=.02;while(b<A1&&f(b+.02)>0)b+=.02;
  const N=72;for(let i=0;i<=N;i++){const s=a+(b-a)*i/N,w=wallAt(s);lipPts.push(new THREE.Vector3(w.p[0]+w.n[0]*.148,top-.06,w.p[1]+w.n[1]*.148));basePts.push(new THREE.Vector3(w.p[0]+w.n[0]*.19,baseLow+.03,w.p[1]+w.n[1]*.19));}
  corner.range=[a,b];
 }
 const P=new THREE.Vector3();
 function profile(){
  const Wd=typeof innerWidth==='number'?innerWidth:1440,Hd=typeof innerHeight==='number'?innerHeight:900;camera.updateMatrixWorld();
  const pr=list=>{const out=list.map(p=>{P.copy(p).project(camera);return [+((P.x+1)/2*Wd).toFixed(1),+((1-P.y)/2*Hd).toFixed(1)];});if(out[0][0]>out[out.length-1][0])out.reverse();return out;};
  return {lip:pr(lipPts),base:pr(basePts),wood:state.wood,lattice:state.lattice,glow:state.glow};
 }
 // the body's footprint (wall line with the base moulding) and its feet's ground, for framing the whole box
 const extent=()=>({loop:wallLoop().pts.filter((_,i)=>i%12===0).map(([x,z],i)=>{const w=wallLoop().nor[i*12];return [x+w[0]*.2,z+w[1]*.2];}),ground});
 const api={extent,buildMs:+(performance.now()-t0).toFixed(1),stats,group,body,drawerFront,shadow:shadowMesh,layout,uniforms,material,grade,profile,aimGlint,corner,state,resources:{grain,kumi},apex:drawerApex(),palette:PALETTE};
 scene.userData.musicBox=api;return api;
}
// helpers used above (hoisted)
function nearestS(x,z){const L=wallLoop(),a=Math.atan2(z-BOX.cz,x-BOX.cx);let best=0,err=1e9;for(let i=0;i<L.n;i++){const p=L.pts[i],b=Math.atan2(p[1]-BOX.cz,p[0]-BOX.cx)-a,e=Math.abs(Math.atan2(Math.sin(b),Math.cos(b)));if(e<err){err=e;best=i;}}return best*L.ds;}
function wallEastX(z){const L=wallLoop();let best=-Infinity;for(let i=0;i<L.n;i++){const a=L.pts[i],b=L.pts[(i+1)%L.n];if((a[1]<z)!==(b[1]<z)){const x=a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);if(x>best)best=x;}}return best;}
function tagged(g,kind,shade){const n=g.attributes.position.count;g.setAttribute('kind',new THREE.BufferAttribute(new Float32Array(n).fill(kind),1));g.setAttribute('shade',new THREE.BufferAttribute(new Float32Array(n).fill(shade),1));if(!g.index){const idx=[];for(let i=0;i<n;i++)idx.push(i);g.setIndex(idx);}return g;}
