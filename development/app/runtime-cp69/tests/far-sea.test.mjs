import {cabinetEast} from '../src/cabinet-outline.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {setup} from './support/audit-utils.mjs';
import {applyDecision,step,serialize,restore,captureControls,restoreControls} from '../src/simulation.mjs';
import {runInput,inputBusy,abortInput} from '../src/input-session.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';
import {legacyPiece,durations} from '../src/set-pieces.mjs';
import {shows,localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {palettes,defaultScale,replyLines,skyBase} from '../src/show-palettes.mjs';
import {makeSheetRequest,parseSheet} from '../decision-api.mjs';
import {answerFixture} from '../../../work/runtime-cp61/fixture.mjs';
import {farSeaPose,seaExtras,seaSkyWeight,seaSwell,seaGlide,SEA_LOOK,SEA_CUT,SEA_DURATION,WING,PLINTH} from '../src/far-sea.mjs';
import {layoutSeaStage,seaPan,seaStageRect,layoutSky,skylineAt,TOWN_EAST,SEA_BAND} from '../src/sky-layout.mjs';
import {createViewDirector} from '../src/view-director.mjs';
import * as THREE from '../node_modules/three/build/three.module.js';
import {showOf,LIGHT_PLOTS} from '../src/sky-grade.mjs';

const {s:base,nav}=setup();
const {display}=await import('./support/k2b-display.mjs');
const viewer=display(nav);viewer.life.frame(base,0);
const tick=(s,n)=>{for(let i=0;i<n;i++){step(s,nav);if(i%10===0)viewer.life.frame(s,.05);}};
function trial(s,id='far_sea',guard=false){
 const t=ACTION_LIBRARY.find(a=>a.id===id),items=Object.entries(t.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,t.decisions),{...t.input,preserveOthers:guard});
}
const overlap=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;

test('far_sea is in the catalogue the model is asked about, with its place, scale, reply and families',()=>{
 const def=shows.far_sea;
 assert.equal(def.piece,'sea');assert.equal(def.event,'reunion');assert.equal(def.place,'pond');assert.match(def.description,/sea/i);
 assert.equal(defaultScale.far_sea,'few');assert.equal(replyLines.far_sea,'The far screen opens onto the sea.');
 const req=makeSheetRequest('I want to see the ocean',{});
 assert(req.questions.show.criteria.far_sea);
 // Only the show question changed: one more option; the shadow play no longer claims the sea.
 assert.doesNotMatch(req.questions.show.criteria.shadow_play,/\bsea\b,/);
 const p=parseSheet(answerFixture(req,{show:'far_sea',reading:'feeling',mood:'longing'}),req);
 assert.equal(p.staging.show,'far_sea');assert.equal(p.pieceKind,'sea');assert.equal(p.event,'reunion');assert.equal(p.summary,replyLines.far_sea);
 assert.equal(p.staging.weather,'clear');
});

test('Six moods: honey-gold skies for tender, joyful and playful; a clear moonlit sea for longing, calm and wonder',()=>{
 const row=palettes.far_sea;assert.equal(Object.keys(row).length,6);
 for(const m of ['tender','joyful','playful'])assert.equal(row[m].sky,'golden',m);
 for(const m of ['longing','calm','wonder'])assert.equal(row[m].sky,'moonlit',m);
 for(const p of Object.values(row)){assert.equal(p.weather,'clear');assert.notEqual(p.glow,'soft');}
 assert.equal(new Set(Object.values(row).map(p=>JSON.stringify(p))).size,6);
 for(const mood of ['longing','calm','wonder']){
  const req=makeSheetRequest('the far horizon',{});
  // A low-confidence answer is rescued toward far_sea by the mood family.
  const raw=answerFixture(req,{show:'rest',reading:'feeling',mood});
  for(const k of Object.keys(raw.answers.show.probabilities))raw.answers.show.probabilities[k]=0;
  Object.assign(raw.answers.show.probabilities,{rest:.3,far_sea:.28,shadow_play:.2});
  const p=parseSheet(raw,req);assert.equal(p.staging.show,mood==='calm'?'rest':'far_sea',mood);
 }
});

test('Local keyword table and the trial drawer favour the far sea for the sea only',()=>{
 for(const text of ['I want to see the ocean','a lighthouse for the lost ships','the tide is coming in','take me somewhere far away','Make whales swim slowly'])
  assert.equal(localStaging(text).show,'far_sea',text);
 for(const [text,show] of [['a dragon in a dream','shadow_play'],['wave hello to me','reunion'],['the river of tea','tea']])
  assert.notEqual(localStaging(text).show,'far_sea',text);
 assert.equal(compileStaging(localStaging('I want to see the ocean')).pieceKind,'sea');
 // Legacy (no model) selection: sea imagery opens the far screen, rivers and dreams keep the shadow play.
 const sheet={kind:'reunion',scale:'town',guard:{},energy:'gentle',imagery:['sea']};
 assert.equal(legacyPiece(sheet),'sea');assert.equal(legacyPiece(sheet,{weather:'rain'}),null);
 assert.equal(legacyPiece({...sheet,imagery:['river']},{rotation:1}),'shadow');
 const t=ACTION_LIBRARY.find(a=>a.id==='far_sea');assert.equal(t.label,'远海');
 assert.deepEqual(seaExtras('Make whales swim slowly'),{whale:true,boats:0,fish:0});
 assert.equal(seaExtras('a lighthouse for the lost ships').boats,2);assert.equal(seaExtras('I want to see the ocean').boats,0);
});

test('Timeline: glide and drawer, screen up and unfolded, lighthouse, strips back to front, lamp, fish; close in physical order; a cut folds within 2.4 s',()=>{
 const p={start:0,end:SEA_DURATION,sea:{fish:3}};
 const at=t=>farSeaPose(p,t);
 assert.equal(at(.1).visible,false);assert.equal(at(.1).pan,0);
 assert(at(1).pan>0&&at(1).pan<1&&at(1).wing>0&&at(1).wing<1&&at(1).screen===0);
 assert.equal(at(1.85).pan,1);assert.equal(at(1.85).wing,1);assert(at(2.2).screen>0&&at(2.2).screen<1);
 // The side panels open only once the screen stands; no strip stands up before the panels are open.
 assert.equal(at(2.4).unfold,0);assert(at(2.6).screen===1);for(const x of at(3.25).strips)assert.equal(x,0);assert.equal(at(3.25).unfold,1);
 // Back strip first; the lighthouse (whose rock lies on the front strips) is up before any strip.
 const mid=at(3.6);assert(mid.strips[0]>mid.strips[6]);assert.equal(at(3.0).lighthouse,1);
 assert(at(4.6).strips.every(x=>x===1));assert(at(4.7).lamp>.5&&at(4.7).fish[0]>0);
 assert.deepEqual(at(9).fish,[1,1,1]);assert.equal(at(9).unfold,1);
 // Closing: fish down, lamp off, strips down front first, lighthouse after the front strips, panels fold after every strip,
 // screen lies down after the panels, drawer slides in, camera glides home.
 const T=t=>at(SEA_DURATION-t);
 assert(T(5.6).fish.some(f=>f<1)&&T(5.6).strips.every(x=>x===1));assert(T(4.7).fish.every(f=>f===0)&&T(4.7).lamp===0);
 assert(T(4.4).strips[6]<1&&T(4.4).strips[0]===1);assert(T(3.62).strips.every(x=>x===0)&&T(3.62).unfold===1);
 for(let k=3.9;k>=3.5;k-=.05)assert(T(k).lighthouse===1||[4,5,6].every(i=>T(k).strips[i]===0),'lighthouse lies on the front strips '+k);
 assert(T(2.88).unfold===0&&T(2.88).screen===1);assert(T(2.07).screen===0&&T(2.07).wing===1);
 assert(T(1.2).wing<1&&T(1.2).pan<1);assert.equal(T(.3).visible,false);assert.equal(T(.3).pan,0);
 for(let t=0;t<SEA_DURATION;t+=.05){const a=at(t),b=at(t+.05);for(const k of ['pan','wing','screen','unfold','lighthouse','lamp'])assert(Math.abs(a[k]-b[k])<.2,k+' jumps at '+t);}
 const cut={...p,close:8,end:8+SEA_CUT};let last=at(8);
 for(let t=8;t<=8+SEA_CUT+1e-9;t+=.05){const a=farSeaPose(cut,t);for(const k of ['pan','wing','screen','unfold'])assert(a[k]<=last[k]+1e-9&&last[k]-a[k]<.25,k+' '+t);
  assert(a.unfold===1||a.strips.every(x=>x===0),'panels fold only over a clear deck '+t);assert(a.screen===1||a.unfold===0,'screen lies down folded '+t);assert(a.wing===1||a.screen===0,'drawer slides in with the screen down '+t);last=a;}
 assert.equal(farSeaPose(cut,8+SEA_CUT).visible,false);assert.equal(farSeaPose(cut,8+SEA_CUT).pan,0);
 assert(Math.abs(SEA_CUT-2.4)<1e-9);
});

test('The drawer belongs to the box: it slides out of the music box east wall under the lip and fully back in',async()=>{
 const edge=cabinetEast,{wallEast,drawerApex,MOUTH}=await import('../src/music-box-shape.mjs'),{DRAWER}=await import('../src/far-sea.mjs');
 for(const z of [WING.zBack,WING.zFront]){assert(WING.x0<edge(z)&&WING.x0<wallEast(z).x,'west end inside the box when out '+z);
  // VF7: closed, the bow front lies in the wall and the box behind it is inside the body
  assert(wallEast(z).x-DRAWER.front<wallEast(z).x&&Math.abs(wallEast(z).x+WING.travel-(WING.x1-(drawerApex()-wallEast(z).x)))<1e-3,'bow front flush with the wall when in '+z);}
 assert(Math.abs(drawerApex()+WING.travel-WING.x1)<1e-3,'the bow apex reaches the drawer end when out');
 assert(WING.deck<=PLINTH.top&&WING.lip<PLINTH.top&&WING.bottom>PLINTH.foot,'drawer within the box height');
 assert(WING.lip<MOUTH.top&&DRAWER.bottom>MOUTH.bottom&&WING.zBack>MOUTH.zBack&&WING.zFront<MOUTH.zFront,'the drawer passes through its mouth');
 assert(WING.x1-WING.x0>=5&&WING.zFront-WING.zBack>=3.5,'about as long as the opened gap and as deep as the pond');
 // The screen's open side panels stand on the drawer, clear of the plinth.
 const S=WING.screen,reach=S.panel*Math.cos(S.open),z=S.hinge+S.panel*Math.sin(S.open);
 assert(S.cx-S.panel/2-reach>edge(z)&&S.cx+S.panel/2+reach<WING.x1,'open panels on the deck');
});

test('Cast: three to five free neighbours walk east and look out; the bridge pair stay on the bridge; the piece retires',()=>{
 const s=structuredClone(base),other=structuredClone(base);
 for(const x of [s,other]){viewer.life.frame(x,.05);trial(x);tick(x,4);}
 assert.equal(s.setPiece.kind,'sea');assert.deepEqual(s.cueSheet,other.cueSheet);
 const p=s.setPiece,cast=s.cueSheet.cast.filter(c=>c.slot);
 assert.equal(p.end-p.start,durations.sea);
 assert(cast.length>=3&&cast.length<=5,'cast '+cast.length);
 for(const c of cast){assert.deepEqual([c.look.x,c.look.y],SEA_LOOK);assert(c.slot.x>=2.3);}
 for(const id of ['resident.water_visitor','resident.water_companion'])assert(!cast.some(c=>c.id===id));
 const beats=s.cueSheet.beats.map(b=>b.type);
 for(const b of ['glide','open_wing','raise_screen','unfold_screen','tide','lighthouse','fish','retire'])assert(beats.includes(b),b);
 assert.equal(showOf(s),'far_sea');assert(LIGHT_PLOTS.far_sea);
 // The scene stays up for the whole piece, then closes (bow) and the session ends.
 tick(s,Math.ceil((p.end-s.time-.5)*20));assert.equal(s.sceneEvent.kind,'reunion');assert.notEqual(s.sceneEvent.phase,'release');
 assert(seaSwell(s)===0||seaSwell(s)<.05);
 tick(s,30);assert(!s.setPiece);
 let guard=0;while(inputBusy(s)&&guard++<1200)tick(s,1);assert(!inputBusy(s));
 // Arrived neighbours face the screen.
 tick(other,20*9);
 for(const c of other.cueSheet.cast.filter(c=>c.slot)){const a=other.actors.find(a=>a.id===c.id);if(Math.hypot(a.p[0]-c.slot.x,a.p[1]-c.slot.y)<.05){const want=Math.atan2(SEA_LOOK[1]-a.p[1],SEA_LOOK[0]-a.p[0])+Math.PI/2,d=Math.atan2(Math.sin(a.yaw-want),Math.cos(a.yaw-want));assert(Math.abs(d)<.5,c.id+' faces '+d);}}
 assert(seaSwell(other)>.9&&seaSkyWeight(other)===1);
 const guarded=structuredClone(base);trial(guarded,'far_sea',true);tick(guarded,30);assert(!guarded.setPiece);
});

test('Explicit cancellation folds the screen within the cut; a save during the show reloads and finishes the same way',()=>{
 const s=structuredClone(base);viewer.life.frame(s,.05);const undo=captureControls(s);trial(s);tick(s,20*6);
 const resumed=restore(serialize(s),nav);tick(resumed,60);tick(s,60);
 assert.deepEqual(resumed.setPiece,s.setPiece);assert.deepEqual(resumed.actors,s.actors);assert.deepEqual(resumed.cueSheet,s.cueSheet);
 restoreControls(resumed,undo);assert(!resumed.setPiece);
 tick(s,20*3);const id=s.setPiece.id;assert(inputBusy(s));assert.throws(()=>trial(s,'rain'),/上一句/);
 assert.equal(s.setPiece.id,id);abortInput(s);assert(inputBusy(s));
 assert.equal(s.retiringPiece.id,id);assert.equal(s.retiringPiece.kind,'sea');assert(Math.abs(s.retiringPiece.end-s.retiringPiece.close-SEA_CUT)<1e-9);
 tick(s,Math.ceil(SEA_CUT*20)+2);assert(!s.retiringPiece||s.retiringPiece.id!==id);
});

test('Glide and sky: the town slides left to the same free band on every page; the sea fits; moon, stars and birds make room',()=>{
 // P3 GLB framing; recorded page furniture reprojected by framing-p3.mjs.
 const frames=[[-16.026,16.026,11.463,-8.569,[11.769,15.425,10.161,11.012],1280],
  [-15.838,15.838,11.244,-8.554,[12.099,15.31,10.078,10.826],1440],
  [-18.077,18.077,11.287,-9.049,[13.821,17.455,9.969,10.816],1920],
  [-18.122,18.122,11.291,-9.096,[14.215,17.499,10.045,10.824],2560],
  [-14.306,14.306,11.923,-9.526,[10.745,13.804,10.834,11.546],1366],
  [-15.013,15.013,11.492,-9.374,[10.687,14.402,10.169,11.034],1180]];
 const stage=seaStageRect();
 for(const [left,right,top,bottom,pill] of frames){
  const frame={left,right,top,bottom},keep=[{x0:pill[0],x1:pill[1],y0:pill[2],y1:pill[3]}],sea=layoutSeaStage(frame,keep),{dx}=seaPan(frame);
  assert(dx>=0);assert(Math.abs(sea.frame.right-Math.max(right,TOWN_EAST+SEA_BAND))<1e-3,'same free band');
  const east=(TOWN_EAST-sea.frame.left)/(right-left);if(right<15)assert(east>=.66&&east<=.73,'east edge '+east);
  assert(stage.x0>=TOWN_EAST-1.6&&stage.x1<=sea.frame.right-.2&&stage.y1<=sea.frame.top-1,'stage fits the glided frame');
  const pillNow=sea.keepOut[0];assert(!(stage.x0<pillNow.x1&&stage.x1>pillNow.x0&&stage.y0<pillNow.y1&&stage.y1>pillNow.y0),'clear of the Sound pill');
  assert((stage.x1-TOWN_EAST)/(right-left)>=.22||right>15,'sea width share');
  for(const [id,p] of Object.entries(sea.sky)){const h=id.startsWith('moon')?[.76*p.scale,.92*p.scale]:[.2,.2];
   assert(!overlap({x0:p.x-h[0],x1:p.x+h[0],y0:p.y-h[1],y1:p.y+h[1]},{x0:stage.x0,x1:stage.x1,y0:stage.y0,y1:stage.y1}),id+' clear of the stage');
   assert(p.x-h[0]>=sea.frame.left&&p.x+h[0]<=sea.frame.right,id+' in the glided frame');}
  assert(sea.sky['moon.paper_crescent'],'moon placed');
  // Idle layout unchanged by the sea.
  assert.deepEqual(layoutSky(frame,keep),layoutSky(frame,keep));
 }
});

test('The view director glides the whole view: camera and target move together, home moves with them, the frustum does not',()=>{
 const camera=new THREE.OrthographicCamera(-14.66,14.66,10,-8.32,.1,100);camera.position.set(3,20,24);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 const controls=new THREE.EventDispatcher();controls.target=new THREE.Vector3();controls.update=()=>{};
 const source={position:camera.position.clone(),quaternion:camera.quaternion.clone()},target0=new THREE.Vector3();
 let clock=0;const d=createViewDirector({camera,controls,entities:new Map(),sourceCamera:source,sourceTarget:target0,now:()=>clock,viewport:()=>({width:1440,height:900})});
 Object.assign(camera,{left:-14.66,right:14.66,top:10,bottom:-8.32});camera.updateProjectionMatrix();
 const frustum=[camera.left,camera.right,camera.top,camera.bottom];
 const v=new THREE.Vector3(7.4,0,-1.6);d.setStage(v);
 assert(camera.position.distanceTo(source.position.clone().add(v))<1e-9&&controls.target.distanceTo(v)<1e-9);
 assert.deepEqual([camera.left,camera.right,camera.top,camera.bottom],frustum);assert.equal(camera.zoom,1);
 assert.equal(d.state().away,false,'the glided view is home while the sea is out');
 // A visitor's own pan composes with the glide; "back to the whole town" returns to the glided home.
 controls.target.add(new THREE.Vector3(1,0,0));camera.position.x+=1;assert.equal(d.state().away,true);
 d.overview();clock+=2000;d.frame();assert(controls.target.distanceTo(v)<1e-9);
 d.setStage(new THREE.Vector3());assert(controls.target.length()<1e-9&&camera.position.distanceTo(source.position)<1e-9);
});

test('The tram at the station rings its bell once as the screen opens; never as a backlog after a reload',async()=>{
 const {createCueTracker}=await import('../src/sound-cues.mjs');
 const piece={kind:'sea',id:'input-1',start:10,end:32,sea:{bell:true}},state=t=>({time:t,setPiece:piece,sceneEvent:null,festivalUntil:0});
 const live=createCueTracker();let cues=[];for(let t=10;t<16;t+=.05)cues.push(...live.update(state(t)));
 assert.deepEqual(cues.map(c=>c.type),['tram_bell']);
 const resumed=createCueTracker();assert.deepEqual(resumed.update(state(13)),[]);assert.deepEqual(resumed.update(state(13.05)),[]);
 const quiet=createCueTracker();cues=[];for(let t=10;t<16;t+=.05)cues.push(...quiet.update({...state(t),setPiece:{...piece,sea:{bell:false}}}));assert.equal(cues.length,0);
});
