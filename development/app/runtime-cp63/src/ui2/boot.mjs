// Koyoi 2.0 page boot. Runs before the town: draws the ledge, decides between the town and the
// small-screen card, keeps the page English, then loads the existing town (../main.mjs).
import {createLedge,skyName} from './ledge.mjs';

const SMALL='(max-width: 699.98px)';           // keep in sync with the .k2-phone media query in style.css
try{if(localStorage.getItem('afterwords.locale.v1')!=='en')localStorage.setItem('afterwords.locale.v1','en');}catch{}

const ledge=createLedge();
window.koyoiUI={skyName,frame:()=>ledge.frame(),frameLift:()=>ledge.frameLift(),ledgeHeight:()=>ledge.ledgeHeight(),debug:()=>ledge.debug()};

const small=matchMedia(SMALL);
let started=false;
function start(){
 if(started||small.matches)return;
 started=true;
 import('../main.mjs').then(()=>ledge.townLoaded(),error=>{ledge.townFailed(error);throw error;});
}
start();
small.addEventListener('change',start);
