// VF6 polish: the far sea's watchers on the bank and the bridge deck, the sky moon hiding behind the screen, a show
// that starts without waiting for the tram, tea in the rain as one warm corner, and the switchable larger-heads trial.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {setup} from './support/audit-utils.mjs';
import {applyDecision,step} from '../src/simulation.mjs';
import {runInput,beginInput,activateInput} from '../src/input-session.mjs';
import {queueIntent} from '../src/life-plans.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';
import {farSeaPose,seaMoonSink,deckPath,walkerPath,alongPath,deckProgress,deckHeight,DECK_SPOTS,SEA_DURATION,SEA_CUT,SEA_LOOK,SCREEN_TOP,SCREEN_DISCS,WING} from '../src/far-sea.mjs';
import {seaStageRect,CAMERA_BASIS} from '../src/sky-layout.mjs';
import {showFollowOns} from '../src/action-availability.mjs';
import {lightPlot,TEA_RAIN,LIGHT_PLOTS} from '../src/sky-grade.mjs';
import {houseFactor} from '../src/house-lights.mjs';
import {BIG_HEADS,HEAD_SCALE,LOW_HEADROOM,headScaleFor,applyHeadScale} from '../src/head-scale.mjs';

const read=n=>JSON.parse(readFileSync(new URL('../public/assets/'+n+'.json',import.meta.url)));
const support=read('local-support'),trips=read('event-trips');
const tick=(s,nav,n)=>{for(let i=0;i<n;i++)step(s,nav);};
function trial(s,id='far_sea'){
 const t=ACTION_LIBRARY.find(a=>a.id===id),items=Object.entries(t.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,t.decisions),{...t.input});
}

test('Deck watchers: two neighbours walk up the bridge pair\'s own lane and stand on real deck support',()=>{
 const lane=deckPath(trips['resident.water_companion']);
 assert(lane&&lane.length>10);
 // The lane starts at the plaza portal and ends on the deck; every deck spot is on the bridge's support triangles,
 // with all four sole corners (a shoe's width either side, a stride ahead and behind) on the deck too.
 for(const spot of DECK_SPOTS){
  const at=alongPath({pts:lane},spot.at),nx=-Math.sin(at.heading),ny=Math.cos(at.heading),x=at.p[0]+nx*spot.north,y=at.p[1]+ny*spot.north;
  const centre=deckHeight(support.bridge.triangles,x,y);assert(centre!=null,'deck under spot '+spot.at);
  for(const [fx,fy] of [[.1,.12],[-.1,.12],[.1,-.12],[-.1,-.12]]){
   const h=deckHeight(support.bridge.triangles,x+fx*Math.cos(at.heading)-fy*Math.sin(at.heading),y+fx*Math.sin(at.heading)+fy*Math.cos(at.heading));
   assert(h!=null&&Math.abs(h-centre)<.08,'sole corner supported at '+spot.at);
  }
 }
 const {s,nav}=setup();trial(s);tick(s,nav,20*7);
 const p=s.setPiece;assert.equal(p.kind,'sea');
 const deck=p.sea.deck;assert(deck.length>=1&&deck.length<=2,'deck walkers '+deck.length);
 for(const w of deck){
  assert(s.cueSheet.cast.some(c=>c.id===w.id&&c.slot),'a deck walker is one of the watchers');
  assert(w.reached!=null,'walks on only after reaching its plaza slot');
  const path=walkerPath(lane,w.from);assert(Math.abs(path.pts.at(-1).d+path.offset-lane.at(-1).d)<1e-6);
  // Out after arrival, on the deck while the fish leap, back on the slot before the piece closes; a cut brings it
  // back within the cut.
  assert.equal(deckProgress(p,w,p.start+w.reached),0);
  assert(Math.abs(deckProgress(p,w,p.start+8)-w.length)<1e-9||deckProgress(p,w,p.start+8)>w.length*.6,'on the deck at 8 s');
  assert.equal(deckProgress(p,w,p.end-.8),0);
  const cut={...p,close:p.start+9,end:p.start+9+SEA_CUT};assert.equal(deckProgress(cut,w,cut.end),0);
  for(let t=p.start;t<p.end;t+=.05)assert(Math.abs(deckProgress(p,w,t+.05)-deckProgress(p,w,t))<=.06,'walks, never jumps');
 }
 // The bank line stands by the water (the plaza's east edge by the bridge landing), facing the sea.
 for(const c of s.cueSheet.cast.filter(c=>c.slot)){assert(c.slot.x>=2.3);assert.deepEqual([c.look.x,c.look.y],SEA_LOOK);}
});

test('One moon: the sky moon sinks behind the screen top as it rises and comes back as it folds',()=>{
 const p={kind:'sea',start:0,end:SEA_DURATION,sea:{fish:3}},at=t=>seaMoonSink({time:t,setPiece:p});
 assert.equal(at(1),0);assert(at(2.3)>0&&at(2.3)<1);assert.equal(at(4),1);assert.equal(at(12),1);
 assert(at(SEA_DURATION-2.6)<1);assert.equal(at(SEA_DURATION-.2),0);
 for(let t=0;t<SEA_DURATION;t+=.05)assert(Math.abs(at(t+.05)-at(t))<.2,'smooth '+t);
 // The hiding place (below the screen's top edge, above its paper moon) lies inside the screen's own rectangle.
 const R=CAMERA_BASIS.right,U=CAMERA_BASIS.up,cx=v=>v[0]*R[0]+v[1]*R[1]+v[2]*R[2],cy=v=>v[0]*U[0]+v[1]*U[1]+v[2]*U[2];
 const rect=seaStageRect(),top=cy([SCREEN_TOP.x,SCREEN_TOP.y,SCREEN_TOP.z]),disc=SCREEN_DISCS.moon;
 assert(cx(disc)>rect.x0&&cx(disc)<rect.x1);assert(top<=rect.y1&&top-.92-.35>rect.y0);
 assert(SCREEN_DISCS.moon[1]<WING.deck+.22+WING.screen.height);
});

test('A show does not wait for the tram: a ride whose tram is out waits on the platform; nothing else holds the show',()=>{
 const {s}=setup();const plan={staging:{show:'far_sea'}};
 const ride={kind:'resident',target:'resident.station_traveler',action:'ride_once'},sky={kind:'macro',target:'day_phase',action:'night'};
 s.train.mode='cruise';s.passengers['resident.station_traveler'].phase='waiting';
 let r=showFollowOns(s,[sky,ride],plan);assert.deepEqual(r.items,[sky,ride]);assert.deepEqual(r.deferred,[ride]);
 s.passengers['resident.station_traveler'].phase='riding';
 r=showFollowOns(s,[sky,ride],plan);assert.deepEqual(r.items,[sky]);assert.deepEqual(r.dropped,[ride]);
 // Without a staged show the old rule stands (the caller refuses unavailable items).
 r=showFollowOns(s,[sky,ride],null);assert.deepEqual(r.items,[sky,ride]);assert.deepEqual(r.deferred,[]);
});

test('Tea in the rain: the town away from the counter sinks and cools a step further; the counter burns brighter',()=>{
 const base={time:10,inputSession:{phase:'running',activeAt:2,staging:{show:'tea',guard:{}}},dayWeights:{dusk:1}};
 const dry=lightPlot({...base,weather:'clear',eventWeather:{rain:0}}),wet=lightPlot({...base,weather:'rain',eventWeather:{rain:1}});
 assert.equal(dry.global,LIGHT_PLOTS.tea.global);assert.equal(wet.global,TEA_RAIN.global);
 assert(wet.global<dry.global&&wet.windows<dry.windows&&wet.lamps<dry.lamps);
 assert(wet.near.lamps>dry.near.lamps&&wet.near.windows>=dry.near.windows);
 assert(houseFactor({...base,weather:'rain',eventWeather:{rain:1}})<houseFactor({...base,weather:'clear',eventWeather:{rain:0}}));
 // Neighbours step in under the restaurant's overhang beside the pair while it rains.
 // The model's own answer to "I had a really rough day at work." (tea, at dusk, in rain), played as the page plays it.
 const {s,nav}=setup(),plan=read('../../tests/fixtures/vf6-tea-rain-plan'),opt={plan,source:'words',quietResponse:true,sourceText:'I had a really rough day at work.'};
 beginInput(s,[],{source:'words',listening:true});const r=queueIntent(s,plan.items,opt,nav.activities.objectCatalog);activateInput(s,plan.items,r.receipt.id,opt);
 let guard=0;while(!s.sceneEvent?.shelter&&guard++<400)tick(s,nav,1);
 const e=s.sceneEvent;assert(e?.shelter,'shelter assigned');assert(e.shelter.length>=2&&e.shelter.length<=3,'two or three neighbours');
 const pair=s.craftWorld.jobs.map(j=>j.actor);
 for(const id of e.shelter){assert(!pair.includes(id));const n=nav.nodes[e.slots[id]];assert(n[1]>=2.25&&n[1]<=2.8&&n[0]>=-3.8&&n[0]<=-.4,'on the counter strip '+id);}
 tick(s,nav,20*10);for(const id of e.shelter){const a=s.actors.find(a=>a.id===id);if(Math.hypot(a.p[0]-nav.nodes[e.slots[id]][0],a.p[1]-nav.nodes[e.slots[id]][1])<.05)assert((s.residents[id].umbrellaOpen||0)<.08,'no umbrella under the overhang '+id);}
});

test('Larger-heads trial is one switch, off: heads keep their size unless the trial is asked for',()=>{
 assert.equal(BIG_HEADS,false);
 assert.equal(headScaleFor('resident.postman'),1);
 assert.equal(headScaleFor('resident.postman',true),HEAD_SCALE.adult);assert.equal(headScaleFor('resident.kite_child',true),HEAD_SCALE.child);
 assert.equal(headScaleFor('resident.upper_diner_0',true),1);assert.equal(headScaleFor('resident.porch_resident',true),LOW_HEADROOM['resident.porch_resident']);
 assert(HEAD_SCALE.adult>=1.25&&HEAD_SCALE.adult<=1.35&&HEAD_SCALE.child>HEAD_SCALE.adult);
 const mk=()=>({scale:{x:1,y:1,z:1,multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;}},updateMatrixWorld(){},matrixAutoUpdate:true});
 const head=mk(),torso=mk();head.parent=torso;
 const entities=new Map([['resident.postman',{}]]),parts=new Map([['resident.postman/anim_head',head],['resident.postman/anim_torso',torso]]);
 assert.deepEqual(applyHeadScale({entities,parts,on:false}),[]);assert.equal(head.scale.y,1);
 applyHeadScale({entities,parts,on:true});assert.equal(head.scale.y,HEAD_SCALE.adult);
 assert(Math.abs(head.scale.x*torso.scale.x-HEAD_SCALE.adult)<1e-9,'head stays round inside the widened torso');
});

test('The fox trots to a sea-facing spot of its garden and rests there while the far sea is out',()=>{
 const {s,nav}=setup();trial(s);tick(s,nav,20*9);
 const f=s.foxBehavior,m=s.movers['animal.garden_fox'];
 assert.equal(f.phase,'rest');assert.equal(f.seaFor,s.setPiece.id);
 if(f.goalMode==='sea'){const want=Math.atan2(SEA_LOOK[1]-m.p[1],SEA_LOOK[0]-m.p[0])+Math.PI,d=Math.atan2(Math.sin(m.yaw-want),Math.cos(m.yaw-want));assert(Math.abs(d)<1.2,'faces the sea '+d);}
 const p=farSeaPose(s.setPiece,s.time);assert(p.screen===1);
});
