import * as T from '../../app/runtime-cp59/node_modules/three/build/three.module.js';
import {model} from './k2b-model.mjs';
import {applyResidentWardrobe} from '../../app/runtime-cp59/src/resident-wardrobe.mjs';
import {createArtDirection} from '../../app/runtime-cp59/src/art-direction.mjs';
import {createEnvironmentView} from '../../app/runtime-cp59/src/environment-view.mjs';
import {createResponseMarkers} from '../../app/runtime-cp59/src/response-markers.mjs';
import {createLifeView} from '../../app/runtime-cp59/src/life-view.mjs';
// Texture generation uses an in-memory canvas substitute. It never supplies pixels
// as evidence. Snow cover modifies materials only, and adds no scene descendants.
export function display(nav){
 const noop=()=>{},context=new Proxy({
  createRadialGradient:()=>({addColorStop:noop}),
  getImageData:()=>({data:new Uint8ClampedArray(0)}),createImageData:()=>({data:new Uint8ClampedArray(0)})
 },{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({getContext:()=>context})};
 globalThis.location??={search:''};
 const ctx=model(),controls=new T.EventDispatcher();controls.target=new T.Vector3();
 applyResidentWardrobe(ctx);
 const art=createArtDirection({...ctx,asset:ctx.scene.children[0],rail:nav.activities.rail});
 const life=createLifeView({...ctx,controls,lights:art.lights,nav,activities:nav.activities});
 const environment=createEnvironmentView({...ctx,art,stage:life.stage});
 const markers=createResponseMarkers({...ctx,nav});
 ctx.camera.layers.enable(1);
 const frame=life.frame;
 life.frame=(s,dt)=>{frame(s,dt);environment.frame(s);markers.frame(s);};
 return {...ctx,art,controls,life,environment};
}
