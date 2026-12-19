import {createWorld,restore} from './simulation.mjs';
import {stimulateTown} from './town-response.mjs';

export const townSaveKey='borrowed-wind-plaza-cp64-v1';

export function loadSavedTown(nav,browser){
 let raw;
 try{raw=browser.localStorage.getItem(townSaveKey);}catch{}
 if(raw){
  let resumed;
  try{resumed=restore(raw,nav);}
  catch{try{browser.localStorage.removeItem(townSaveKey);}catch{}}
  if(resumed){
   // A new tab has a fresh session store. Its introductory market wish would
   // replace a resumed show whose input has unlocked before the guests return.
   try{browser.sessionStorage.setItem('koyoi.opening.seen.v1','1');}catch{}
   return resumed;
  }
 }
 const state=createWorld(nav);
 stimulateTown(state,[],{id:'visit-'+state.tick,opening:true});
 return state;
}
