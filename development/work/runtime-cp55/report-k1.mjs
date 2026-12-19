import {readFileSync,writeFileSync} from 'node:fs';
import {eventKind} from '../../app/runtime-cp55/src/scene-events.mjs';
const out=new URL('../../../outputs/koyoi-2.0-kernel/k1/',import.meta.url);
const read=(path)=>JSON.parse(readFileSync(new URL(path,out)));
const before=read('../baseline/results.json'),after=read('results-k1.json');
const ok=(data,id)=>data.runs.filter(r=>r.applied.accepted&&(!id||r.id===id));
const sorted=a=>a.filter(Number.isFinite).sort((a,b)=>a-b);
const median=vals=>{const a=sorted(vals);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
const p90=a=>sorted(a)[Math.ceil(a.length*.9)-1];
const cases=after.scenarios.map(x=>{
 const a=ok(before,x.id),b=ok(after,x.id);
 const kind=eventKind(Object.fromEntries(b[0].applied.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])));
 const group=['festival','market','supper','lantern','reunion','music','rain','snow','quiet'].includes(kind)?kind:null;
 const mid=(r,f)=>r.length===3?median(r.map(f)):null;
 return {...x,group,b,scoped:x.plan?.resolution?.scopeGuard==='explicit-others-unchanged',greeting:x.plan?.resolution?.choice==='greeting',
 reacts:mid(b,r=>r.n_reacting[1]),others:mid(b,r=>r.besides_lead[1]),
 moved:[mid(a,r=>r.n_moved[5]),mid(b,r=>r.n_moved[5])],
 peak:[mid(a,r=>r.t_peak),mid(b,r=>r.t_peak)],unlock:[mid(a,r=>r.t_unlock),mid(b,r=>r.t_unlock)]};
});
const town=cases.filter(x=>x.group),greets=cases.filter(x=>x.greeting),guards=cases.filter(x=>x.scoped);
const unlock=ok(after).map(x=>x.t_unlock),prior=ok(before).map(x=>x.t_unlock);
const zero=cases.filter(x=>x.b.every(r=>r.samples.every(row=>row[5]===0)));
const failPeak=town.filter(x=>x.peak[1]>12),failMove=town.filter(x=>x.moved[1]<12);
const range=a=>Math.min(...a)===Math.max(...a)?String(a[0]):Math.min(...a)+'–'+Math.max(...a);
const lines=['# K1 · Instant ensemble','',
 'CP55 adds an immediate in-place cast response and releases the foreground lock by eight simulated seconds. Movement still peaks late in many scenes. The fixed navigation, slot selection and authored routes remain in use.','',
 '## Acceptance',''];
function table(headers,rows){for(const row of [headers,headers.map(()=> '---'),...rows])lines.push('| '+row.map(c=>String(c??'NM').replaceAll('|','\\|')).join(' | ')+' |');lines.push('');}
table(['Measure','Target','CP55 measured','Result'],[
 ['Town reacting at 1 s','≥20 / 32',range(town.map(x=>x.reacts))+' / 32',town.every(x=>x.reacts>=20)?'PASS':'MISS'],
 ['Unsupported or greeting reacting at 1 s','≥12 / 32',range(greets.map(x=>x.reacts))+' / 32',greets.every(x=>x.reacts>=12)?'PASS':'MISS'],
 ['Scoped reacting at 1 s, excluding lead','≤2',Math.max(...guards.map(x=>x.others)),guards.every(x=>x.others<=2)?'PASS':'MISS'],
 ['First time of peak movement, town','≤12 s',range(town.map(x=>x.peak[1]))+' s · '+(town.length-failPeak.length)+'/'+town.length+' pass',failPeak.length?'MISS':'PASS'],
 ['Moved at 5 s, town','≥12',range(town.map(x=>x.moved[1]))+' · '+(town.length-failMove.length)+'/'+town.length+' pass',failMove.length?'MISS':'PASS'],
 ['Unlock, median / p90 / maximum','≤9 / ≤12 / ≤15 s',[median(unlock),p90(unlock),Math.max(...unlock)].join(' / ')+' s',median(unlock)<=9&&p90(unlock)<=12&&Math.max(...unlock)<=15?'PASS':'MISS'],
 ['Scenarios with zero resident response','0',zero.length,zero.length?'MISS':'PASS']
]);
lines.push('Town and greeting ranges are the minimum and maximum of the three-start median for each eligible scenario. A row passes only if every eligible scenario meets its threshold. Unlock pools all accepted runs, with nearest-rank p90. CP54 measured '+[median(prior),p90(prior),Math.max(...prior)].join(' / ')+' s on that basis. The brief’s 65 s figure describes the fireworks case. The pooled CP54 maximum also includes slower non-fireworks runs.','','## Movement misses','',
 'Displacement requires more than one full model unit of separation from the control. A greeting, head turn or change of goal can register immediately without contributing to that count. Slot assignments and yielding continue after the one-second opening. Music sends two children to the guitarist, lantern uses carriers, and quiet and weather use their existing participant and shelter rules.','',
 'The peak includes the full 90-second baseline window. It can occur during dispersal or later differences in daily routes. Active-scene duration alone does not bound the time of maximum separation. The table lists every failed scenario median.','');
table(['Input','Scene','Peak later than 12 s','Fewer than 12 moved at 5 s'],town.filter(x=>failPeak.includes(x)||failMove.includes(x)).map(x=>[x.id,x.group,failPeak.includes(x)?x.peak[1]+' s':'—',failMove.includes(x)?x.moved[1]:'—']));
lines.push('## Paired scenario results','','Each arrow goes from CP54 to CP55. Reaction counts use the new CP55 pose-aware projection. CP54 did not record it. NM means fewer than three available starts.','');
const pair=a=>a.map(x=>x??'NM').join(' → ');
table(['Scenario','Input','Eligible runs','Reacting at 1 s','Moved at 5 s','First peak (s)','Unlock (s)'],cases.map(x=>[x.id,x.label,x.b.length+'/3',x.reacts,pair(x.moved),pair(x.peak),pair(x.unlock)]));
lines.push('## Method and scope','',
 'Replayed all 53 baseline cases at seed 62417 warmed for 10 and 120 seconds and seed 90210 warmed for 400 seconds. All 159 attempts used the original 20 Hz simulation and 4 Hz samples. '+unlock.length+' were accepted. The two unavailable parcel attempts retain their original train-readiness exclusion. Its single accepted result was '+ok(after,'suggest-parcel')[0].t_unlock+' s to unlock. Both empty recorded plans remain excluded exactly as in CP54. The empty unsupported-reply branch is covered separately by a unit test.','',
 'The full warmed state of each CP55 start matches its independently hashed CP54 counterpart. The no-input control and its replay use the same initial world as each treated run. Movement uses the unchanged greater-than-one-unit root threshold. Reacting counts the union of different pose, activity, goal, or root position (numerical position tolerance 1e-8). The pose projection includes the active ensemble pose, action clock, cancel blend, gaze, gesture and umbrella state. Pending staggers do not count as active poses. The scope check counts differences outside the specified lead directly. Zero response means no observed resident difference in any sample of any accepted run of that scenario. The five baseline greeting cases had zero median displaced residents at five seconds.','',
 'These are headless simulation observations. Free-text runs use the frozen reply with zero network delay. They do not measure browser pixel onset, frame rate, speaker output, or real-world model latency.','',
 '## Implementation choices and constants','');
const refs=(f,needle)=>{const s=readFileSync(new URL('../../app/runtime-cp55/src/'+f+'.mjs',import.meta.url),'utf8');const idx=s.split('\n').findIndex(l=>l.includes(needle));if(idx<0)throw Error(needle);return 'src/'+f+'.mjs:'+(idx+1);};
table(['Behavior','Choice','CP55 source'],[
 ['Listening','ID/session stagger 0.15–0.45 s, release on reply or 4.5 s',refs('ensemble','const listening=')],
 ['Listening sound','Five pentatonic sine plucks, 0.035 peak gain per voice, last tail ends before 0.8 s',refs('event-sfx','[392,440')],
 ['Curtain','0–0.6 s stagger, 1.6–3 s reaction, 1.5 s local watch inside 3 units',refs('ensemble','const start=listening')],
 ['Ripple','Left-to-right over 1.2 s, 0.5 s pulse including eased edges, peak +60%, guard scales the boost to 40%',refs('ensemble','const age=s.time-r.startedAt')],
 ['Mood and scope','A single explicit resident/object or preservation guard suppresses the cast. A greeting receipt uses the front-facing cast.',refs('ensemble','q.scoped=')],
 ['Stage geometry','Use camera right across the fixed town, real lamp instances, owned light materials, local light groups and the home window',refs('life-view','const horizontal=')],
 ['In-place poses','Apply and restore visual joint offsets each frame. Child greeting uses one 0.6 s visual hop, without moving the navigation root.',refs('ensemble-view','const hop=')],
 ['Active','Festival 18, market/supper/rain/snow 16, lantern/reunion 14, music 12, quiet 10 seconds',refs('scene-events','const activeLengths')],
 ['Gather / close','User wish gather 1 s, close 3 s. Internal and ambient timelines retain their existing durations. Unspecified recipe lengths retain their prior total execution budget.',refs('scene-events','function timingFor')],
 ['Replacement','Queued wish handoff uses 0.45 s, allowing precipitation fade and a first burst by 0.6 s. Replacement with no next scene closes within 2 s.',refs('scene-events',"if(e.phase==='closing'){if(next)")],
 ['Navigation','Cruise targets 1.0, children 1.1. Turns, yielding, arrival deceleration, paired walking and authored clip gates still apply. Elders and tray/steamer carriers retain their ordinary speed.',refs('ensemble','function wishSpeed')],
 ['Recipe clock','Foreground pose time uses 1.3 times the established recipe pace. Travel and handoff readiness gates still apply.',refs('interaction-sequence','adapter.poseRate')],
 ['Fireworks','Nine bursts from 0.5 through 16.5 s, two seconds apart. Launch leads bloom by 0.45 s.',refs('firework-score','export const FIREWORK_BURSTS')],
 ['Input ownership','Unlock at 8 s, or after a single lead completes its key step with a 3 s floor. The background work monitor remains active.',refs('input-session','if(age>=8')]
]);
lines.push('See [changed tests](changed-tests.md), [final test output](tests-final.txt), [paired results](results-k1.json), and the [offline measurement](measure-k1.mjs).');
writeFileSync(new URL('report.md',out),lines.join('\n')+'\n');
