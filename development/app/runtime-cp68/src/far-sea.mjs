// VF5b "far sea": the music box opens a wing. The camera glides east (the town slides left, same angle and zoom),
// a walnut drawer slides out of the plinth's east side at ground level, a three-panel folding screen rises from it
// and unfolds into a paper sky, cut-paper wave strips stand up one behind another across the drawer, a paper
// lighthouse stands on its rock and paper fish leap on rods from below. The neighbours walk to the east edge of the
// plaza and watch. Pure timing and shared geometry, used by the simulation (cue sheet, house lights, sky weight)
// and the view. Simulation coordinates are (east, north, up); WING is in world (three.js, y up) coordinates.
const clip=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clip(x);return t*t*(3-2*t);};
const span=(x,a,b)=>ease((x-a)/(b-a));
export const SEA_DURATION=24;
// Interrupted by a new sentence: the same closing order, folded into about 2.4 s.
export const SEA_CUT=2.4;
// The plinth (art-direction.mjs: the measured planted outline, top -0.70, foot -1.39) and the drawer that slides out of
// its east side. Lengths in world units. x0/x1: the drawer's west and east ends when fully out; its west end stays
// inside the plinth. z: north edge (back, where the screen is hinged) and south edge (front, toward the viewer).
// VF7: the plinth is now the walnut music box (music-box-shape.mjs): top -0.70, base moulding underside BOX.baseLow.
export const PLINTH={cx:.02,cz:-1.37,top:-.70,foot:BOX.baseLow};
import {BOX,MOUTH,drawerApex} from './music-box-shape.mjs';
export const WING_SHIFT=.60;
export const WING={x0:13.0+WING_SHIFT,x1:22.0+WING_SHIFT,zBack:-4.65,zFront:.85,deck:-1.13,lip:-1.055,bottom:-1.35,travel:+(13.0+WING_SHIFT+9-drawerApex()).toFixed(4),
 screen:{hinge:-4.55,cx:17.9+WING_SHIFT,panel:3.1,height:5.2,open:45*Math.PI/180},strips:7};
export const SEA_STRIPS=WING.strips;
// VF7: the drawer's box below its deck reaches down to the mouth's sill; its outer end is the bow front, which lies in
// the wall when closed (travel = how far the bow's apex moves from the wall to the drawer's outer end x1).
export const DRAWER={bottom:MOUTH.bottom+.045,front:MOUTH.front};
// Where the residents look (the middle of the drawer, sim coordinates) and where they gather (the open paving at the
// plaza's east edge, north of the pond and by the bridge's west landing).
export const SEA_LOOK=[(WING.x0+WING.x1)/2,-(WING.zBack+WING.zFront)/2];
// VF6: the town comes to the water. The plaza's east edge here IS the pond's west bank (the navigation graph has no
// supported node on the pond's north or east bank: north of the water stands the bridge, east of it the rail bank);
// the watchers line the bank by the bridge's west landing and two of them walk up onto the bridge deck itself.
export const SEA_LOOKOUT=[4.3,-.5];
// The bridge pair's own entry lane (event-trips.json, the friend's walk from the deck to the plaza portal), reversed:
// portal first. It is authored with real support; the deck spots lie on it, a short step toward the north rail.
export const DECK_SPOTS=[{at:2.55,north:.24},{at:3.3,north:.3}];
export const DECK_SPEED=.95;
export function deckPath(trip){
 if(!trip?.entry?.length)return null;
 const pts=trip.entry.slice().reverse().map(p=>[p[0],p[1],p[2]]),out=[pts[0]];
 for(const p of pts.slice(1))if(Math.hypot(p[0]-out.at(-1)[0],p[1]-out.at(-1)[1])>.04)out.push(p);
 let d=0;return out.map((p,i)=>{if(i)d+=Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1]);return {p,d};});
}
// A walker's own path: from its plaza slot straight onto the lane at the lane point nearest to it, then along the lane.
export function walkerPath(lane,from){
 let k=0;for(let i=0;i<lane.length;i++)if(Math.hypot(lane[i].p[0]-from[0],lane[i].p[1]-from[1])<Math.hypot(lane[k].p[0]-from[0],lane[k].p[1]-from[1]))k=i;
 const pts=[[from[0],from[1],lane[k].p[2]],lane[k].p,...lane.slice(k+1).map(x=>x.p)];let d=0;
 return {offset:lane[k].d-Math.hypot(lane[k].p[0]-from[0],lane[k].p[1]-from[1]),pts:pts.map((p,i)=>{if(i)d+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);return {p,d};})};
}
export function alongPath(path,d){
 const pts=path.pts;d=Math.max(0,Math.min(pts.at(-1).d,d));let i=1;while(i<pts.length-1&&pts[i].d<d)i++;
 const a=pts[i-1],b=pts[i]||a,u=b.d>a.d?(d-a.d)/(b.d-a.d):0;
 return {p:a.p.map((v,k)=>v+(b.p[k]-v)*u),heading:Math.atan2(b.p[1]-a.p[1],b.p[0]-a.p[0])};
}
// How far (along its own path) a deck watcher has walked at time t: out after its plaza arrival, back in time to be at
// its plaza slot again before the piece ends (or, if cut short, as soon as possible). 0 = on its plaza slot.
export function deckProgress(p,w,t){
 if(w.reached==null)return 0;
 const len=w.length,walk=len/DECK_SPEED,end=p.close!=null?p.close:p.end-.8;
 const out=Math.max(0,Math.min(len,(t-p.start-w.reached-.25)*DECK_SPEED));
 const back=p.close!=null?Math.max(0,len-(t-p.close)*len/Math.min(walk,SEA_CUT*.8)):Math.max(0,Math.min(len,(end-t)*DECK_SPEED));
 return Math.min(out,back);
}
// Height of the bridge deck surface (local-support.json bridge triangles) under a point, or null off the deck.
export function deckHeight(tris,x,y){
 let best=null;
 for(const t of tris){const [a,b,c]=t,d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-12)continue;
  const l1=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,l2=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const z=l1*a[2]+l2*b[2]+l3*c[2];if(best==null||z>best)best=z;}
 return best;
}
// Opening beats (seconds after acceptance) and closing beats (seconds before the end; [a,b]: folded below a, open above b).
export const SEA_OPEN={pan:[.2,1.8],wing:[.4,1.8],screen:[1.7,2.55],lighthouse:[2.0,2.9],unfold:[2.45,3.25],strips:[3.25,3.75],stripStep:.14,lamp:[4.2,4.8],fish:[4.4,5.0],fishStep:.7};
// Physical order: rods down before the strips lie down, the front strips under the lighthouse before it lies on them,
// every strip down before the side panels fold over the screen, the screen down before the drawer slides in.
const CLOSE_FULL={fish:[5.3,5.9],fishStep:.3,lamp:[4.9,5.4],strips:[3.65,4.1],stripStep:.13,lighthouse:[3.5,3.95],unfold:[2.9,3.6],screen:[2.1,2.85],wing:[.34,2.05],pan:[.32,1.8]};
const CLOSE_CUT={fish:[2.05,2.4],fishStep:.03,lamp:[2.0,2.3],strips:[1.45,1.85],stripStep:.045,lighthouse:[1.25,1.5],unfold:[.95,1.3],screen:[.6,.95],wing:[0,.6],pan:[0,1.1]};
// One pose for a moment of the piece: every value 0..1, opening by age and closing by the time left, whichever is less.
export function farSeaPose(p,t){
 const a=t-p.start,tail=p.end-t,C=p.close!=null?CLOSE_CUT:CLOSE_FULL,O=SEA_OPEN;
 const both=(k)=>Math.min(span(a,...O[k]),span(tail,...C[k]));
 const pan=both('pan'),wing=both('wing'),screen=both('screen'),unfold=both('unfold'),lighthouse=both('lighthouse'),lamp=both('lamp');
 // Back strip first on the way up (it stands against the screen), front strip first on the way down.
 const strips=Array.from({length:SEA_STRIPS},(_,i)=>Math.min(span(a,O.strips[0]+i*O.stripStep,O.strips[1]+i*O.stripStep),
  span(tail,C.strips[0]+i*C.stripStep,C.strips[1]+i*C.stripStep)));
 const count=p.sea?.whale?1:p.sea?.fish??3;
 const fish=Array.from({length:count},(_,i)=>Math.min(span(a,O.fish[0]+i*O.fishStep,O.fish[1]+i*O.fishStep),
  span(tail,C.fish[0]+(count-1-i)*C.fishStep,C.fish[1]+(count-1-i)*C.fishStep)));
 return {age:a,pan,wing,screen,unfold,strips,lighthouse,lamp,fish,visible:wing>1e-4};
}
// The live and retiring far-sea pieces, if any.
export function seaPieces(s){
 const plays=[s.setPiece,s.retiringPiece].filter(p=>p?.kind==='sea');
 const a=s.inputSession?.accent;
 if(!plays.length&&a?.support&&a.kind==='sea'&&s.time>=a.start&&s.time<a.end)plays.push(a);
 return plays;
}
// How far the camera has glided east for the sea (0 home .. 1 the stage view); the paper sky moves with it.
export function seaGlide(s){let w=0;for(const p of seaPieces(s))w=Math.max(w,farSeaPose(p,s.time).pan);return w;}
export const seaSkyWeight=seaGlide;
// VF6: while the screen stands, the sky's own moon (or sun) sinks behind the screen's top edge (it "becomes" the paper
// moon painted there) and rises again as the screen folds. 0 = in its sky place, 1 = hidden behind the screen.
export function seaMoonSink(s){let w=0;for(const p of seaPieces(s)){const o=farSeaPose(p,s.time);w=Math.max(w,ease((o.screen*.6+o.unfold*.4-.1)/.85));}return w;}
// The screen's paper moon / low sun and its top edge, in world coordinates (three.js, y up) when the drawer is out.
export const SCREEN_TOP={x:WING.screen.cx,y:WING.deck+.22+WING.screen.height,z:WING.screen.hinge};
export const SCREEN_DISCS={moon:[WING.screen.cx+.78,WING.deck+.22+4.1,WING.screen.hinge+.03],sun:[WING.screen.cx-.25,WING.deck+.22+2.35,WING.screen.hinge+.03]};
// The town's water answers the swell: 0..1 while the sea is up.
export function seaSwell(s){let w=0;for(const p of seaPieces(s))if(!p.sea?.variant||p.sea.variant==='gull')w=Math.max(w,farSeaPose(p,s.time).strips[3]);return w;}
// Sentence words that bring a boat or a whale into the sea.
export function seaExtras(text=''){
 const t=String(text).toLowerCase();
 const whale=/\bwhales?\b|鲸/.test(t);
 const boats=/\b(boats?|ships?|sail(?:s|boats?|ing)?|ferr(?:y|ies)|harbou?rs?|fishing)\b/.test(t)?(/\b(boats|ships|sails|ferries|sailboats)\b/.test(t)?2:1):0;
 return {whale,boats,fish:whale?0:3};
}
