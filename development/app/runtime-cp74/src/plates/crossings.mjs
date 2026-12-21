// CP68 "crossings": what lives on the little side stage comes out to meet the town. The drawer opens by the pond; a
// moment later its fireflies, paper fish, butterflies, balloons or night train leave it, cross the rim and the rails,
// move among the roofs and the people, and either go home before the drawer closes or fade away one by one.
// Everything here is drawn from the simulation clock (pause, restore and replay agree). Nothing in the simulation,
// the navigation or the saved town knows about it. Coordinates are world units (three.js, y up).
import * as T from 'three';
import {card,ease,tau} from './paper-props.mjs';
import {seaPieces} from '../far-sea.mjs';
import {setMood} from '../crossing-mood.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)),span=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k;
export const noise=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const R=noise;
// seconds after the drawer piece starts: the folding set is up and the first of them comes out
export const CROSS_AT=3.4;
// What may stay in the town after the drawer has closed (seconds), and how long a new sentence lets them take to go.
export const LINGER={firefly:9,planet:8,winter:3,mill:7,garden:2,balloon:11,band:2,fair:2};
const CUT=1.6;
export const crossingKinds=['firefly','reef','garden','balloon','mill','winter','planet','railsky','band','gull','fair'];
// The whole timetable of one visit, from the drawer's piece alone.
export function crossingTimes(p){
 const kind=p?.sea?.variant;if(!crossingKinds.includes(kind)||!(p.end-p.start>9.5))return null;
 const from=p.start+CROSS_AT,home=p.end-4.05,until=p.end+(LINGER[kind]||0);
 return {kind,id:p.id,from,home,until};
}
const dummy=new T.Object3D(),colour=new T.Color();
// Handmade paper under the town's light: every fold takes the lamps from below and the sky from above by the way it
// faces, with fibres and a little unevenness in the dye. `glow` keeps windows and flames as light of their own.
const paperLight={
 vertex:`varying vec3 vCrossWorld;varying vec3 vCrossLocal;`,
 place:`{vec4 crossP=vec4(transformed,1.);
#ifdef USE_INSTANCING
 crossP=instanceMatrix*crossP;
#endif
 vCrossWorld=(modelMatrix*crossP).xyz;vCrossLocal=transformed;}`,
 head:`varying vec3 vCrossWorld;varying vec3 vCrossLocal;
float crossHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float crossNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(crossHash(i),crossHash(i+vec3(1,0,0)),f.x),mix(crossHash(i+vec3(0,1,0)),crossHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(crossHash(i+vec3(0,0,1)),crossHash(i+vec3(1,0,1)),f.x),mix(crossHash(i+vec3(0,1,1)),crossHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
 paint:`{vec3 crossN=cross(dFdx(vCrossWorld),dFdy(vCrossWorld));crossN=length(crossN)>1e-12?normalize(crossN):vec3(0,1,0);
 if(dot(crossN,cameraPosition-vCrossWorld)<0.)crossN=-crossN;
 float crossNear=clamp(1.-vCrossWorld.y/8.,.25,1.);
 vec3 crossLight=vec3(.56,.57,.64)+vec3(.20,.24,.32)*max(0.,crossN.y)+vec3(.46,.36,.23)*max(0.,dot(crossN,vec3(-.46,.12,.88)))*(.6+.4*crossNear)+vec3(.30,.19,.08)*max(0.,-crossN.y+.25)*crossNear;
 float crossFade=clamp(.018/max(fwidth(vCrossLocal.x)+fwidth(vCrossLocal.y)+fwidth(vCrossLocal.z),1e-4),0.,1.);
 float crossFibre=(crossNoise(vCrossLocal*vec3(46.,118.,46.))-.5)*.30+(crossNoise(vCrossLocal*19.)-.5)*.20;
 diffuseColor.rgb*=crossLight*(1.+crossFibre*crossFade);}`
};
export function batch(group,n,draw,{glow=false,...opts}={}){
 const b=card();draw(b);
 const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,...opts});
 if(!glow){
  m.onBeforeCompile=q=>{
   q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\n'+paperLight.vertex).replace('#include <project_vertex>','#include <project_vertex>\n'+paperLight.place);
   q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\n'+paperLight.head).replace('#include <color_fragment>','#include <color_fragment>\n'+paperLight.paint);
  };
  m.customProgramCacheKey=()=>'koyoi-crossing-paper';
 }
 const o=new T.InstancedMesh(b.geometry(),m,n);
 o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;o.castShadow=false;o.count=0;
 o.userData.runtime_effect_id='effect.crossing';group.add(o);return o;
}
// A soft round spark (no texture file): bright core, small warm skirt.
function sparkTexture(){
 const n=64,d=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-31.5,y-31.5)/31.5,k=Math.max(0,1-r),a=Math.min(1,Math.exp(-r*r*90)+.34*Math.exp(-r*r*14)*k+.06*k*k),i=4*(y*n+x);d[i]=d[i+1]=d[i+2]=Math.round(255*a);d[i+3]=255;}
 const t=new T.DataTexture(d,n,n);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
let sparkMap=null;
export function sparks(group,n){
 sparkMap||=sparkTexture();
 const o=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:sparkMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),n);
 o.setColorAt(0,colour.set('#fff'));o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;o.count=0;o.renderOrder=4;
 o.userData.runtime_effect_id='effect.crossing';group.add(o);return o;
}
export const facing=new T.Quaternion();
export function spark(o,x,y,z,size,hex,k){
 if(o.count>=o.instanceMatrix.count||!(size*k>.002))return;
 dummy.position.set(x,y,z);dummy.quaternion.copy(facing);dummy.scale.setScalar(size);dummy.updateMatrix();
 o.setMatrixAt(o.count,dummy.matrix);o.setColorAt(o.count++,colour.set(hex).multiplyScalar(k));
}
export function put(o,x,y,z,size,rx=0,ry=0,rz=0,hex=null,k=1){
 if(o.count>=o.instanceMatrix.count||!(size>.002))return;
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.setScalar(size);dummy.updateMatrix();
 o.setMatrixAt(o.count,dummy.matrix);if(hex)o.setColorAt(o.count,colour.set(hex).multiplyScalar(k));o.count++;
}
export const done=o=>{o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;};
// moving pools of light: read by the plates' deferred lights like every other live light
function glowLight(group,hex,reach){const l=new T.PointLight(hex,0,reach,1.6);l.name='crossing light';l.castShadow=false;group.add(l);return l;}

// The doorway: the drawer's own middle, then a gap over the rim and the rails beside the pond.
const DOOR=[18.1,1.3,-1.6],GATE=[12.7,1.9,-1.0];
// Closed Catmull-Rom tour from the drawer, over the town and home again. u 0..1; returns position and heading.
function tour(points){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal');curve.arcLengthDivisions=240;const a=new T.Vector3(),b=new T.Vector3();
 return {length:curve.getLength(),at(u){u=clamp(u);curve.getPointAt(u,a);curve.getTangentAt(u,b);return [a.x,a.y,a.z,b.x,b.y,b.z];}};
}
// How a visitor moves along its tour in the time the drawer allows: out, unhurried in the middle, home in time.
const along=(t,T1)=>{const u=clamp(t/T1);return u<.5?.5*Math.pow(2*u,1.12):1-.5*Math.pow(2-2*u,1.12);};

function firefly(g){
 const N=150,o=sparks(g,N),pools=[glowLight(g,'#ffd27a',5.5),glowLight(g,'#ffd27a',5.5),glowLight(g,'#ffcf86',5.5)];
 // homes: pond and banks first, then the tree, the doors and the garden
 const nest=i=>{const r=R(i+1),a=R(i+2),b=R(i+3);return r<.40?[5.2+6*a,1.1+1.5*R(i+4),5.2-6.6*b]:r<.70?[-3.6+7.4*a,1.2+2.4*R(i+4),4.4-6.6*b]:r<.87?[5.4+5*a,1.5+2*R(i+4),-.2-4.6*b]:[-9+10*a,2.2+1.8*R(i+4),-1-4.4*b];};
 return (t,x)=>{
  o.count=0;const sums=pools.map(()=>[0,0,0,0]);
  for(let i=0;i<N;i++){
   const born=2.6*R(i*7),go=born+.5+1.1*R(i*5+1),trip=2.6+1.9*R(i*3+2);if(t<born)continue;
   const h=nest(i*11),u=t-born,q=span(go,go+trip,t);
   const sx=DOOR[0]+(R(i*13)-.5)*4.4,sy=DOOR[1]+.1+2.4*R(i*17),sz=DOOR[2]+(R(i*19)-.5)*2.6;
   const wx=Math.sin(u*.83+i*9.1)*.42+Math.sin(u*1.9+i*3.3)*.12,wy=Math.sin(u*1.27+i*5.7)*.28,wz=Math.cos(u*.71+i*4.1)*.42;
   const px=mix(sx,h[0],q)+wx,py=mix(sy,h[1],q)+wy+Math.sin(Math.PI*q)*(1+1.5*R(i*23)),pz=mix(sz,h[2],q)+wz;
   // They find one another's rhythm: at first each blinks alone, later whole clouds breathe together.
   const own=t*(1.7+.9*R(i*31))+i*4.44,shared=t*1.75+h[0]*.33,s=span(5,9,t),beat=.5+.5*Math.sin(mix(own,shared,s*.8));
   const leave=1-span(x.linger*.15*R(i*29)+.1*x.linger,x.linger*(.35+.6*R(i*29)),x.after);
   const k=span(0,.4,u)*leave*x.out*(.16+.84*Math.pow(beat,1.5));
   spark(o,px,py,pz,(.66+.62*R(i*41)**2)*(1+.5*span(0,.5,u)*(1-span(.5,1.4,u))),i%4?'#ffcb52':'#dcf47e',1.25*k);
   const j=h[0]>5?0:h[2]>-1?1:2,w=k*q;sums[j][0]+=px*w;sums[j][1]+=py*w;sums[j][2]+=pz*w;sums[j][3]+=w;
  }
  if(t<6)x.focus=[mix(16,6,span(0,5,t)),2.2,-1];
  sums.forEach(([a,b,c,w],j)=>{pools[j].intensity=.20*w;if(w>.01)pools[j].position.set(a/w,Math.max(.9,b/w),c/w);});done(o);
 };
}
function reef(g){
 // A small school of folded-paper fish. Each is a faceted body; the tail is a second batch so that it can beat.
 const N=26,skin=['#f06a3c','#ffc35e','#f7ead0','#ef8a4a','#6fd6cf'];
 const body=batch(g,N,b=>{const n=[.5,0,0],t=[.05,.19,0],d=[.05,-.16,0],j=[-.34,0,0],s=[.08,0,.075],r=[.08,0,-.075];
  for(const [a,c,e,k] of [[n,t,s,1.1],[n,s,d,.82],[t,j,s,.95],[s,j,d,.70],[n,r,t,.8],[n,d,r,.55],[t,r,j,.7],[r,d,j,.5]])b.tri(a,c,e,'#ffffff',k);
  b.tri([.12,.15,0],[-.08,.27,0],[-.14,.10,0],'#ffffff',.9);});
 const tail=batch(g,N,b=>{b.tri([0,0,0],[-.24,.17,0],[-.15,0,.02],'#ffffff',1);b.tri([0,0,0],[-.15,0,.02],[-.24,-.17,0],'#ffffff',.72);});
 const bubbles=sparks(g,60),light=glowLight(g,'#8fe6e0',7),path=x=>x.stay<12?near:far,near=tour([[18.6,.6,-1.4],[16.4,2.4,-.6],[12.6,2.9,.4],[8.4,2.5,2.2],[3.8,2.7,3.5],[-.2,3.3,2.6],[-1.2,4.2,-.6],[1.6,4.6,-2.9],[6,4.0,-2.6],[10.6,3.4,-2.6],[14.4,2.8,-2.3],[18.6,.5,-1.8]]),far=tour([[18.6,.6,-1.4],[16.6,2.6,-.8],[13,3.0,-.2],[8.8,2.5,1.4],[3.6,2.6,3.2],[-1.6,2.9,3.4],[-5.6,3.6,1.0],[-4.6,4.6,-2.6],[.4,4.5,-3.2],[5.2,3.9,-1.6],[10,3.5,-2.4],[14.2,3.2,-2.2],[17,2.2,-2],[18.6,.5,-1.8]]);
 return (t,x)=>{
  body.count=tail.count=bubbles.count=0;const T1=x.stay;let cx=0,cy=0,cz=0,n=0;
  for(let i=0;i<N;i++){
   const lag=.02+1.55*R(i*3+1)*(i%3?1:.55),u=along(t-lag,T1-1.6);if(t<lag||u>=1)continue;
   const p=path(x).at(u),a=R(i*5)*tau,r=.35+1.55*Math.sqrt(R(i*7)),s=Math.sin(Math.PI*u),spread=.35+.65*Math.min(1,s*2.2);
   const swirl=a+.55*t*(i%2?1:-1),px=p[0]+r*Math.cos(swirl)*spread,py=p[1]+.62*r*Math.sin(swirl*1.3+i)*spread,pz=p[2]+r*Math.sin(swirl)*spread;
   const yaw=Math.atan2(-p[5],p[3])+.22*Math.sin(t*2.1+i),pitch=Math.asin(clamp((p[4]+1)/2)*2-1)*.8+.1*Math.sin(t*1.7+i);
   const size=(1.02+.62*R(i*11))*span(0,.06,u)*(1-span(.94,1,u))*x.out;
   const hex=skin[i%5];put(body,px,py,pz,size,0,yaw,pitch,hex,.86);
   const beat=.62*Math.sin(t*9+i*1.9);
   put(tail,px-.34*size*Math.cos(yaw)*Math.cos(pitch),py-.34*size*Math.sin(pitch),pz+.34*size*Math.sin(yaw)*Math.cos(pitch),size,0,yaw+beat,pitch,hex,.8);
   if(i%2===0)for(let j=0;j<2;j++){const v=(t*.7+R(i+j*3))%1;spark(bubbles,px-.5*Math.cos(yaw)-.2*j,py+v*1.1,pz+.5*Math.sin(yaw),.12+.10*j,'#bdf3ee',.55*Math.sin(Math.PI*v)*Math.min(1,size*2));}
   cx+=px;cy+=py;cz+=pz;n++;
  }
  if(n)x.focus=[cx/n,cy/n,cz/n];light.intensity=n?.62*Math.min(1,n/12)*x.out*(.86+.14*Math.sin(t*3.1)):0;if(n)light.position.set(cx/n,Math.max(1.6,cy/n-.6),cz/n);
  done(body);done(tail);done(bubbles);
 };
}
function garden(g){
 const N=22,inks=['#f2a13c','#e8663f','#f7d57a','#8fb7e8','#f6ead2'];
 const wing=b=>{
  const fan=(c,edge,hem,k)=>{for(let i=0;i<edge.length-1;i++){const p=edge[i],q=edge[i+1],m=(v,h)=>[c[0]+(v[0]-c[0])*h,.006*Math.sin(h*3),c[2]+(v[2]-c[2])*h];
   b.tri(c,m(p,.80),m(q,.80),'#ffffff',k*(1.04-.045*i));b.quad(m(p,.80),p,q,m(q,.80),hem,k);}};
  fan([.012,0,.02],[[.05,0,.12],[.17,0,.25],[.31,0,.30],[.40,0,.25],[.41,0,.15],[.36,0,.06],[.28,0,.0],[.13,0,-.03]],'#7c6a62',1);
  fan([.012,0,-.03],[[.14,0,-.02],[.27,0,-.03],[.33,0,-.11],[.31,0,-.21],[.24,0,-.27],[.17,0,-.25],[.14,0,-.33],[.09,0,-.25],[.03,0,-.16]],'#7c6a62',.84);
  for(const [x,z,r] of [[.30,.19,.030],[.335,.125,.020],[.235,-.17,.026]])for(let i=0;i<6;i++){const a=i*tau/6,c=(i+1)*tau/6;b.tri([x,.012,z],[x+r*Math.cos(a),.012,z+r*Math.sin(a)],[x+r*Math.cos(c),.012,z+r*Math.sin(c)],'#ffffff',1.5);}};
 const left=batch(g,N,wing),right=batch(g,N,b=>{const q=card();wing(q);const s=q.geometry().attributes,p=s.position,c=s.color;for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(j=>[-p.getX(i+j),p.getY(i+j),p.getZ(i+j)]);b.tri(v[0],v[2],v[1],new T.Color(c.getX(i),c.getY(i),c.getZ(i)),1);}});
 const core=batch(g,N,b=>{const h='#3d2a22';for(const y of [-.018,.018])for(const x of [-.016,.016]){b.tri([0,0,.17],[x,0,.09],[0,y,.09],h,y>0?1:.7);b.quad([x,0,.09],[0,y,.09],[0,y*.9,-.05],[x*.8,0,-.05],h,y>0?1.1:.7);b.tri([x*.8,0,-.05],[0,y*.9,-.05],[0,0,-.24],h,y>0?.95:.6);}for(const x of [-1,1]){b.tri([0,.01,.16],[.004*x,.01,.16],[.07*x,.05,.30],h,1);b.tri([.004*x,.01,.15],[.075*x,.05,.30],[.06*x,.05,.31],h,1);}});
 const petals=batch(g,120,b=>{b.leaf(0,0,0,0,.20,.07,'#ffffff');});
 const spots=[[-1.2,1.15,.9],[-2.6,3.0,-.6],[.6,3.2,-.4],[6.6,1.5,-4.4],[8.4,1.5,-3.2],[-8.3,2.2,-1.6],[1.9,1.1,1.6],[10.2,1.4,.8],[-4.9,2.0,.4],[4.6,1.2,-2.4],[-.4,3.5,-1.6]];
 return (t,x)=>{
  left.count=right.count=core.count=petals.count=0;const T1=x.stay-.2;
  for(let i=0;i<N;i++){
   const lag=.10*i,out=span(lag,lag+2.6+.8*R(i),t),back=span(T1-3.1-.06*i,T1-.2-.05*i,t),k=out*(1-back);if(t<lag||back>=1)continue;
   const s=spots[i%spots.length],sx=s[0]+1.5*(R(i*3)-.5),sz=s[2]+1.3*(R(i*5)-.5);
   const air=1-k*(i%3===0?1:.25),px=mix(DOOR[0]+2*(R(i*7)-.5),sx,k)+air*(.55*Math.sin(1.9*t+i*2.1)+.22*Math.sin(5.3*t+i)),py=mix(DOOR[1]+.4,s[1],k)+Math.sin(Math.PI*k)*1.9+air*(.30*Math.sin(3.1*t+i*1.3)+.16*Math.abs(Math.sin(6*t+i))),pz=mix(DOOR[2],sz,k)+air*.5*Math.cos(1.6*t+i);
   const yaw=(back>0?-1:1)*-.9+i+.8*Math.sin(.7*t+i),flap=mix(1.15+.12*Math.sin(1.3*t+i),.18+.95*Math.abs(Math.sin(t*(8.6+R(i)*2)+i)),Math.min(1,air*1.8)),size=(1.75+.7*R(i*13))*span(0,.1,out)*(1-span(.9,1,back))*x.out,hex=inks[i%5];
   for(const [o,sgn] of [[left,1],[right,-1]]){dummy.position.set(px,py,pz);dummy.rotation.set(-.35,yaw,0,'YXZ');dummy.scale.setScalar(size);dummy.updateMatrix();const m=dummy.matrix.clone();dummy.position.set(0,0,0);dummy.rotation.set(0,0,sgn*flap);dummy.scale.setScalar(1);dummy.updateMatrix();m.multiply(dummy.matrix);o.setMatrixAt(o.count,m);o.setColorAt(o.count++,colour.set(hex).multiplyScalar(.9));}
   put(core,px,py,pz,size,-.35,yaw,0);
  }
  // the same breath of wind carries loose petals through the streets
  for(let i=0;i<120;i++){const u=(t-.03*i)/(4.6+1.8*R(i*3));if(u<0||u>1)continue;const w=Math.sin(Math.PI*u);
   put(petals,mix(17.4,-9-4*R(i),u)+.5*Math.sin(t*2+i),1.1+3.4*w*(.5+R(i*5))+.25*Math.sin(3*t+i),-1.6+(R(i*7)-.5)*(2+9*u),.9*Math.min(1,w*4)*x.out,1.9*t+i,.8*t+i*2,2.4*t,['#ffd9df','#f7b6c2','#fff2e0'][i%3],.92);}
  for(const o of [left,right,core,petals])done(o);
 };
}
function balloon(g){
 const N=3,light=[0,1,2].map(()=>glowLight(g,'#ffb765',6)),strip=['#d23c22','#f7dfae'];
 const bag=batch(g,N,b=>{const prof=[[0,1],[.40,.92],[.62,.70],[.68,.46],[.58,.20],[.36,-.06],[.17,-.24]];for(let i=0;i<14;i++){const a=i*tau/14,c=(i+1)*tau/14;for(let j=0;j<prof.length-1;j++){const [r0,y0]=prof[j],[r1,y1]=prof[j+1];b.quad([r0*Math.sin(a),y0,r0*Math.cos(a)],[r1*Math.sin(a),y1,r1*Math.cos(a)],[r1*Math.sin(c),y1,r1*Math.cos(c)],[r0*Math.sin(c),y0,r0*Math.cos(c)],strip[i%2],.74+.30*(1-j/6)*(.5+.5*Math.cos(a-.5))+.25*j/6);}}});
 const basket=batch(g,N,b=>{b.box(0,-.70,0,.26,.20,.26,'#7d4e25');b.box(0,-.59,0,.30,.035,.30,'#9a6a30');for(const y of [-.66,-.72,-.77])b.box(0,y,0,.268,.012,.268,'#5e3a1c');for(const [x,z] of [[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]])b.box(x,-.42,z,.014,.36,.014,'#6b4426');});
 const pennant=batch(g,N*7,b=>{b.tri([-.07,0,0],[.07,0,0],[0,-.15,.01],'#ffffff',1);});
 const flame=sparks(g,N);
 return (t,x)=>{
  for(const o of [bag,basket,pennant,flame])o.count=0;const total=x.stay*.55+x.linger;
  for(let i=0;i<N;i++){
   const a=t-1.9*i;if(a<0){light[i].intensity=0;continue;}
   // untied from the paper post office, up over the rim, then away with the wind past the restaurant roof
   const u=clamp(a/total),rise=1-Math.exp(-a/3.2),px=18.2-.2*i-(23+1.5*i)*Math.pow(u,1.02)-2.6*rise,py=1.1+2.7*rise+(5.6+.8*i)*Math.pow(u,2.3)+.16*Math.sin(.9*a+i*2),pz=-1.7+([4.6,.4,2.6][i])*Math.sin(Math.PI*Math.min(1,u*1.25))-2.2*u*u;
   const size=(1.5-.17*i)*span(0,1.1,a)*x.out*(1-span(.94,1,u)),sway=.07*Math.sin(.8*a+i*1.3),hot=.72+.28*Math.pow(.5+.5*Math.sin(1.1*a+i*2.2),3);
   put(bag,px,py,pz,size,0,.12*a+i,sway,'#ffffff',.62+.26*hot);put(basket,px-Math.sin(-sway)*.1,py,pz,size,0,.12*a+i,sway*.6);
   for(let j=0;j<7;j++){const b=j*tau/7+.12*a;put(pennant,px+.37*size*Math.sin(b),py-.06*size,pz+.37*size*Math.cos(b),size,.25*Math.sin(3*a+j),b,0,['#ffe39b','#5f93b2','#e9663f'][j%3],.9);}
   spark(flame,px,py-.36*size,pz,.95*size*hot,'#ffb04a',.9);
   if(!i&&u<.8)x.focus=[px,py,pz];light[i].intensity=1.5*hot*size;light[i].position.set(px,py-1.5,pz);
  }
  for(const o of [bag,basket,pennant,flame])done(o);
 };
}
function mill(g){
 // The maples by the water wheel let go, and the draught from the fall carries them down the street.
 const N=170,leaf=batch(g,N,b=>{const tips=[[0,1],[.62,.78],[1.02,.22],[.60,-.18]],dips=[[.20,.46],[.36,.30],[.34,.0],[.07,-.22]];
  for(const s of [1,-1]){let last=[0,-.08,0];for(let i=0;i<4;i++){const tip=[s*tips[i][0]*.2,tips[i][1]*.2,i%2*.012],dip=[s*dips[i][0]*.2,dips[i][1]*.2,.022];const from=i?[s*dips[i-1][0]*.2,dips[i-1][1]*.2,.022]:[0,.06,.03];b.tri([0,0,.032],from,tip,'#ffffff',s>0?1.05:.86);b.tri([0,0,.032],tip,dip,'#ffffff',s>0?.9:.72);last=dip;}}
  b.line(0,-.02,.02,-.24,.0,.016,'#8a3a24');});
 const ink=['#e2472b','#f0803a','#f5b04a','#c9342c','#ee6a3c'];
 return (t,x)=>{
  leaf.count=0;
  for(let i=0;i<N;i++){const a=t-8*R(i*3),life=5.6+3*R(i*5);if(a<0||a>life)continue;const u=a/life,far=12+19*R(i*7),curl=1.2*Math.sin(Math.PI*u)*Math.sin(u*6+i%5);
   const px=17.2+1.4*(R(i*9)-.5)-far*Math.pow(u,.86),pz=-1.5+(R(i*11)-.5)*(2+9.5*u)+curl,fall=Math.pow(u,1.7),py=mix(1.5+1.3*R(i*13)+(2.0+1.5*R(i*17))*Math.sin(Math.PI*Math.min(1,u*1.2)),.16,fall);
   const rest=span(.9,.97,u);put(leaf,px,py,pz,(1.35+.85*R(i*19))*span(0,.07,u)*(1-span(.95,1,u))*x.out,mix(1.5*Math.sin(1.9*t+i),-1.5,rest),mix(.8*t+i*2,i,rest),mix(1.2*Math.sin(1.3*t+i*1.7),0,rest),ink[i%5],1.06);}
  done(leaf);
 };
}
function winter(g){
 // The wind leaves the snow valley with its sleeves full.
 const N=760,f=batch(g,N,b=>{b.disk(0,0,0,1,'#ffffff',6,1,.1);});const glint=sparks(g,60);
 return (t,x)=>{
  f.count=glint.count=0;
  for(let i=0;i<N;i++){const born=(x.stay+1)*R(i*3)*.80,a=t-born,life=4.2+2.4*R(i*5);if(a<0||a>life)continue;
   const u=a/life,reach=7+23*R(i*7),swirl=2.2*Math.sin(Math.PI*u)*Math.sin(u*5+i%7);
   const px=17.6-reach*Math.pow(u,.72)+.5*Math.sin(2*t+i),pz=-1.7+(R(i*11)-.5)*(1.6+13*u)+swirl,py=mix(1.4+1.6*R(i*13),.35,u*u)+(2.8+1.6*R(i*17))*Math.sin(Math.PI*Math.pow(u,.8));
   const k=span(0,.1,u)*(1-span(.93,1,u))*x.out,warm=Math.max(0,1-Math.hypot(px+1,pz+1)/7)*Math.max(0,1-py/6);
   if(f.count<N){put(f,px,py,pz,(.042+.062*R(i*19)**2)*k*1.35,t*(.6+R(i))*2,t+i*2,i);f.setColorAt(f.count-1,colour.setRGB(.74+.22*warm,.80+.07*warm,.95-.18*warm));}
   if(i%11===0)spark(glint,px,py,pz,.34,'#dcecff',.5*k*Math.pow(.5+.5*Math.sin(5*t+i),4));}
  done(f);done(glint);
 };
}
function planet(g){
 // The orrery spins off a spiral of small stars; they look for a branch to hang on.
 const N=15,thread=batch(g,N,b=>{b.box(0,.66,0,.010,.9,.010,'#a8843f');b.box(0,.215,0,.05,.035,.05,'#94672c');});
 const ball=b=>{for(let i=0;i<14;i++)for(let k=0;k<8;k++){const q=(u,v)=>[.2*Math.sin(v)*Math.sin(u),.2*Math.cos(v),.2*Math.sin(v)*Math.cos(u)],u=i*tau/14,w=(i+1)*tau/14,v=k*Math.PI/8,z=(k+1)*Math.PI/8;
  b.quad(q(u,v),q(u,z),q(w,z),q(w,v),k===3||k===6?'#cdb9a6':'#ffffff',[.96,1,1.04,.92,1,.96,.88,.9][k]);}};
 const star=batch(g,N,ball),ring=batch(g,N,b=>{for(let i=0;i<28;i++){const u=i*tau/28,w=(i+1)*tau/28,q=(r,a)=>[r*Math.sin(a),0,r*Math.cos(a)];b.quad(q(.27,u),q(.33,u),q(.33,w),q(.27,w),'#b98a45',1);b.quad(q(.35,u),q(.40,u),q(.40,w),q(.35,w),'#d9b878',.95);}});
 const ink=['#d8743a','#3f8f94','#e0b04e','#b2493b','#6f7fb8','#e6d2a6','#8a6aa0'],girth=i=>[.95,.62,1.25,.55,.8][i%5];
 const tail=sparks(g,N*5),pool=glowLight(g,'#ffd78a',7);
 const perch=i=>{const r=i/15;if(r<.6){const a=R(i*5)*tau,q=1.75*Math.sqrt(R(i*7));return [-1.0+q*Math.cos(a),3.05+.75*R(i*9)-.12*q*q,-.2+q*Math.sin(a)*.8];}if(r<.8)return [-5.6+2.2*(i-9),4.4+.3*R(i*7),-4.4+.6*R(i*9)];return [5+1.9*(i-12),1.8+.4*R(i*7),-1.4-1.0*(i%2)];};
 return (t,x)=>{
  star.count=ring.count=tail.count=thread.count=0;let w=0;
  for(let i=0;i<N;i++){const born=.24*i,go=born+.9,trip=2.7+.8*R(i),a=t-born;if(a<0)continue;
   const at=s=>{const u=span(go,go+trip,s),h=perch(i),b=1.2*(s-born)+i*.5,r=1.7*(1-u)*Math.min(1,(s-born)/.6);return [mix(18.3,h[0],u)+r*Math.cos(b),mix(1.8,h[1],u)+3.1*Math.sin(Math.PI*u)+.35*r*Math.sin(b*1.4),mix(-2,h[2],u)+r*Math.sin(b),u];};
   const p=at(t),leave=1-span(.1*x.linger+.6*x.linger*R(i*31),.3*x.linger+.65*x.linger*R(i*31),x.after),k=span(0,.5,a)*leave*x.out,tw=.72+.28*Math.sin(3.1*t+i*2.3);
   const size=1.5*girth(i)*k,spin=.6*t+i,tilt=.42+.25*Math.sin(i*2.1);
   put(star,p[0],p[1],p[2],size,tilt,spin,.2*Math.sin(t+i)*(1-p[3]),ink[i%7],.95+.12*tw);
   if(i%5===0||i%5===2)put(ring,p[0],p[1],p[2],size,tilt,spin*.3,.28);
   if(p[3]>=1)put(thread,p[0],p[1],p[2],girth(i)*1.35*k*span(go+trip,go+trip+.8,t),0,0,0,'#ffffff',.8);
   spark(tail,p[0],p[1],p[2],2.0*girth(i)*k,'#ffb860',.30*tw*k);
   if(p[3]>0&&p[3]<1)for(let j=1;j<5;j++){const q=at(t-.07*j);spark(tail,q[0],q[1],q[2],.34*(1-j/6),'#ffdf9a',.6*k*(1-j/5));}
   if(i===3&&p[3]<1)x.focus=p.slice(0,3);
   w+=p[3]*k*tw;
  }
  pool.intensity=.12*w;pool.position.set(-1,3.6,.2);done(star);done(ring);done(thread);done(tail);
 };
}
function railsky(g){
 // The night train leaves its paper station. Its own rails appear in front of it and are gone behind it.
 const C=5,car=batch(g,C,b=>{b.box(0,.27,0,.92,.42,.44,'#1c3763');b.box(0,.50,0,.98,.05,.50,'#a87a35');b.box(0,.56,0,.90,.10,.40,'#172b50');b.box(0,.07,0,.94,.05,.46,'#94672c');b.box(0,.625,0,.62,.05,.17,'#213f70');b.box(0,.155,0,.93,.022,.452,'#a87a35');
  for(const x of [-.2,.1,.3])b.box(x,.67,0,.07,.05,.09,'#94672c');for(const z of [-.224,.224]){b.box(-.437,.27,z,.018,.34,.014,'#a87a35');b.box(.437,.27,z,.018,.34,.014,'#a87a35');
   for(let j=0;j<4;j++)b.box(-.32+j*.213,.31,z,.172,.200,.008,'#94672c');for(const x of [-.3,-.16,.16,.3])b.disk(x,.035,z*.92,.062,'#3a2c24',10,.062,.012*Math.sign(z));}b.box(0,.0,0,.7,.05,.10,'#4a372b');});
 const pane=batch(g,C,b=>{for(const z of [-.229,.229])for(let j=0;j<4;j++){const x=-.32+j*.213;for(const d of [-.036,.036])b.box(x+d,.31,z,.062,.158,.010,j%3?'#ffae45':'#ff9c33');}},{glow:true});
 const nose=batch(g,1,b=>{b.box(0,.25,0,.5,.36,.40,'#162848');b.box(.20,.58,0,.13,.28,.13,'#94672c');b.box(-.16,.50,0,.30,.20,.42,'#1c3763');b.box(0,.45,0,.52,.03,.43,'#a87a35');b.box(.20,.735,0,.18,.04,.18,'#a87a35');for(const z of [-.2,.2])for(const x of [-.13,.12])b.disk(x,.05,z,.085,'#3a2c24',12,.085,.012*Math.sign(z));b.tri([.25,.02,-.2],[.25,.02,.2],[.46,.02,0],'#94672c');});
 const eye=batch(g,1,b=>{for(let i=0;i<10;i++){const q=i*tau/10,w=(i+1)*tau/10;b.tri([.266,.27,0],[.262,.27+.085*Math.sin(q),.085*Math.cos(q)],[.262,.27+.085*Math.sin(w),.085*Math.cos(w)],'#ffc766',1);}for(const z of [-.213,.213])b.box(-.16,.52,z,.17,.12,.01,'#ffae45');},{glow:true});
 const tie=batch(g,120,b=>{b.box(0,0,0,.07,.03,.62,'#ffffff');}),rail=batch(g,240,b=>{b.box(0,.03,0,.30,.028,.035,'#ffffff');});
 const dust=sparks(g,170),lamp=glowLight(g,'#ffd694',6.5);
 const near=tour([[19.4,.25,-1.7],[16.6,1.7,-.7],[12.6,3.3,.6],[8,4.1,2.6],[3,4.4,3.5],[-.6,4.9,1.7],[-.6,5.6,-1.8],[3.4,5.5,-3.8],[8.4,4.7,-3.5],[13,3.3,-2.7],[16.6,1.5,-2.2],[19.4,.2,-2.0]]),far=tour([[19.4,.25,-1.7],[16.8,1.6,-.9],[13.2,3.3,.1],[8.6,4.3,2.0],[3,4.5,3.7],[-3.2,4.7,3.2],[-7.4,5.2,.4],[-6,5.9,-3.2],[-.4,6.3,-4.6],[5.4,5.9,-4.2],[10.4,4.6,-3.0],[14.4,2.8,-2.4],[17,1.2,-2.1],[19.4,.2,-2.0]]);
 return (t,x)=>{
  const path=x.stay<12?near:far,L=path.length;
  for(const o of [car,pane,eye,nose,tie,rail,dust])o.count=0;const T1=x.stay-.1,head=along(t-.25,T1-.5)*(L+6.2)-.0;
  const pose=s=>path.at(clamp(s/L)),seen=s=>s>.2&&s<L-.2;
  const lay=(o,s,size,side=0,hex=null,k=1)=>{const p=pose(s),yaw=Math.atan2(-p[5],p[3]),pitch=Math.asin(Math.max(-1,Math.min(1,p[4])));put(o,p[0]+side*Math.sin(yaw),p[1],p[2]+side*Math.cos(yaw),size,0,yaw,pitch,hex,k);return p;};
  if(t<.2||head<=0){lamp.intensity=0;for(const o of [car,pane,eye,nose,tie,rail,dust])done(o);return;}
  if(seen(head)){const p=lay(nose,head,x.out);lay(eye,head,x.out,0,'#ffffff',1.5);spark(dust,p[0]+.34*p[3],p[1]+.3,p[2]+.34*p[5],1.1*x.out,'#ffdc94',.7);x.focus=p.slice(0,3);lamp.position.set(p[0],p[1]-.5,p[2]);}
  lamp.intensity=1.5*x.out*(seen(head)?1:0);
  for(let i=0;i<C;i++){const s=head-.86-i*1.06;if(seen(s)){const p=lay(car,s,x.out);lay(pane,s,x.out,0,'#ffffff',1.12+.10*Math.sin(5*t+i*2));spark(dust,p[0],p[1]+.28,p[2]+.1,1.9*x.out,'#ffb860',.15);}}
  const s0=Math.max(0,head-7.6),s1=Math.min(L,head+3.2);
  for(let k=Math.ceil(s0/.34);k*.34<s1;k++){const s=k*.34,a=Math.min(span(s1+.05,s1-1.9,s),span(s0,s0+2.4,s))*x.out;if(a>.02){lay(tie,s,a,0,'#b98a45',.55+.35*a);}}
  for(let k=Math.ceil(s0/.28);k*.28<s1;k++){const s=k*.28,a=Math.min(span(s1+.05,s1-1.5,s),span(s0,s0+2.2,s))*x.out;if(a>.02)for(const side of [-.21,.21])lay(rail,s,a,side,'#d9b878',.85);}
  for(let i=0;i<150;i++){const v=(t*(.35+.3*R(i))+R(i*3))%1,s=head-.6-8.2*R(i*5);if(s<.3||s>L-.3)continue;const p=pose(s);spark(dust,p[0]+(R(i*7)-.5)*.9,p[1]-.15-1.5*v*R(i*9),p[2]+(R(i*11)-.5)*.9,.16+.22*R(i*13),i%4?'#ffdd94':'#cfe2ff',.75*Math.sin(Math.PI*v)*x.out*(1-span(x.stay-1.1,x.stay-.1,t)));}
  for(const o of [car,pane,eye,nose,tie,rail,dust])done(o);
 };
}
function band(g){
 // Cut-paper notes leave on the beat and go to the guitarist under the tree.
 const N=48,note=batch(g,N,b=>{b.disk(-.06,-.16,0,.095,'#ffffff',12,.072,.03);b.line(.022,-.16,.022,.19,.01,.026,'#ffffff');b.tri([.022,.20,.01],[.022,.07,.01],[.17,.02,.01],'#ffffff',.9);}),tails=sparks(g,N);
 const inks=['#ffcf6a','#f2744e','#fff0cf','#8fd0c0'];
 return (t,x)=>{
  note.count=tails.count=0;
  for(let i=0;i<N;i++){const born=.3125*i,a=t-born,trip=3.3+.5*R(i);if(a<0||a>trip||born>x.stay-1.2)continue;const u=a/trip,q=ease(u);if(i%6===0)x.focus=[mix(18,-2.6,q),2.6,mix(-1.6,1.3,q)];
   if(u<.6)x.focus=[mix(18,-2,q),2.4,-.2];const px=mix(18.2+(R(i*3)-.5)*3,-2.6+1.6*R(i*5),q),pz=mix(-1.6,1.1+.9*R(i*7),q)+.5*Math.sin(2.6*a+i),py=mix(1.4,1.5,q)+(1.9+1.2*R(i*9))*Math.sin(Math.PI*u)+.16*Math.abs(Math.sin(a*tau/.625));
   const k=span(0,.1,u)*(1-span(.88,1,u))*x.out;put(note,px,py,pz,(2.5+.8*Math.pow(.5+.5*Math.cos(a*tau/.625),4))*k,-.6,.12+.35*Math.sin(2*a+i),.22*Math.sin(a*tau/1.25+i),inks[i%4],.95);spark(tails,px,py,pz,1.5,inks[i%4],.20*k);}
  done(note);done(tails);
 };
}
function gull(g){
 // Seabirds ride in with the smell of salt.
 const N=8,half=s=>b=>{b.quad([0,0,-.07],[0,0,.11],[s*.40,.05,.08],[s*.40,.05,-.06],'#fbf6ea',s>0?1:.84);b.tri([s*.40,.05,.08],[s*.40,.05,-.06],[s*.86,-.02,-.15],'#e6e4dd',s>0?.96:.8);b.tri([s*.70,.012,-.075],[s*.86,-.02,-.15],[s*.66,.015,-.10],'#39414d');};
 const L=batch(g,N,half(1)),Rr=batch(g,N,half(-1)),body=batch(g,N,b=>{const n=[0,.02,.36],k=[0,.09,.05],d=[0,-.07,.05],e=[0,.02,-.32];for(const s of [1,-1]){b.tri(n,[s*.08,.01,.06],k,'#ffffff',1);b.tri(n,d,[s*.08,.01,.06],'#e9ecec',.75);b.tri(k,[s*.08,.01,.06],e,'#f1efe8',.95);b.tri(e,[s*.08,.01,.06],d,'#dfe3e4',.7);}b.tri([0,.02,.36],[0,.0,.36],[0,.0,.47],'#eaa64a');b.tri([-.1,.02,-.42],[.1,.02,-.42],[0,.02,-.2],'#f3f0e8');});
 const near=tour([[18.8,1.2,-2],[15.2,3.3,-.6],[10.6,4.0,2],[4.6,4.2,4.2],[-.6,4.6,3],[-1.6,5.3,-.6],[2,5.8,-3.6],[8,5.2,-3.8],[13,4.4,-3.2],[19,2,-2.6]]),far=tour([[18.8,1.2,-2],[15.6,3.4,-1.0],[11.4,4.2,1.6],[5,4.4,4.2],[-2,4.6,4.0],[-7.6,5.0,.8],[-6.4,5.7,-3.4],[0,6.1,-4.6],[6.6,5.6,-3.8],[12,4.8,-3.2],[16,3.6,-3],[19,2,-2.6]]);
 return (t,x)=>{
  const path=x.stay<12?near:far;L.count=Rr.count=body.count=0;const T1=x.stay-.2;
  for(let i=0;i<N;i++){const lag=.26*i,u=along(t-lag,T1-2.2);if(t<lag||u>=1)continue;const p=path.at(u);if(!i)x.focus=p.slice(0,3);const row=(i+1>>1)*(i%2?1:-1)*.62;
   const yaw=Math.atan2(p[3],p[5]),px=p[0]+row*Math.cos(yaw),pz=p[2]-row*Math.sin(yaw),py=p[1]+.22*Math.sin(1.7*t+i)-.1*Math.abs(row);
   const q=path.at(Math.min(1,u+.02)),turn=Math.atan2(p[3]*q[5]-p[5]*q[3],p[3]*q[3]+p[5]*q[5]),bank=Math.max(-.6,Math.min(.6,turn*3.2)),glide=Math.sin(.9*t+i*1.7)>.15?.16:1,size=1.15*span(0,.06,u)*(1-span(.94,1,u))*x.out,flap=.08+.52*glide*Math.sin(7.4*t+i*1.1)+.10;
   for(const [o,s] of [[L,1],[Rr,-1]]){dummy.position.set(px,py,pz);dummy.rotation.set(-Math.asin(Math.max(-1,Math.min(1,p[4])))*.8,yaw,bank,'YXZ');dummy.scale.setScalar(size);dummy.updateMatrix();const m=dummy.matrix.clone();dummy.position.set(0,0,0);dummy.rotation.set(0,0,s*flap);dummy.scale.setScalar(1);dummy.updateMatrix();m.multiply(dummy.matrix);o.setMatrixAt(o.count++,m);}
   put(body,px,py,pz,size,-Math.asin(Math.max(-1,Math.min(1,p[4])))*.8,yaw,bank);}
  for(const o of [L,Rr,body])done(o);
 };
}
function fair(g){
 // Somebody at the fair has let go of the toy balloons.
 const N=13,inks=['#e2503d','#f4b63f','#4f9bb8','#f3e7cd','#7a5aa0'];
 const toy=batch(g,N,b=>{const prof=[[0,.34],[.16,.31],[.25,.19],[.27,.06],[.21,-.10],[.09,-.23],[.03,-.28]];for(let i=0;i<10;i++){const a=i*tau/10,c=(i+1)*tau/10;for(let j=0;j<6;j++){const [r0,y0]=prof[j],[r1,y1]=prof[j+1];b.quad([r0*Math.sin(a),y0,r0*Math.cos(a)],[r1*Math.sin(a),y1,r1*Math.cos(a)],[r1*Math.sin(c),y1,r1*Math.cos(c)],[r0*Math.sin(c),y0,r0*Math.cos(c)],'#ffffff',.62+.46*(1-j/6)*(.45+.55*Math.cos(a-.6)));}}b.tri([-.04,-.33,0],[.04,-.33,0],[0,-.27,0],'#ffffff',.8);});
 const cord=batch(g,N*6,b=>{b.box(0,-.5,0,.012,1,.012,'#f0e2c4');}),bulbs=sparks(g,90);
 return (t,x)=>{
  toy.count=cord.count=bulbs.count=0;
  for(let i=0;i<N;i++){const a=t-.42*i-.5*R(i);if(a<0)continue;const life=11+3*R(i*3),u=a/life;if(u>1)continue;
   const px=18.6+(R(i*5)-.5)*3-(15+8*R(i*7))*Math.pow(u,1.05)+.4*Math.sin(.9*a+i),py=.9+1.9*(1-Math.exp(-a/1.6))+(4.5+3.2*R(i*9))*u+1.6*u*u,pz=-1.6+(R(i*11)-.5)*8*u+.35*Math.cos(.7*a+i),size=(1.15+.4*R(i*13))*span(0,.6,a)*(1-span(.95,1,u))*x.out,lean=.14*Math.sin(1.1*a+i);
   put(toy,px,py,pz,size,0,i,lean,inks[i%5],.94);let qx=px,qy=py-.33*size;if(!i)x.focus=[px,py,pz];for(let j=0;j<6;j++){const b=.22*Math.sin(2.2*a+i-j*.8)*(j+1)/4+lean;put(cord,qx,qy,pz,.17*size,0,0,b);qx+=Math.sin(b)*.17*size;qy-=Math.cos(b)*.17*size;}}
  for(const o of [toy,cord,bulbs])done(o);
 };
}
const makers={firefly,reef,garden,balloon,mill,winter,planet,railsky,band,gull,fair};
// Faces follow whatever is crossing: a neck turns only so far, and those walking or with their back to it look less.
function createGaze(entities,parts){
 const heads=[],touched=[];
 for(const [key,joint] of parts||[])if(key.startsWith('resident.')&&key.endsWith('/anim_head')&&joint.matrixAutoUpdate)heads.push({id:key.split('/')[0],joint,rest:joint.quaternion.clone(),late:R(heads.length*3+1)});
 const at=new T.Vector3(),goal=new T.Vector3(),turn=new T.Quaternion(),want=new T.Quaternion(),e=new T.Euler();
 function restore(){for(const [j,q] of touched)j.quaternion.copy(q);touched.length=0;}
 function follow(s,focus,t,left){
  if(!focus||!(t>0))return;
  for(const h of heads){
   const root=entities.get(h.id);if(!root?.visible||!h.joint.parent)continue;
   const w0=span(.2+.9*h.late,1.1+.9*h.late,t)*span(-.2,.9+.5*h.late,left);if(w0<.01)continue;
   if(s.diners?.[h.id]&&s.diners[h.id].phase!=='dine')continue;
   const a=s.actors.find(b=>b.id===h.id);if(a?.interactionLock||s.residentActions?.[h.id]?.queuedByUser)continue;
   h.joint.getWorldPosition(at);h.joint.parent.getWorldQuaternion(turn).invert();
   goal.set(focus[0],focus[1],focus[2]).sub(at).applyQuaternion(turn);
   const yaw=Math.atan2(goal.x,goal.z),flat=Math.hypot(goal.x,goal.z),pitch=Math.atan2(goal.y,flat),side=Math.abs(yaw);
   const w=w0*(1-span(1.5,2.5,side))*((a?.actualSpeed||0)>.05?.5:1);if(w<.01)continue;
   want.copy(h.rest).multiply(turn.setFromEuler(e.set(-Math.max(-.35,Math.min(.62,pitch)),Math.max(-1.05,Math.min(1.05,yaw)),0,'YXZ')));
   touched.push([h.joint,h.joint.quaternion.clone()]);h.joint.quaternion.slerp(want,w*.88);
  }
 }
 return {restore,follow};
}
export function createCrossings(scene,{camera,entities,parts}={}){
 const gaze=createGaze(entities,parts);
 const stage=new T.Group();stage.name='crossings';stage.visible=false;stage.userData.plateLate=true;scene.add(stage);
 const cache=new Map();let live=null,focus=null;
 const get=kind=>{if(!cache.has(kind)){const root=new T.Group();root.visible=false;root.name='crossing '+kind;stage.add(root);cache.set(kind,{root,draw:makers[kind](root)});}return cache.get(kind);};
 function quiet(){stage.visible=false;for(const c of cache.values())c.root.visible=false;}
 function frame(s){
  // one visit at a time, adopted from whichever drawer piece is on stage now
  for(const p of seaPieces(s)){
   const v=crossingTimes(p);if(!v)continue;
   // the timetable is fixed when they leave: a drawer that stays open longer (it waits for the main show) sends a second visit
   if(live?.piece===p.id){
    if(p.close!=null)live.cut=Math.min(live.cut??Infinity,p.close);
    else if(live.round<3&&s.time>live.until-.2&&v.home-s.time>7)live={...v,piece:p.id,id:p.id+'#'+(live.round+1),round:live.round+1,from:s.time+.6,session:s.inputSession?.id};
   }else if(p.close==null&&s.time>=v.from-1&&s.time<v.home)live={...v,piece:p.id,round:1,session:s.inputSession?.id};
  }
  if(!live){quiet();setMood(null);return;}
  // time ran backwards (undo, a restored town) or the visitor has asked for something else
  if(s.time<live.from-1.2||s.time>live.until+CUT&&!seaPieces(s).some(p=>p.id===live.piece)){live=null;quiet();setMood(null);return;}
  if(s.time>live.until+CUT){quiet();setMood(null);return;}
  if(s.inputSession&&s.inputSession.id!==live.session&&live.cut==null)live.cut=s.time;
  if(live.kind!=='mill'&&(s.eventWeather?.rain||0)>.35&&['firefly','garden','balloon','fair'].includes(live.kind)&&live.cut==null)live.cut=s.time;
  const t=s.time-live.from,out=live.cut==null?1:1-ease((s.time-live.cut)/CUT);
  const stays=LINGER[live.kind]||0;setMood(out>0?live.kind:null,t,s.time-(live.home+(['firefly','planet'].includes(live.kind)?stays*.45:-.6)),out);
  if(t<0||out<=0){quiet();if(out<=0&&t>=0){const id=live.id;live={...live,until:-1,id};}return;}
  const c=get(live.kind);for(const k of cache.values())k.root.visible=k===c;stage.visible=true;
  if(camera)camera.getWorldQuaternion(facing);
  const x={out,stay:live.home-live.from,linger:LINGER[live.kind]||0,after:Math.max(0,s.time-live.home),focus:null};c.draw(t,x);focus=x.focus;
  gaze.follow(s,x.focus,t,live.cut==null?live.home-s.time:0);
 }
 async function warm(renderer,cam,list=crossingKinds){for(const k of list)get(k);const was=stage.visible;stage.visible=true;for(const c of cache.values())c.root.visible=true;try{await renderer.compileAsync?.(stage,cam,scene);}finally{stage.visible=was;for(const c of cache.values())c.root.visible=false;}}
 return {frame,warm,stage,before:gaze.restore,focusHeads:gaze,active:()=>live&&stage.visible?live.kind:null,look:()=>focus};
}
