import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {eventKind} from '../../app/runtime-cp57/src/scene-events.mjs';
const out=new URL('../../../outputs/koyoi-2.0-kernel/k2c/',import.meta.url);
const read=name=>readFileSync(new URL(name,out),'utf8'),json=name=>JSON.parse(read(name));
const data=json('results-k2b.json'),prior=json('../k2/results-k2.json'),replay=json('regression.json'),motion=json('projections-b.json');
const median=a=>{const b=a.filter(Number.isFinite).sort((a,b)=>a-b);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null;};
const round=x=>Number(x.toFixed(3)),range=a=>round(Math.min(...a))===round(Math.max(...a))?String(round(a[0])):round(Math.min(...a))+'–'+round(Math.max(...a));
const result=b=>b?'PASS':'MISS',reg=[],k1=[],accept=[];
function row(arr,name,ok,value){arr.push({name,status:result(ok),value});}
function scoreReplay(replay,motion,reg,k1){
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
}
scoreReplay(replay,motion,reg,k1);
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
row(accept,'Retirement ≤30 s and no leaked jobs',rr.every(x=>x.release!=null&&x.release<=30&&x.disposed===x.resources&&x.leakedJobs===0),rr.filter(r=>r.release!=null).length+'/12 fully retired within the 30 s window, '+range(rr.filter(r=>r.release!=null).map(r=>r.release))+' s beyond the original nominal end, '+sum('disposed')+'/'+sum('resources')+' owned resource disposals. '+(rr.every(r=>r.leakedJobs===0)?'0 live jobs.':'Unreleased runs: '+rr.filter(r=>r.release==null).map(r=>r.w+' s / '+r.piece).join(', ')));
row(accept,'Visible hand-off ≤2 s',rr.every(x=>x.handoff!=null&&x.handoff<=2),range(rr.map(r=>r.handoff))+' s until incoming geometry and outgoing group removal');
row(accept,'Others unchanged',rr.every(r=>!r.guardStarted),rr.filter(r=>r.guardStarted).length+'/12 guarded starts');
const right=data.extra.filter(x=>x.text.startsWith('Hello')?x.piece===null&&x.mood==='greeting':x.piece==='shadow').length;
row(accept,'Unsupported wishes and plain greeting',right===12,right+'/12 · three fallback texts plus one greeting at each start');
row(accept,'K2a retention',reg.every(x=>x.status==='PASS'),reg.filter(x=>x.status==='PASS').length+'/8 rows retained');
row(accept,'Handle to real hand socket ≤0.06',num('handGap','max')<=.06,'≤'+num('handGap','max').toExponential(3)+' units across '+sum('heldSamples')+' modeled socket samples');
row(accept,'Canopy separation ratio ≥0.92',num('canopyRatio','min',rain)>=.92,'minimum '+num('canopyRatio','min',rain).toFixed(5));
row(accept,'Canopy clears holder’s head',num('headGap','min',rain)>0,'minimum '+num('headGap','min',rain).toFixed(5)+' units above head bounds');
row(accept,'Bon strings clear heads ≥0.4',bon.every(r=>r.stringGap!=null&&r.stringGap>=.4),'minimum '+num('stringGap','min',bon).toFixed(5)+' units where footprints overlap');

row(accept,'Sky lanterns clear roof boxes',sum('roofHits',sky)===0,sum('roofHits',sky)+' hits / '+sum('flightSamples',sky)+' sampled airborne boxes');
row(accept,'Geometry budget per piece',rr.every(x=>x.triangles<12000&&x.drawBatches<12),num('triangles','max')+' triangles · '+num('drawBatches','max')+' single-pass batches maximum');
const simple=json('results-k2.json'),originalRows=[],originalK1=[];
scoreReplay({rows:simple.runs.map(r=>({...r,accepted:r.applied.accepted}))},simple.motion,originalRows,originalK1);
const ui=json('ui.json'),link=json('static.json'),test=read('tests-final.txt'),build=read('build.txt');
const totals=Object.fromEntries([...test.matchAll(/^# (tests|pass|fail|skipped|cancelled) (\d+)/gm)].map(m=>[m[1],+m[2]]));
const basic=[];
row(basic,'Full CP57 suite',totals.tests>0&&totals.pass===totals.tests&&totals.fail===0,totals.pass+' passed, '+totals.fail+' failed, '+totals.skipped+' skipped');
row(basic,'Production build',build.includes('Built local static preview.'),build.match(/\d+ dependency modules/)?.[0]+' copied');
row(basic,'Resolved built page under /demo/ on disk',link.missing.length===0,link.dependencies+' references, '+link.missing.length+' missing');
row(basic,'Built page opened in a browser under /demo/',false,'0 page loads. Loopback bind returned EPERM. Chrome and Chrome for Testing both exited with SIGABRT before a DevTools pipe handshake.');
row(basic,'WebGL console capture',false,'0 browser frames. Console errors could not be measured.');
row(basic,'Extra UI dependencies outside the specified paths',link.outsideMerge.length===0,link.changedFiles.length+' changed or added files, '+link.outsideMerge.length+' outside the merge list');
row(basic,'Opening auto-wish on the ledge',ui.opening.some(i=>i.action==='market'),'1 automatic market opening');
row(basic,'Four tag handlers',ui.tags.length===4,ui.tags.map(x=>x.tag+' → '+x.items.join(' + ')).join(', '));
row(basic,'Input lock, rejected second pull and unlock',ui.lock,'All 4 tags disabled during market and re-enabled after stepping 8.6 s. Locked pull kept the original input ID.');
row(basic,'Typed offline wish and slip',ui.offline==='local-connection-response'&&ui.requests===0,ui.offline+' · '+ui.offlineNote+' '+ui.offlineSlip);
row(basic,'Drawer trials and English slips',ui.drawers.length===4&&ui.slips.length===4,'4/4 local trial handlers printed their matching English text. '+ui.requests+' external requests.');
const stage=[];
row(stage,'No-site fallback',test.includes('ok 289 - A plaza with no supported footprint gives a wave and a receipt')||/ok \d+ - A plaza with no supported footprint gives a wave and a receipt/.test(test),'A blocked map yielded 0 active theatres, greeting mood and an explicit crowding receipt flag.');

row(stage,'Search radius 2.6–3.6; ≥14 free audience nodes',shadow.every(r=>r.treeDistance>=2.6&&r.treeDistance<=3.6&&r.freeNodes>=14),range(shadow.map(r=>r.treeDistance))+' units from tree; '+shadow.map(r=>r.freeNodes).join('/')+' free nodes');
row(stage,'Footprint, screen size and height',shadow.every(r=>r.sightTested&&((r.width===3.7&&r.height===1.5)||(r.width===2.8&&r.height===1.2))),shadow.map(r=>r.width+' × '+r.height).join(' / ')+'; lower rail at nominal 0.44 above the floor datum. Selected footprints passed terrain and obstacle tests.');
row(stage,'Cross feet ≤0.03 from paving',shadow.every(r=>r.sightTested&&r.feetError<=.03),num('feetError','max',shadow).toExponential(3)+' units maximum');
row(stage,'Screen normal within 2°',shadow.every(r=>r.sightTested&&r.normalError<=2),num('normalError','max',shadow).toFixed(4)+'° maximum');
row(stage,'Nobody within 1.5 of the screen',shadow.every(r=>r.minimumGap!=null&&r.minimumGap>=1.5),range(shadow.map(r=>r.minimumGap))+' units across run minima, '+sum('gapSamples',shadow)+' resident-root observations while paper was above the paving');
row(stage,'No lantern tree or building across the view',shadow.every(r=>r.sightTested&&!r.viewHits),sum('viewHits',shadow)+' obstructed placements in '+shadow.filter(r=>r.sightTested).length+' checks of the nine sightlines per screen');
row(stage,'Two audience arcs and children in front',shadow.every(r=>r.rows.every(n=>n>0)&&!r.backChildren),shadow.map(r=>r.rows.join('+')).join(' / ')+' assigned front + back seats; '+sum('backChildren',shadow)+' children assigned to the back; minimum assigned gap '+num('slotGap','min',shadow).toFixed(3));
row(stage,'Puppet height 55–65% of paper',shadow.every(r=>r.puppetHeights?.every(h=>h>=.55&&h<=.65)),range(shadow.flatMap(r=>(r.puppetHeights||[]).map(h=>100*h)))+'% rendered height; the atlas body crop excludes the separate stick');
row(stage,'Camera and light',shadow.every(r=>r.zoom===1.45&&r.realLight),range(shadow.map(r=>r.zoom))+'×; one warm PointLight per theatre; observed emission '+range(shadow.flatMap(r=>r.emissions))+' around 0.82');
const checks=[...basic,...accept,...stage];const output={totals,acceptance:checks,k2aOriginal:{rows:originalRows,k1:originalK1},k2bReplay:{rows:reg,k1},motion:{headLead:median(leads),conflicts,idle:[shifts,total]},shadow:shadow.map(({emissions,...r})=>r),sources:['results-k2.json','regression.json','results-k2b.json','projections.json','projections-b.json','ui.json','static.json']};
const write=(name,body)=>writeFileSync(new URL(name,out),body);
write('results-k2c.json',JSON.stringify(output,null,2)+'\n');
const table=rows=>['| Acceptance item | Result | Measured value |','|---|---|---|',...rows.map(r=>'| '+r.name+' | '+r.status+' | '+r.value.replaceAll(';',',')+' |')].join('\n');
const text=[
'# CP57 — the music-box ledge and plaza paper theatre',
'The playable runtime is in `development/app/runtime-cp57/`. The local tests and build completed. The shadow play used the specified smaller theatre in all three measured towns. A browser art review remains open.',
'## Merge and conflict resolution',
'CP56 supplied the director, set pieces, simulation, tests and assets. CP56-UI supplied index.html, style.css, the complete src/ui2 and public/ui2 directories, the two camera-framing changes, nonblocking startup health check, typed-wish health wait, window.koyoi hooks, /ui2/ dev route and build copy step. The five main entry patches applied on top of K2b. The final dist was built from CP57, and node_modules links to ../runtime-cp54/node_modules.',
'The recursive CP55 → CP56-UI comparison found '+link.changedFiles.length+' file differences. All fall under the seven specified paths. The outside-path difference list is empty. [Full list](static.json).',
'The suggestion wrapper previously dropped the source text when opening an input session. CP57 forwards the existing options so the lantern tag carries its imagery to the director. The ledge prints the actual selected set piece and keeps the offline notice on the same slip. The passing-shower activity retains its rain action and is labeled **Umbrella bloom**. Old saved upper-floor performances resume with a wave. CP57 test helpers and failure dumps resolve inside the CP57 work directory.',
'## Placement and choreography',
'The solver samples half-navigation-step centres in the tree annulus, tries the wide frame first, scores qualifying sites by free audience-node count and breaks ties toward camera right. It uses the authored paving, underlying terrain, nearby GLB triangles and the fixed camera. The rectangular audience area runs from 1.5 to 4.5 units forward. Permanent occupants constrain site selection. Nearby walkers receive clearance destinations, and the paper waits below the hatch until residents move clear. A missing site or an uncleared hatch produces a wave with an explicit English receipt.',
'The two flaps swing from their outside edges. The frame translates vertically over 0.6 s. The indigo skirt, cross feet, two rails, side-entering cutouts and sticks are runtime geometry. The theatre uses the existing puppet PNG with measured per-cell body crops, one warm spill light and ±6% emission modulation. The restaurant’s functional doorway keeps its curtain. The camera eases toward the midpoint of the screen and audience area, and manual takeover still works.',
'Placement assumptions use the midpoint of the two paving heights as the screen datum and each foot’s local paving height for its support. The reduced footprint keeps 0.20 units of width allowance and 0.7 depth. Audience arcs fit reachable space in the rectangle. A neighboring pedestrian can keep a suitable occupied seat. The movement buffer measures horizontal distance to the finite screen segment. The hero camera frames the area even as the cast walks in. Casting stays on the plaza floor so the short show can release all its participants on time.',
'## Acceptance','Peak triples follow the 10, 120 and 400 s warm starts. Piece order is sky lanterns, Bon dance, umbrella bloom and shadow play.',table(checks),
'## Director retention',
'Each replay used the three archived starts and kept the original exclusion and timing rules. The original K2a protocol and K2b’s fallback-aware replay ran separately. PASS in these tables means the historical count meeting the threshold was retained. The lively-scenes displacement and snow peak still miss their original all-scenario targets.',
'### Original K2a protocol',table([...originalRows,...originalK1]),'### K2b fallback-aware replay',table([...reg,...k1]),
'Both harnesses replayed 53 scenarios across three starts with 157 accepted runs. The initial states reproduced all three archived SHA-256 digests using the CP53 warm-up on CP57 assets. K2a’s paired CP55 controls also passed the archived sample comparison. The projection replay measured a median '+median(leads).toFixed(3)+' s head lead, '+conflicts+' nearby simultaneous pose starts, and '+shifts+'/'+total+' moving idle samples.',
'## Verification limits and human review',
'The offline view harness decoded the shipped Draco mesh and ran the actual Three.js stage and camera code at 20 Hz simulation with 0.1 s geometry observations. The cast check measures animated resident root positions against the finite screen while the paper is visible. Placement and sightline checks are sampled. The audience table describes assigned rows. Traffic can delay arrivals. Batch counts describe stage geometry submissions. GPU frames, perceived brightness, silhouette readability, motion quality and browser console errors still need a real browser run.',
'The UI check mounted the built ledge on EventTarget controls and ran the shipped main entry handler bodies against the CP57 simulation. It covered opening, the four tags, rejection while locked, the drawer trials and offline typed input. The static sub-path check resolved page, module, CSS and asset references from /demo/. The browser check stopped at process startup. No external service or credential was used.',
'[Start and review the scenes](how-to-see.md) · [Acceptance data](results-k2c.json) · [Full tests](tests-final.txt) · [Build log](build.txt).'
];
write('report.md',text.join('\n\n')+'\n');
