import test from 'node:test';
import assert from 'node:assert/strict';
import {model} from '../scripts/offline-model.mjs';
import {applyHeadScale} from '../src/head-scale.mjs';
import {applyResidentWardrobe} from '../src/resident-wardrobe.mjs';
import {rows,stationContacts} from './support/passenger-contact.mjs';
test('decoded station soles, seated contacts and torso clearances through both return walks',()=>{
 assert.equal(rows.filter(r=>r.phase==='home').length,2);
 for(const row of rows){
  const where=row.id+' '+row.phase+' '+row.i;
  if(row.phase==='home'){
   assert(row.seatGaps.length>0,where);
   assert(row.seatGaps.every(v=>Math.abs(v)<=.03),where);
  }
  assert(row.min.every(x=>Number.isFinite(x)&&x>=-.03),where);
  assert(row.max.some(x=>Number.isFinite(x)&&x<=.03),where);
  assert.deepEqual(row.torso,[],where);
 }
});

test('Larger heads keep both waiting passengers on the same seats and sole supports',()=>{
 const ctx=model();applyResidentWardrobe(ctx);applyHeadScale({...ctx,on:true});
 const fitted=stationContacts(ctx);
 assert.deepEqual(fitted,rows);
});
