// lead: the opening's three self-typed lines are the product's promise ("Say anything." / "The whole town is
// listening." / "Every word gets its own answer."); each finishes typing on the exact frame of a beat of the film
// (the latch, the town seating itself, the last lamp), they never overlap, and each typed letter has its own key cue.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spellsOf,spellAt} from '../src/ui2/film-words.mjs';
import {buildCues} from '../src/ui2/film-sound.mjs';

const film=JSON.parse(fs.readFileSync(new URL('../public/film/film.json',import.meta.url)));

test('each line finishes typing exactly on its beat, stays to be read, and they never overlap',()=>{
 const plan=spellsOf(film),ev=film.events,mv=film.movements;
 assert.equal(plan.spells.length,3);
 const beats=[mv.D_bloom,ev.town_risen,ev.lamps_on[1]];
 plan.spells.forEach((s,i)=>{
  assert.ok(s.from<s.to&&s.to<s.out,'typed, held, then leaves');
  assert.equal(s.to,beats[i],`"${s.text}" lands on its beat`);
  assert.equal(spellAt(plan,s.to).chars,s.text.length,'the last letter appears on the beat frame');
  assert.ok(spellAt(plan,s.to-1).chars<s.text.length,'and not a frame earlier');
  assert.equal(spellAt(plan,s.from).chars,1,'the first letter appears on the first frame');
  assert.ok(s.out-s.to>=10,'held long enough to be read');
  assert.ok((s.to-s.from)/(s.text.length-1)>=1,'never faster than one letter a frame');
  if(i)assert.ok(s.from>=plan.spells[i-1].out,'the previous line has left');
 });
 assert.equal(plan.spells[2].from,ev.lamps_on[0],'the last line starts with the first lamp');
 assert.ok(plan.creed[0]>plan.spells[2].out,'the slogan follows the last line');
 assert.ok(plan.creed[1]<=film.movements.orthographic_from,'and leaves before the page takes over');
 assert.ok(plan.creed[1]-plan.creed[0]>=50,'the slogan stays long enough to be read');
});

test('spellAt: letters appear one by one, the full line holds, the slogan has its own window',()=>{
 const plan=spellsOf(film),s=plan.spells[1];
 assert.equal(spellAt(plan,plan.spells[0].from-1).i,-1);
 let last=0;for(let n=s.from;n<=s.to;n++){const a=spellAt(plan,n);assert.equal(a.i,1);assert.ok(a.chars>=last&&a.chars-last<=2);last=a.chars;}
 assert.equal(last,s.text.length);
 assert.equal(spellAt(plan,s.to+2).chars,s.text.length);
 assert.equal(spellAt(plan,plan.creed[0]+3).creed,true);
 assert.equal(spellAt(plan,plan.creed[1]+3).creed,false);
 assert.equal(spellAt(plan,0).creed,false);
});

test('the score types along: a key cue on the frame each letter appears, and the beat itself under the last letter',()=>{
 const plan=spellsOf(film),cues=buildCues(film),keys=cues.filter(c=>c.kind==='key');
 const letters=plan.spells.reduce((n,s)=>n+s.text.replace(/ /g,'').length-1,0);
 assert.equal(keys.length,letters,`${keys.length} key cues for ${letters} letters (the last of each line is the beat)`);
 for(const s of plan.spells){
  const n=s.text.length;
  for(let i=0;i<n-1;i++){if(s.text[i]===' ')continue;const f=Math.round(s.from+i*(s.to-s.from)/(n-1));
   assert.ok(keys.some(k=>k.f===f),`"${s.text}" letter ${i} sounds at frame ${f}`);
   let shown=null;for(let m=s.from;m<=s.to;m++)if(spellAt(plan,m).chars>=i+1){shown=m;break;}
   assert.ok(Math.abs(shown-f)<=1,`and is shown within a frame of it (${shown})`);}
 }
 const at=(kind,f)=>cues.some(c=>c.kind===kind&&c.f===f);
 assert.ok(at('latch',plan.spells[0].to),'the latch clicks under the last letter of the first line');
 assert.ok(at('seat',plan.spells[1].to),'the town seats itself under the last letter of the second');
 assert.ok(at('comb',plan.spells[2].to),'the last lamp sounds under the last letter of the third');
});
