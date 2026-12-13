import {replyLevel} from './reply-actions.mjs';
import {createShowWind} from './sky-grade.mjs';
import * as THREE from 'three';
import {stageStrength} from './wish-scenery.mjs';
import {CRAFT_PLACES} from './craft-design.mjs';

// The hinges sit on the same ropes that carry the twelve permanent street lamps.
export const STREET_ROPES=[
  [[-5.8,-2.676291549,2.85],[-2.6,-4.165203977,2.75]],
  [[2.15,2.404341507,3.2],[5.05,0.309153327,2.9]]
];

// When the paper theatre needs the street clear, the cord is unhooked from its far post and drawn in at the near
// post; the paper lamps fold flat as they come in and hang there as a small bundle; the far post sinks through a
// small hatch. Closing plays
// the same motion backwards. garlandPose returns the eased progress (0 at rest, 1 gathered).
export const GARLAND_DURATION=1.0;
export function garlandPose(index,progress){
  const u=Math.max(0,Math.min(1,progress));
  return STREET_ROPES[index]?u*u*(3-2*u):0;
}
export function garlandTurn(s,index){
  const play=[s.setPiece,s.retiringPiece].find(p=>p?.kind==='shadow'&&p.theatre?.garland===index);
  if(!play)return 0;
  const u=Math.max(0,Math.min(1,(s.time-play.start)/GARLAND_DURATION,(play.end-s.time)/GARLAND_DURATION));
  // Hang the gathered chain on whichever side of the near post is furthest across the screen from the theatre
  // (SCREEN_RIGHT is the fixed camera's screen-right direction on the paving, in simulation axes).
  const c=play.theatre?.center,b=STREET_ROPES[index][1];
  if(c){const a=STREET_ROPES[index][0],L=Math.hypot(a[0]-b[0],a[1]-b[1]),dx=(a[0]-b[0])/L,dy=(a[1]-b[1])/L;
   const across=v=>Math.abs((b[0]+v[0]*.26-c[0])*SCREEN_RIGHT[0]+(b[1]+v[1]*.26-c[1])*SCREEN_RIGHT[1]);
   stubSide[index]=[[dx,dy],[-dx,-dy],[-dy,dx],[dy,-dx]].reduce((best,v)=>across(v)>across(best)+1e-6?v:best);}
  return garlandPose(index,u);
}
const GATHER_STUB=.26,GATHER_PITCH=.12,stubSide=[],SCREEN_RIGHT=[.978,.208];
// p: a world point on (or hanging from) the rest cord of rope `index`; g: gathered progress 0..1.
// Each cord point swings about the near post top on an arc (radius shortening as the cord is reeled in) to its
// place on the hanging chain: a short stub out from the post, then straight down at GATHER_PITCH of its length.
export function swingGarland(p,index,g,stow=null){
  if(!g||!STREET_ROPES[index])return p;
  const [a,b]=STREET_ROPES[index],bx=b[0],bz=-b[1],lx=a[0]-bx,lz=-a[1]-bz,L=Math.hypot(lx,lz),ux=lx/L,uz=lz/L;
  const along=Math.max(0,(p.x-bx)*ux+(p.z-bz)*uz),side=-(p.x-bx)*uz+(p.z-bz)*ux,t=1-Math.min(1,along/L);
  const rope=a[2]+(b[2]-a[2])*t-.23*Math.sin(Math.PI*t),hang=p.y-rope,top=b[2];
  const d=stow??along,fx=Math.min(d,GATHER_STUB),fy=top-Math.max(0,d-GATHER_STUB)*GATHER_PITCH;
  const r0=Math.hypot(along,rope-top),a0=Math.atan2(rope-top,along),r1=Math.hypot(fx,fy-top),a1=Math.atan2(fy-top,fx);
  const r=r0+(r1-r0)*g,angle=a0+(a1-a0)*g,h=r*Math.cos(angle);
  // Only once the cord hangs nearly straight down does its short stub turn about the post to the chosen side.
  const sd=stubSide[index],tx=sd?sd[0]:ux,tz=sd?-sd[1]:uz,late=Math.max(0,Math.min(1,(g-.72)/.28)),turn=Math.atan2(ux*tz-uz*tx,ux*tx+uz*tz)*late*late*(3-2*late),cx=Math.cos(turn)*ux-Math.sin(turn)*uz,cz=Math.sin(turn)*ux+Math.cos(turn)*uz;
  p.x=bx+cx*h-cz*side;p.z=bz+cz*h+cx*side;p.y=top+r*Math.sin(angle)+hang;
  return p;
}
// The far post's own share of the motion: its hatch opens, it sinks out of sight, the hatch closes.
export function farPostDrop(g){const c=x=>Math.max(0,Math.min(1,x)),e=x=>{x=c(x);return x*x*(3-2*x);};return {sink:e((g-.3)/.55),hatch:e((g-.18)/.14)*(1-e((g-.86)/.12))};}

function foldedPennant() {
  const xyz=[],rgb=[];
  const tri=(a,b,c,ink)=>{xyz.push(...a,...b,...c);const tint=new THREE.Color(ink);for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);};
  const mid=[0,-.71,.095];
  tri([-.24,0,0],[0,0,.055],mid,'#fff2dc');
  tri([0,0,.055],[.24,0,0],mid,'#d6c5b2');
  // A printed ivory lozenge follows the fold down both faces.
  tri([0,-.12,.068],[-.106,-.22,.041], [0,-.34,.080],'#fffbed');
  tri([0,-.12,.068],[0,-.34,.080],[.106,-.22,.041],'#fff1d4');
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

// Soft alpha across and along each strip; the faint ends have no hard tip.
function steamRibbon(){
  const xyz=[],indices=[],colors=[];
  for(let i=0;i<=24;i++){
    const t=i/24,x=Math.sin(t*6.5)*.10,half=.07+.12*t;
    for(let k=0;k<5;k++){
      xyz.push(x+(k/2-1)*half,t*.93,0);
      colors.push(1,1,1,Math.sin(k*Math.PI/4)**2*Math.sin(t*Math.PI));
      if(i&&k){const j=i*5+k;indices.push(j-6,j-5,j-1,j-5,j,j-1);}
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  g.setIndex(indices);return g;
}

export function createStreetDressing(scene) {
  const windMix=createShowWind();
  const flags=new THREE.InstancedMesh(foldedPennant(),new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,vertexColors:true,roughness:1,flatShading:true
  }),10);
  flags.name='Folded pennants on the two lamp ropes';flags.frustumCulled=false;
  const points=[],colors=['#b34f40','#315f6a','#e6a251','#b65051','#739187'];
  for(const [a,b] of STREET_ROPES)for(let j=1;j<=5;j++){
    const u=j/6;
    points.push([a[0]+(b[0]-a[0])*u,a[2]+(b[2]-a[2])*u-.23*Math.sin(Math.PI*u),-a[1]-(b[1]-a[1])*u,
      -Math.atan2(a[1]-b[1],b[0]-a[0])]);
    flags.setColorAt(points.length-1,new THREE.Color(colors[(points.length-1)%5]));
  }
  const steam=new THREE.InstancedMesh(steamRibbon(),new THREE.MeshBasicMaterial({
    color:0xffe9cf,vertexColors:true,toneMapped:false,side:THREE.DoubleSide,transparent:true,opacity:.58,depthWrite:false
  }),9);
  const wisps=new THREE.InstancedBufferAttribute(new Float32Array(steam.count),1);
  steam.geometry.setAttribute('wispOpacity',wisps);
  steam.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wispOpacity;varying float vWispOpacity;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWispOpacity=wispOpacity;');
    shader.fragmentShader='varying float vWispOpacity;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vWispOpacity;');
  };
  steam.layers.set(1);steam.material.forceSinglePass=true;
  steam.name='Steam rising from the restaurant counters';steam.frustumCulled=false;
  scene.add(flags,steam);
  const stamp=new THREE.Object3D();
  const counters=[CRAFT_PLACES.tea.steamer,...[2,4].map(i=>CRAFT_PLACES.memory.spots[i].anchor)];
  let folded=false,lastTurn=0;
  return {frame(s){
    const style=s.inputSession?.scenery?.style;
    const flying=['running','closing'].includes(s.inputSession?.phase)&&['festivalCloth','kitchen','salute'].includes(style);
    const time=s.time;
    // VF6: a lively wind opens the folded pennants and streams them out from their ropes, so one still frame shows it.
    const st=s.inputSession?.staging,gust=st&&['running','closing'].includes(s.inputSession.phase)&&st.wind==='lively'&&!st.guard?.othersUnchanged?windMix(s)*Math.max(0,Math.min(1,((s.windSpeed??.35)-.35)/.4)):0;
    const turn=STREET_ROPES.map((_,i)=>garlandTurn(s,i));
    if(flying||gust>.001||!folded||lastTurn!==turn.join()){
      lastTurn=turn.join();
      for(let i=0;i<points.length;i++){
        const [x,y,z,yaw]=points[i];
        const open=Math.max(flying?stageStrength(s,(i%5)*.28+Math.floor(i/5)*.54):0,gust*Math.min(1,.55+.45*Math.sin(time*1.9-i*.6+.8)**2));
        const g=turn[Math.floor(i/5)];
        swingGarland(stamp.position.set(x,y,z),Math.floor(i/5),g,.03+.028*(i%5));
        stamp.rotation.order='YXZ';
        stamp.rotation.set(open*(.16+.19*Math.sin(time*2.8-i*.8))+gust*(.62+.14*Math.sin(time*3.6-i*.9)),yaw,open*.10*Math.sin(time*2-i*.74));
        stamp.scale.set(1.04*(1-.94*g),.055+1.18*open,.25+.75*open);
        stamp.updateMatrix();flags.setMatrixAt(i,stamp.matrix);
      }
      flags.instanceMatrix.needsUpdate=true;
      folded=!flying&&gust<=.001;
    }
    const hot=s.inputSession?.echo?.effects.includes('kitchen')?replyLevel(s):0;
    const heat=style==='kitchen'?Math.max(hot,stageStrength(s)):hot;
    steam.visible=heat>.005;
    if(!steam.visible)return;
    steam.material.opacity= .58*heat;
    for(let i=0;i<9;i++){
      const at=counters[Math.floor(i/3)],u=(time*.41+i*.317)%1;
      wisps.setX(i,Math.sin(Math.PI*u)*(s.inputSession?.echo?.show==='tea'&&i>=3?.05:1));
      // Taller, wider wisps that read from the whole-town view; still three per steamer and pale, not smoke.
      stamp.position.set(at[0]+(i%3-1)*.18+.24*u,at[2]+.12+u*.95,-at[1]+.20+u*.50);
      stamp.rotation.set(.25, -.32+(i%3)*.26, .16*Math.sin(time+i));
      stamp.scale.set(.85+1.15*u,1.0+.7*u,1);stamp.updateMatrix();steam.setMatrixAt(i,stamp.matrix);
    }
    wisps.needsUpdate=true;steam.instanceMatrix.needsUpdate=true;
  },flags,steam};
}
