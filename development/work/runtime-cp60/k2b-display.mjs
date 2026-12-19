import fs from 'node:fs';
import {installStageSites} from '../../app/runtime-cp60/src/stage-preparation.mjs';
import {createHash} from 'node:crypto';
const data=JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp60/public/assets/stage-sites.json',import.meta.url)));
const hash=createHash('sha256').update(fs.readFileSync(new URL('../../app/runtime-cp60/public/assets/town.glb',import.meta.url))).digest('hex');
import {model} from './k2b-model.mjs';
import {createLifeView} from '../../app/runtime-cp60/src/life-view.mjs';
import * as T from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
export function display(nav){
 globalThis.document??={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
 const ctx=model(),controls=new T.EventDispatcher();controls.target=new T.Vector3();
 const life=createLifeView({...ctx,controls,nav,activities:nav.activities});
 installStageSites(nav,data,hash);
 return {...ctx,controls,life};
}
