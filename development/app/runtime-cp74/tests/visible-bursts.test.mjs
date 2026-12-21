import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFireworks} from '../src/fireworks.mjs';
import {FIREWORK_FLIGHT} from '../src/firework-score.mjs';

test('Drawing a subset of the firework stream retains every potentially live particle',()=>{
 const camera=new THREE.OrthographicCamera(-16,16,9,-9,.1,100);camera.position.z=12;camera.updateMatrixWorld();
 const world=new THREE.Scene();let g;
 const renderer={getPixelRatio:()=>1,clearDepth(){},render(scene){g=scene.children[0].geometry;}};
 const fx=createFireworks(world,camera,renderer);
 let saved=0,spent=0;
 for(const stop of [null,.10,5.08,12.1,17])for(let f=0;f<706;f+=3){
   const time=f/30;
   fx.update({time:time+2,festivalStarted:2,festivalUntil:31,festivalStop:stop===null?null:stop+2});
   fx.render();const {start,count}=g.drawRange;const v=g.attributes.timing;
   assert(start>=0&&count>=0&&start+count<=v.count);
   saved+=v.count-count;spent+=count;
   for(let i=0;i<v.count;i++){
    if(i>=start&&i<start+count)continue;
    const isTrail=v.getZ(i)<.5,burst=v.getX(i),age=time-burst-v.getY(i);
    const on=burst-(isTrail?FIREWORK_FLIGHT:0);
    if(stop!==null&&on>stop+.00001)continue;
    if(age<-.00001||age>(isTrail?4.8:FIREWORK_FLIGHT)+.00001)continue;
    assert.fail('visible spark excluded '+JSON.stringify({time,stop,i,start,count,age}));
   }
 }
 assert(saved>spent);
});
