import fs from 'node:fs';
import {installStageSites} from '../../src/stage-preparation.mjs';
import {createHash} from 'node:crypto';
const data=JSON.parse(fs.readFileSync(new URL('../../public/assets/stage-sites.json',import.meta.url)));
const hash=createHash('sha256').update(fs.readFileSync(new URL('../../public/assets/town.glb',import.meta.url))).digest('hex');
import {model} from '../../scripts/offline-model.mjs';
import {createLifeView} from '../../src/life-view.mjs';
import * as T from '../../node_modules/three/build/three.module.js';
export function display(nav){
 globalThis.document??={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
 const ctx=model(),controls=new T.EventDispatcher();controls.target=new T.Vector3();
 const life=createLifeView({...ctx,controls,nav,activities:nav.activities});
 installStageSites(nav,data,hash);
 return {...ctx,controls,life};
}
