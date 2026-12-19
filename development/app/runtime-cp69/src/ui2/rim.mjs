// UI6a: the console's top edge is the music box's own lip. Pure geometry (no DOM), shared by ledge.mjs and the tests.
//
// The 3D body's real lip (window.__town.boxProfile().lip, screen px, left to right) runs about 115 px below the
// console's top at the default framing and only shows in the two lower corners. As in the approved pictures, the
// console draws the lip instead: from the left corner, where the 3D lip comes down to the console's top, a shallow arc
// (lowest in the middle) runs across the console and climbs back into the 3D lip in the right corner, meeting it
// tangent-smooth at both ends. The arc is the real lip squashed toward the junction line (so it keeps the drum's own
// elliptical character: flat in the middle, turning up at the ends) and blended back into the real lip over the last
// stretch before each junction.
//
// Every height here is the lip line as boxProfile reports it (the moulding's outermost bulge); the visible moulding
// stands BAND px above that line and its brass inlay hangs just below it (measured on the 3D lip, see LIP_BANDS).
export const REF_SCALE=49.08;                 // css px per camera unit at the 1440x900 default framing (bands are measured there)
// Vertical slices of the moulding as seen from the 43-degree camera, relative to the lip line, in px at REF_SCALE
// (measured on the actual render: outputs/koyoi-2.0-qa/cp64/ui6a/m-skies). `tone`: which sampled colour fills it.
export const LIP_BANDS=[
 {a:-14,b:-12.6,tone:'top'},        // the roundover's top edge (in the measured renders a touch darker: it turns away from the light)
 {a:-12.4,b:-3.4,tone:'round'},     // the lit roundover
 {a:-3.4,b:-.9,tone:'turn'},        // turning under
 {a:-.9,b:.9,tone:'groove'},        // the shadowed cove under the bulge
 {a:.9,b:2.9,tone:'inlay'},         // the brass inlay line
 {a:2.9,b:4.2,tone:'fillet'}        // the fillet into the wall
];
export const BAND_TOP=-14,BAND_BOTTOM=4.2;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// y of a left-to-right polyline at x (clamped to its ends); null outside
export function yAt(line,x){
 if(!line?.length||x<line[0][0]||x>line[line.length-1][0])return null;
 for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if(x<=b[0]){const u=b[0]>a[0]?(x-a[0])/(b[0]-a[0]):0;return a[1]+(b[1]-a[1])*u;}}
 return line[line.length-1][1];
}
// The lip line's crossing of height y walking in from one end (dir +1: from the left, -1: from the right): the last
// point before the line drops below y. null if it never comes down to y.
function crossing(line,y,dir){
 const n=line.length;let prev=null;
 for(let k=0;k<n;k++){const i=dir>0?k:n-1-k,p=line[i];
  if(p[1]>=y){if(!prev)return null;const u=(y-prev[1])/(p[1]-prev[1]);return {x:prev[0]+(p[0]-prev[0])*u,i};}
  prev=p;}
 return null;
}
// rimShape(lip, {top, width, scale, dip, blend, ext})
//  lip:   boxProfile().lip (screen px, left to right)
//  top:   the console box's top edge (screen y)
//  scale: css px per camera unit at the current view (frame.s * camera.zoom); bands scale with it
//  dip:   how far the arc's lowest point lies below the junctions (px)
//  blend: the stretch (px, at REF_SCALE) over which the arc turns back into the real lip before each junction
//  ext:   how far (px, at REF_SCALE) the drawn moulding carries on along the 3D lip past each junction, fading out
// Returns {ok, k, j:[x1,x2], jy, line:[[x,y]...] (the drawn lip line, from ext before j1 to ext after j2),
//  arc:[from,to] indices of the arc inside `line`, low:{x,y}} or {ok:false, reason} when the lip is not where the
//  console is (zoomed far in or out): the console then shows a neutral straight lip.
export function rimShape(lip,{top,width,scale=REF_SCALE,dip=20,blend=60,ext=46,step=2}={}){
 if(!Array.isArray(lip)||lip.length<8)return {ok:false,reason:'no lip'};
 const k=scale/REF_SCALE,band=-BAND_TOP*k,jy=top+band;      // the lip line height where its moulding meets the box top
 const L=crossing(lip,jy,1),R=crossing(lip,jy,-1);
 if(!L||!R||R.x-L.x<width*.35)return {ok:false,reason:'lip not at the console'};
 const f=monotone(lip),Lx=L.x,Rx=R.x;
 // the real lip's lowest point between the junctions
 let low=null;for(let x=Lx;x<=Rx;x+=step){const y=f.y(x);if(!low||y>low[1])low=[x,y];}
 dip*=Math.min(1.25,Math.max(.75,k));
 // how well the real lip sits at the console (1 at the default framing): the arc flattens toward the junction line as
 // the junctions close in (zooming out), as the real lip's curve gets too shallow, or as it sinks far below (zooming in)
 const depth=low[1]-jy,strength=Math.min(smooth(width*.35,width*.5,Rx-Lx),smooth(dip*1.4,dip*2.4,depth),1-smooth(330*k,520*k,depth));
 if(strength<.02)return {ok:false,reason:'lip not at the console'};
 // Each side: the arc's slope is the real lip's slope times g, g = sq + (1-sq)w, w easing from 0 (inner) to 1 at the
 // junction over `blend` px, so the arc leaves the 3D lip tangent-smooth and is the real lip squashed (sq) further
 // in. sq is solved so the arc's lowest point sits `dip` below the junction; the blend shortens if needed.
 const side=(x0,x1)=>{   // x0 = junction, x1 = lowest point
  const dir=Math.sign(x1-x0),n=Math.max(2,Math.ceil(Math.abs(x1-x0)/step)),h=(x1-x0)/n;
  for(let B=blend*k;;B*=.8){
   let iw=0,i1=0;const ws=[];
   for(let i=0;i<n;i++){const x=x0+h*(i+.5),d=Math.abs(x-x0),w=1-smooth(0,B,d),dy=f.d(x)*h;ws.push(w);iw+=w*dy;i1+=(1-w)*dy;}
   if(iw<dip*.55||B<4){const sq=Math.max(0,(dip-iw)/(i1||1));const pts=[[x0,jy]];let y=jy;
    for(let i=0;i<n;i++){const x=x0+h*(i+.5);y+=f.d(x)*h*(sq+(1-sq)*ws[i]);pts.push([x0+h*(i+1),y]);}
    return {pts,sq,B};}
  }
 };
 const l=side(Lx,low[0]),r=side(Rx,low[0]);
 const E=ext*k,pre=[],post=[];
 for(let x=Lx-E;x<Lx-.5;x+=Math.max(1.5,E/12))pre.push([x,f.y(x)]);
 for(let x=Rx+E;x>Rx+.5;x-=Math.max(1.5,E/12))post.unshift([x,f.y(x)]);
 const arc=[...l.pts,...r.pts.slice(0,-1).reverse()].map(([x,y])=>[x,jy+(y-jy)*strength]);
 // keep the polyline light: about one point per 6 px in the flat middle, every step near the junctions
 const thin=[];for(let i=0;i<arc.length;i++){const p=arc[i],q=thin[thin.length-1];if(!q||i===arc.length-1||p[0]-q[0]>=6*k||Math.abs(p[0]-Lx)<blend*k*1.2||Math.abs(p[0]-Rx)<blend*k*1.2)thin.push(p);}
 const line=[...pre,...thin,...post],a=pre.length,b=pre.length+thin.length-1;
 return {ok:true,k,j:[Lx,Rx],jy,line,arc:[a,b],low:{x:low[0],y:jy+dip*strength},band,strength,sq:[l.sq,r.sq],blend:[l.B,r.B]};
}
// Monotone cubic (Fritsch-Carlson) through a left-to-right polyline: y(x) and its slope, so the arc's tight turn
// into the junction has no kinks from the profile's 20-px segments.
export function monotone(line){
 const n=line.length,x=line.map(p=>p[0]),y=line.map(p=>p[1]),dx=[],s=[];
 for(let i=0;i<n-1;i++){dx.push(Math.max(1e-6,x[i+1]-x[i]));s.push((y[i+1]-y[i])/dx[i]);}
 const m=new Array(n);m[0]=s[0];m[n-1]=s[n-2];
 for(let i=1;i<n-1;i++)m[i]=s[i-1]*s[i]<=0?0:(s[i-1]+s[i])/2;
 for(let i=0;i<n-1;i++){if(s[i]===0){m[i]=m[i+1]=0;continue;}const a=m[i]/s[i],b=m[i+1]/s[i],h=a*a+b*b;if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*s[i];m[i+1]=t*b*s[i];}}
 const seg=X=>{let i=0;if(X<=x[0])return 0;if(X>=x[n-1])return n-2;let lo=0,hi=n-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(x[mid]<=X)lo=mid;else hi=mid;}return lo;};
 return {
  y(X){const i=seg(X),h=dx[i],t=Math.max(0,Math.min(1,(X-x[i])/h)),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*y[i+1]+(t3-t2)*h*m[i+1];},
  d(X){const i=seg(X),h=dx[i],t=Math.max(0,Math.min(1,(X-x[i])/h)),t2=t*t;return ((6*t2-6*t)*y[i]+(3*t2-4*t+1)*h*m[i]+(-6*t2+6*t)*y[i+1]+(3*t2-2*t)*h*m[i+1])/h;}
 };
}
// The neutral straight lip (zoomed far in or out): the moulding along the console's top, full width.
export function straightRim({top,width,scale=REF_SCALE}={}){
 const k=Math.min(1.4,Math.max(.7,scale/REF_SCALE)),jy=top-BAND_TOP*k;
 return {ok:true,straight:true,k,j:[0,width],jy,line:[[-2,jy],[width+2,jy]],arc:[0,1],low:{x:width/2,y:jy},band:-BAND_TOP*k};
}
const f1=v=>Math.round(v*10)/10;
// SVG path of the band between two vertical offsets (px at REF_SCALE) from the drawn lip line, in the coordinates of a
// box whose top-left is (ox, oy) on screen.
export function bandPath(shape,a,b,ox=0,oy=0){
 const {line,k}=shape;if(!line?.length)return '';
 let d='M';for(const [x,y] of line)d+=f1(x-ox)+','+f1(y+a*k-oy)+' ';
 for(let i=line.length-1;i>=0;i--){const [x,y]=line[i];d+=(i===line.length-1?'L':'')+f1(x-ox)+','+f1(y+b*k-oy)+' ';}
 return d.trim()+'Z';
}
// The console board's outline (clip-path) in its own box: the box top in the corners, the moulding's top edge along
// the arc, down to the bottom. `h` = the box's height.
export function boardPath(shape,{left=0,top,width,h}){
 if(!shape.ok||shape.straight)return `M0,0 L${f1(width)},0 L${f1(width)},${f1(h)} L0,${f1(h)} Z`;
 const {line,arc:[a,b],k}=shape,pts=line.slice(a,b+1);let d=`M0,0 L${f1(pts[0][0]-left)},0 `;
 for(const [x,y] of pts)d+=`L${f1(x-left)},${f1(Math.max(0,y+BAND_TOP*k-top))} `;
 return d+`L${f1(width)},0 L${f1(width)},${f1(h)} L0,${f1(h)} Z`;
}
// The region the room tint layers cover: between the junctions everything from the moulding's top edge down (the drawn
// moulding is tinted with the console, its colours are pre-compensated), and in the corners only below the board's
// fade band (`feather` px), where the board is fully opaque (a tint over the half-transparent band would wash it out).
export function underPath(shape,{left=0,top,width,h,feather=0}){
 if(!shape.ok)return boardPath(shape,{left,top,width,h});
 const {line,arc:[a,b],k}=shape,pts=line.slice(a,b+1),under=y=>f1(Math.max(0,y+BAND_TOP*k-top)),F=f1(feather);
 if(shape.straight)return boardPath(shape,{left,top,width,h});
 let d=`M0,${F} L${f1(pts[0][0]-left)},${F} `;
 for(const [x,y] of pts)d+=`L${f1(x-left)},${under(y)} `;
 return d+`L${f1(pts[pts.length-1][0]-left)},${F} L${f1(width)},${F} L${f1(width)},${f1(h)} L0,${f1(h)} Z`;
}
