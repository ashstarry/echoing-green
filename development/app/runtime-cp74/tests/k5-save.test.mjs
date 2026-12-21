import {loadSavedTown,townSaveKey} from '../src/saved-town.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {setup} from './support/audit-utils.mjs';
import {restore,serialize} from '../src/simulation.mjs';

test('stage movers retain their true speed and reject values beyond their own gait',()=>{
 const {s,nav}=setup(62417,0);
 for(const [id,limit] of [['bicycle.street_bicycle',2.1],['animal.garden_fox',2.5]]){
  s.movers[id].speed=limit;
  assert.equal(restore(serialize(s),nav).movers[id].speed,limit);
  s.movers[id].speed=limit+.01;
  assert.throws(()=>restore(serialize(s),nav),/移动轨迹/);
  s.movers[id].speed=0;
 }
});

test('opening a saved town in a new tab preserves its response and suppresses the introductory wish',()=>{
 const {s,nav}=setup(62417,15),raw=serialize(s),session=new Map();
 const resumed=loadSavedTown(nav,{localStorage:{getItem:key=>key===townSaveKey?raw:null},sessionStorage:{setItem:(k,v)=>session.set(k,v)}});
 assert.deepEqual(JSON.parse(serialize(resumed)),JSON.parse(raw));
 assert.equal(session.get('koyoi.opening.seen.v1'),'1');
});
