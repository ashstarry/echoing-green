import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {craneAt} from '../src/ui2/dream-flight.mjs';
import {filmPlayback} from '../src/ui2/film-playback.mjs';
const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');

test('The flight begins by the sleeping child, crosses the room and finds the clasp before the reveal',()=>{
 const near=(k,x,y)=>{const pos=craneAt(k);assert(Math.abs(pos[0]-x)<.012&&Math.abs(pos[1]-y)<.012);};
 near(0,.339,.480);near(81,.352,.399);near(75+72,.423,.591);near(141+72,.556,.562);
 for(let f=1;f<=222;f++){
  const [x,y]=craneAt(f),[u,v]=craneAt(f-1);
  assert(x>0&&x<1&&y>0&&y<1);
  assert(Math.hypot(x-u,y-v)<.045);
 }
 assert.equal(craneAt(223),null);
});
test('No click or autoplay permission is required for the film, subtitles or town',async()=>{
 for(const allow of [true,false]){
  const attempts=[];
  const v={volume:1,paused:true,muted:true,currentTime:0,async play(){
   attempts.push(this.muted);
   if(!allow&&!this.muted)throw new DOMException('Interaction required','NotAllowedError');
   this.paused=false;
  }};
  const t=filmPlayback(v);t.prepare(true);await t.play();
  assert(!v.paused);assert.equal(v.muted,!allow);
  assert.deepEqual(attempts,allow?[false]:[false,true]);
 }
 const player=await read('src/ui2/film.mjs');
 assert.doesNotMatch(player,/awaitingKey|windingKey|\.k2-wind|Turn the key|requestTurn/);
 assert.match(player,/addEventListener\('playing',watch,\{once:true\}\)/);
 assert.match(player,/playAlong\(/);
 assert.match(player,/addEventListener\('ended',finishVideo/);
 assert.match(player,/effects=1&wing=1/);
});
test('The first shot offers a passive sound cue and has no corner sound control',async()=>{
 const player=await read('src/ui2/film.mjs');
 assert.match(player,/const wait=enabled&&\(transport\.state\(\).blocked\|\|musicBlocked\)/);
 assert.match(player,/anywhere for sound/);
 assert.doesNotMatch(player,/k2-film__sound|soundButton|k2-film__volume/);
 const css=await read('src/ui2/plate-console.css');
 assert.match(css,/\.k2-film__invite\{[^}]*pointer-events:none/);
 assert.doesNotMatch(css,/\.k2-film__sound/);
 assert.doesNotMatch(await read('index.html'),/winding-key|pc-teach/);
});

test('The crane has time to unfold before the rush and the original box, words and music retain their spacing',async()=>{
 const film=JSON.parse(await read('public/film/film.json'));
 const {events:e,movements:m,prelude_frames:p}=film;
 assert.deepEqual(e.crane_unfold,[8,31,56]);
 assert(e.crane_liftoff>=film.fps*2.5);
 assert(m.B_rush>=e.crane_liftoff+film.fps);
 assert.equal(m.B_rush-p,45);
 assert.equal(e.music_starts-m.B_rush,232-45);
 assert.equal(e.crane_clasp,m.D_bloom-5);
 assert.equal(m.last+1,film.frames);
 assert.equal(film.frames-film.short_cut_from_frame,257);
 assert.deepEqual(film.hold_for_click,[126+p,146+p]);
 assert.equal(e.music_starts,e.lamps_on[0]);
});
test('A saved mute waits for a real tap. Choosing to hear the film halfway does not rewind it',async()=>{
 const v={volume:1,currentTime:0,muted:true,paused:true,async play(){this.paused=false;}};
 const t=filmPlayback(v,{enabled:false});t.prepare(true);await t.play();
 assert(!v.paused&&v.muted);v.currentTime=2.24;
 await t.choose(true);assert(t.state().audible);assert.equal(v.currentTime,2.24);
});
