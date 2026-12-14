// VF4: keep the paper sky (moon, sun, five stars, three birds' flight rings) in clear sky above the deepened plaza.
// Everything here is in the fixed camera's plane: x = camera right, y = camera up, both in world units measured
// through the world origin (the default camera aims at it). The page framing only changes the frustum extents,
// so one table of the town's highest point per camera column serves every page size.
//
// SKYLINE: highest decoded town vertex (static GLB scene, tram and sky objects excluded) per 0.2-unit column from
// x=-16, measured from the decoded P3 GLB by development/work/plaza-migration/measure-p3.mjs.
// null = no town geometry in that column. Rebuild this table if the GLB changes.
import {FIREWORK_FOCUS} from './event-design.mjs';
import {WING} from './far-sea.mjs';
const X0=-16,STEP=.2;
export const SKYLINE=[null,null,null,null,null,null,null,null,1.66,2.19,2.85,3.45,3.47,3.51,3.81,4.12,4.39,5.08,5.58,5.68,5.52,5.91,7.03,7.09,7.03,6.65,5.87,5.76,5.92,6.02,6.16,6.22,6.86,7.66,8.11,8.1,8.26,8.8,9.01,9.31,9.41,9.36,9.2,8.25,8.07,8.31,8.39,8.36,8.34,8.35,8.14,8.13,8.53,9.29,9.66,9.65,9.43,8.8,8.92,8.96,8.96,9.18,9.29,9.31,9.29,9.42,9.55,9.46,9.37,9.43,9.37,9.41,9.49,9.57,9.55,9.35,9.13,9.05,9.18,9.27,9.36,9.32,9.29,9.26,9.08,9.04,9.04,9.02,9.02,9,9.1,9.3,9.32,9.48,9.52,9.52,9.49,9.41,9.13,9.2,9.21,9.2,9.3,9.31,9.03,8.6,8.57,8.54,8.5,8.47,8.42,8.38,8.38,8.45,8.4,8.5,8.49,8.44,8.2,8.13,7.99,7.93,7.88,7.81,7.74,7.74,7.88,7.97,7.99,7.83,7.77,7.56,7.54,7.61,7.51,7.26,7.04,6.81,6.79,6.71,6.51,6.01,5.88,5.75,5.61,5.46,5.15,4.99,4.67,4.33,3.98,3.5,null,null,null,null,null,null,null,null];
// The camera basis of the locked GLB camera (right, up, forward); asserted against the live camera in the view.
export const CAMERA_BASIS={right:[.97814760,0,-.20791170],up:[-.14666108,.70880863,-.68998612],forward:[-.14736961,-.70540082,-.69331946]};
// Where the fireworks bloom (camera plane) and how far their sparks reach; the sky keeps clear of it.
// How far behind the world origin (along the view) the moon, sun and stars hang: behind every part of the town.
export const SKY_DEPTH=14;
// Per-bird world offset [east, north, height] applied to the rendered ring (written by the environment view).
export const BIRD_OFFSETS={};
const [fireEast,fireNorth,fireHeight]=FIREWORK_FOCUS;
const projectFire=([x,y,z])=>x*fireEast+y*fireHeight-z*fireNorth;
export const FIREWORK_ZONE={x:projectFire(CAMERA_BASIS.right),y:projectFire(CAMERA_BASIS.up),r:2.3};

export function skylineAt(x0,x1){let top=-Infinity;for(let x=x0;x<=x1+1e-9;x+=STEP/2){const i=Math.floor((x-X0)/STEP);for(const j of [i-1,i,i+1]){const v=SKYLINE[j];if(v!=null&&v>top)top=v;}}return top;}

const overlap=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;
// Sky items, in placement order. half = half extents in camera units at scale 1 (measured from the GLB boxes);
// prefer = wished-for place as a fraction of the frustum (0,0 = left/bottom, 1,1 = right/top); side limits the
// search to one half of the frame so the moon never jumps across the sky between page sizes.
export const SKY_ITEMS=[
 {id:'moon.paper_crescent',half:[.60,.76],prefer:[.844,.851],side:'right',scales:[1,.95,.9,.85,.8,.75,.7,.65,.6],pad:.135},
 {id:'star.sky_star_04',half:[.22,.24],prefer:[.82,.98],pad:.26},
 {id:'star.sky_star_03',half:[.18,.18],prefer:[.995,.66],pad:.26},
 {id:'star.sky_star_00',half:[.22,.24],prefer:[.01,.60],pad:.26},
 {id:'star.sky_star_01',half:[.18,.18],prefer:[.12,.80],pad:.26},
 {id:'star.sky_star_02',half:[.22,.24],prefer:[.24,.97],pad:.26}
];
const MARGIN=.3,UI_PAD=.14,GAP=.75,MAX_GROW=1.45;
function fits(frame,keepOut,placed,x,y,hw,hh,pad){
 if(x-hw<frame.left+MARGIN||x+hw>frame.right-MARGIN||y+hh>frame.top-MARGIN)return false;
 if(y-hh<skylineAt(x-hw-pad,x+hw+pad)+pad)return false;
 const box={x0:x-hw-UI_PAD,x1:x+hw+UI_PAD,y0:y-hh-UI_PAD,y1:y+hh+UI_PAD};
 if(keepOut.some(k=>overlap(box,k)))return false;
 if(Math.hypot(Math.max(0,Math.abs(x-FIREWORK_ZONE.x)-hw),Math.max(0,Math.abs(y-FIREWORK_ZONE.y)-hh))<FIREWORK_ZONE.r)return false;
 return !placed.some(p=>Math.hypot(Math.max(0,Math.abs(x-p.x)-hw-p.hw),Math.max(0,Math.abs(y-p.y)-hh-p.hh))<GAP);
}
// frame: {left,right,top,bottom} camera units; keepOut: [{x0,x1,y0,y1}] camera units (page furniture).
// Returns {id:{x,y,scale,grow}}: scale<1 only where the frame has no room at full size on the item's side; grow =
// how far the moon may swell for a moonlit show without touching the town, the page furniture or the frame.
export function layoutSky(frame,keepOut=[],items=SKY_ITEMS){
 const placed=[],out={},mid=(frame.left+frame.right)/2;
 for(const it of items){
  let best=null;
  for(const scale of it.scales||[1,.85,.7]){
   const hw=it.half[0]*scale,hh=it.half[1]*scale;
   const px=frame.left+(frame.right-frame.left)*it.prefer[0],py=frame.bottom+(frame.top-frame.bottom)*it.prefer[1];
   const x0=it.side==='right'?Math.max(mid,frame.left):frame.left,x1=it.side==='left'?mid:frame.right;
   for(let x=x0;x<=x1;x+=.15)for(let y=frame.top-MARGIN-hh;y>0;y-=.15){
    if(y-hh<skylineAt(x-hw-it.pad,x+hw+it.pad)+it.pad)break;
    if(!fits(frame,keepOut,placed,x,y,hw,hh,it.pad))continue;
    const cost=Math.hypot(x-px,(y-py)*1.4);if(!best||cost<best.cost)best={x,y,scale,cost,hw,hh};
   }
   if(best)break;
  }
  if(!best)continue;
  let grow=1;for(let g=1.05;g<=MAX_GROW+1e-9;g+=.05){if(!fits(frame,keepOut,placed,best.x,best.y,best.hw*g,best.hh*g,best.pad??it.pad))break;grow=g;}
  placed.push(best);out[it.id]={x:+best.x.toFixed(3),y:+best.y.toFixed(3),scale:best.scale,grow:+grow.toFixed(2)};
 }
 return out;
}

// Birds fly their authored rings (every tenth 20 Hz sample of each 18 s clip, in camera units). The view moves each
// ring as a whole (world height plus a small sideways drift; birds 0 and 1 are a pair and move together) so that as
// much of the ring as possible lies in clear sky, never under page furniture, off the frame or in the fireworks.
export const BIRD_RINGS={
 'bird.paper_bird_0':[[-10.14,5.83],[-9.46,5.78],[-8.86,5.86],[-8.43,6.04],[-8.24,6.31],[-8.33,6.61],[-8.66,6.91],[-9.21,7.16],[-9.87,7.32],[-10.55,7.36],[-11.15,7.29],[-11.58,7.1],[-11.77,6.84],[-11.68,6.53],[-11.35,6.23],[-10.8,5.98]],
 'bird.paper_bird_1':[[-8.94,6.67],[-8.25,6.63],[-7.65,6.7],[-7.23,6.89],[-7.04,7.15],[-7.12,7.46],[-7.46,7.76],[-8,8.01],[-8.67,8.16],[-9.35,8.21],[-9.95,8.13],[-10.38,7.95],[-10.56,7.68],[-10.48,7.38],[-10.14,7.08],[-9.6,6.83]],
 'bird.paper_bird_2':[[9.58,5.68],[10.27,5.63],[10.87,5.71],[11.29,5.9],[11.48,6.16],[11.4,6.47],[11.06,6.77],[10.52,7.01],[9.85,7.17],[9.17,7.22],[8.57,7.14],[8.14,6.95],[7.96,6.69],[8.04,6.38],[8.38,6.08],[8.92,5.84]]};
const BIRD_GROUPS=[['bird.paper_bird_0','bird.paper_bird_1'],['bird.paper_bird_2']];
export function layoutBirds(frame,keepOut=[],rings=BIRD_RINGS,avoid=[],reach={dx:[-1.5,1.5],dy:1.8}){
 const out={},h=.40;
 for(const group of BIRD_GROUPS){
  const pts=group.flatMap(id=>rings[id]||[]);if(!pts.length)continue;let best=null;
  for(let dx=reach.dx[0];dx<=reach.dx[1]+1e-9;dx+=.15)for(let dy=0;dy<=reach.dy+1e-9;dy+=.1){
   let hard=0,soft=0;
   for(const[x0,y0]of pts){const x=x0+dx,y=y0+dy,box={x0:x-h,x1:x+h,y0:y-h,y1:y+h};
    if(x-h<frame.left+.15||x+h>frame.right-.15||y+h>frame.top-.12||keepOut.some(k=>overlap(box,k))||Math.hypot(x-FIREWORK_ZONE.x,y-FIREWORK_ZONE.y)<FIREWORK_ZONE.r+h)hard++;
    else if(avoid.some(a=>a.hard&&Math.hypot(x-a.x,y-a.y)<a.r+h))hard++;else{const sky=skylineAt(x-h,x+h);if(y-h<sky+.1)soft+=Math.min(1,(sky+.1-(y-h))/(2*h));if(avoid.some(a=>Math.hypot(x-a.x,y-a.y)<a.r+h))soft+=.5;}}
   const cost=hard*3+soft+Math.abs(dx)*.4+dy*.3;if(!best||cost<best.cost)best={dx,dy,cost};
  }
  for(const id of group)out[id]={dx:+best.dx.toFixed(2),dy:+best.dy.toFixed(2)};
 }
 return out;
}

// VF5b: the sea is a wing of the music box east of the plinth (far-sea.mjs WING). Its rectangle in the camera plane is
// fixed in the world; the camera glides east so that a free band of the same width opens beside the town on every
// page: the plinth's east-most point (camera x TOWN_EAST) then sits SEA_BAND units from the frame's right edge.
// Narrow pages glide further, wide pages less (or not at all); the town never shrinks.
export const TOWN_EAST=14.296,SEA_BAND=9.25;
const dotR=p=>p[0]*CAMERA_BASIS.right[0]+p[1]*CAMERA_BASIS.right[1]+p[2]*CAMERA_BASIS.right[2];
const dotU=p=>p[0]*CAMERA_BASIS.up[0]+p[1]*CAMERA_BASIS.up[1]+p[2]*CAMERA_BASIS.up[2];
export function seaStageRect(){
 const W=WING,S=W.screen,cx=S.cx,top=W.deck+S.height+.22,c=Math.cos(S.open),sn=Math.sin(S.open),pts=[];
 for(const x of [W.x0,W.x1])for(const z of [W.zBack,W.zFront])for(const y of [W.deck,W.bottom-.09])pts.push([x,y,z]);
 for(const sx of [-1,1]){const hx=cx+sx*S.panel/2,ox=hx+sx*S.panel*c,oz=S.hinge+S.panel*sn;pts.push([hx,top,S.hinge],[ox,top,oz]);}
 const xs=pts.map(dotR),ys=pts.map(dotU);
 return {x0:+Math.min(...xs).toFixed(3),x1:+Math.max(...xs).toFixed(3),y0:+Math.min(...ys).toFixed(3),y1:+Math.max(...ys).toFixed(3)};
}
// How far the camera glides (camera-plane units along camera right) for the given page frame.
export function seaPan(frame){return {dx:+Math.max(0,TOWN_EAST+SEA_BAND-frame.right).toFixed(4),dy:0};}
// The paper sky for the sea: the same layout rules in the glided frame, with the page furniture (fixed on the page,
// so shifted with the glide) and the stage (fixed in the world) kept clear. Birds may move further to find sky.
export function layoutSeaStage(frame,keepOut=[],items=SKY_ITEMS){
 const {dx,dy}=seaPan(frame),f={left:frame.left+dx,right:frame.right+dx,top:frame.top+dy,bottom:frame.bottom+dy};
 const k=keepOut.map(b=>({x0:b.x0+dx,x1:b.x1+dx,y0:b.y0+dy,y1:b.y1+dy})),stage=seaStageRect(),box={x0:stage.x0-.2,x1:stage.x1+.2,y0:stage.y0,y1:stage.y1+.35};
 const sky=layoutSky(f,[...k,box],items);
 return {frame:f,keepOut:[...k,box],stage,sky,pan:{dx,dy}};
}
