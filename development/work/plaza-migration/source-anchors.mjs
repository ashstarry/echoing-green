// Only numeric point literals on reviewed CP61 lines are eligible. Pinned input
// hashes prevent accidental edits to local shape offsets after a source revision.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {read,project,plus,plate,warpPoint,toThree,fromThree,rootShift} from './warp.mjs';
const rules={
  'group-crowd':[27], 'event-travel':[90,98], 'event-travel-view':[37], 'scene-events':[116],
  'art-direction':[32], 'event-design':[2], 'event-space':[2,3,4,7,8,9],
  'event-props':[8,16], 'boat-view':[6], 'motion':[26],
  'lantern-scene':[1], 'street-dressing':[7,8], 'paper-world':[7],
  'craft-design':[4], 'community':[11,69], 'ensemble':[81,83,85],
  'fox-path':[1], 'local-cloud':[3,7], 'group-layout':[6,7,8,13,14,28,53],
  'music-circle':[5,12,35,46], 'neighborhood-world':[7,33,34,35,39,43],
  'neighborhood-view':[38,40], 'simulation':[72,73], 'train-journey':[10,12],
};
const pinned=read(new URL('cp61-sources.json',import.meta.url));
const digest=s=>createHash('sha256').update(s).digest('hex');
const group=name=>plate.groups.find(g=>g.name===name).shift;
const source=new URL('development/app/runtime-cp61/src/',project);
const num='-?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
const points=new RegExp('\\[('+num+'(?:,\\s*'+num+'){1,2})\\]','g');
export function sourceCandidates(out){
  const dir=new URL('src/',out);fs.mkdirSync(dir,{recursive:true});
  const manifest={};
  for(const [name,indices] of Object.entries(rules)){
    const file=name+'.mjs',old=fs.readFileSync(new URL(file,source),'utf8');
    if(digest(old)!==pinned[name])throw Error('Re-audit changed source '+file);
    const lines=old.split('\n'),entries=[];
    for(const n of indices){
      const line=lines[n-1];
      function change(p,delta){
        const q=delta?plus(p,delta):warpPoint(p);
        entries.push({line:n,from:p,to:q});return q.map(v=>Number(v.toFixed(9)));
      }
      function call(oldText,p,delta){
        if(!line.includes(oldText))throw Error('Missing anchor '+file+':'+n);
        return line.replace(oldText,toThree(change(fromThree(p),delta)).join(','));
      }
      if(name==='boat-view')lines[n-1]=call('5.51,.81,2.27',[5.51,.81,2.27],group('water'));
      else if(name==='neighborhood-view'&&n===38)lines[n-1]=call('-5.415,1.465,1.435',[-5.415,1.465,1.435],group('west'));
      else if(name==='event-props'&&n===16)lines[n-1]=call('-.80,3.25,-2.46',[-.80,3.25,-2.46],group('tea+hill'));
      else if(name==='motion'){
        const p=change([-.6,-6.9],group('station'));
        lines[n-1]=line.replace('(p[0]+.6)**2+(p[1]+6.9)**2','(p[0]-('+p[0]+'))**2+(p[1]-('+p[1]+'))**2');
      }else{
        let index=0;
        lines[n-1]=line.replace(points,(hit,values,offset)=>{
          const p=values.split(',').map(Number);let delta;
          if(p.length===3&&Math.hypot(p[0]+2.46844,p[1]+1.45373)<.06)delta=rootShift('musician');
          if(name==='lantern-scene'&&p.length===3){
            const base=[p[0],Number((p[1]-.32).toFixed(6))];
            delta=warpPoint(base).map((v,k)=>v-base[k]);
          }
          if(name==='local-cloud'&&n===3)delta=rootShift('CP02_paper_cloud');
          if(name==='event-props'||name==='craft-design'&&offset<line.indexOf('laundry:'))delta=group('tea+hill');
          if(name==='neighborhood-world'&&n===7)delta=group('west');
          if(name==='train-journey')delta=group('station');
          if(name==='art-direction')delta=[[0,0],group('tea+hill'),group('west'),group('station'),group('water'),group('water'),group('tea+hill')][index++];
          return '['+change(p,delta).join(',')+']';
        });
      }
      if(!entries.some(e=>e.line===n))throw Error('No matched points '+file+':'+n);
    }
    const draft=lines.join('\n');fs.writeFileSync(new URL(file,dir),draft);
    manifest[file]={sourceSHA256:digest(old),outputSHA256:digest(draft),count:entries.length,
      maxDisplacement:Math.max(...entries.map(e=>Math.hypot(e.to[0]-e.from[0],e.to[1]-e.from[1]))),entries,
      unmapped:[],status:'Reviewed literal clusters only; see inventory for remaining authored logic.'};
  }
  return manifest;
}
