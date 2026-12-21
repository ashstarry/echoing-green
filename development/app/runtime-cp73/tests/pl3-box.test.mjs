// PL3: the page is the music box. These checks cover what the plate-mode console, the opening film and the egg rely
// on (the visual result is checked in a real browser, see outputs/koyoi-2.0-frontend/pl3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {createPlateEgg} from '../src/plates/plate-egg.mjs';

const root=new URL('../',import.meta.url);
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));

test('Every box part the console glues controls onto is in box-parts.json',async()=>{
 const {parts}=await json('public/plates/box-parts.json');
 for(const k of ['tag_lantern','tag_firework','tag_snow','tag_bowl','tags_rail','tape_strip','horn','mechanism_glass','lid_sky','well'])
  assert(parts[k]?.u?.length===2&&parts[k]?.v?.length===2,`missing ${k}`);
 assert.equal(parts.tape_top_corners_uv?.length>=3||!!parts.tape_strip,true);
});

test('The installed opening film has what the player reads, and missing keys mean no gate and music at hand-over',async()=>{
 const film=await json('public/film/film.json');
 assert(film.fps>0&&film.frames>0);
 assert(Number.isInteger(film.movements?.orthographic_from)&&film.movements.orthographic_from<film.frames);
 assert.equal(film.last_frame_camera?.frame_rect_plate_units?.length,4);
 for(const f of ['poster.jpg','poster-gate.jpg','last.jpg','opening-1600.mp4','opening-1280.mp4','opening-short-1600.mp4'])assert((await stat(new URL('public/film/'+f,root))).size>0,f);
 const src=await readFile(new URL('src/ui2/film.mjs',root),'utf8');
 // the gate only exists when film.json has hold_for_click; music falls back to the hand-over without music_starts
 assert.match(src,/const hold=film\?\.hold_for_click;\s*if\(hold&&/);
 assert.match(src,/if\(!film\?\.events\?\.music_starts\|\|!music\)startMusic\(\)/);
 // owner's review: the film plays as soon as the page opens, no button and no click. It only waits at the hold frame
 // while the page's own loads are not done, and then goes on by itself (also with reduced motion)
 assert.match(src,/function tryGate\(\)\{if\(gated&&!gateOpen&&canGo\(\)\)openGate\(false\);\}/);
 assert.match(src,/if\(hold&&!gateOpen&&n>=hold\[0\]-1&&!gated\)\{if\(canGo\(\)\)gateOpen=true;else enterGate\(\);\}/);
 // the only invitation left is the fallback when a browser refuses even muted autoplay
 assert.equal(src.match(/Click to wind it up/g)?.length,1);
 // owner's review: a returning visitor sees the whole film again, from its first frame (the short cut only on ?filmcut=short)
 assert.match(src,/const useShort=SHORT&&returning&&/);assert.match(src,/poster\.src=BASE\+\(SHORT&&returning\?'poster-gate\.jpg':'poster\.jpg'\)/);
});

test('Old ledge chrome is hidden only in plate mode; the classic renderer keeps it',async()=>{
 const css=await readFile(new URL('src/ui2/plate-console.css',root),'utf8');
 const hide=css.match(/html\.k2-plates :is\(([^)]*)\)\{display:none!important\}/);
 assert(hide,'plate-mode hide rule');
 for(const c of ['.k2-board','.k2-rim','.k2-window','.k2-crank','.k2-veil'])assert(hide[1].includes(c),c);
 // every rule that hides or moves page chrome is scoped to html.k2-plates (or the film's own classes)
 for(const rule of css.split('}').map(r=>r.trim()).filter(r=>r&&!r.startsWith('/*')&&!r.startsWith('@')&&!r.startsWith('to{')&&!/^\d+%\{/.test(r))){
  const sel=rule.replace(/\/\*[\s\S]*?\*\//g,'').split('{')[0].trim();
  if(!sel||/^(\.k2-film|\.pc-|html\.k2-film|50%|to\b)/.test(sel)||sel.includes('k2-film'))continue;
  const top=[];let depth=0,cur='';for(const ch of sel){if(ch==='(')depth++;if(ch===')')depth--;if(ch===','&&!depth){top.push(cur);cur='';}else cur+=ch;}top.push(cur);
  assert(top.every(s=>/^(html\.k2-plates|\.pc-|html\.k2-film)/.test(s.trim())),sel);
 }
 const html=await readFile(new URL('index.html',root),'utf8');
 assert.match(html,/render=classic|render.*classic/);
 assert.match(html,/plate-console\.css/);
});

test('The egg rises five units, settles, and lowers again; the camera follows a fraction of the lift',async()=>{
 let now=0;const frames=[];
 globalThis.performance={now:()=>now};globalThis.requestAnimationFrame=f=>{frames.push(f);return frames.length;};globalThis.cancelAnimationFrame=()=>{};
 const lifts=[];const plates={setLift:v=>lifts.push(v)};const camera={position:{y:10}},controls={target:{y:0}};
 const egg=createPlateEgg({plates,camera,controls});
 const run=ms=>{const end=now+ms;while(frames.length&&now<end){now+=16;frames.shift()();}};
 egg.go(1);run(2000);
 assert.equal(egg.open(),true);assert(Math.abs(lifts.at(-1)-5)<1e-6,'lifted to 5');
 assert(lifts.every((x,i)=>x<=5&&(!i||x>=lifts[i-1])),'one uninterrupted lift, without a bounce');
 assert(camera.position.y<10&&Math.abs(camera.position.y-controls.target.y-10)<1e-9,'camera and target move together');
 egg.go(0);run(2000);
 assert.equal(egg.open(),false);assert(Math.abs(lifts.at(-1))<1e-6);assert(Math.abs(camera.position.y-10)<1e-9);
 delete globalThis.performance;delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;
});

test('PL3b: tags name themselves on hover, the console band gets its own warm light and the workshop light is held down',async()=>{
 const con=await readFile(new URL('src/plates/plate-console.mjs',root),'utf8');
 for(const w of ['Lanterns','Fireworks','Snow','Market'])assert(con.includes(`'${w}'`),w);
 const css=await readFile(new URL('src/ui2/plate-console.css',root),'utf8');
 assert.match(css,/content:attr\(data-pc-cap\)/);assert.match(css,/rotate\(8deg\)/);assert.match(css,/pc-caret-pulse/);
 const sky=await readFile(new URL('src/plates/plate-sky.mjs',root),'utf8');
 const gain=JSON.parse(sky.match(/const BOX_GAIN=(\{[^}]*\})/)[1].replace(/(\w+):/g,'"$1":'));
 assert(gain.night>gain.day&&gain.day>=1,'brightest at night, never below the bake by day');
 // the baked white crew is gone (live paper crew, pit-cast.mjs): the workshop light is held at .7
 assert.match(sky,/PIT_GAIN=.*\?\?\.7\)/);
 const mode=await readFile(new URL('src/plates/plate-mode.mjs',root),'utf8');
 assert.match(mode,/state\.weights\.boxBG/,'the band light reaches the box plate only');
});

test('PL4: page title, description and a real favicon; nothing links to the classic renderer',async()=>{
 const html=await readFile(new URL('index.html',root),'utf8');
 assert.match(html,/<title>Koyoi — this town does whatever you say\.<\/title>/);
 assert.match(html,/<meta name="description" content="Koyoi — this town does whatever you say\./);
 assert.match(html,/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,/);
 assert.doesNotMatch(html,/href="[^"]*render=classic/);
 const snd=await readFile(new URL('src/sound.mjs',root),'utf8');
 assert.match(snd,/filmOwns\(\)\)return;/,'the film owns the music until the hand-over');
});
