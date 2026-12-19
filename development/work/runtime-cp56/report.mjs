import {readFileSync,writeFileSync} from 'node:fs';
import {eventKind} from '../../app/runtime-cp56/src/scene-events.mjs';
const output=new URL('../../../outputs/koyoi-2.0-kernel/k2/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,output)));
const data=read('results-k2.json'),before=read('../k1/results-k1.json');
const med=a=>{a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
const rnd=n=>Number(n.toFixed(3)),range=a=>{a=a.filter(Number.isFinite);return Math.min(...a)===Math.max(...a)?String(rnd(a[0])):rnd(Math.min(...a))+'–'+rnd(Math.max(...a));};
const lines=['# K2a · Director measurement',''];
const table=(headers,rows)=>lines.push(...[headers,headers.map(()=> '---'),...rows].map(row=>'| '+row.map(s=>String(s??'NM').replaceAll('|','/')).join(' | ')+' |'),'');
const pairs=data.scenarios.map(x=>{
 const runs=d=>d.runs.filter(r=>r.id===x.id&&r.applied.accepted);
 const b=runs(data),a=runs(before),kind=eventKind(Object.fromEntries(a[0].applied.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])));
 const both=f=>[a,b].map(rows=>rows.length===3?med(rows.map(f)):null);
 const cb=data.cp55.filter(r=>r.id===x.id&&r.accepted!==false);
 return {id:x.id,label:x.label,kind,a,b,legacy:cb,greeting:x.plan?.resolution?.choice==='greeting',guard:x.plan?.resolution?.scopeGuard==='explicit-others-unchanged',
  moved:both(r=>r.n_moved[5]),react:both(r=>r.n_reacting[1]),peak:both(r=>r.t_peak),other:both(r=>r.besides_lead[1]),unlock:both(r=>r.t_unlock),
  full:[med(cb.map(r=>r.t_full)),med(b.map(r=>r.t_full))],arrive:med(b.map(r=>r.castSize?100*r.n_arrived[8]/r.castSize:null)),path:med(b.map(r=>r.longest)),cast:med(b.map(r=>r.castSize)),pool:med(b.map(r=>r.pool))};
});
const lively=pairs.filter(p=>['festival','market','supper','reunion'].includes(p.kind)),soft=pairs.filter(p=>['lantern','rain','snow','quiet'].includes(p.kind));
const eight=[...lively,...soft],town=[...eight,...pairs.filter(x=>x.kind==='music')],guards=pairs.filter(x=>x.guard),greetings=pairs.filter(x=>x.greeting);
const field=(list,key,k=1)=>list.map(x=>x[key][k]);
const rows=[],add=(name,before,after,ok)=>rows.push([name,before,after,ok?'PASS':'MISS']);
const thresholds=(list,key,test,k)=>field(list,key,k).filter(test).length;
for(const [list,t,label] of [[lively,14,'Festival, market, supper, reunion'],[soft,8,'Lantern, rain, snow, quiet']]){
 const summary=k=>range(field(list,'moved',k))+' · '+thresholds(list,'moved',n=>n>=t,k)+'/'+list.length;
 add(label+' · moved at 5 s ≥'+t,summary(0),summary(1),thresholds(list,'moved',n=>n>=t,1)===list.length);
}
add('Time to 90% of active peak ≤8 s',range(field(eight,'full',0)),range(field(eight,'full',1)),eight.every(p=>p.full[1]<=8));
add('Arrived at 8 s ≥70% of walking cast','No cue sheet',range(eight.map(x=>x.arrive))+'%',eight.every(x=>x.arrive>=70));
const maxAll=Math.max(...eight.flatMap(x=>x.b.map(r=>r.longest)));
add('Longest assignment ≤7.0 units','No cue sheet',range(eight.map(x=>x.path))+' · all-run max '+rnd(maxAll),eight.every(x=>x.path<=7));
const counts=Object.values(data.motion).map(m=>new Set(m.signatures).size);
add('Signatures per five repetitions ≥3 · festival / market / reunion','1 fixed layout each',counts.join(' / '),counts.every(c=>c>=3));
const personal=Math.max(...guards.flatMap(x=>x.b.map(r=>r.walkCastOutsideGuard)));
add('Unassigned bystanders cast on guarded wish =0',0,personal,personal===0);
const k1=[];
function krow(name,vals,ok,prev,extra=''){k1.push([name,...vals,ok?'PASS':'MISS',(ok||!prev)?'PASS':'MISS',extra]);}
for(const [name,list,key,test] of [['Town reactions ≥20 at 1 s',town,'react',v=>v>=20],['Greeting reactions ≥12 at 1 s',greetings,'react',v=>v>=12],['Scoped reactions outside lead ≤2',guards,'other',v=>v<=2],['First peak ≤12 s, full K1 window',town,'peak',v=>v<=12],['Moved ≥12 at 5 s, K1 town set',town,'moved',v=>v>=12]]){
 const values=[0,1].map(k=>field(list,key,k)),counts=values.map(v=>v.filter(test).length);
 krow(name,values.map((v,k)=>range(v)+' · '+counts[k]+'/'+list.length),counts[1]===list.length,counts[0]===list.length);
 if(counts[1]<counts[0])k1.at(-1)[4]='MISS';
}
const unlock=d=>d.runs.filter(x=>x.applied.accepted).map(x=>x.t_unlock).sort((a,b)=>a-b);
const quant=d=>{const a=unlock(d);return [med(a),a[Math.ceil(a.length*.9)-1],Math.max(...a)];};
const qu=quant(data);krow('Unlock median / p90 / max ≤9 / 12 / 15 s',[quant(before).join(' / '),qu.join(' / ')],qu.every((v,k)=>v<=[9,12,15][k]),true);
const zero=k=>pairs.filter(x=>x[k].every(r=>r.samples.every(a=>a[5]===0))).length;
krow('Scenarios with zero observed resident response =0',[zero('a'),zero('b')],!zero('b'),true);
const same=k1.filter(x=>x[4]==='PASS').length;add('Every K1 row retained or improved','7 rows',same+'/7',same===7);
table(['Acceptance row','CP55','CP56','Result'],rows);
lines.push('Each range spans scenario medians over three identical starts. A threshold must hold for every eligible scenario. Arrival uses the median of each run’s own arrived/cast ratio. Paths include the authored guest exit and weighted ground graph. A slot’s nominal path can differ from the distance actually traveled while yielding.','', '## Inherited K1 thresholds','');
table(['K1 row','CP55','CP56','Original target','No regression'],k1.map(r=>r.slice(0,5)));
lines.push('For inherited misses, the retention column compares the number of scenarios passing the unchanged K1 threshold. The original target still requires every eligible scenario to pass. Music stays in the original K1 population.','', '## Every director scenario','');
table(['Scenario','Kind','Eligible pool / cast¹','Moved at 5 s · 55 → 56','90% peak in s · 55 → 56','At slot at 8 s · 55 → 56¹','CP56 arrived at 8 s','Longest path¹','Missed K2 target'],eight.map(x=>[x.id,x.kind,x.pool+' / '+x.cast,x.moved.join(' → '),x.full.join(' → '),med(x.legacy.map(r=>r.legacyArrivedAt8))+'/'+med(x.legacy.map(r=>r.legacySlotsAt8))+' → '+med(x.b.map(r=>r.n_arrived[8]))+'/'+x.cast,rnd(x.arrive)+'%',rnd(x.path),[x.moved[1]<(lively.includes(x)?14:8)&&'5 s displacement',x.arrive<70&&'8 s arrival',x.full[1]>8&&'90% peak',x.path>7&&'path'].filter(Boolean).join(', ')||'—']));
lines.push('¹ CP55 counts live event slots at eight seconds. A 0/0 means the old scene exposed no event slots. CP56 uses the immutable walking cast. Arrival counts and denominators are independently aggregated, and the percentage uses the actual run-level ratios. Pool size, walking-cast size and longest path are separate three-start medians. Some eligible guests have no admissible slot after their authored exit. The per-run pool, cast, assigned locations, path lengths and quarter-second arrival counts are in the JSON.','', '## Misses and interpretation','');
if(lively.some(x=>x.moved[1]<14)||soft.some(x=>x.moved[1]<8))lines.push('The five-second displacement shortfalls are listed by input above. A nearby formation can leave an assigned walker within one unit of their independently moving control. Guests can still be sitting up or following their exit clip. An exit alone can use the seven-unit path budget. The director leaves an unassignable resident out of the walking cast.','');
if(eight.some(x=>x.full[1]>8||x.arrive<70))lines.push('Late formation samples include exit travel, waiting for occupied ground, and the crowd solver’s turn and yield time. The cue’s peak and arrival beats are scheduled targets. The reported times come from sampled resident roots.','');
const missed=town.filter(x=>x.peak[1]>12||x.moved[1]<12);
table(['Inherited threshold missed','First peak later than 12 s','Fewer than 12 moved at 5 s'],missed.map(x=>[x.id,x.peak[1]>12?x.peak[1]:'—',x.moved[1]<12?x.moved[1]:'—']));
lines.push('K1 peak searches the full 90-second window, including departures, returns and later daily routes. The small music scene retains its two walking children and the fox.','', '## Motion projection and variety','');
const ms=Object.values(data.motion),heads=ms.flatMap(m=>m.headLeads),idle=ms.reduce((n,m)=>n+m.idle.total,0),shift=ms.reduce((n,m)=>n+m.idle.shift,0),conflicts=ms.reduce((n,m)=>n+m.collisions,0);
table(['Projection measure','Measured','Result'],[['Median head lead before first projected step',rnd(med(heads))+' s · '+heads.length+' observed goal starts',med(heads)>=.25-1e-8?'PASS':'MISS'],['Nearby same-tick identical pose starts',conflicts+' pairs / '+ms.reduce((n,m)=>n+m.startsCount,0)+' starts',conflicts?'MISS':'PASS'],['Idle standing resident-ticks with nonzero projected shift',shift+' / '+idle+' · '+rnd(shift*100/idle)+'%',shift===idle?'PASS':'MISS']]);
if(conflicts)lines.push('The onset check still found coincident projected poses within two units. It observes all four layers across repeated handoffs, including inherited personal and guest poses. Per-scene counts are in projections.json.','');
lines.push('Five consecutive submissions of each kind share one progressing world per sequence. Starts are sampled at 20 Hz. Numerical projections describe the joint offsets requested by the view. This run did not capture browser pixels.','', '## Protocol and implementation choices','',
'The offline harness runs CP55 and CP56 separately against deterministic no-input controls from each original CP55 snapshot. The three initial SHA-256 hashes are checked, and every accepted CP55 sample is compared with the frozen K1 trace. Seeds and warmups are 62417 at 10 and 120 seconds, and 90210 at 400 seconds. '+data.scenarios.length+' scenarios × three starts yielded '+unlock(data).length+' accepted runs. The two unavailable parcel attempts retain their original exclusion. Recorded empty plans stay excluded. Each simulation runs at 20 Hz with paired root measurements at 4 Hz. Both active windows end at the exact simulation-clock entry into closing. CP55’s changing live slots are recorded at eight seconds as a supplemental observation. CP55 supplied no director cue-sheet path, arrival denominator, or signature field.','',
'The route cost is the shortest weighted ground route from the actor’s current grid node, plus its initial offset and any required authored guest-exit distance. Formation placement uses registered stage entities, the existing counter/rest hints and navigation support. The existing downsampled bicycle and animal no-stop mask, portal clearances and crowd checks apply. Ground navigation excludes stairs, rail and occupied static footprints. This is a ground support check, not a rendered sightline test against every facade. Greedy matching gives queue heads first choice and uses cost-reducing swaps, breaking equal-cost path crossings using endpoint segments.','',
'For ordinary daily motion, the visual body yaw and first rendered step have a pre-roll over the original root trajectory. Director-controlled ground walkers also wait physically for their start. Authored exits, personal jobs and handoffs retain their own timing. Staggers resolve on simulation ticks with a fractional phase inside each tick. The first six walking entries in distance-to-focus order supply the IDs in the signature. A local stage is used only when it satisfies all cost and spacing constraints.','');
const refs=(f,needle)=>{const a=readFileSync(new URL('../../app/runtime-cp56/src/'+f+'.mjs',import.meta.url),'utf8').split('\n');const i=a.findIndex(l=>l.includes(needle));if(i<0)throw Error(needle);return 'src/'+f+'.mjs:'+(i+1);};
table(['Behavior','Constants and units','CP56 source'],[
 ['Slot spacing and route bounds','0.62 minimum spacing, 1.3–7.0 path units',refs('director','const spacing=')],
 ['Local stage','1.3–2.5 path units toward focus',refs('director','cost<=2.5')],
 ['Cast onset','0.65 s distance ordering + ≤0.15 s jitter',refs('director','const startAt=')],
 ['Speed','6.5 s travel target, 1.0–1.35 cruise, child +0.1, hush ×0.75, festive ×1.1 capped at 1.45',refs('director','let speed=')],
 ['Cue timing','6.5 s peak, 8 s release, arrivals estimated per cast member',refs('director','const beats=')],
 ['Turn and step','0.12 / 0.25 s',refs('living-motion','if(age>=.12)')],
 ['Dip and settle','0.03-unit dip for 0.12 s, 0.4 s settle',refs('living-motion','dip:pre')],
 ['Start separation and attention','2.0-unit pose separation, 1.2-unit passing gaze for ≤1 s',refs('living-motion','const clash=')],
 ['Idle','≤0.015 lateral offset, 3–5 s period, gaze changes at 4–9 s intervals',refs('living-motion','const period=')],
 ['Snapshots','4 Hz metrics, 20 Hz fixed-step simulation', 'measure-k2.mjs']]);
lines.push('## All 53 paired cases','');
table(['Case','Accepted','1 s reacting · 55 → 56','5 s moved · 55 → 56','K1 first peak s · 55 → 56','Unlock s · 55 → 56'],pairs.map(x=>[x.id,x.b.length+'/3',...[x.react,x.moved,x.peak,x.unlock].map(v=>v.map(n=>n??'NM').join(' → '))]));
lines.push('The CP55 replay matches the archived K1 observations. Reports and scripts use only local assets. See [raw results](results-k2.json), [measurement](measure-k2.mjs), [test changes](changed-tests.md), [test output](tests-final.txt) and [main entry edits](main-edits.md).','');
const testLog=readFileSync(new URL('tests-final.txt',output),'utf8');
const totals=['tests','pass','fail'].map(key=>testLog.match(new RegExp('^# '+key+' (\\d+)','m'))?.[1]);
if(totals.every(v=>v!==undefined))lines.push('## Verification','',
 'The CP56 suite ended with '+totals[1]+' of '+totals[0]+' tests passing and '+totals[2]+' failures. The offline production build succeeded. Its generated dist directory was removed after verification. CP56 uses the requested relative node_modules symlink. The page entry, stylesheet and main module compare byte-for-byte with CP55.','');
writeFileSync(new URL('report.md',output),lines.join('\n'));
