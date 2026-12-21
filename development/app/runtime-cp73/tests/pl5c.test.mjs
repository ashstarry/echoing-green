// PL5c (last fixes before the owner's review): the kite's diamond drawn from both sides, the film's words leaving at
// E_settle, the box frame held down under bright skies, live things' rim and day light, the steady market, the tree
// lamps from above, and the day's sun. Pictures and numbers: outputs/koyoi-2.0-frontend/pl5/ (skies-pl5c.json ...).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {twoSided,TWO_SIDED} from '../src/plates/hd-actors.mjs';
import {createWishCues,CUE} from '../src/wish-cues.mjs';
import {PRESETS,LIVE_CAP} from '../src/plates/plate-sky.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');

test('PL5c kite: every triangle of a two-sided entity gets a reversed twin with the opposite normal',()=>{
 assert(TWO_SIDED.includes('kite.plaza_kite'));
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,0,1,0]),3));
 g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1,0,0,1]),3));g.setIndex([0,1,2]);
 const t=twoSided(g),p=t.attributes.position,n=t.attributes.normal;
 assert.equal(p.count,6);assert.equal(t.index,null);
 // the twin is wound the other way: (0,2,1)
 assert.deepEqual([p.getX(3),p.getY(3),p.getX(4),p.getY(4),p.getX(5),p.getY(5)],[0,0,0,1,1,0]);
 assert.equal(n.getZ(3),-1);assert.equal(n.getZ(0),1);
});

test('PL5c film: the wordmark and slogan fade out over 0.6 s from E_settle in every cut',()=>{
 const f=read('src/ui2/film.mjs'),css=read('src/ui2/plate-console.css');
 assert(/if\(settle!=null&&n>=settle\)el\.classList\.add\('is-settling'\)/.test(f));
 assert(/\.k2-film\.is-settling \.k2-film__words\{opacity:0;transition:opacity 600ms/.test(css));
});

test('PL5c frame and live light: daylight held down on the box plate and on live things, night untouched',()=>{
 const sky=read('src/plates/plate-sky.mjs'),mode=read('src/plates/plate-mode.mjs'),sh=read('src/plates/plate-shaders.mjs');
 assert(/capTable\('bgcap','sky:1\.4,key:1\.6,fill:1\.2,sunL:\.15,sunH:\.15'\)/.test(sky)&&/out\.bgCap=BG_CAP/.test(sky));
 assert(/state\.weights\.bgCap\?\.\[g\]/.test(mode)&&/state\.weights\.liveCap/.test(mode));
 assert.equal(LIVE_CAP.sky,1.6);assert.deepEqual(LIVE_CAP.sunH,[1.17,.985,.71]);assert(LIVE_CAP.sunH.every((v,i)=>v<PRESETS.day.sunH[i]));
 // night's groups are below every cap
 for(const [g,c] of Object.entries(LIVE_CAP))assert([].concat(PRESETS.night[g]??0).every(v=>v<=Math.min(...[].concat(c))));
 assert(/vec3 rimW=\(1\.\+\(plRimF\(W\)-1\.\)\*plLiveRim\)\*plLiveSky/.test(sh)&&/get\('liverim'\)\?\?\.35/.test(mode));
 const css=read('src/ui2/plate-console.css');assert(/html\.k2-plates:is\(\[data-sky=day\],\[data-sky=dawn\],\[data-sky=golden\]\)\{--k2-mark:#f3e6c8/.test(css));
});

test('PL5c day: a sun with direction (less, bluer sky; stronger, warmer high sun)',()=>{
 const d=PRESETS.day;assert(d.sky[2]>d.sky[0]&&Math.max(...d.sky)<=LIVE_CAP.sky);assert(d.sunH[0]>d.sunH[1]&&d.sunH[1]>d.sunH[2]&&d.sunH[0]>2*d.sky[0]);
 assert.deepEqual(PRESETS.night,{sky:1,key:1,sunL:0,sunH:0,fill:1,win:1,lamps:1});
});

test('PL5c market: the swell lands, then the fronts keep only part of the lift (steady highlights)',()=>{
 const c=createWishCues(),mk=t=>c({time:5+t,inputSession:{phase:'running',activeAt:5,sceneId:'m'},sceneEvent:{id:'m',kind:'market'}});
 assert(mk(.9).warm>1.5&&mk(.9).reach.tree>.9,'first second unchanged');
 assert(Math.abs(mk(6).reach.west-CUE.marketHold)<1e-9&&CUE.marketHold<1);
});

test('PL5c tree lamps from above and the bisected coarse probe',()=>{
 const sh=read('src/plates/plate-shaders.mjs'),mode=read('src/plates/plate-mode.mjs');
 assert(/if\(i==\$\{prefix\}Tree\)\{I\*=treeShadow;\$\{prefix\}TreePart=I;\}/.test(sh));
 assert(/\+treeUp\*max\(N\.y,0\.\);/.test(sh)&&/q\.get\('treetop'\)\|\|'4,1,1\.6'/.test(mode));
 assert(/plProbeRefine>\.5&&st>plProbeStep\*1\.5/.test(sh));
});
