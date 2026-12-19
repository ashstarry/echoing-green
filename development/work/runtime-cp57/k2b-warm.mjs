import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {setup} from './audit-utils.mjs';
import {createWorld,step} from '../../app/runtime-cp53/src/simulation.mjs';
// The archived pre-director towns can be reproduced with CP53's daily-life warmup on CP56 assets.
const hashes={10:'ed1ea6e4cbbffde4527e094db529a1a2dc14b0b102913712562acc602680783b',120:'4139b21cc9455b2b6a23d658c5eb09c79e3778b64ec343c979050e0aeb05dedb',400:'fb62a4d415f9795fc00ef7ac771a8bc4864f803026a8de6bd186b626d38b1bd5'};
export function warm(seed,seconds){
 const {nav}=setup(seed,0),s=createWorld(nav,seed);
 for(let i=0;i<seconds*20;i++)step(s,nav);
 const hash=createHash('sha256').update(JSON.stringify(s)).digest('hex');
 assert.equal(hash,hashes[seconds]);return {s,nav,hash};
}
