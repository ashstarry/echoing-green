// lead: the workshop under the town, as numbers (no three.js scene, no DOM: the movement system and its tests use it).
// The crew's old pictures (public/ui2/box) were rendered from one room (outputs/koyoi-2.0-model/box-v1/src/box.py) by
// an orthographic camera looking 12 degrees down. The rigs (crew-rig.glb) keep that view: here are the room's machine
// points (comb teeth, cylinder, pins), the old camera, and the page layout of the cut-outs (pit-cast.mjs), so that a
// rig stands exactly where its picture stood and every strike, touch and glance aims at a real point.
//
// Frames used:
//  room   Blender axes of box.py: x right, y away from the old camera, z up
//  glb    the rig file's axes: x right, y up, z towards the old camera  (glb = (x, z, -y))
//  view   glb turned 12 degrees about x so that the old camera looks straight along -z  (Rx(+12))
//  page   three.js world: a figure's view frame is laid on the page camera's basis (R, U, -F) and scaled by k
import * as THREE from 'three';

export const TILT=12*Math.PI/180;
export const PPU=252.6315789473684;            // old 2x pixels per unit
const CT=Math.cos(TILT),ST=Math.sin(TILT);
// the old camera's vertical registration: rig outlines laid over the old pictures (five granny poses, one walking
// frame) agree best with no offset (the best shift found by search is 0, 0 px)
export const OLD_DY=0;

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const roomToGlb=(p,out=V())=>out.set(p.x,p.z,-p.y);
export const glbToView=(g,out=V())=>out.set(g.x,g.y*CT-g.z*ST,g.y*ST+g.z*CT);
export const viewToGlb=(v,out=V())=>out.set(v.x,v.y*CT+v.z*ST,-v.y*ST+v.z*CT);

// ---- the old camera (box.py: ORTHO 11.4 over 2880 px, looking +y tilted 12 deg down, centred on VIEW_V_CENTRE)
const TGT=V(0,2.0,(2.77-2*Math.sin(TILT))/Math.cos(TILT)),CAM=V(0,TGT.y-Math.cos(TILT)*30,TGT.z+Math.sin(TILT)*30);
const CAM_V=glbToView(roomToGlb(CAM));
// a view-frame point (absolute, from the room) to its pixel on the old 2x canvas
export const viewToCanvas=v=>({x:1440+(v.x-CAM_V.x)*PPU,y:750+OLD_DY-(v.y-CAM_V.y)*PPU});
export const roomToCanvas=p=>viewToCanvas(glbToView(roomToGlb(p)));
export function canvasToView(x,y,z,out=V()){return out.set(CAM_V.x+(x-1440)/PPU,CAM_V.y+(750+OLD_DY-y)/PPU,z);}

// ---- the machine (box.py: comb, cylinder, pins; the whole machine is yawed -10 deg about the cylinder's centre)
export const CYL={y:3.15,z:1.25+1.57,r:.74,x0:-.75,x1:2.65,pin:.056};
const MYAW=-10*Math.PI/180,MPIV=V((CYL.x0+CYL.x1)/2,CYL.y,0);
export function machine(p,out=V()){const x=p.x-MPIV.x,y=p.y-MPIV.y,c=Math.cos(MYAW),s=Math.sin(MYAW);return out.set(MPIV.x+x*c-y*s,MPIV.y+x*s+y*c,p.z);}
// a point on a circle of radius r about the cylinder's axis at machine x; a = 0 front, 90 top (degrees)
export function cylPoint(x,aDeg,r,out=V()){const a=aDeg*Math.PI/180;return machine(V(x,CYL.y-r*Math.cos(a),CYL.z+r*Math.sin(a)),out);}
export const CYL_AXIS=[machine(V(CYL.x0,CYL.y,CYL.z)),machine(V(CYL.x1,CYL.y,CYL.z))];
const D_T=V(0,1,1).normalize(),N_T=V(0,-1,1).normalize(),TIP_R=CYL.r+.09;
const TIP=V(0,CYL.y-TIP_R*Math.cos(Math.PI/6),CYL.z-TIP_R*Math.sin(Math.PI/6)),ROOT=TIP.clone().addScaledVector(D_T,-.86);
export const N_TEETH=26;
// a point on comb tooth i (0 = the cylinder's left end) at s along it (0 root, 1 tip), h above its face
export function toothPoint(i,s,h=0,out=V()){
 const x0=CYL.x0+.12,x1=CYL.x1-.12,xt=x0+(x1-x0)*i/(N_TEETH-1);
 return machine(V(xt,ROOT.y+(TIP.y-ROOT.y)*s+N_T.y*h,ROOT.z+(TIP.z-ROOT.z)*s+N_T.z*h),out);
}
export const TOOTH_NORMAL=machine(V(0,-1,1).normalize().add(MPIV)).sub(machine(MPIV.clone())).normalize();

// ---- where each figure stood in the room (its rig root) and its old picture's rect on the 2x canvas
const GYAW=55*Math.PI/180;
export const GRANNY_ROOT=machine(V(-1.62,1.90,1.25));
export const GRANNY_FORWARD=V(Math.cos(GYAW),-Math.sin(GYAW),0);
const LEG=.25,SR=.34,LAD_X=3.22,LAD_TOP=1.25+.74;
export const ROOM_ROOTS={
 granny:GRANNY_ROOT,
 walk:V(-2.05,.60,0),carry:V(.55,.62,0),sweep:V(1.95,.82,0),
 pinA:cylPoint(1.62,93,CYL.r+.012),
 pinB:V(LAD_X-.02,1.88,LAD_TOP+.035),
 sleep:V(2.46,.5,0)            // not used for placing (the sleeper is re-staged sitting on the floor)
};
export const RECTS={cylinder:[1140,362,1116,474],granny:[760,202,574,834],pinA:[1746,218,190,214],pinB:[1968,500,358,354],walk:[662,1044,542,456],carry:[1344,980,468,520],sweep:[1846,1186,276,230],sleep:[2466,490,174,146]};
// the cut-outs' own feet anchors in their frames (pit-cast's SHEETS): the rig root sits where the root's pixel was
export const ANCHORS={cylinder:[558,470],granny:[243,830],pinA:[98,191],pinB:[262,350],walk:[260,380],carry:[235,443],sweep:[87,226],sleep:[87,143]};
// strike points of the two hammerers (mallet head centre at contact: the pin's top plus the head's radius)
export const STRIKE_A=cylPoint(1.38,66,CYL.r+CYL.pin+.055);
export const STRIKE_B=cylPoint(CYL.x1-.30,14,CYL.r+CYL.pin+.055);
export {LEG,SR};

// ---- the page layout of the crew (the cut-outs' places, pit-cast.mjs) in plate pixels of the BG plate
// The granny is the one place that moved: at the cut-out's place (150 px left of the cylinder) the comb was 2.5 of her
// arm's lengths away, so the fork could never touch a tooth; 95 px nearer, her fork reaches the first teeth with her
// arm bent (?pitgx=-150 puts her back)
export const LAYOUT={floorY:-5.236,px:1/PPU,cx:2010,cy:2238,kc:.95,
 granny:{dx:-55,dy:6,k:.8},pinA:{fx:.08,fy:-.80,k:1.35},pinB:{dx:78,dy:8,k:1.5},
 carry:{x:2700,y:2176,k:1.55},walk:{x:2600,y:2246,k:1.55},sweep:{x:3150,y:2160,k:1.55},sleep:{x:1330,y:2150,k:1.5}};

// the page frame of the pit: floor points from plate pixels, and every figure's frame
export function pitFrames({camera,rect,ppu},{scale=1,cx=LAYOUT.cx,grannyDx=LAYOUT.granny.dx}={}){
 const R=V(...camera.right_three),U=V(...camera.up_three),F=V(...camera.forward_three);
 const floorAt=(x,y,out=V())=>{const u=rect[0]+x/ppu,v=rect[3]-y/ppu,d=(LAYOUT.floorY-v*U.y)/F.y;return out.set(0,0,0).addScaledVector(R,u).addScaledVector(U,v).addScaledVector(F,d);};
 const cw=1116*LAYOUT.px*LAYOUT.kc*scale*ppu,ch=474*LAYOUT.px*LAYOUT.kc*scale*ppu,CY=LAYOUT.cy;
 const L=LAYOUT;
 const place={
  cylinder:{x:cx,y:CY,k:L.kc*scale},
  granny:{x:cx-cw/2+grannyDx*scale,y:CY+L.granny.dy,k:L.granny.k*scale},
  pinA:{x:cx+cw*L.pinA.fx,y:CY+ch*L.pinA.fy,k:L.pinA.k*scale},
  pinB:{x:cx+cw/2+L.pinB.dx*scale,y:CY+L.pinB.dy,k:L.pinB.k*scale},
  carry:{x:L.carry.x,y:L.carry.y,k:L.carry.k*scale},walk:{x:L.walk.x,y:L.walk.y,k:L.walk.k*scale},
  sweep:{x:L.sweep.x,y:L.sweep.y,k:L.sweep.k*scale},sleep:{x:L.sleep.x,y:L.sleep.y,k:L.sleep.k*scale}};
 // a frame: page = origin + k (R v.x + U v.y - F v.z), v = view coords of a glb point relative to the frame's root
 const frame=(origin,k)=>({origin,k,R,U,F,
  toPage(g,out=V()){const v=glbToView(g,TMP);return out.copy(origin).addScaledVector(R,v.x*k).addScaledVector(U,v.y*k).addScaledVector(F,-v.z*k);},
  fromPage(p,out=V()){TMP2.copy(p).sub(origin);return viewToGlb(TMP.set(TMP2.dot(R)/k,TMP2.dot(U)/k,-TMP2.dot(F)/k),out);}});
 const TMP=V(),TMP2=V();
 const frames={};
 for(const [name,pl] of Object.entries(place)){
  const base=floorAt(pl.x,pl.y).addScaledVector(F,-.28);
  frames[name]={...pl,base};
 }
 // the cylinder's picture: its anchor pixel is a point at the depth of the cylinder's axis
 const axisMid=V().addVectors(CYL_AXIS[0],CYL_AXIS[1]).multiplyScalar(.5);
 const cylAnchorV=canvasToView(RECTS.cylinder[0]+ANCHORS.cylinder[0],RECTS.cylinder[1]+ANCHORS.cylinder[1],glbToView(roomToGlb(axisMid)).z);
 const cylFrame=frame(frames.cylinder.base,frames.cylinder.k);
 // a room point of the machine, as seen in the cylinder's picture, on the page
 const roomOnPage=(p,out=V())=>{const v=glbToView(roomToGlb(p,TMP3),TMP4).sub(cylAnchorV);return cylFrame.toPage(viewToGlb(v,TMP3),out);};
 const TMP3=V(),TMP4=V();
 // each figure's rig root on the page: the cut-out's base moved by (root pixel - anchor pixel) of its old picture
 for(const name of ['granny','pinA','pinB','walk','carry','sweep','sleep']){
  const f=frames[name],r=RECTS[name],a=ANCHORS[name];
  let dx=0,dy=0;
  if(name!=='sleep'){const c=roomToCanvas(ROOM_ROOTS[name]);dx=c.x-r[0]-a[0];dy=c.y-r[1]-a[1];}
  const origin=f.base.clone().addScaledVector(R,dx*LAYOUT.px*f.k).addScaledVector(U,-dy*LAYOUT.px*f.k);
  Object.assign(f,{rootPx:[dx,dy]},frame(origin,f.k));
 }
 frames.cylinder=Object.assign(frames.cylinder,cylFrame);
 // a machine point in a figure's local glb frame (its x, y as the page shows it; its depth: the room's own, scaled)
 function machineIn(name,p,out=V()){
  const f=frames[name];roomOnPage(p,TMP5);f.fromPage(TMP5,out);
  if(ROOM_ROOTS[name]){const g=roomToGlb(p,TMP6).sub(roomToGlb(ROOM_ROOTS[name],TMP7));const vz=glbToView(g,TMP6).z*frames.cylinder.k/f.k;
   const v=glbToView(out,TMP7);v.z=vz;viewToGlb(v,out);}
  return out;
 }
 const TMP5=V(),TMP6=V(),TMP7=V();
 return {R,U,F,floorAt,frames,roomOnPage,machineIn,cw,ch};
}
