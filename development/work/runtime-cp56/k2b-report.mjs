import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {eventKind} from '../../app/runtime-cp56/src/scene-events.mjs';
const out=new URL('../../../outputs/koyoi-2.0-kernel/k2b/',import.meta.url);
const read=name=>readFileSync(new URL(name,out),'utf8'),json=name=>JSON.parse(read(name));
const data=json('results-k2b.json'),prior=json('../k2/results-k2.json'),replay=json('regression.json'),motion=json('projections.json');
const median=a=>{const b=a.filter(Number.isFinite).sort((a,b)=>a-b);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null;};
const round=x=>Number(x.toFixed(3)),range=a=>Math.min(...a)===Math.max(...a)?String(round(a[0])):round(Math.min(...a))+'–'+round(Math.max(...a));
const result=b=>b?'PASS':'MISS',reg=[],k1=[],accept=[];
function row(arr,name,ok,value){arr.push({name,status:result(ok),value});}
const sets=prior.scenarios.map(x=>{
 const before=prior.runs.filter(r=>r.id===x.id&&r.applied.accepted),after=replay.rows.filter(r=>r.id===x.id&&r.accepted);
 if(before.length!==after.length)throw Error('Replay population differs for '+x.id);
 const kind=eventKind(Object.fromEntries(before[0].applied.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])));
 return {kind,before,after,x};
});
const lively=sets.filter(o=>['festival','market','supper','reunion'].includes(o.kind)),soft=sets.filter(o=>['lantern','rain','snow','quiet'].includes(o.kind)),town=[...lively,...soft,...sets.filter(o=>o.kind==='music')],eight=[...lively,...soft];
function compare(list,fn,pass,where,name){
 const groups=['before','after'].map(k=>list.map(o=>median(o[k].map(fn))));
 const scores=groups.map(g=>g.filter(pass).length);
 row(where,name,scores[1]>=scores[0],groups.map((g,i)=>range(g)+' ('+scores[i]+'/'+list.length+')').join(' → '));
}
compare(lively,r=>r.n_moved[5],n=>n>=14,reg,'Lively scenes, ≥14 moved at 5 s');
compare(soft,r=>r.n_moved[5],n=>n>=8,reg,'Gentler scenes, ≥8 moved at 5 s');
compare(eight,r=>r.t_full,n=>n<=8,reg,'90% of active peak by 8 s');
compare(eight,r=>100*r.n_arrived[8]/r.castSize,n=>n>=70,reg,'Walking cast arrived at 8 s (%)');
compare(eight,r=>r.longest,n=>n<=7,reg,'Longest assignment ≤7 units');
const signatures=m=>Object.values(m).map(x=>new Set(x.signatures).size);
row(reg,'Five-repeat signatures per kind',signatures(motion).every(n=>n>=3),signatures(prior.motion).join('/')+' → '+signatures(motion).join('/'));
const guarded=sets.filter(o=>o.x.plan?.resolution?.scopeGuard==='explicit-others-unchanged');
const outside=k=>Math.max(...guarded.flatMap(o=>o[k].map(r=>r.walkCastOutsideGuard)));
row(reg,'Guarded bystanders assigned',outside('after')<=outside('before'),outside('before')+' → '+outside('after'));
compare(town,r=>r.n_reacting[1],n=>n>=20,k1,'Town reactions at 1 s');
compare(sets.filter(o=>o.x.plan?.resolution?.choice==='greeting'),r=>r.n_reacting[1],n=>n>=12,k1,'Original greeting cohort at 1 s');
compare(guarded,r=>r.besides_lead[1],n=>n<=2,k1,'Scoped reactions outside lead');
compare(town,r=>r.t_peak,n=>n<=12,k1,'Full-window peak by 12 s');
compare(town,r=>r.n_moved[5],n=>n>=12,k1,'Town displacement ≥12 at 5 s');
const quant=k=>{const a=sets.flatMap(o=>o[k].map(r=>r.t_unlock)).sort((x,y)=>x-y);return [median(a),a[Math.ceil(.9*a.length)-1],a.at(-1)];};
row(k1,'Unlock median / p90 / maximum',quant('after').every((v,i)=>v<=[9,12,15][i]),quant('before').join('/')+' → '+quant('after').join('/'));
const zero=k=>sets.filter(o=>o[k].every(r=>!Object.values(r.n_reacting).some(n=>n>0))).length;
row(k1,'Scenarios with no resident response',zero('after')===0,zero('before')+' → '+zero('after'));
row(reg,'Inherited K1 rows retained',k1.every(x=>x.status==='PASS'),k1.filter(x=>x.status==='PASS').length+'/7');
const projections=Object.values(motion),leads=projections.flatMap(x=>x.headLeads),conflicts=projections.reduce((s,x)=>s+x.collisions,0),total=projections.reduce((s,x)=>s+x.idle.total,0),shifts=projections.reduce((s,x)=>s+x.idle.shift,0);
const rr=data.runs,by=kind=>rr.filter(r=>r.piece===kind),sky=by('sky'),rain=by('bloom'),bon=by('bon'),shadow=by('shadow');
const kinds=['sky','bon','bloom','shadow'],ordered=k=>kinds.map(kind=>range(by(kind).map(x=>x[k]))).join(' / ');
const num=(k,op,pop=rr)=>Math[op](...pop.map(x=>x[k])),sum=(k,pop=rr)=>pop.reduce((s,r)=>s+r[k],0);
if(rr.length!==12||data.extra.length!==12)throw Error('Incomplete experiment');
row(accept,'Building ≤1.2 s',rr.every(x=>x.build!=null&&x.build<=1.2),ordered('build')+' s');
row(accept,'Peak ≤6.5 s',rr.every(x=>x.peak!=null&&x.peak<=6.5),kinds.map(kind=>by(kind).map(x=>x.peak??'unreached').join('/')).join(' · ')+' s');
row(accept,'Input unlock ≤8 s',rr.every(x=>x.unlock!=null&&x.unlock<=8),range(rr.map(r=>r.unlock))+' s');
row(accept,'Prop counts',sky.every(x=>x.counts>=6&&x.counts<=16)&&bon.every(x=>x.strings>=2&&x.strings<=3&&x.lanternsPerString>=5&&x.lanternsPerString<=7)&&rain.every(x=>x.counts>=8&&x.counts<=10)&&shadow.every(x=>x.counts<=3),range(sky.map(r=>r.counts))+' sky lanterns · '+range(bon.map(r=>r.strings))+' strings × '+range(bon.map(r=>r.lanternsPerString))+' · '+range(rain.map(r=>r.counts))+' umbrellas · '+num('counts','max',shadow)+' simultaneous puppets');
row(accept,'Adjacent size difference ≥8%',[...sky,...rain].every(x=>x.variety>=8),num('variety','min',sky)+'% sky · '+num('variety','min',rain)+'% umbrellas (minimum in wave order)');
row(accept,'Retirement ≤30 s and no leaked jobs',rr.every(x=>x.release!=null&&x.release<=30&&x.disposed===x.resources&&x.leakedJobs===0),range(rr.map(r=>r.release))+' s after end · '+sum('disposed')+'/'+sum('resources')+' owned resource disposals · '+sum('leakedJobs')+' live jobs');
row(accept,'Visible hand-off ≤2 s',rr.every(x=>x.handoff!=null&&x.handoff<=2),range(rr.map(r=>r.handoff))+' s until incoming geometry and outgoing group removal');
row(accept,'Others unchanged',rr.every(r=>!r.guardStarted),rr.filter(r=>r.guardStarted).length+'/12 guarded starts');
const right=data.extra.filter(x=>x.text.startsWith('Hello')?x.piece===null&&x.mood==='greeting':x.piece==='shadow').length;
row(accept,'Unsupported wishes and plain greeting',right===12,right+'/12 · three fallback texts plus one greeting at each start');
row(accept,'K2a retention',reg.every(x=>x.status==='PASS'),reg.filter(x=>x.status==='PASS').length+'/8 rows retained');
row(accept,'Handle to real hand socket ≤0.06',num('handGap','max')<=.06,'≤'+num('handGap','max').toExponential(3)+' units across '+sum('heldSamples')+' modeled socket samples');
row(accept,'Canopy separation ratio ≥0.92',num('canopyRatio','min',rain)>=.92,'minimum '+num('canopyRatio','min',rain).toFixed(5));
row(accept,'Canopy clears holder’s head',num('headGap','min',rain)>0,'minimum '+num('headGap','min',rain).toFixed(5)+' units above head bounds');
row(accept,'Bon strings clear heads ≥0.4',bon.every(r=>r.stringGap!=null&&r.stringGap>=.4),'minimum '+num('stringGap','min',bon).toFixed(5)+' units where footprints overlap');
row(accept,'Blind inside curtain bounds',num('blindExcursion','max',shadow)<=1e-6,'maximum 3D corner excursion '+num('blindExcursion','max',shadow)+' units');
row(accept,'Sky lanterns clear roof boxes',sum('roofHits',sky)===0,sum('roofHits',sky)+' hits / '+sum('flightSamples',sky)+' sampled airborne boxes');
row(accept,'Geometry budget per piece',rr.every(x=>x.triangles<12000&&x.drawBatches<12),num('triangles','max')+' triangles · '+num('drawBatches','max')+' single-pass batches maximum');
data.acceptance=accept;data.k2a={rows:reg,k1,headLead:median(leads),conflicts,idle:[shifts,total]};writeFileSync(new URL('results-k2b.json',out),JSON.stringify(data,null,2)+'\n');
const table=rows=>['| Check | Result | Measured value |','| --- | --- | --- |',...rows.map(x=>'| '+x.name+' | '+x.status+' | '+x.value+' |')].join('\n');
const tests=read('tests-final.txt').match(/# tests (\d+)[\s\S]*?# pass (\d+)\s+# fail (\d+)/);
const source=(file,needle)=>{const src=read('../../../development/app/runtime-cp56/src/'+file);return 'src/'+file+':'+(src.slice(0,src.indexOf(needle)).split('\n').length);};
const lines=['# K2b director set pieces','',accept.filter(x=>x.status==='PASS').length+'/'+accept.length+' acceptance checks passed. '+(tests?tests[2]+'/'+tests[1]+' tests passed, '+tests[3]+' failures.':'Test run pending.')+' The offline production build succeeded.','',
'## Acceptance','','Scene order is sky lanterns, Bon dance, umbrella bloom, shadow play. Peak triples use the 10 s, 120 s and 400 s warmed towns.','',table(accept),'',
'## Director regression','','The replay uses the original 53 scenarios and the same exclusion rules, equal-time controls, 20 Hz steps, 4 Hz observations and per-scenario medians. '+replay.rows.filter(r=>r.accepted).length+' runs accepted. Parenthesized counts show how many scenario medians meet the original target. Retention compares those counts. An inherited miss remains visible.','',table(reg),'',table(k1),'',
'All-run longest assigned path was '+Math.max(...replay.rows.filter(r=>r.longest).map(r=>r.longest)).toFixed(3)+' units. Median projected head lead was '+round(median(leads))+' s, with '+conflicts+' nearby simultaneous starts and '+shifts+'/'+total+' idle samples showing movement. The five-repeat projection uses the original K2a pose probes.','',
'## Geometry and timing protocol','',
'Each of the three archival initial SHA-256 hashes matched. The CP53 daily-life warm-up routine reproduces the snapshots with CP56 assets. All observed wishes then run in CP56. The stage audit decodes the shipped Draco positions and indices locally, constructs the GLB hierarchy and invokes the CP56 life renderer on the simulation clock. It samples every 0.1 s plus the 1.05 s building sample. The input clock runs at 20 Hz. The shadow test supplies an in-memory texture for geometry measurement. The production view loads the generated alpha PNG.','',
'Release is measured after an actor reaches the launch area and lets go. Bon peak requires every assigned dancer to be within 0.28 units of their free ring slot while performing the beat. Bloom peak checks actual canopy radii. Shadow peak requires a nonzero puppet plane. The hand-off run accepts the next wish at nine seconds and observes both render groups. Retirement includes returning event guests, actor locks, foreground slots, running jobs and disposal events.','',
'Hand distance compares both sky-grip endpoints or the umbrella-shaft bottom against the current posed hand matrices. The canopy check divides horizontal center distance by the sum of current radii. Head clearance uses evaluated head and canopy bounding boxes. The blind check transforms all eight box corners into curtain-local space. Roof checks compare airborne lantern boxes with elevated surface-triangle boxes in the imported architecture batches. Counts describe sampled positions. Draw budget counts single-material, single-pass instanced submissions with shadows disabled on stage props. A GPU profiler would establish actual driver draw calls.','',
'## Constants and implementation choices','',
'| Behavior | Values | Source |','| --- | --- | --- |',
...[
 ['Duration in seconds','24 sky, 15 Bon, 18 bloom, 14 shadow','set-pieces.mjs','export const durations'],
 ['Wave sizes','0.16–0.355 lantern widths, 0.46–0.66 umbrella radii','set-pieces.mjs','export const radii'],
 ['Selection','Guard first, reply fallback, rain, imagery and two-turn rotation','set-pieces.mjs','export function choosePiece'],
 ['Dance ring','48 angular samples, radius 3.0 down to 1.75 in steps of 0.05, ≥39 free samples preferred','set-pieces.mjs','for(let step=0'],
 ['Release and opening','3 s release wave, rise 0.35–0.55 units/s, 14–18 s aloft, 1.6 s canopy wave','set-pieces.mjs','Object.assign(h'],
 ['Canopy fold','0.35 s individual opening, reverse closing','set-pieces.mjs','export function opening'],
 ['Dance rhythm','96 BPM, 8 beats, stepped motion on incomplete arcs','set-piece-view.mjs','beat=(age-2)*96/60'],
 ['Catenaries','Two roof anchors, six red/white lanterns per string, 16 cable segments','set-piece-view.mjs','const extend='],
 ['Shadow performance','0.6 s unroll, 2.7 s individual crossings, 10.9 s play then clap','set-piece-view.mjs','if(age>=1.6'],
 ['Camera','1.45×, 0.8 s ease, visitor input cancels this play','set-piece-view.mjs','const u=clip((age-1)/.8)'],
 ['Dim and replacement','Outside hero area 62%, shadow play 55% / restaurant 60%, outgoing lifetime 0.7 s','set-piece-view.mjs','},dim(p)'],
 ['Puppet mapping','30 imagery tags followed by six extra word-scan cells','set-pieces.mjs','export const puppetTags'],
 ].map(([label,values,file,needle])=>'| '+label+' | '+values+' | '+source(file,needle)+' |'),
'',
'The director begins with the legacy lantern/reunion rotation slot. Explicit matching imagery can trigger the signature scene immediately. Alternate wishes with “dream” can select shadow play. The existing navigating crowd supplies the audience and dancers. During the measured Bon scenes the best ring had '+range(bon.map(r=>r.ringSamples))+'/48 free arc samples and '+range(bon.map(r=>r.dancers))+' dancers. The stage leaves blocked arcs open. Sky casting prioritizes supported clear launch positions and avoids occupied hands; the measured safe cast was '+range(sky.map(r=>r.counts))+', below the preferred 12–16. Nine staged wagasa reserve capacity for the town’s authored carried parasol. Sharing requires a reachable neighboring slot; crowd traffic can delay a partner. Adjacent size comparisons follow the distance-ordered release/opening wave.','',
'Roofs are merged by district in this GLB. The strings use vertices on elevated sloping faces. The blind fits the authored CP15 upper noren in its own rotated frame. The dancer silhouette supplies the human figure in the default moon/bird/figure trio. Local trial buttons supply finite accepted items and source text to the director. The spoken Decision gateway and parser remain the existing implementation.','',
'## Art and visual review','',
'Built-in image generation produced one 6 × 6 kirie sheet. The untouched source is [generated-source.png](generated-source.png), SHA-256 `'+createHash('sha256').update(readFileSync(new URL('generated-source.png',out))).digest('hex')+'`. The shipped PNG contains black RGB with inverse grayscale as alpha. Cell indexing is row-major, top-left first. The generation prompt is in [art-prompt.txt](art-prompt.txt).','',
'Browser art review remains open. Inspect the shade and transmission of the cream blind, each silhouette at 1.45×, low-hand-to-overhead transitions, group spacing, occlusion by the tree, reach of the drumsticks, and hand heights in sharing pairs. The headless check does not establish a continuous all-body sweep or the look of the pools on the calibrated display. Browser FPS and rendered pixels were not measured.','',
'## Reproduction','',
'Run `npm test` and `npm run build` in CP56. From the project root run `node outputs/koyoi-2.0-kernel/k2b/measure-k2b.mjs` with Node 22.13 or newer. The local replay, projection probe and report script run after the four-piece measurement. [Review sentences and local trials](how-to-see.md) · [Raw measurements](results-k2b.json) · [Regression data](regression.json) · [Test log](tests-final.txt) · [Test changes](changed-tests.md) · [Build log](build.txt).',''];
writeFileSync(new URL('report.md',out),lines.join('\n'));
console.log(table(accept));
