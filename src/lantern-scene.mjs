import {LANTERN_CLEARANCE} from './lantern-clearance.mjs';
// Each lantern lives on a slim iron hook: `hook` is where its post stands (x, y, paving height), `anchor` is where the
// lamp hangs (x, y, height) and `stand` is the walkway node where a resident stops to lift it off or hang it back. The
// stand is a long arm's length (about .55) from the lamp: the hand reaches up to the stick above the lamp, and the
// arms hanging at the carrier's sides stay clear of the lamp's paper while it waits, is taken or is hung back.
// Both hooks stand at the ends of the market counters, just off the walkways, so passers-by, the bicycle and the fox
// keep clear of them: the bread seller's end (west) and the lamp seller's end (east).
export const LANTERN_STATIONS=[
 {stand:[-3.04,1.84],anchor:[-3.48,2.18,1.30],hook:[-3.46,2.38,0.654],destination:[-3.8,-0.171658493]},
 {stand:[1.28,4.72],anchor:[0.80,4.98,1.276],hook:[0.82,5.18,0.628],destination:[1.28,-2]}
];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export const LANTERN_CARRIERS=['quiet_reader','returning_resident','water_visitor','water_companion','customer_one','customer_two','customer_three','market_browser','child_listener','strolling_parent'].map(x=>'resident.'+x);
// Where a station lamp is while it is lifted off, or hung back on, its hook (`f` = 0..1 through the step). `off` is the
// lamp's offset from its hanging anchor (sim x, y, height): the ring slides along the peg away from the post and off its
// open end, then the lamp drops clear below the peg. `hand` is how far it has then gone over to the carrier's hand.
export function lanternHookPath(c,action,f){
 const e=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const dx=c.anchor[0]-c.hook[0],dy=c.anchor[1]-c.hook[1],l=Math.hypot(dx,dy)||1,at=(slide,drop)=>[dx/l*.045*slide,dy/l*.045*slide,-.05*drop];
 if(action==='take'){if(f<.22)return {off:at(e(f/.22),0),hand:0};if(f<.36)return {off:at(1,e((f-.22)/.14)),hand:0};return {off:at(1,1),hand:e((f-.36)/.64)};}
 if(action==='place'){if(f<.66)return {off:at(1,1),hand:1-e(f/.66)};if(f<.8)return {off:at(1,1-e((f-.66)/.14)),hand:0};return {off:at(1-e((f-.8)/.2),0),hand:0};}
 return {off:[0,0,0],hand:1};
}
// The station lamp is a hand lantern on a short carrying stick. Its ring hangs on a hook at the stick's tip (a very
// short cord); the stick's other end has a small eye. On the stand the eye hangs on the hook's peg, so the stick hangs
// straight down from the peg and the lamp hangs from the stick, at `anchor`. A carrier grips the stick just below the
// eye, slides the eye off the peg (see lanternHookPath) and carries the lamp ahead of and outside the body line.
// eye: radius of the eye ring's centre line (tube .0025, so a .009 hole for the hook's .0065 peg); peg: height of the
// peg's centre above the stick's top end, so the peg rests against the top of the hole without passing through metal.
export const LANTERN_STICK={cord:.028,length:.31,grip:.06,eye:.0115,peg:.0135};
// The lamp is carried in the LEFT hand: every carrier already has a folded umbrella hanging from the right arm.
export const LANTERN_HAND='left';
// Where a carrier looks while taking or returning the lamp: turned so the lamp sits 66 degrees to the carrier's left,
// about half a unit away, which is exactly where it is carried. So taking it off the hook only lifts the stick off
// the peg and lowers the lamp a little; the lamp never swings toward the stall or the post behind it.
export const LANTERN_TAKE_TURN=66*Math.PI/180;
export function lanternLook(c){
 const ux=c.anchor[0]-c.stand[0],uy=c.anchor[1]-c.stand[1],l=Math.hypot(ux,uy)||1,a=LANTERN_TAKE_TURN,cs=Math.cos(a),sn=Math.sin(a);
 // In the sim the carrier's left of forward f is f turned clockwise by 90 degrees, so the lamp is f turned clockwise
 // by the turn: f is the lamp direction turned counter-clockwise.
 return [c.stand[0]+(ux*cs-uy*sn)/l*.6,c.stand[1]+(ux*sn+uy*cs)/l*.6,1.2];
}
// Height of the hook's peg (centre) above the lamp's own origin when the lamp hangs on the stand.
export const LANTERN_PEG_ABOVE=LANTERN_STICK.cord+LANTERN_STICK.length+LANTERN_STICK.peg;
// The carry, in the carrier's own frame (x toward the carrier's right-arm side, y up, z forward, scaled with the
// carrier). The left hand is held forward and out, clear of the torso; the stick goes through the fist square to the
// forearm and points out to the side, a little forward and a little up, so the lamp hangs beside and ahead of the
// carrier, well outside the swinging legs and clear of the arm. (lantern-view keeps the stick exactly square to the
// actual forearm while the hand is closed on it.)
export const LANTERN_CARRY={grip:[-.22,.70,.28],dir:[-.894,.288,.346]};
// Where the carried lamp hangs, flat on the ground plane, relative to its carrier (right, forward; negative right is
// the left side), and the radius other people keep clear of. Used by the crowd so a carried lamp is part of its
// carrier's personal space.
export const LANTERN_CARRIED_LAMP={right:-.45,forward:.37,radius:.17};
const CARRYING=new Set(['open','carry','welcome','wait_for']);
// Sim (x, y) of every lamp being carried right now, with its carrier. `yaw` follows the sim convention
// (forward = (sin yaw, -cos yaw), right = (cos yaw, sin yaw)).
export function carriedLamps(s,step){
 const w=s.neighborhoodWorld;if(!w?.props?.length)return [];const out=[];
 for(const p of w.props){
  if(p.mode!=='lantern'||p.location!=='hand')continue;const j=w.jobs.find(j=>j.prop===p.id&&j.status==='running');
  const action=j&&step?.(j)?.action;if(action&&!CARRYING.has(action))continue;
  const a=s.actors.find(a=>a.id===p.owner);if(!a)continue;out.push({owner:a.id,actor:a,p:carriedLampAt(a,a.p,a.yaw)});
 }
 return out;
}
export function holdsStationLamp(s,id){return !!s.neighborhoodWorld?.props?.some(p=>p.mode==='lantern'&&p.location==='hand'&&p.owner===id);}
// In a crowded lane, tip the pole upright before trying to turn. Both
// views and the street solver shorten the same horizontal projection.
export const lampExtension=(lift=0)=>Math.sin((1-lift)*1.279)/Math.sin(1.279);
export function carriedLampAt(a,p,yaw=a.yaw){const k=a.scale||1,x=lampExtension(a.lampLift),r=(-.22-.23*x)*k,f=(.28+.09*x)*k,c=Math.cos(yaw),n=Math.sin(yaw);return [p[0]+c*r+n*f,p[1]+n*r-c*f];}
// Fixed things a carried lamp must not swing into (x, y, radius): the counter ends of the two market stalls beside the
// hooks, the four posts of the street lamp ropes (STREET_ROPES in street-dressing.mjs) and the two hook posts.
export const LANTERN_KEEP_CLEAR=[
 [-2.9,2.55,.2],[-3.3,2.45,.1],[.6,5.42,.22],
 [-5.8,-2.676291549,.03],[-2.6,-4.165203977,.03],[2.15,2.404341507,.03],[5.05,.309153327,.03],
 ...LANTERN_STATIONS.map(c=>[c.hook[0],c.hook[1],.02])
];
// How far a carried lamp at q is inside the keep-clear things (0 when clear).
export function lampIntrusion(q,margin=LANTERN_CARRIED_LAMP.radius){let worst=0;for(const [x,y,r] of LANTERN_KEEP_CLEAR)worst=Math.max(worst,r+margin-Math.hypot(q[0]-x,q[1]-y));return worst;}
// The fixed scene round a carried lamp (lantern-clearance.mjs), on a .25 grid. The lamp's paper spans about .30 to .78
// above the walkway (it may swing a few centimetres outward, and the points are merged to .06, hence the .22 reach); the stick runs at .62 to .92.
const CLEAR_CELL=.25,clearGrid=new Map();
for(let i=0;i<LANTERN_CLEARANCE.length;i+=4){const x=LANTERN_CLEARANCE[i],y=LANTERN_CLEARANCE[i+1],k=Math.floor(x/CLEAR_CELL)+','+Math.floor(y/CLEAR_CELL);(clearGrid.get(k)||clearGrid.set(k,[]).get(k)).push(LANTERN_CLEARANCE.slice(i,i+4));}
// The four posts of the evening garlands are runtime props (lantern-view, at the ends of STREET_ROPES in
// street-dressing.mjs), so they are not in the generated clearance data; they are added here as thin columns.
const GARLAND_POSTS=[[-5.8,-2.676291549,2.85],[-2.6,-4.165203977,2.75],[2.15,2.404341507,3.2],[5.05,0.309153327,2.9]];
for(const [x,y,h] of GARLAND_POSTS){const k=Math.floor(x/CLEAR_CELL)+','+Math.floor(y/CLEAR_CELL);(clearGrid.get(k)||clearGrid.set(k,[]).get(k)).push([x,y,.64,h]);}
// Summed over every scene point within reach (not the deepest one only), so a lamp that is already touching something can
// always back out: the sum falls as it leaves, where the single deepest point might not.
function sceneDepth(q,reach,lo,hi){let sum=0;const cx=Math.floor(q[0]/CLEAR_CELL),cy=Math.floor(q[1]/CLEAR_CELL);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const [x,y,l,h] of clearGrid.get((cx+i)+','+(cy+j))||[]){if(h<lo||l>hi)continue;sum+=Math.max(0,reach-Math.hypot(q[0]-x,q[1]-y));}return sum;}
// How deep a carrier's lamp and stick at (p, yaw) go into stall corners, posts and the fixed scene (0 = clear).
export function lampPoseIntrusion(a,p,yaw=a.yaw){const L=carriedLampAt(a,p,yaw),k=a.scale||1,c=Math.cos(yaw),n=Math.sin(yaw);let worst=lampIntrusion(L)+sceneDepth(L,.22,.30,.78);
 // the stick, from the gripping hand (.22 to the side, .28 ahead) out to the lamp
 for(const f of [.35,.7]){const u=f*lampExtension(a.lampLift);const r=(-.22+(LANTERN_CARRIED_LAMP.right+.22)*u)*k,w=(.28+(LANTERN_CARRIED_LAMP.forward-.28)*u)*k;worst+=sceneDepth([p[0]+c*r+n*w,p[1]+n*r-c*w],.07,.62,.92);}
 // and the whole stick against the thin garland posts (which the two samples above can step past): from its eye end,
 // which sticks out behind the fist (LANTERN_STICK.grip plus the eye), out to the lamp; .11 leaves room for the fist's
 // sway as the carrier walks
 const H=[p[0]+c*-.22*k+n*.28*k,p[1]+n*-.22*k-c*.28*k],hl=Math.hypot(L[0]-H[0],L[1]-H[1])||1,back=(LANTERN_STICK.grip+2*LANTERN_STICK.eye)*k/hl,G=[H[0]-(L[0]-H[0])*back,H[1]-(L[1]-H[1])*back],vx=L[0]-G[0],vy=L[1]-G[1];
 for(const [x,y] of GARLAND_POSTS){const t=Math.max(0,Math.min(1,((x-G[0])*vx+(y-G[1])*vy)/(vx*vx+vy*vy||1)));worst+=Math.max(0,.11-Math.hypot(x-G[0]-vx*t,y-G[1]-vy*t));}
 return worst;}
// A carried station lamp is part of its carrier's personal space. lampBlocks is true when moving `who` from `from` to
// `to` brings its body closer to somebody's carried lamp, or (if `who` carries one, turning from yaw0 to yaw1) brings
// that lamp closer to somebody within touching distance or into a stall corner or post; lampCrowding is a soft cost that grows as a place gets near a carried lamp, so people pass
// round it early instead of stopping against it.
// Walking residents carry a folded paper umbrella hanging at their side (intent-view): it sticks out about .17 further
// than the body. (Counted for every walking resident: the profiles are not visible from here.)
const umbrellaSide=b=>b.mobile&&b.id?.startsWith('resident.')?.17*(b.scale||1):0;
const lampD=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// How near q comes to a carried lamp *and its stick*, measured as a distance from the lamp: the stick runs from the
// carrier's hand to the lamp and is thinner, so being d from the stick counts as d+(lamp radius-.03) from the lamp.
export function carriedLampDistance(b,q,p=b.p,yaw=b.yaw){const k=b.scale||1,c=Math.cos(yaw),n=Math.sin(yaw),at=(r,f)=>[p[0]+c*r*k+n*f*k,p[1]+n*r*k-c*f*k],L=carriedLampAt(b,p,yaw),G=at(-.22,.28);
 const vx=L[0]-G[0],vy=L[1]-G[1],t=Math.max(0,Math.min(1,((q[0]-G[0])*vx+(q[1]-G[1])*vy)/(vx*vx+vy*vy||1)));return Math.min(lampD(q,L),Math.hypot(q[0]-G[0]-vx*t,q[1]-G[1]-vy*t)+LANTERN_CARRIED_LAMP.radius-.03);}
const lampReach=b=>LANTERN_CARRIED_LAMP.radius+.3*(b.scale||1)+umbrellaSide(b);
// Closer than this the paper would touch the person (lamp radius plus a body's half width, and a little air).
// A lamp on its hook hangs above the folded umbrella a passer-by carries low at their side, so only the body counts.
const hookBerth=b=>LANTERN_CARRIED_LAMP.radius+.2*(b.scale||1)+.03;
const lampContact=b=>LANTERN_CARRIED_LAMP.radius+.2*(b.scale||1)+.03+umbrellaSide(b);
// Whether station i's lamp is on its hook (not in somebody's hand).
export function lampOnHook(s,i){return !s.neighborhoodWorld?.props?.some(q=>q.mode==='lantern'&&q.stockSlot===i&&q.location==='hand');}
// The resident whose running job is to take or hang back station i's lamp: the one person who may step up to it.
export function lampTender(s,i){const w=s.neighborhoodWorld,p=w?.props?.find(q=>q.mode==='lantern'&&q.stockSlot===i);return p&&w.jobs.find(j=>j.prop===p.id&&j.status==='running')?.actor||null;}
// A lamp on its hook that `who` should keep clear of.
const hookedLamp=(s,i,who)=>lampOnHook(s,i)&&lampTender(s,i)!==who.id;
export function heldStationLamps(s){return lampsInHand(s);}
function lampsInHand(s){return (s.neighborhoodWorld?.props||[]).filter(p=>p.mode==='lantern'&&p.location==='hand').map(p=>s.actors.find(a=>a.id===p.owner)).filter(Boolean);}
// `loose`: a carrier that has been held up keeps only the hard limits (the paper never touches anyone, never goes deeper
// into a stall or post) and may pass people closer than the usual berth, so a carrier is never stuck for good.
// How near a carried lamp (and its stick) comes to the fox's body: the fox is a capsule along its spine, as in
// fox-behavior; the cat (small, low) is a point. Distances as in carriedLampDistance.
const FOX_ID='animal.garden_fox';
export function creatureLampGap(id,m,b,p=b.p,yaw=b.yaw){if(id!==FOX_ID)return carriedLampDistance(b,m.p,p,yaw);const c=Math.cos(m.yaw),n=Math.sin(m.yaw),at=q=>{const dx=q[0]-m.p[0],dy=q[1]-m.p[1],u=dx*c+dy*n,v=-dx*n+dy*c;return Math.hypot(u-Math.max(-.70,Math.min(.72,u)),v);};
 const k=b.scale||1,cy=Math.cos(yaw),ny=Math.sin(yaw),pt=(r,f)=>[p[0]+cy*r*k+ny*f*k,p[1]+ny*r*k-cy*f*k],L=carriedLampAt(b,p,yaw),G=pt(-.22,.28);
 let best=at(L);for(const f of [0,.5])best=Math.min(best,at([G[0]+(L[0]-G[0])*f,G[1]+(L[1]-G[1])*f])+LANTERN_CARRIED_LAMP.radius-.03);return best;}
const creatureBerth=id=>id===FOX_ID?.38:LANTERN_CARRIED_LAMP.radius+.23+.03;
export function lampBlocks(s,who,from,to,yaw0=who.yaw,yaw1=yaw0,nav=null,loose=false){
 // Nobody walks into a lamp hanging on its hook (it does not move, so a touching-distance berth is enough).
 if(!holdsStationLamp(s,who.id))for(const [i,c] of LANTERN_STATIONS.entries()){if(Math.abs(c.hook[2]-to[2])>1||!hookedLamp(s,i,who))continue;const d=lampD(to,c.anchor);if(d<hookBerth(who)&&d<lampD(from,c.anchor)-1e-8)return true;}
 for(const b of lampsInHand(s)){
  if(b===who){{const i1=lampPoseIntrusion(b,to,yaw1);if(i1>1e-6&&i1>lampPoseIntrusion(b,from,yaw0)+1e-6)return true;}
   for(const o of s.actors){if(o===b||Math.abs(o.p[2]-to[2])>1)continue;const d=carriedLampDistance(b,o.p,to,yaw1);if(d<(loose?lampContact(o):lampReach(o))&&d<carriedLampDistance(b,o.p,from,yaw0)-1e-8)return true;}
   // nor into the fox or the cat
   for(const [id,m] of Object.entries(s.movers||{})){if(!/^animal\./.test(id)||!m?.p||Math.abs(m.p[2]-to[2])>1)continue;const d=creatureLampGap(id,m,b,to,yaw1);if(d<creatureBerth(id)+(loose?0:.08)&&d<creatureLampGap(id,m,b,from,yaw0)-1e-8)return true;}continue;}
  if(Math.abs(b.p[2]-to[2])>1)continue;const d=carriedLampDistance(b,to);if(d<(loose?lampContact(who):lampReach(who))&&d<carriedLampDistance(b,from)-1e-8)return true;
 }
 return false;
}
export function lampCrowding(s,who,p){let cost=0;for(const b of lampsInHand(s))if(b!==who&&Math.abs(b.p[2]-p[2])<1)cost+=Math.max(0,lampReach(who)+.3-carriedLampDistance(b,p));return cost;}
export function nearCarriedLamp(s,who,p){return lampsInHand(s).some(b=>b!==who&&Math.abs(b.p[2]-p[2])<1&&carriedLampDistance(b,p)<lampReach(who))||!holdsStationLamp(s,who.id)&&LANTERN_STATIONS.some((c,i)=>Math.abs(c.hook[2]-p[2])<1&&lampD(p,c.anchor)<hookBerth(who)&&hookedLamp(s,i,who));}
export const LANTERN_STEP_SECONDS=.85;
export const LANTERN_FADE_SECONDS=1.1;
// A finite, simulation-clock-driven display. The ordinary night stays readable afterwards.
export function lanternDisplay(s,index=0){
 if(s.setPiece?.kind==='sky')return 0;
 const e=s.sceneEvent;if(e?.kind!=='lantern'||e.phase==='release')return 0;
 const opening=smooth(((e.phase==='closing'?e.phaseAt:s.time)-(e.illuminationAt??e.started)-index*LANTERN_STEP_SECONDS)/LANTERN_FADE_SECONDS);
 const closing=e.phase==='closing'?1-smooth((s.time-e.phaseAt)/7.4):1;
 return opening*closing;
}
export function lanternLightFactor(s,position=[0,0,0]){
 const e=s.sceneEvent;if(e?.kind!=='lantern')return 1;
 const zone=Math.max(0,Math.min(11,Math.round((position[0]+8)*.65))),amount=lanternDisplay(s,zone);
 const clock=s.time-(e.illuminationAt??e.started)-zone*LANTERN_STEP_SECONDS;
 const wave=clock>0?Math.exp(-(((clock-1.2)/1.1)**2)):0;
 return 1+amount*(.38+.10*wave);
}
