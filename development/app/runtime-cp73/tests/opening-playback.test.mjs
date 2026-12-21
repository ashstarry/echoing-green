import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {filmPlayback} from '../src/ui2/film-playback.mjs';

function rig({enabled=true,policy='allowed'}={}){
 const attempts=[];
 let gate=false;
 const video={
  volume:1,currentTime:2.4,defaultMuted:true,muted:true,paused:true,
  async play(){
   attempts.push(this.muted);
   if(policy==='blocked'&&!this.muted)throw new DOMException('Click required','NotAllowedError');
   this.paused=false;
  }
 };
 const film=filmPlayback(video,{enabled,canPlay:()=>!gate});
 film.prepare(true);
 return {film,video,attempts,hold:()=>{gate=true;video.paused=true;},allow:()=>{gate=false;policy='allowed'}};
}

test('A browser allowing sound starts with the actual soundtrack on the first play',async()=>{
 const {film,attempts}=rig();await film.play();
 assert.deepEqual(attempts,[false]);assert.equal(film.state().audible,true);
});
test('A denied audible start keeps the picture rolling. The first gesture joins in place',async()=>{
 const {film,attempts,video,allow}=rig({policy:'blocked'});await film.play();
 assert.deepEqual(attempts,[false,true]);assert.equal(film.state().blocked,true);
 assert(!film.state().audible);allow();await film.unlock();
 assert.deepEqual(attempts,[false,true,false]);
 assert(film.state().audible);assert.equal(video.currentTime,2.4);
});
test('A sound gesture during the loading hold does not skip the held frames',async()=>{
 const {film,video,hold,allow,attempts}=rig({policy:'blocked'});await film.play();
 hold();await film.unlock();assert(video.paused);assert.equal(attempts.length,2);
 allow();await film.play();assert(film.state().audible);assert.equal(video.currentTime,2.4);
});
test('A saved mute is explicit. The opening speaker can restore it before the town loads',async()=>{
 const {film,attempts}=rig({enabled:false});await film.play();await film.unlock();
 assert.deepEqual(attempts,[true]);assert.equal(film.state().audible,false);
 await film.choose(true);assert(film.state().audible);
 await film.choose(false);await film.unlock();assert(!film.state().audible);
});
test('An obsolete autoplay rejection cannot silence a later trusted activation',async()=>{
 const {film,video}=rig();
 let reject;
 video.play=()=>new Promise((ok,fail)=>reject=fail);
 const initial=film.play();
 await film.choose(false);
 video.play=async()=>{video.paused=false;};
 await film.choose(true);
 reject(new DOMException('Stale','NotAllowedError'));await initial;
 assert(film.state().audible);assert.equal(film.state().blocked,false);
});
test('The published film cuts include an audio track alongside the approved video stream',async()=>{
 const data=async name=>readFile(new URL('../public/film/'+name,import.meta.url));
 const meta=JSON.parse(await data('film.json'));
 assert.equal(meta.audio_track,'effects-v1');
 for(const file of ['opening-1280.mp4','opening-1600.mp4','opening-short-1600.mp4']){
  const bytes=await data(file);
  const header=bytes.subarray(0,bytes.indexOf('mdat'));
  for(const key of ['avc1','vide','soun','mp4a'])assert(header.includes(key),file+' '+key);
 }
});
test('The tour ends at the tape. Rolling text cannot animate tags or draw a teaching line',async()=>{
 const source=async f=>readFile(new URL('../'+f,import.meta.url),'utf8');
 const [html,css,ledge]=await Promise.all(['index.html','src/ui2/plate-console.css','src/ui2/ledge.mjs'].map(source));
 assert.doesNotMatch(html+css+ledge,/pc-teach|Tab to edit this line|is-on-tape|presentNote\(/);
 assert.match(ledge,/e.key!=='Tab'/);
 assert.match(ledge,/leadToTape\(tags,caret,form,audio\)/);
 assert.match(css,/is-plucked/);
});
