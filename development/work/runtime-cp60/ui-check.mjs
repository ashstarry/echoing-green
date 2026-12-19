// Mount the shipped ledge on EventTarget controls and execute the unmodified
// main.mjs handler bodies. WebGL, layout, sound and persistence are outside this check.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
import {setup} from './audit-utils.mjs';import {display} from './production-view.mjs';
import {prepareStages} from '../../app/runtime-cp60/src/stage-preparation.mjs';
import {createLedge} from '../../app/runtime-cp60/dist/src/ui2/ledge.mjs';
const dist=new URL('../../app/runtime-cp60/dist/',import.meta.url);
const html=fs.readFileSync(new URL('index.html',dist),'utf8'),main=fs.readFileSync(new URL('src/main.mjs',dist),'utf8');
const {streetLampWave:lampWave}=await import(new URL('src/wish-scenery.mjs',dist));
const results={tags:[],drawers:[],slips:[],requests:0};
const elements=new Map(),get=s=>{if(!elements.has(s))elements.set(s,new Element());return elements.get(s);};
class Element extends EventTarget{
 dataset={};textContent='';value='';attrs={};classes=new Set();children=[];style={setProperty(){},removeProperty(){},getPropertyValue(){return ""}};
 classList={add:(...v)=>v.forEach(x=>this.classes.add(x)),remove:(...v)=>v.forEach(x=>this.classes.delete(x)),contains:x=>this.classes.has(x),toggle:(x,b)=>b?this.classes.add(x):this.classes.delete(x)};
 getAttribute(k){return this.attrs[k];}setAttribute(k,v){this.attrs[k]=v;}
 append(...e){this.children.push(...e);}before(){}replaceChildren(){this.children=[];}focus(){document.activeElement=this;}
 getContext(){return {fillText(){},fillRect(){},measureText:()=>({width:6})};}querySelector(s){return get('inner '+s);}
 click(){if(!this.disabled){this.dispatchEvent(Object.assign(new Event('click'),{detail:0}));this.onclick?.();}}
}
const tags=[...html.matchAll(/data-k2-wish="([^"]+)"/g)].map(m=>{const e=new Element();e.dataset.k2Wish=m[1];return e;});
const buttons=[...html.matchAll(/data-wish="([^"]+)"/g)].map(m=>{const e=get('.examples [data-wish="'+m[1]+'"]');e.dataset.wish=m[1];return e;});
const doc=Object.assign(new EventTarget(),{querySelector:get,querySelectorAll:s=>s==='.k2-tag'?tags:s==='[data-wish]'?buttons:[...buttons,...get('#actions').children],createElement:()=>new Element(),body:new Element(),documentElement:new Element()});
Object.assign(globalThis,{window:{},document:doc,sessionStorage:new Map(),Image:class{async decode(){}},InputEvent:class extends Event{},MutationObserver:class{observe(){}},matchMedia:()=>({matches:true}),getComputedStyle:()=>({}),addEventListener(){},requestAnimationFrame:fn=>setTimeout(fn,10)});
sessionStorage.getItem=k=>sessionStorage.get(k);sessionStorage.setItem=(k,v)=>sessionStorage.set(k,v);
const mod=async n=>import(new URL('src/'+n+'.mjs',dist)),deps={};
for(const m of main.matchAll(/^import \{([^}]+)\} from '\.\/([^']+)\.mjs'/gm)){
 const imports=await mod(m[2]);for(const item of m[1].split(',')){const [name,alias]=item.trim().split(' as ');deps[alias||name]=imports[name];}
}
const {s,nav}=setup();const ctx=display(nav);ctx.life.frame(s,0);await prepareStages(nav,ctx.life.stage,ctx.renderer,()=>new Promise(r=>setImmediate(r)));globalThis.document=doc;
const noop=()=>{},fb=get('#reactionFeedback'),qInput=get('#poem');
function announce(title,text){fb.classList.add('visible');fb.dataset.phase='change';fb.querySelector('strong').textContent=deps.t(title);fb.querySelector('p').textContent=deps.t(text);}
const world=vm.createContext({...deps,document:doc,window,nav,state:s,movableCatalog:nav.activities.objectCatalog,pending:false,selectedEntity:null,selectedObject:null,selectedMemory:null,pendingCraftFocus:null,undo:get('#undo'),lastUndo:null,save:noop,performance,structuredClone,input:qInput,send:get('#send'),lastDecision:null,apiPath:s=>s,healthReady:Promise.resolve({semantic:false}),sound:{sync:noop,update:noop},paintWishHint:noop,showFocusSuggestion:noop,updateEvents:noop,wishRotation:{interact:noop,capture:value=>({source:'words',text:value})},feedback:{announce,accept:()=>({summary:'Trial'}),pending:noop,denied:m=>{throw Error(m)},failed:m=>{throw Error(m)}}});
const block=(a,b)=>{const i=main.indexOf(a),j=main.indexOf(b,i+1);assert(i>=0&&j>i);vm.runInContext(main.slice(i,j),world);};
block('function queueIntent(s,','function manualResidentAction(');
block('const trialButton=',"const input=");block('function performSuggestedWish','function command(');
block('const pieceReceipts=','window.__town=');
const ledge=createLedge();await ledge.townLoaded();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn){for(let i=0;i<180;i++){if(fn())return;await sleep(25);}throw Error('UI timeout');}
function advance(n){for(let i=0;i<n;i++)deps.step(s,nav);}
await wait(()=>s.inputSession?.items?.some(i=>i.action==='market'));
function marketCues(){
 const flags=ctx.scene.getObjectByName('Folded pennants on the two lamp ropes');
 const steam=ctx.scene.getObjectByName('Steam rising from the restaurant counters');
 const start=s.time,result={},initial=Object.fromEntries(s.actors.map(a=>[a.id,[...a.p]]));
 for(let i=0;i<20;i++){const mark=performance.now();deps.step(s,nav);ctx.life.frame(s,.05);
  result.cpuFrameMs=Math.max(result.cpuFrameMs??0,performance.now()-mark);const age=+(s.time-start).toFixed(2);
  if(steam.visible){result.steam??=age;steam.geometry.computeBoundingBox();result.plumeHeight=steam.geometry.boundingBox.max.y*steam.instanceMatrix.array[5];}
  if(flags.instanceMatrix.array[5]>.07)result.flags??=age;
  if(deps.streetLampWave?.(s,0)>0||lampWave(s,0)>0)result.lamps??=age;
  if(s.actors.some(a=>s.sceneEvent?.queue?.[a.id]&&Math.hypot(a.p[0]-initial[a.id][0],a.p[1]-initial[a.id][1])>.01))result.counterWalk??=age;
 }return result;
}
results.opening=s.inputSession.items;results.openingCues=marketCues();await wait(()=>tags.every(e=>e.disabled));const locked=s.inputSession.id;
tags[0].click();assert.equal(s.inputSession.id,locked);advance(172);
await wait(()=>!tags.some(e=>e.disabled)&&ledge.debug().opening==='done');results.lock=true;
const reset=()=>{for(const k of Object.keys(s))delete s[k];Object.assign(s,structuredClone(base));ctx.life.frame(s,.05);};const base=setup().s;
for(const tag of tags){
 reset();tag.click();if(s.inputSession?.items.some(i=>i.action==='market'))results.bowlCues=marketCues();advance(21);assert(s.inputSession?.items?.length);
 results.tags.push({tag:tag.dataset.k2Wish,items:s.inputSession.items.map(i=>i.action),piece:s.setPiece?.kind,receipt:window.koyoi.pieceReceipt()?.text});
 advance(170);await wait(()=>!tags.some(e=>e.disabled));
}
for(const [id,kind] of [['sky_lanterns','sky'],['bon_dance','bon'],['rain','bloom'],['shadow_play','shadow']]){
 reset();vm.runInContext('trialButton.click()',world);
 const b=get('#actions').children.find(b=>b.dataset.trial===id);assert(b);results.drawers.push(b.textContent);b.click();advance(22);assert.equal(s.setPiece?.kind,kind);await sleep(40);
 const slip=get('.k2-slip__text').textContent;assert.equal(slip,window.koyoi.pieceReceipt().text);results.slips.push(slip);
 advance(180);await sleep(20);
}
reset();qInput.value='Let a dragon eat the moon.';
globalThis.fetch=()=>{results.requests++;throw Error('Unexpected network request');};
await get('#poemForm').onsubmit({preventDefault:noop});advance(25);await sleep(60);
results.offline=world.lastDecision?.plan.resolution.source;assert.equal(results.offline,'local-connection-response');assert.equal(s.setPiece?.kind,'shadow');
results.offlineSlip=get('.k2-slip__text').textContent;results.offlineNote=get('.k2-slip__note').textContent;
assert.match(results.offlineNote,/offline/i);assert.equal(results.requests,0);
fs.writeFileSync(new URL('../../../outputs/koyoi-2.0-kernel/k2f/ui.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
console.log(results);process.exit(0);
