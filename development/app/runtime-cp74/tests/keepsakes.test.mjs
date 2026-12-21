import test from 'node:test';
import assert from 'node:assert/strict';
import {keepsakeKinds,branch,kept} from '../src/plates/keepsakes.mjs';
import {ASIDES,asideIds} from '../src/aside-choice.mjs';

test('Every side theatre leaves its own ornament on its own branch, including the plain sea',()=>{
 for(const id of asideIds){const k=ASIDES[id]?.variant||id;assert.ok(keepsakeKinds.includes(k),'no ornament for '+k);}assert.ok(keepsakeKinds.includes('sea'));
 const at=keepsakeKinds.map(k=>[k,branch(k)]);
 for(const [k,p] of at)assert.ok(p&&[p.x,p.y,p.z].every(Number.isFinite),k);
 for(let i=0;i<at.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(at[i][1].x-at[j][1].x,at[i][1].z-at[j][1].z)>.36,at[i][0]+' crowds '+at[j][0]);
 assert.deepEqual(kept({wishMemory:{drawer:{used:{sea:1,reef:2}}}}),['reef','sea']);assert.deepEqual(kept({}),[]);
});
