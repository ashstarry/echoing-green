// Reproject the recorded UI bounds (CSS pixels) through the same camera as the page.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {layoutSky,layoutSeaStage,seaStageRect,FIREWORK_ZONE,skylineAt} from '../../app/runtime-cp64/src/sky-layout.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const {groups}=read('./measurements-p3.json');
const css=fs.readFileSync(new URL('../../app/runtime-cp64/src/style.css',import.meta.url),'utf8');
const [widthPct,rim,height]=css.match(/--k2-s:min\(calc\(([\d.]+)vw \/ ([\d.]+)\).*?\/ ([\d.]+)\)/).slice(1).map(Number);
const data=read('../../../outputs/koyoi-2.0-qa/cp64/vf5b/shots/d-sizes/out.json');
const frames=[],results=[];
for(const row of data.out){
 const {W,H,corner,wordmark}=JSON.parse(row.res[1]);
 const ledge=Math.max(112,Math.min(.2*H,Math.max(.105*W,H+8-.535*W))),sky=Math.max(72,.08*H);
 const available=H-ledge+8-sky,old=Math.min(W*(W/H<=1.5?1.04:1.005)/27.244,available/13.943);
 const s=Math.min(W*(widthPct/100)/rim,available/height),y0=H-ledge+8-5.404*s;
 const f={left:-W/2/s,right:W/2/s,top:y0/s,bottom:(y0-H)/s};
 const box=([x0,y0px,x1,y1px])=>({x0:(x0-W/2)/s,x1:(x1-W/2)/s,y0:(y0-y1px)/s,y1:(y0-y0px)/s});
 const keep=[box(corner),box(wordmark)],sea=layoutSeaStage(f,keep),idle=layoutSky(f,keep);
 const sides=[W/2+groups.all.lo[0]*s,W/2-groups.all.hi[0]*s],top=y0-groups.all.top[0]*s;
 assert(Math.min(...sides)>=0&&top>=sky-.001);
 assert.equal(Object.keys(idle).length,6);assert.equal(Object.keys(sea.sky).length,6);
 const e=seaStageRect();assert(e.x0>=sea.frame.left&&e.x1<sea.frame.right&&e.y1<sea.frame.top);
 const pill=keep[0];frames.push([f.left,f.right,f.top,f.bottom,[pill.x0,pill.x1,pill.y0,pill.y1],W]);
 results.push({W,H,old,s,percent:100*(s/old-1),sides,top,sky,seaPan:sea.pan.dx,burstHeadroom:f.top-FIREWORK_ZONE.y});
}
console.log(JSON.stringify({results,frames,fireworks:{x:FIREWORK_ZONE.x,y:FIREWORK_ZONE.y,skyline:skylineAt(FIREWORK_ZONE.x-.2,FIREWORK_ZONE.x+.2)}},null,2));
