// The lead's night pass: every show has an answer that reads from afar (light cues), a plate picture is not a wall
// for the shadow theatre's sight lines, and the reply slip is replaced when the theatre gives way to another piece.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createWishCues,cueKind,CUE} from '../src/wish-cues.mjs';
import {liveSightlines} from '../src/live-sightlines.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const wish=(show,extra={},t=0)=>({time:10+t,inputSession:{phase:'running',activeAt:10,staging:{show,reading:'feeling',guard:{},...extra}}});

test('each quiet show gets its own light cue; a greeting keeps its wave; guards and resumed sessions get none',()=>{
 assert.equal(cueKind(wish('reunion')),'hearth');assert.equal(cueKind(wish('music')),'spot');
 assert.equal(cueKind(wish('play')),'chase');assert.equal(cueKind(wish('lantern_night')),'relay');
 assert.equal(cueKind(wish('morning')),'sunrise');
 assert.equal(cueKind(wish('lantern_night',{reading:'greeting'})),'greeting','hello keeps its waves');
 for(const show of ['reunion','music','play','lantern_night','morning'])assert.equal(cueKind(wish(show,{guard:{lightsUnchanged:true}})),null,show+' respects "leave the lights"');
 const resumed=wish('music');resumed.inputSession.source='resume';assert.equal(cueKind(resumed),null);
 assert.equal(cueKind(wish('tea')),null,'close-up shows need no house cue');
});

test('hearth: the house sinks, the homes beat twice in pairs and stay lit; shops and station are left alone',()=>{
 const c=createWishCues(),at=t=>c(wish('reunion',{},t));
 assert(at(0).all>.99&&Math.abs(at(3).all-CUE.hearthHouse)<1e-6&&at(3).allGlobal,'house down to its level, broad light only');
 const beat=at(.9+.21),rest=at(.9+1.2),second=at(.9+1.7+.21);
 assert(beat.reach.win>.95&&rest.reach.win<.05&&second.reach.win>.95,'two pairs with a rest between');
 assert.equal(beat.reach.tea,0);assert.equal(beat.reach.station,0);assert(beat.tree>1.25);
 assert(Math.abs(at(8).reach.win-CUE.hearthHold)<1e-6,'then the windows stay warm');
 const closing={...wish('reunion',{},8)};closing.inputSession={...closing.inputSession,phase:'closing',closingAt:16};closing.time=18;
 assert(c(closing).reach.win<.01&&c(closing).all>.99,'lets go as the wish closes');
});

test('greeting: three waves outward from the tree with the house dipping under each, then a warm hold; by day a nod',()=>{
 const c=createWishCues(),hi=(t,extra={})=>c({...wish('lantern_night',{reading:'greeting'},t),...extra});
 const peaks=[0,1,2].map(i=>hi(CUE.helloAt+i*CUE.helloGap+CUE.helloLen/2));
 for(const p of peaks){assert(p.reach.tree>.99&&p.tree>1.55,'the tree leads each wave');assert(Math.abs(p.all-(1-CUE.helloDip))<.01&&p.allGlobal,'the house dips under it');}
 const between=hi(CUE.helloAt+CUE.helloLen+.02);assert(between.reach.tree<.2&&between.all>.9,'and comes back between waves');
 assert(hi(CUE.helloAt+.3).reach.west<hi(CUE.helloAt+.3).reach.tree,'the far homes later than the tree');
 const held=hi(7);assert(Math.abs(held.reach.win-CUE.helloHold)<1e-6&&held.all<.85&&held.all>.75,'the town stays a little warmer');
 const day=hi(CUE.helloAt+CUE.helloLen/2,{dayWeights:{day:1}});assert(Math.abs(day.all-(1-CUE.helloNod))<.01&&!day.allGlobal,'by day every light nods');
});

test('spot: the tree becomes the stage; relay: districts light one by one outward and stay',()=>{
 const c=createWishCues(),sp=t=>c(wish('music',{},t));
 assert(Math.abs(sp(4).all-CUE.spotHouse)<1e-6&&sp(4).allGlobal&&sp(4).tree>1.29&&sp(4).tree<1.45);
 const c2=createWishCues(),rl=t=>c2(wish('lantern_night',{},t));
 const early=rl(1.3).reach;assert(early.tree>.6&&early.tea<early.tree&&early.west===0,'the tree first, the far homes not yet');
 const late=rl(6).reach;for(const k of ['tree','tea','win','station','west'])assert(Math.abs(late[k]-.8)<1e-6,k+' settles lit');
 assert(Math.abs(rl(6).all-CUE.relayHouse)<1e-6&&rl(6).warm===CUE.relay);
});

test('chase: lamps pop round the town and a soft shadow band crosses it three times, then nothing is left behind',()=>{
 const c=createWishCues(),ch=t=>c(wish('play',{},t));
 const a=ch(.9+CUE.chaseLap*.5);assert.equal(a.sweep,1);assert.equal(a.sweepBand,6);assert.deepEqual(a.sweepTint,CUE.chaseShade);
 assert(a.sweepFront>.7&&a.sweepFront<.9,'the band is past the middle of the town at half a lap');
 assert(CUE.chaseShade.every(v=>v<.5),'a shadow, never a flash');
 const done=ch(.9+CUE.chaseLap*3+.1);assert.equal(done.sweep,0);assert.equal(done.sweepBand,0);
 const order=['tree','tea','station','west','win'].map(k=>{let best=0,at=0;for(let t=.8;t<2.6;t+=.01){const v=ch(t).reach[k];if(v>best){best=v;at=t;}}return at;});
 for(let i=1;i<order.length;i++)assert(order[i]>order[i-1],'one after another');
 const sh=read('src/plates/plate-shaders.mjs'),mode=read('src/plates/plate-mode.mjs');
 assert(/if\(plSweep\.w>0\.\)k\*=1\.-smoothstep/.test(sh)&&/setSweep\(front=0,amount=0,band=0\)/.test(mode));
});

test('a plate picture (camera image plane) never blocks a sight line; a real wall still does',()=>{
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,200);
 camera.position.set(0,20,20);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshBasicMaterial());quad.name='plate quad S';quad.userData.plate='S';
 quad.position.set(0,8,8);quad.lookAt(camera.position);scene.add(quad);
 const p=new THREE.Vector3(0,.5,0);
 assert.equal(liveSightlines(scene,camera).blocker(p),null);
 const wall=new THREE.Mesh(new THREE.BoxGeometry(6,6,.4),new THREE.MeshBasicMaterial());wall.position.set(0,5,5);scene.add(wall);
 assert.equal(liveSightlines(scene,camera).blocker(p)?.o,wall);
});

test('when the theatre gives way, the slip stops promising shadows; the theatre waits 6.5 s for room',async()=>{
 const {THEATRE_PATIENCE}=await import('../src/set-pieces.mjs');assert.equal(THEATRE_PATIENCE,6.5);
 const pieces=read('src/set-pieces.mjs'),director=read('src/director.mjs');
 for(const src of [pieces,director])assert(/q\.replyLine===replyLines\.shadow_play\)q\.replyLine=replyLines\[/.test(src));
});

test('weather reads from afar: longer, denser rain; larger flakes and quick cover capped below static',()=>{
 const life=read('src/life-view.mjs'),events=read('src/scene-events.mjs'),sh=read('src/plates/plate-shaders.mjs');
 assert(/PlaneGeometry\(\.032,\.62\)/.test(life)&&/,360\);rain\.frustumCulled/.test(life)&&/rain\.count=360/.test(life));
 assert(/OctahedronGeometry\(\.1,0\)/.test(life));
 assert(/Math\.min\(\.47,w\.cover\+\(s\.weather==='snow'\?\.06:-\.055\)\*dt\)/.test(events));
 assert(/cov\*\$\{set\.name==='BG'\?'\.06'/.test(sh),'the box itself only gets a breath of frost');
 assert(/float drift=plSnN\(w\.xz\*1\.7\)/.test(sh)&&!/floor\(w\.xz\*14\.\)/.test(sh),'snow lies in soft drifts, never per-cell speckle');
});

test('a daytime hello is answered in daylight; the model reads the words it needs in each show',async()=>{
 const {dayGreeting,localStaging,shows}=await import('../src/sheet-v2.mjs');
 for(const t of ['good afternoon','Good afternoon, little town!','afternoon!','good day'])assert(dayGreeting(t),t);
 for(const t of ['good evening','good morning','a peaceful afternoon by the pond would be nice, but make it night','hello'])assert(!dayGreeting(t),t);
 const s=localStaging('good afternoon',{day_phase:'night'});assert.equal(s.show,'spring');assert.equal(s.sky,'day');
 for(const [id,re] of Object.entries({morning:/Good morning/,fireworks:/New Year/,play:/wind, kites, the fox/,reunion:/love/,rest:/goodnight/,umbrella_bloom:/thunder/,spring:/afternoon/}))assert(re.test(shows[id].description),id);
 assert(!/fox/.test(shows.music.description),'the fox belongs to play, not to the guitarist');
});

test('the "heard you" pulse on the lantern tree is capped, so a lit scene never burns white',()=>{
 const sky=read('src/plates/plate-sky.mjs');
 assert(/TREE_PULSE_CAP=\+\(new URLSearchParams\([^)]*\)\.get\('treecap'\)\?\?1\.25\)/.test(sky));
 assert(/const treePulse=Math\.max\(1,Math\.min\(1\+1\.1\*breath\.pulse,TREE_PULSE_CAP\/Math\.max\(\.001,Math\.max\(\.\.\.out\.tree\)\*treeF\)\)\)/.test(sky));
 assert(/if\(isTree\(it\)\)f\*=1\+\.82\*\(treePulse-1\)/.test(sky),'the paper lanterns in the tree follow the same cap');
});

test('"again!" plays the last performance once more; with nothing before it, it is just a word',async()=>{
 const {encore,localStaging}=await import('../src/sheet-v2.mjs');
 for(const t of ['again','Again!','encore','one more time','more','do it again'])assert(encore(t),t);
 for(const t of ['never again','more snow','again and again I think of her'])assert(!encore(t),t);
 assert.equal(localStaging('again!',{history:['music','fireworks']}).show,'fireworks');
 assert.equal(localStaging('again!',{history:['fireworks','stillness']}).show,'fireworks','a pause in between does not count');
 assert.notEqual(localStaging('again!',{history:[]}).reading,'request');
});

test('a click or a key during the theatre close view never strands the visitor away from the wish line',()=>{
 const v=read('src/set-piece-view.mjs');
 assert(/function cancel\(e\)\{if\(e\?\.type==='keydown'\|\|!cameraMove\|\|cameraMove\.cancelled\)return;/.test(v),'typing is not camera work');
 assert(/cameraMove\.heldTarget=controls\?\.target\.clone\(\);cameraMove\.heldZoom=camera\.zoom;/.test(v));
 assert(/if\(move\.cancelled&&untouched\(move\)\)move\.cancelled=false;\n\s+if\(move\.cancelled\)cameraMove=null;/.test(v),'an unmoved view still glides home when the show ends');
});

test('small-wish close-up: a click that moved nothing still glides home; a real pan keeps the visitor\'s view',async()=>{
 const {createViewDirector}=await import('../src/view-director.mjs');
 const make=()=>{let t=0;const camera=new THREE.OrthographicCamera(-10,10,6,-6,.1,100);camera.position.set(0,20,20);
  const controls=new THREE.EventDispatcher();controls.target=new THREE.Vector3();
  const d=createViewDirector({camera,controls,entities:new Map(),sourceCamera:camera.clone(),sourceTarget:new THREE.Vector3(),now:()=>t,viewport:()=>({width:1440,height:900})});
  const run=ms=>{for(let i=0;i<ms/50;i++){t+=50;d.frame();}};return {d,camera,controls,run};};
 {const {d,camera,controls,run}=make();d.autoFrame(new THREE.Vector3(3,0,1),2,1200);run(1500);assert(camera.zoom>1.9);
  controls.dispatchEvent({type:'start'});run(300);assert(camera.zoom>1.9,'the click stops the easing, the view stays');
  d.autoEnd(1200);run(1500);assert(Math.abs(camera.zoom-1)<1e-6&&controls.target.length()<1e-6,'and the wish ending brings the whole town back');}
 {const {d,camera,controls,run}=make();d.autoFrame(new THREE.Vector3(3,0,1),2,1200);run(1500);
  controls.dispatchEvent({type:'start'});controls.target.x+=1.5;camera.position.x+=1.5;
  d.autoEnd(1200);run(1500);assert(camera.zoom>1.9&&Math.abs(controls.target.x-4.5)<1e-6,'a view the visitor moved is theirs');}
});

test('a theatre met part-way (the page was refreshed during it) starts from the whole town and glides in',()=>{
 const v=read('src/set-piece-view.mjs');
 assert(v.includes("zoom:camera.zoom,since:age}")&&v.includes("zoom:camera.zoom,since:s.time-s.setPiece.start}"),'the move remembers how old the piece was when first seen');
 assert(v.includes("clip((age-Math.max(1,(cameraMove.since??0)+.6))/.8)"),'and eases in from there, never snapping to the close view');
 // a fresh piece (seen at age 0) keeps its approved timing: the push-in still begins one second in
 const start=since=>Math.max(1,(since??0)+.6);assert.equal(start(0),1);assert.equal(start(.05),1);assert(Math.abs(start(7)-7.6)<1e-9);
});

test('a small wish resumed by a refresh does not push in under the opening film',()=>{
 const m=read('src/main.mjs');
 assert(/smallWishId=q\.id;\}\n[^\n]*\n if\(window\.koyoiFilmHold\)return;\n if\(s\.time-/.test(m),'the close-up waits for the hand-over');
});

test('a time of day said in plain words sets the light for everyday scenes, and only for them',async()=>{
 const {spokenSky}=await import('../src/sheet-v2.mjs');const v=read('src/sheet-v2.mjs');
 assert.equal(spokenSky('a peaceful afternoon by the pond'),'golden');assert.equal(spokenSky('lunch at noon'),'day');
 assert.equal(spokenSky('a quiet sunset by the water'),'dusk');assert.equal(spokenSky('the moon'),null);
 for(const t of ['autumn','october','the leaves are turning red','falling leaves'])assert.equal(spokenSky(t),'golden',t);
 for(const t of ['he leaves','night falls','I fall asleep'])assert.equal(spokenSky(t),null,t);
 assert(v.includes("Calm, peace, autumn, falling leaves, sleep, goodnight"),'autumn is offered to the model as a resting scene');
 assert(v.includes("s.air==='leaves'?'Leaves drift down. The town rests.'"),'and the slip says so');
 for(const t of ['not this afternoon','no sunshine please',"it isn't sunny",'after sunset','if it were noon'])assert.equal(spokenSky(t),null,t);
 const list=/const DAYLIT=\[([^\]]+)\]/.exec(v)[1];
 for(const dark of ['fireworks','sky_lanterns','lantern_night','shadow_play','far_sea','bon_dance','morning'])assert(!list.includes("'"+dark+"'"),dark+' keeps its own light');
 for(const day of ['market','rest','tea','reunion','spring'])assert(list.includes("'"+day+"'"),day);
 assert(v.includes("if(active&&said&&DAYLIT.includes(show)&&!guard.lightsUnchanged){"),'"keep the lights" still wins');
 assert(v.includes("if(show==='market'&&skyBase(s.sky)==='day')s.line='The market opens in the daylight.';"),'a market at noon is not called a night market');
});
