// VF7: the shape of the walnut music box under the town (pure data, no three.js; shared by the view, the far-sea
// drawer and the tests). The body is a drum that follows the town's measured planted outline (cabinet-outline.mjs):
// a smoothed envelope of that outline carries the wall, so the soil lip and the rail stay exactly where they are while
// the few small jogs of the planted edge do not run down the wall as steps. World units, three.js axes (y up,
// +z toward the viewer). Heights: the moulded lip starts under the soil at the old plinth top (-0.70).
import {cabinetOutline} from './cabinet-outline.mjs';
export const BOX={cx:.02,cz:-1.37,top:-.70,
 lipLow:-1.04,      // underside of the moulded lip (top of the wall face)
 // UI6a: the wall is 6.0 units from lip to base (was 4.4: from the 43-degree camera the body read about 1/9 of the
 // disc's width, the approved box about 1/5). The panel band grows a little (doors 3.45 tall instead of 2.8); below it
 // a waist bead and a taller plain walnut plinth carry the extra height, so nothing on the wall looks stretched.
 panelTop:-1.40,panelBottom:-4.85,   // the recessed kumiko door panels (top and bottom rails are the rest of the wall)
 sidePanelTop:-1.62,sidePanelBottom:-4.62,   // the plain lit panels (no hinges) sit a little inside the doors' rails
 waist:-5.20,       // the waist bead between the panel band and the plinth
 wallLow:-6.15,     // bottom of the wall face (top of the base moulding)
 baseLow:-6.70,     // underside of the base moulding (top of the feet): lip to base 6.0 units
 ground:-7.36,      // the dark ground the feet stand on (feet 1.06x the VF7 turned bun)
 grainSpan:6.6,     // the walnut texture's vertical span (world units)
 recess:.11,latticeFront:.045,latticeBack:.072,
 kumiko:.82         // asanoha triangle side (world units)
};
// The far-sea drawer's mouth: right under the lip, as wide as the drawer and a little deeper than its box.
export const MOUTH={zBack:-4.65-.07,zFront:.85+.07,top:BOX.lipLow,bottom:-1.74,clear:.012,front:.12};
const K=720;
// The terrain's front embankment (the stone band under the station and the plaza front) reaches past the planted
// outline at its bottom edge; measured from the same GLB (district00_Terrain vertices below y=-0.3, max radius from
// the box centre per half-degree bucket). The wall encloses it, so the moulded lip runs under the band, not behind it.
export const TERRAIN_EXTENT={hash:'e111f627a4f2a6eb031f9009cf36df7d5bda071ac39061f966e157864d899b23',buckets:720,
 pts:[[115,11.398],[123,11.385],[124,11.131],[132,11.17],[141,11.154],[150,11.054],[159,11.051],[168,11.119],[177,11.306],[186,11.367],[194,11.418],[203,11.682],[211,11.742],[218,11.837],[219,12.028],[226,12.106]]};
function extentAt(k){const P=TERRAIN_EXTENT.pts;if(k<P[0][0]-1||k>P[P.length-1][0]+1)return 0;let i=0;while(i<P.length-2&&P[i+1][0]<k)i++;const [k0,r0]=P[i],[k1,r1]=P[i+1],u=Math.max(0,Math.min(1,(k-k0)/(k1-k0||1)));return r0+(r1-r0)*u+.03;}
function rayMax(cx,cz,a){
 const dx=Math.cos(a),dz=Math.sin(a);let best=0;
 for(let i=0;i<cabinetOutline.length;i++){
  const [ax,az]=cabinetOutline[i],[bx,bz]=cabinetOutline[(i+1)%cabinetOutline.length];
  const ex=bx-ax,ez=bz-az,den=dx*ez-dz*ex;if(Math.abs(den)<1e-12)continue;
  const wx=ax-cx,wz=az-cz,t=(wx*ez-wz*ex)/den,u=(wx*dz-wz*dx)/den;
  if(t>0&&u>=-1e-9&&u<=1+1e-9&&t>best)best=t;
 }
 return best;
}
const wrap=(i,n)=>((i%n)+n)%n;
function blur(r,sigma){
 const n=r.length,w=Math.ceil(sigma*3),k=[];let sum=0;for(let j=-w;j<=w;j++){const v=Math.exp(-j*j/(2*sigma*sigma));k.push(v);sum+=v;}
 return r.map((_,i)=>{let a=0;for(let j=-w;j<=w;j++)a+=r[wrap(i+j,n)]*k[j+w];return a/sum;});
}
let loopCache=null;
// The wall line: polar envelope of the outline about the box centre (dilated 2 degrees, then blurred while never
// falling inside the outline), resampled at even arc length. s runs counter-clockwise seen from above, from +x.
export function wallLoop(step=.05){
 if(loopCache&&loopCache.step===step)return loopCache;
 const {cx,cz}=BOX,r0=Array.from({length:K},(_,k)=>Math.max(rayMax(cx,cz,k/K*2*Math.PI),extentAt(k)));
 let r=r0.map((_,i)=>{let m=0;for(let j=-4;j<=4;j++)m=Math.max(m,r0[wrap(i+j,K)]);return m;});
 for(let it=0;it<4;it++)r=blur(r,6).map((v,i)=>Math.max(v,r0[i]));
 r=blur(r,1.5).map((v,i)=>Math.max(v,r0[i]+.004));
 const raw=r.map((v,k)=>{const a=k/K*2*Math.PI;return [cx+v*Math.cos(a),cz+v*Math.sin(a)];});
 // even arc length
 const cum=[0];for(let i=1;i<=K;i++){const a=raw[i-1],b=raw[i%K];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
 const len=cum[K],n=Math.round(len/step),pts=[];let j=0;
 for(let i=0;i<n;i++){const s=i*len/n;while(cum[j+1]<s)j++;const u=(s-cum[j])/(cum[j+1]-cum[j]),a=raw[j],b=raw[(j+1)%K];pts.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]);}
 const nor=pts.map((p,i)=>{const a=pts[wrap(i-1,n)],b=pts[wrap(i+1,n)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz);tx/=l;tz/=l;let nx=tz,nz=-tx;if(nx*(p[0]-cx)+nz*(p[1]-cz)<0){nx=-nx;nz=-nz;}return [nx,nz];});
 loopCache={step,len,n,pts,nor,ds:len/n,outlineGap:Math.max(...r.map((v,i)=>v-r0[i]))};return loopCache;
}
// Point and outward normal on the wall line at arc length s (wraps).
export function wallAt(s){
 const L=wallLoop(),x=wrap(s,L.len)/L.ds,i=Math.floor(x),u=x-i,a=L.pts[i%L.n],b=L.pts[(i+1)%L.n],na=L.nor[i%L.n],nb=L.nor[(i+1)%L.n];
 let nx=na[0]+(nb[0]-na[0])*u,nz=na[1]+(nb[1]-na[1])*u;const l=Math.hypot(nx,nz);
 return {p:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],n:[nx/l,nz/l]};
}
// The wall's east face at depth z (largest x where the wall line crosses z) and its arc length there.
export function wallEast(z){
 const L=wallLoop();let best=-Infinity,s=0;
 for(let i=0;i<L.n;i++){const a=L.pts[i],b=L.pts[(i+1)%L.n];if((a[1]<z)!==(b[1]<z)){const u=(z-a[1])/(b[1]-a[1]),x=a[0]+(b[0]-a[0])*u;if(x>best){best=x;s=(i+u)*L.ds;}}}
 return {x:best,s};
}
// The drawer's bow front, closed: its face lies on the wall between the mouth's ends; its most eastern point.
export function drawerApex(){let m=-Infinity;for(let k=0;k<=40;k++){const z=MOUTH.zBack+MOUTH.clear+(MOUTH.zFront-MOUTH.zBack-2*MOUTH.clear)*k/40;m=Math.max(m,wallEast(z).x);}return m;}
// Seven sky states -> how much the box breathes light through its paper (night low amber, day almost off).
export const BOX_GLOW={dawn:.06,day:.012,dusk:.2,night:.33,golden:.09,festival:.4,moonlit:.28};
// A soft warm bounce on the walnut (the lit town and the room spilling onto the box), so the grain and the moulded lip
// read as warm red-brown wood in every sky state; strongest when the key light is weakest.
export const BOX_BOUNCE={dawn:.07,day:.03,dusk:.12,night:.30,golden:.06,festival:.24,moonlit:.30};
export function boxBounce(weights){let g=0,w=0;for(const [k,v] of Object.entries(weights||{})){if(BOX_BOUNCE[k]==null||!(v>0))continue;g+=v*BOX_BOUNCE[k];w+=v;}return w>0?g/w:BOX_BOUNCE.dusk;}
export function boxGlow(weights){let g=0,w=0;for(const [k,v] of Object.entries(weights||{})){if(BOX_GLOW[k]==null||!(v>0))continue;g+=v*BOX_GLOW[k];w+=v;}return w>0?g/w:BOX_GLOW.dusk;}
// Bays of the wall along arc length on the side that faces the viewer. As on the approved box the wall is mostly
// WALNUT: wide plain fields with the grain showing, and only a few lit kumiko panels, grouped and of different
// widths: a wide panel each side of the window onto the cylinder (front centre), a narrower door-like panel with brass
// hinges toward each side (these two are what the lower corners of the default view show), one small panel further
// round on the west, and the far-sea drawer's front on the east. The crank stands in the walnut field on the left.
// `face` is the camera's horizontal direction toward the viewer (x, z); `screenFront` the arc length the viewer sees
// as the front centre (lowest lip point on screen).
// Field   = plain walnut wall.     Panel = recessed kumiko panel {door: hinge side 'low'|'high' (arc length), corner}.
export function wallBays(face,screenFront=null){
 const L=wallLoop(),f=i=>L.nor[i][0]*face[0]+L.nor[i][1]*face[1];
 let best=0;for(let i=0;i<L.n;i++)if(f(i)>f(best))best=i;
 let a=best,b=best;while(f(wrap(a-1,L.n))>-.42&&a-best>-L.n/2)a--;while(f(wrap(b+1,L.n))>-.42&&b-best<L.n/2)b++;
 const arc=[a*L.ds,b*L.ds];
 const unwrap=s=>{let x=s;while(x<arc[0])x+=L.len;while(x>arc[0]+L.len)x-=L.len;return x;};
 let m0=unwrap(wallEast(MOUTH.zFront).s),m1=unwrap(wallEast(MOUTH.zBack).s);if(m0>m1)[m0,m1]=[m1,m0];
 let west=best;while(f(wrap(west+1,L.n))>0&&west-best<L.n/2)west++;const sW=unwrap(west*L.ds),sF=unwrap(best*L.ds);
 const wc=screenFront??sF,win=3.7,gap=.62,wide=[2.95,2.6],door=1.72;
 const marks=[
  {type:'drawer',s0:m0,s1:m1},
  // UI6a: the two doors stand just inside the junctions of the console's drawn lip, so at the default framing the
  // corners above the console show only the lip and plain walnut (the console's board fades into that wall there);
  // zoomed out they flank the front as before.
  {type:'panel',s0:m1+3.2,s1:m1+3.2+door,door:'low',corner:'right',level:.92},
  {type:'panel',s0:wc-win/2-gap-wide[0],s1:wc-win/2-gap,level:1.06,brackets:true},
  {type:'window',s0:wc-win/2,s1:wc+win/2},
  {type:'panel',s0:wc+win/2+gap,s1:wc+win/2+gap+wide[1],level:.86,brackets:true},
  {type:'panel',s0:sW-9.3,s1:sW-9.3+door,door:'high',corner:'left',level:1},
  {type:'panel',s0:sW-1.75,s1:sW-1.75+1.3,level:.8,brackets:true}];
 marks.sort((x,y)=>x.s0-y.s0);
 const bays=[];let s=arc[0]-.9;
 for(const m of marks){if(m.s0>s+1e-6)bays.push({type:'field',s0:s,s1:m.s0});bays.push(m);s=m.s1;}
 if(arc[1]+.9>s)bays.push({type:'field',s0:s,s1:arc[1]+.9});
 // the winding crank: in the walnut field on the left, between the wide panel and the door (behind the console at
 // the default framing, in full view zoomed out)
 const lw=marks.find(m=>m.type==='panel'&&m.s0>wc&&!m.door),ld=marks.find(m=>m.corner==='left');
 const field=bays.find(x=>x.type==='field'&&x.s0>=lw.s1-1e-6&&x.s1<=ld.s0+1e-6);if(field){field.crank=(field.s0+field.s1)/2;}
 bays.forEach((x,i)=>{x.i=i;});
 return {arc,bays,mouth:[m0,m1],len:L.len,front:sF,west:sW};
}
