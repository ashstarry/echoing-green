// UI6b: the way down into the music box (static checks of the shipped files; pictures, strips, FPS and memory in
// outputs/koyoi-2.0-qa/cp64/ui6b/).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {anchorsFrom} from '../src/ui2/box-room.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const manifest=JSON.parse(read('public/ui2/box/manifest.json'));

test('The room\'s layers and manifest are copied into the app, both sets, every file the manifest names',()=>{
 for(const set of ['1x','2x']){const have=new Set(readdirSync(new URL(`public/ui2/box/${set}/`,root)));
  for(const l of manifest.layers)for(const f of l.files)assert(have.has(f+'.webp'),`${set}/${f}.webp`);}
 assert(existsSync(new URL('scripts/sync-box-layers.mjs',root)),'one command re-copies them');
 assert.deepEqual(manifest.canvas_2x,[2880,1500]);
});

test('Nothing of the room is in the first load: the page names no box file; ledge.mjs imports the way down only on use',()=>{
 const html=read('index.html'),ledge=read('src/ui2/ledge.mjs'),css=read('src/ui2/ledge.css'),style=read('src/style.css');
 const code=t=>t.replace(/\/\*[\s\S]*?\*\//g,'');
 for(const s of [html,css,style])assert.doesNotMatch(code(s),/ui2\/box\/|box-way|box-room|box\.css/);
 assert.doesNotMatch(ledge,/^import[^\n]*box-/m,'no static import');
 assert.match(ledge,/import\('\.\/box-way\.mjs'\)/,'a dynamic import on first use');
 assert.match(ledge,/requestIdleCallback\|\|setTimeout\)\(prefetch\),8000\)/,'or 8 s after the town is up, when idle');
 assert.match(read('src/ui2/box-way.mjs'),/new URL\('\.\/box\.css',import\.meta\.url\)/,'its stylesheet comes with it');
});

test('Layer geometry comes from the manifest; anchor y values are only trusted when they make sense on screen',()=>{
 const room=read('src/ui2/box-room.mjs');
 assert.match(room,/fetch\(BASE\+'manifest\.json'/);
 for(const id of ['10-cylinder','20-granny','40-sprite-walk'])assert.doesNotMatch(room,new RegExp(String(manifest.layers.find(l=>l.id===id).rect_2x.join(','))),'no rectangle is written into the code');
 const A=anchorsFrom(manifest),cyl=manifest.layers.find(l=>l.id==='10-cylinder').rect_2x;
 // box-v1 delivers world depth in the y of its anchors (the tape would run upward, the floor would be in the gallery)
 assert.equal(A.sane,false);
 assert(A.combY0>cyl[1]+cyl[3]*.6&&A.combY1<=cyl[1]+cyl[3]+60,'the comb band is derived from the cylinder');
 assert.equal(A.combX.length,manifest.anchors_2x.comb_tooth_tips.length);
 assert.equal(A.hingeL,manifest.anchors_2x.door_hinge_left[0][0]);assert.equal(A.hingeR,manifest.anchors_2x.door_hinge_right[0][0]);
 // a sane manifest (screen y) is used as delivered
 const fixed=structuredClone(manifest);fixed.anchors_2x.tape_contact=[1498,420];fixed.anchors_2x.slot_mouth=[1413,160];fixed.anchors_2x.floor_path=fixed.anchors_2x.floor_path.map(([x])=>[x,1420]);fixed.anchors_2x.comb_tooth_tips=fixed.anchors_2x.comb_tooth_tips.map(([x])=>[x,712]);
 const B=anchorsFrom(fixed);assert.equal(B.sane,true);assert.equal(B.combY0,712);
});

test('Going down and back: one composed move between two ends, never a page scroll; the triggers the spec names',()=>{
 const way=read('src/ui2/box-way.mjs'),ledge=read('src/ui2/ledge.mjs'),html=read('index.html');
 assert.match(way,/const MOVE_MS=900;/);
 assert.match(way,/translate3d\(0,\$\{y\.toFixed\(2\)\}px,0\)/,'transform only');
 assert.doesNotMatch(way+ledge,/scrollTo|scrollBy|scrollTop\s*=/);
 assert.match(ledge,/addEventListener\('wheel'/);assert.match(ledge,/'ArrowDown'\|\|e\.key==='PageDown'/);assert.match(ledge,/'ArrowUp'\|\|e\.key==='PageUp'/);assert.match(ledge,/e\.key==='Escape'&&downTarget/);
 assert.match(ledge,/addEventListener\('touchend'/);assert.match(ledge,/w\.addEventListener\('click',\(\)=>travel\(1\)\)/,'a peek window');
 assert.equal((html.match(/aria-label="Look inside the box"/g)||[]).length,3,'the crank and both windows');
 assert.doesNotMatch(ledge,/hintArmed|wobble\(/,'no unsolicited mechanical hints');
});

test('PL5: motion() is always on (reduced motion only holds the opening film); the cut paths stay as dead code',()=>{
 assert.match(read('src/ui2/ledge.mjs'),/const motion=\(\)=>1;/);
 const way=read('src/ui2/box-way.mjs'),room=read('src/ui2/box-room.mjs');
 assert.match(way,/if\(!motion\(\)\)\{\s*\/\/ reduced motion: a cut/);
 assert.match(room,/if\(!motion\(\)\)ms=0;/);
 assert.match(room,/the fire never stops \(not under reduced motion either\)/);assert.match(room,/if\(still\)return;/);
});
