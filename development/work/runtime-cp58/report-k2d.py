from pathlib import Path
import json, math
out=Path(__file__).resolve().parents[3]/'outputs/koyoi-2.0-kernel/k2d'
def read(name):return json.loads((out/name).read_text())
legacy=read('legacy-acceptance.json'); obs=read('scene-observations.json'); ui=read('ui.json');prev=json.loads((out.parent/'k2c/results-k2c.json').read_text())
assert len(obs)==12 and legacy['totals']['fail']==0
rows=[]
def row(name,ok,value): rows.append(dict(name=name,status='PASS' if ok else 'MISS',value=str(value)))
def series(items,k,n=3):return ' / '.join(str(round(r[k],n)) for r in items)
ids=['shadow_play','sky_lanterns','bon_dance','rain']
sh,sky,bon,rain=[[r for r in obs if r['id']==k] for k in ids]
row('Browser-loader placement',all((r['width'],r['height'])==(3.7,1.5) and r['rise'] for r in sh),'3.7 × 1.5 in three towns. First lift at '+series(sh,'rise')+' s')
row('Static screen grid, 8-unit rays',all(r['clearRays']==28 for r in sh),series(sh,'clearRays')+' clear of 28')
row('Moving cast and prop screen grid',all(r['actorHits']==0 for r in sh),str(sum(r['actorHits'] for r in sh))+' intersections in '+str(sum(r['actorRays'] for r in sh))+' sampled rays')
row('Reeled kite and kite child in the audience',all(r['kiteAudience'] for r in sh),str(sum(r['kiteAudience'] for r in sh))+'/3 audience assignments. Full reel leaves 9% of the authored tether vector.')
row('Peak screen share of desktop viewport',all(r['viewport']>=.30 for r in sh),series(sh,'viewport')+' of viewport width')
row('First audience row at peak',all(r['frontTotal'] and r['frontVisible']==r['frontTotal'] for r in sh),', '.join(f"{r['frontVisible']}/{r['frontTotal']} projected roots" for r in sh))
row('Hero warm pools',all(r['peakLights']==(0 if r['id']=='rain' else 1) for r in obs),'Active hero lights by scene, '+', '.join(k+' '+series(g,'peakLights') for k,g in zip(ids,[sh,sky,bon,rain])))
row('First whole puppet',all(r['firstFull']<=4.5 for r in sh),series(sh,'firstFull')+' s')
row('Puppet silhouette dimensions',all(.55<=r['puppetHeight']<=.65 and r['maxPuppetWidth']>=.14 for r in sh),'60% paper height, first silhouette width '+series(sh,'maxPuppetWidth')+' of paper width. Each cell has a 14.5% width floor.')
for k,g,target in zip(ids,[sh,sky,bon,rain],[.45,.5,.65,.75]):
 row(k+' peak broad-light factor',all(abs(r['peakH']-target)<.0001 for r in g),series(g,'peakH',2))
for case in ['end','handoff','cancel','undo','pauseResume','reload']:
 values=[r['restore'][case] for r in obs];row('House-light restoration, '+case,all(v==1 for v in values),f'{values.count(1)}/12 at h = 1')
row('Sky population and airborne projected centers',all(12<=r['lanterns']<=16 and r['visibleAir']>=10 for r in sky),series(sky,'lanterns')+' released, '+series(sky,'visibleAir')+' simultaneously in the camera frustum')
row('First airborne lantern',all(r['firstAir']<=2 for r in sky),series(sky,'firstAir')+' s, launches scheduled over 4 s')
row('All lantern bases above highest roof by 9 s',all(r['above9']==r['lanterns'] for r in sky),series(sky,'above9')+' above ridge Y = '+str(round(sky[0]['ridge'],3)))
row('Roof contacts',all(r['roofHits']==0 for r in sky),str(sum(r['roofHits'] for r in sky))+' hits in '+str(sum(r['roofSamples'] for r in sky))+' sampled airborne boxes')
angles=[min(n for _,n in r['travel']) for r in bon]
row('Bon counter-clockwise travel, every dancer',min(angles)>=120,' / '.join(f'{a:.1f}°' for a in angles)+' minimum per run')
row('Bon ring separation',all(r.get('spacing',0)>=.60 for r in bon),series(bon,'spacing')+' minimum root gap in model units')
row('Bon ring exclusion and bicycle stop',all(r.get('formedSamples',0)>0 and r['band']==0 for r in bon),series(bon,'band')+' non-dancers at maximum in the formed band. Including the gathering interval, '+series(bon,'gatherAndDanceBand')+'. Formation requires a parked bicycle.')
for k,g in zip(ids,[sh,sky,bon,rain]):
 row(k+' physical departures',all(r['physicalSpread']>=.8 and 3*r['physicalCluster']<=r['cast'] for r in g),series(g,'physicalSpread')+' s spread. Largest 0.15 s group / cast '+', '.join(f"{r['physicalCluster']}/{r['cast']}" for r in g))
row('Umbrella clearance',all(r['canopyHits']==0 for r in rain),str(sum(r['canopyHits'] for r in rain))+' overlaps in '+str(sum(r['canopies'] for r in rain))+' canopy envelope checks')
for key in ['openingCues','bowlCues']:
 q=ui[key];row(key+' market cues',all(q.get(m,2)<=1 for m in ['steam','lamps','flags','counterWalk']) and q['plumeHeight']>=.6,', '.join(k+' '+str(round(v,3))+(' units' if k=='plumeHeight' else ' s') for k,v in q.items()))
slips=ui['slips']+[x.get('receipt','') for x in ui['tags']];row('Punctuation on drawer and tag replies',all(s and s.endswith('.') for s in slips),str(sum(bool(s and s.endswith('.')) for s in slips))+'/8 including snow, market and fireworks.')
row('Trigger-time theatre selection',all(r['layoutMs']<8 for r in sh),series(sh,'layoutMs')+' ms elapsed in the production placement function')
for k,g in zip(ids,[sh,sky,bon,rain]):
 row(k+' trigger CPU, 8 ms budget',all(r['cpuMax']<8 for r in g),series(g,'cpuMax')+' ms CPU, longest fixed step. Elapsed '+series(g,'frameMax')+' ms. Submit '+series(g,'submit')+' ms.')
row('Browser frame gap ≤120 ms and console',False,'0 GPU frames available. Chrome terminated with SIGABRT before answering the DevTools pipe.')
def table(items):
 return '\n'.join(['| Acceptance item | Result | Measured value |','|---|---|---|']+['| '+r['name']+' | '+r['status']+' | '+r['value'].replace('|',' / ')+' |' for r in items])
head='''# CP58 set-piece fixes

The executable browser copy is in `development/app/runtime-cp58/`. The full test suite and production build passed. The three shadow plays actually rose during the offline replay. The browser frame-gap measurement is outstanding. The tables retain individual misses.

## Why the plaza appeared permanently crowded

CP57's offline Draco importer constructed its own Three.js groups and copied each raw glTF node name verbatim. The production GLTFLoader sanitizes names for animation bindings. The terrain arrives as `district00_Terrain` with the original `district/00_Terrain` in `userData.name`. CP57 walked upward looking for a name beginning with `district/`. In the browser it skipped the merged terrain and other district obstacles. Its fallback ground index was empty there. In the old harness that same index contained the underlying terrain. The two paths also used different sets of obstacle triangles. Both read the same paving JSON. Exact-point stone tests failed in the joints between stones, explaining why freeing every audience node did nothing.

Before the repair, the offline production parser reproduced a null terrain lookup at the reviewer's probe and no site with every node free. After the district-owner fix it returns Y = 0.581995 at (2.96, −1.04). The reviewer's wide-site footprint had 16 unsupported points out of 125. The fix retains direct support under each foot and checks nearby real support within 0.12 and 0.05 in height for the footprint. No constant floor height was substituted.

## Runtime changes

1. Placement checks the shipped meshes, 125 floor samples and a 7 × 4 grid of two-sided rays to the orthographic camera. A camera-plane spatial index limits the triangles visited. The loading period builds static candidates in slices. Triggering ranks them against the current residents and audience nodes and rechecks the winning sightline. The search extends beyond the old annulus where the wider screen needs it. Residents inside the hatch reservation can now walk out. Failed placement tries a weather-appropriate scene, then a wave if it has no performers.
2. The complete theatre has a larger camera push, cropped side-entry puppets, separate retirement intervals for the puppets, 0.6 s frame sink, flaps and camera. The kite scales its existing tether vector toward its holder. The bicycle uses its authored stops. Stage props have a 0.7 s retirement on hand-off.
3. The director's scene clock controls the hemisphere, ambient, sun and two broad directional fills. Sun and sky cool as the lights fall. The environment applies the factor after its normal day-phase calculation. Windows, lanterns and local warm lights retain their separate controls. Sky, theatre and drum have one active warm stage light each. Bloom has zero. The rise back to baseline uses the final 1.8 s of a natural scene. The reviewer can read the latest applied value with `window.__town.houseLights()`.
4. Fourteen warm lanterns use resident hand sockets, repeated releases, an amber emissive body, a lighter base and instanced additive halos. The light follows the lower part of the cloud. Launches drift in the tree-to-moon direction. Released residents track the ascending lanterns with their heads.
5. The navigation graph has a blocked sector around the tree. A shortest-path loop through that sector would send dancers back around the tree in reverse. CP58 uses the uninterrupted counter-clockwise arc, with distinct stations, real root travel, planted locomotion and a clap rest on the eight-beat cycle. Formation waits for the bicycle to park. Two floor-supported outer poles carry the red and cream strings to the drum pole. The drum body begins at 0.9 units and the drummer's sticks follow the arm sockets.
6. At load time, the runtime prepares prop pools, texture variants, casting distances, launch checks and shaders across frames. It calls `renderer.compileAsync` against the real scene lights. Fixed stage-light slots avoid changing the town's light count at trigger. Spatial queries for moving residents and vehicles visit nearby nav cells. The fox can watch from a clear lane. The CPU table includes the remaining work in the complete simulation step.
7. The opening shortcut and bowl tag both establish the kitchen scenery. Existing flags, steam, lamps and counter assignments supply the market action. Canopies check tree and lamp geometry and lean outward while keeping the handle at the hand. The runtime supplies complete sentences for the affected macro slips.

## K2d measurements

Values in triples are the default, 120 s and 400 s towns. The default seed is 62417. The 400 s replay uses the historical seed 90210.
'''
report=head+'\n'+table(rows)+'\n\n## Historical measurements on CP58\n\n'+table(legacy['acceptance'])
for kind in ['k2aOriginal','k2bReplay']:
 report+='\n\n### '+kind+'\n\n'+table(legacy[kind]['rows']+legacy[kind]['k1'])
report+='''
 
## Definitions and verification limits

- CP58 uses the same navigation initializer, GLTFLoader scene construction, camera direction, life view and production scene preparation in the new Node measurements. The local WASM decoder supplies the real geometry. Texture IO in the Node GLB adapter uses placeholders. The replay uses a fixed 16:9 desktop projection, 20 simulation steps/s and 10 geometry observations/s. It does not render GPU pixels. A projected center in the frustum measures framing. It does not measure aesthetic brightness, bloom quality or visibility of every pixel.
- Static sightlines use the full screen grid. Moving-object rays sample the posed meshes of residents, animals, bikes, kite and selected carried props during the raised interval. These checks have finite spatial and temporal resolution. The umbrella probe compares conservative canopy and source-mesh triangle boxes. The roof test compares lantern boxes against elevated roof triangle boxes. None is a continuous collision sweep.
- The full-puppet test uses the uncut silhouette width for its atlas cell. The ring travel metric accumulates signed actor-root angles during the choreography. Intrusion counts are root samples in the radius ±0.6 band on the plaza floor. Physical departures use the first 0.035 units of displacement from the trigger pose. Already seated residents can turn without a walking departure. The crowd fraction uses the assigned cast. Each save, cancel, undo, hand-off and pause case runs the corresponding state operation and presentation control. Reload starts with a fresh renderer control.
- Node timing uses the maximum main-thread CPU time for a full simulation step during the first three simulated seconds. Separate elapsed timings cover input submission and theatre selection. These measurements exclude GPU compilation time, compositor work and display scheduling. Chrome exited before a DevTools handshake with its offline profile, yielding zero page loads. There is no measured real-browser frame gap or console-error count for CP58.
- K2c's 10/120/400 s replays use the archived warm-up and start hashes separately. The old small-screen allowance, nine sightlines, fixed zoom, 7–9 lanterns and wave-only fallback were superseded. The larger stage sometimes needs the extended search annulus, recorded against the old limit. The Bon peak now checks joining a travelling ring. Foot support is measured while the frame is fully raised. Pole geometry is excluded from the overhead-string clearance metric. The non-pooled legacy view measures disposal, while the browser pools intentionally retain reusable resources between performances.
- The tag, drawer, offline slip and market checks execute built handler bodies on DOM event doubles. Local file resolution was checked under a /demo/ prefix. They do not establish that the concurrently edited UI lays out correctly at a particular display size.

See [review instructions](how-to-see.md), [machine-readable results](results-k2d.json) and [full test output](tests-final.txt).
'''
(out/'report.md').write_text(report)
(out/'results-k2d.json').write_text(json.dumps({'totals':legacy['totals'],'acceptance':rows,'observations':obs,'historical':legacy},ensure_ascii=False,indent=2)+'\n')
