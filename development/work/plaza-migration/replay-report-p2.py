from pathlib import Path
import json
work=Path(__file__).resolve().parent
out=work.parents[2]/'outputs/koyoi-2.0-kernel/plaza'
before,after=[json.loads((work/f'rows-{cp}-p2.json').read_text()) for cp in (63,64)]
assert len(before)==len(after)==57
rows=['## K3a paired replay','','Same offline question/answer fixture and show selections on both runtimes, with seed 62417 at fresh and 120 s and seed 90210 at 400 s. Each run has its own six-second no-input control. A is the first 20 Hz tick with eight reacting residents or the K3a wide lamp ripple. B counts resident roots more than one model unit from their same-age control at 6 s. C is the first unlocked tick. The smaller shows also track participants and onlookers. The raw results contain all measured person-by-person differences and graph routes.','','| Show | Fresh A / B / C | 120 s A / B / C | 400 s A / B / C |','|---|---|---|---|']
for show in [r['show'] for r in before[:19]]:
 line=[show]
 for age in [0,120,400]:
  b,a=[next(x for x in records if x['age']==age and x['show']==show) for records in [before,after]]
  line.append(' / '.join(f'{b[k]:g}→{a[k]:g}' if b[k]!=a[k] else f'{a[k]:g}' for k in 'ABC'))
 rows.append('| '+' | '.join(line)+' |')
rows+=['','Values without arrows are equal. All 57 runs executed their requested staging. The clock and the unlock threshold were unchanged. Two A rows at 400 s took one additional tick (0.25 → 0.30 s). In both cases the eight-person ensemble onset changed; the independently measured light-ripple onset stayed at 0.35 s. The unchanged stagger assigns ticks using the current two-unit neighbourhood and excludes busy actors.','','### Six-second distance exceptions','','The following B counts fell more than 10%. These are discrete threshold crossings relative to ordinary life. A small ritual can move fewer background neighbours while still completing the exchange. Columns give the actual distances for the largest downward threshold crossing and the mean shortest assigned ground route from each cast member’s starting node or entry portal. A dash means there was no assigned ground slot at that snapshot.','','| Age / show | B | Resident | Six-second distance CP63 → CP64 | Mean cast route CP63 → CP64 |','|---|---:|---|---:|---:|']
for b,a in zip(before,after):
 if a['B']>=.9*b['B']:continue
 old,new=map(dict,(b['displacements'],a['displacements']))
 i=max((i for i in old if old[i]>1 and new[i]<=1),key=lambda i:old[i]-new[i])
 def mean(r):
  vals=[s['distance'] for s in r['slots'] if s['reachable']]
  return f'{sum(vals)/len(vals):.2f}' if vals else '—'
 rows.append(f"| {a['age']} / {a['show']} | {b['B']} → {a['B']} | {i.removeprefix('resident.')} | {old[i]:.2f} → {new[i]:.2f} | {mean(b)} → {mean(a)} |")
rows+=['','These comparisons document how changed endpoint distances produce the count difference. Some mean assigned routes are shorter, some longer, and some shows have no assigned ground slot. The seeded ordinary town also changes with the new grid, its stopping places and its route choices. The replay does not establish a single cause for every regression. Treat the relative B gate as an open review item wherever route length alone does not explain it.','','[CP63 replay observations](../../../development/work/plaza-migration/rows-63-p2.json) · [CP64 replay observations](../../../development/work/plaza-migration/rows-64-p2.json)']
f=out/'report-p2.md';text=f.read_text();s=text.split('\n## K3a paired replay')[0];release=text.partition('\n## Release status')[2];f.write_text(s.rstrip()+'\n\n'+'\n'.join(rows)+'\n'+('\n## Release status'+release if release else ''))
