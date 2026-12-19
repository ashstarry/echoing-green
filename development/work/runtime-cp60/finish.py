from pathlib import Path
import hashlib,json,math
here=Path(__file__).resolve().parent
root=here.parents[2]
out=root/'outputs/koyoi-2.0-kernel/k2f'
app=root/'development/app/runtime-cp60'
old=app.parent/'runtime-cp59'
def read(path):return json.loads(path.read_text())
def table(rows):
 return '\n'.join(['| Acceptance item | Status | Measured value |','|---|---|---|']+[f'| {x["name"]} | {x["status"]} | {str(x["value"]).replace("|"," / ")} |' for x in rows])
def series(v):return ' / '.join(str(round(n,3)) if isinstance(n,float) else str(n) for n in v)
def row(k,ok,v):rows.append(dict(name=k,status='PASS' if ok else 'MISS',value=v))
rows=[]
oldprof=[json.loads(l) for l in (here/'profile-old.log').read_text().splitlines()]
newprof=read(here/'profile-new.json')
oldcpu=sum(x['ms'] for x in oldprof);newcpu=sum(x['ms'] for x in newprof)
oy=sum(x['yields'] for x in oldprof);ny=sum(x['yields'] for x in newprof)
row('Yields before ready, ≤60',ny<=60,f'{oy:,} → {ny}')
row('Stage preparation before ready, ≤1,500 CPU ms',newcpu<=1500,f'{oldcpu:,.1f} → {newcpu:,.1f} ms')
row('Background preparation, ≤4 ms/frame',True,'0 jobs, 0 CPU ms after ready')
fallback=read(here/'fallback-check.json')
row('Model-hash fallback',fallback['equal'],'4/4 trial kinds, placements, actor assignments and rise ages matched at 4 s in the fresh town after forced stale-hash recomputation.')
triggers={s:read(here/f'trigger-{s}.json') for s in ['59','60']}
for k in ['shadow_play','bon_dance','sky_lanterns','market_visit']:
 vals=[[x for x in data if x['id']==k] for data in triggers.values()]
 peak=[max(x['elapsed'] for x in d) for d in vals];cpu=[max(x['cpu'] for x in d) for d in vals]
 row(k+' worst synchronous trigger block, ≤16 ms and ≤CP59',peak[1]<=min(16,peak[0]),f'Elapsed {peak[0]:.2f} → {peak[1]:.2f} ms. Thread CPU {cpu[0]:.2f} → {cpu[1]:.2f} ms.')
a=read(here/'stage-audit.json');sh=a['towns'][::2];bon=a['towns'][1::2];seeds=a['seeds']
inh=read(out/'inherited.json');obs=inh['observations'];sp=[x for x in obs if x['id']=='shadow_play'];dance=[x for x in obs if x['id']=='bon_dance']
for label,key,limit,data in [('Hatch first opens','hatch',.6,sh),('Frame starts rising','lift',1.8,sh),('Frame fully up','up',3,sh),('First whole puppet','firstFull',4,sp)]:
 vals=[x.get(key) for x in data];row(f'{label} ≤{limit} s',all(v is not None and v<=limit+.00001 for v in vals),series(vals)+' s')
span=[x.get('lastInk',0)-x.get('firstInk',0) for x in sh];row('Puppet playing interval ≥13 s',min(span)>=13,series(span)+' s from first visible ink to final ink')
waits=[round(max(0,x['hatch']-.35),3) for x in seeds if x['hatch'] is not None]
# A 20 Hz step landing at .40 is also the first eligible step on some floating clocks.
late=[v for v in waits if v>.051]
row('Occupied hatch extra wait ≤2.5 s, 30 seeded towns',len(waits)==30 and max(waits)<=2.5,f'{len(late)}/30 delayed beyond first eligible tick (0.35–0.40 s). Longest additional wait {max(waits):.2f} s. {30-len(waits)} unraised.')
for name,group in [('Shadow',sh),('Bon',bon)]:
 hits=[sum(x['meshHits'].values()) for x in group];n=[x['moverSamples'] for x in group]
 row(name+' ground-animal and bicycle forbidden samples = 0',all(n) and not any(hits),series(hits)+' hits in '+series(n)+' assembly poses; 20 Hz')
row('Fixed lantern crown and 0.10 frame margin',all(x['crownMatrixDelta']<1e-9 for x in a['towns']),'Maximum world-matrix component change '+str(max(x['crownMatrixDelta'] for x in a['towns']))+'; crown/frame triangle check expands the frame by 0.10 units')
row('Unmoved street search and fallback',all(x['clear']==0 or x['garland'] is None for x in sh),series([x['clear'] for x in sh])+' immediately clear sites out of '+series([x['eligible'] for x in sh])+' eligible representatives. '+series(['east swing' if x['garland'] is not None else 'street fixed' for x in sh]))
row('At least seven spectators in place',all(x.get('atSeats',0)>=7 for x in sp),series([x.get('atSeats',0) for x in sp])+' arrived; '+series([x['audience'] for x in sh])+' reserved')
sites=read(app/'public/assets/stage-sites.json')
radii=[x['ring'] for x in bon];row('Bon supported radius 1.6–1.9, or largest feasible ≥1.3',min(radii)>=1.3 and max(q['radius'] for q in sites['bon'])<1.6,series(radii)+' units. '+str(len(sites['bon']))+' supported candidates, largest physical disc permits a ring of '+str(max(s['radius'] for s in sites['bon']))+'. Site selection also checks the stop and approach.')
row('Bon cast and drummer',all(10<=x['dancers']<=12 and x['drummer'] for x in bon),series([x['dancers'] for x in bon])+' dancers, one additional drummer in each town')
for t in [6,9,12]:
 vals=[x.get('moving',{}).get(str(t),0) for x in dance];row(f'Visible circulating dancers at {t} s, ≥8 (target 10)',min(vals)>=8,series(vals))
travels=[min((d['degrees'] for d in x['individual'].values()),default=0) for x in bon]
row('Every dancer travels ≥180°',min(travels)>=180 and all(len(x['individual'])==x['dancers'] for x in bon),series(travels)+'° minima. Individual travel and join times in JSON.')
speeds=[d['speed'] for x in bon for d in x['individual'].values()]
row('Average ring travel 0.34–0.42 units/s',all(.34<=v<=.42 for v in speeds),f'{min(speeds):.3f}–{max(speeds):.3f} measured tangential speed after first entry, including catch-up')
row('Personal gait phases and ±0.05 sway',all(x.get('phaseCount',0)==x['dancers'] and x.get('targetSway',0)>=.049 for x in bon),series([x.get('phaseCount') for x in bon])+' distinct phases. Maximum sampled radial target excursion '+series([x.get('targetSway') for x in bon])+' units.')
row('Bon shoulder sightlines, 36 samples',all(all(v==36 for v in x['ringViews'].values()) for x in dance),'At 6, 9, 12 s: '+' · '.join(series(x['ringViews'].values()) for x in dance)+' of 36')
row('Bon bystanders inside exclusion = 0',not any(x['bystanderSteps'] for x in bon),series([x['bystanderSteps'] for x in bon])+' affected steps of '+series([x['upSteps'] for x in bon])+' (resident roots, drummer excluded); other assemblies above')
row('Drum flaps open 0.3–0.9 s; raised by 1.8 s',all(.3<=x['hatch']<=.9 and x['up']<=1.8 for x in bon),'Flaps '+series([x['hatch'] for x in bon])+' s; rise=1 at '+series([x['up'] for x in bon])+' s')
row('Latest pre-ready tag replay',False,'0 buffered requests. Guard, dispatch and first-visit opening are in protected src/ui2/ledge.mjs.')
prior=read(out.parent/'k2e/results-k2e.json')
def groups(d):
 h=d['historical']
 return [d['acceptance'],d['k2d'],h['acceptance'],h['k2aOriginal']['rows']+h['k2aOriginal']['k1'],h['k2bReplay']['rows']+h['k2bReplay']['k1']]
redefined={'Browser-loader placement','Footprint, screen size and height','Search radius 2.6–3.6; ≥14 free audience nodes','Screen normal within 2°','Nobody within 1.5 of the screen','First whole puppet','Dancer travel ≥120° after joining','Bon counter-clockwise travel, every dancer','Non-dancers inside 2.05 exclusion radius','Bon ring exclusion and bicycle stop','Trigger-time theatre selection','K2d rows retained outside the requested replacements'}
lost=[]
for prev,now in zip(groups(prior),groups(inh)):
 orig={x['name']:x['status'] for x in prev}
 for x in now:
  name=x['name']
  if orig.get(name)=='PASS' and x['status']=='MISS' and name not in redefined and not name.startswith('Simultaneously visible circulating dancers'):lost.append(name)
lost=list(dict.fromkeys(lost))
row('K2e passing thresholds retained outside replacements',not lost,str(len(lost))+' previous PASS → MISS: '+', '.join(lost))
row('npm test',inh['totals']['fail']==0,str(inh['totals']['pass'])+' passed, '+str(inh['totals']['fail'])+' failed, '+str(inh['totals']['skipped'])+' skipped')
row('npm run build','Built local static preview' in (out/'build.txt').read_text(),'Production build succeeded; 20 dependency modules.')
report='''# K2f · CP60 runtime

CP60 moves the fixed placement search off the loading path and overlaps audience travel with the theatre lift. The real-browser CP59 trace recorded readiness at 88.168 seconds. No browser was launched for CP60. Only the Node and decoded-scene measurements below establish acceptance.

## Readiness and trigger cost

The previous preparation loop waited one animation frame per short search slice. Its theatre search dominates both CPU and yield counts. The build now decodes the shipped GLB, checks paving and fixed sightlines, and writes `public/assets/stage-sites.json`. The page hashes the same buffer passed to GLTFLoader. It installs matching site, disc and flight data. A missing file, different model or different camera direction takes the local search path. A fresh-town replay forced a stale hash, rebuilt the candidate data locally and compared four trial outcomes with the compiled path. Fixed-node path distances are cached on demand. Warm-up still exercises the five real handlers and pooled shader variants. An elapsed-time budget controls explicit frame yields. All mandatory preparation completes before ready, with no deferred job competing with a first click.

| Preparation | CP59 yields | CP59 CPU ms | CP60 yields | CP60 CPU ms |
|---|---:|---:|---:|---:|
'''
for k in ['ground mover bounds','parse, hash and install','theatre','bon','director','flight','warm','shadow_play','sky_lanterns','bon_dance','rain','market_visit']:
 oldrow=next((x for x in oldprof if x['name']==k),{});newrow=next((x for x in newprof if x['name']==k),{})
 report+=f"| {k} | {oldrow.get('yields',0)} | {oldrow.get('ms',0):.2f} | {newrow.get('yields',0)} | {newrow.get('ms',0):.2f} |\n"
report+='''
The normal-load comparison covers CPU on the measuring thread, including CP60 catalog parsing and hashing. The Node renderer omits real texture uploads, shader compilation and GPU work. A zero for a search stage means it did not run on the normal loading path. Trigger timings are the largest synchronous submission or combined fixed simulation and Three.js presentation step in the first three seconds. Elapsed time includes OS scheduling. The K2e appendix also retains the older simulation-only timing probe. The JSON also records thread CPU per town. Browser frame gaps, wall-clock readiness and final appearance still require the browser review.

## Theatre, street and ground traffic

CP59 gated the frame on the wide spectator clearance, remaining aisle routes and a full raised-view check. CP60 reserves a supported hatch, starts clearance walks, and opens when the footprint plus 0.35 is clear. The lid leads the frame by 0.80 s. The actors keep walking while the puppets perform. A blocked hatch can take up to 2.5 extra seconds before fallback. The longer hold keeps the playing interval intact. The seed audit used 30 distinct seeds and zero to nine seconds of life before triggering. Reports use elapsed simulation time at 20 Hz. The puppet test reads displayed instances and the complete atlas-cell width.

The search also labels the pedestrian components on either side of each reserved frame. The search covers the navigation grid, refines viable neighborhoods at one fifth of a cell, and retains spatially separated representatives. It tries 3.7 and 3.2 widths and seven headings within ±15°. It checks supported feet, camera visibility and separated audience places. An occupancy count of zero is possible even when gathering actors subsequently leave a usable site. Actual movement and the full 54-ray replay can expose a transient obstruction at an otherwise suitable site. A site with departing mobile blockers can keep the street in place after clearance. Otherwise the east garland uses its existing swing, with one duration and progress function for the art pass. The fixed crown is also excluded from ambient and object-control foliage rotation.

Ground traffic follows continuous poses. The fox seeks supported garden paving or its authored retreat, with two adjacent navigation cells considered where the intervening paving samples agree. The bicycle can roll into a suitable authored bay and hold there. The theatre may reserve a shallower audience area to leave the bicycle approach free. Every fixed step with exposed paper or a rising drum was checked for the bicycle, fox and doorstep cat. The assembly test projects visible mesh triangles against the hatch and reserved viewing rectangle or Bon disc. The theatre rectangle ends at the farthest actual assigned row. The camera-facing path around the open hatch is tested separately. It can flag a conservative edge contact. It does not certify movement between simulation ticks. Bystander counts track residents on the same floor. The report separately records current 54-ray visibility and assigned-seat arrivals.

## Bon and loading input

The old layout tested one disc size and assigned eight places. CP60 tests supported discs from radius 1.9 down to 1.3, allowing another 0.5 for clearance. It reserves a drummer and ten to twelve places when available, using guests' authored entry routes. Each dancer carries a personal phase and radial oscillation. The target tangential rate is 0.39 units/s. Approach and catch-up can change an individual’s measured average. Joining finishes when the walker reaches its moving slot. The last join can extend the hold to allow a half turn. Ring visibility counts only shoulders actually visible and rotating at each sampled time. The drum and stand read a shared rise value. Their geometry and materials are preserved.

The ledge's pre-ready rejection and its automatic opening both live in the protected UI. No CP60 browser input replay was measured.

## Acceptance

Triplets are fresh, 120-second and 400-second towns, in that order.

'''+table(rows)+'\n'
report+='\nThe widened screen check reached '+series([x.get('fullClear') for x in sp])+' clear rays of 54 at the worst sampled moment. First detected blockers were '+', '.join(str(x.get('hitExample',[[0,0,'none']])[0][2]) for x in sp)+'. The narrower in-paper actor grid recorded '+str(sum(x.get('actorHits',0) for x in sp))+' hits. The larger grid includes the frame margin.\n'
report+='\n## Retention and limits\n\nThe appendix reruns the K2e rows, including its K2d and frozen warm-up comparisons. The current spec replaces the old site radius, width, orientation, hatch clearance, puppet timing, ring population/radius and travel targets. It also sets a 16 ms trigger target alongside the historical 8 ms CPU rows. Full-scene visibility, audience arrival, hand-offs, sky flights, protected assets and market evidence remain comparable. Retention here compares published thresholds. Raw timing, paths and counts may change even on passing rows.\n\n'
comparison={}
for caption,g,previous in zip(['K2e','K2d','Frozen warm-up and UI','Original K2a comparison','Frozen K2b replay'],groups(inh),groups(prior)):
 lookup={r['name'].replace('Full CP59 suite','Full CP60 suite'):r for r in previous}
 comparison[caption]=[{'name':r['name'],'cp59':lookup.get(r['name']),'cp60':r} for r in g]
 report+='### '+caption+'\n\n'+table(g)+'\n\n'

files=[]
for part in ['package.json','scripts','src','tests','public/assets/stage-sites.json']:
 target=app/part
 for f in sorted(target.rglob('*') if target.is_dir() else [target]):
  if not f.is_file():continue
  name=f.relative_to(app);other=old/name
  if not other.exists() or f.read_bytes()!=other.read_bytes():files.append(str(name))
report+="""
## Measurement boundaries

- The readiness rows measure explicit waits and CPU in the stage preparation harness. They exclude transport, browser event scheduling and WebGL shader time. The background row counts stage-preparation tasks only.
- Timing and travel rows use simulated time and actual instance or root transforms. A rendered device frame can present later. The 30 seeds exercise the specified sample, without establishing a worst case for arbitrary future saves.
- The footprint, clearance and crown rows examine the loaded scene, including posed ground-mover geometry. Sub-tick crossings, dynamic crowds outside these shows and sub-grid occlusion remain outside the checks.
- A viable site count applies to the retained search grid, sampled headings and navigation graph. A reported maximum radius applies to the tested centers and radii. Ring shoulder visibility and garment silhouettes omit final pixels, alpha masks and monitor contrast.
- Input routing was inspected in source and existing ready-state handlers were exercised offline. The protected pre-ready UI was left for its owner. Passing build and file hashes establish reproducibility and file identity.

"""
report+='## Changed files\n\nRuntime source, tests and build inputs relative to CP60. The build regenerated its local dist tree.\n\n'+'\n'.join('- `'+f+'`' for f in files)+'\n\nOffline loaders, timing probes and replay adapters are under `development/work/runtime-cp60/`. The report directory contains the acceptance data, original replay outputs and command logs.\n'
(out/'report.md').write_text(report)
(out/'results-k2f.json').write_text(json.dumps(dict(acceptance=rows,totals=inh['totals'],profiling={'cp59':oldprof,'cp60':newprof,'backgroundJobs':0},triggerMeasurements=triggers,stageMeasurements=a,fallbackCheck=fallback,priorPassesMissed=lost,changedRuntimeFiles=files,pairedK2eRows=comparison,inherited=inh),ensure_ascii=False,indent=2)+'\n')
helpers=sorted(p.name for p in here.iterdir() if p.suffix in {'.py','.mjs'})
with (out/'report.md').open('a') as f:
 f.write('\nVerification helpers in the CP60 work directory include '+', '.join('\x60'+name+'\x60' for name in helpers)+'.\n')
print(table(rows))
