import {model} from './k2b-model.mjs';
import {createLifeView} from '../../app/runtime-cp58/src/life-view.mjs';
import * as T from '../../app/runtime-cp58/node_modules/three/build/three.module.js';
export function display(nav){
 globalThis.document??={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
 const ctx=model(),controls=new T.EventDispatcher();controls.target=new T.Vector3();
 const life=createLifeView({...ctx,controls,nav,activities:nav.activities});
 return {...ctx,controls,life};
}
