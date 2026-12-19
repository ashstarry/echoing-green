import {applyHeadScale,measureHeadRadii} from '../../src/head-scale.mjs';
import fs from 'node:fs';
import {installStageSites} from '../../src/stage-preparation.mjs';
import {createHash} from 'node:crypto';
const data=JSON.parse(fs.readFileSync(new URL('../../public/assets/stage-sites.json',import.meta.url)));
const hash=createHash('sha256').update(fs.readFileSync(new URL('../../public/assets/town.glb',import.meta.url))).digest('hex');
import * as T from '../../node_modules/three/build/three.module.js';
import {model} from '../../scripts/offline-model.mjs';
import {applyResidentWardrobe} from '../../src/resident-wardrobe.mjs';
import {createArtDirection} from '../../src/art-direction.mjs';
import {createEnvironmentView} from '../../src/environment-view.mjs';
import {createResponseMarkers} from '../../src/response-markers.mjs';
import {createLifeView} from '../../src/life-view.mjs';
// Texture generation uses an in-memory canvas substitute. It never supplies pixels
// as evidence. Snow cover modifies materials only, and adds no scene descendants.
export function display(nav,compiled=true,bigHeads=false){
 const noop=()=>{},context=new Proxy({
  createRadialGradient:()=>({addColorStop:noop}),
  getImageData:()=>({data:new Uint8ClampedArray(0)}),createImageData:()=>({data:new Uint8ClampedArray(0)})
 },{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({getContext:()=>context})};
 globalThis.location??={search:''};
 const ctx=model(),controls=new T.EventDispatcher();controls.target=new T.Vector3();
 applyResidentWardrobe(ctx);
 applyHeadScale({...ctx,on:bigHeads});measureHeadRadii(ctx,nav,bigHeads);
 const art=createArtDirection({...ctx,asset:ctx.scene.children[0],rail:nav.activities.rail});
 const life=createLifeView({...ctx,controls,lights:art.lights,nav,activities:nav.activities});
 const environment=createEnvironmentView({...ctx,art,stage:life.stage});
 const markers=createResponseMarkers({...ctx,nav});
 ctx.camera.layers.enable(1);
 const frame=life.frame;
 life.frame=(s,dt)=>{frame(s,dt);environment.frame(s);markers.frame(s);};
 if(compiled)installStageSites(nav,data,hash);
 return {...ctx,art,controls,life,environment};
}
