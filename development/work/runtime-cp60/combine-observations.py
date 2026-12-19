from pathlib import Path
import json
here=Path(__file__).resolve().parent
out=here.parents[2]/'outputs/koyoi-2.0-kernel/k2f'
records=[]
for age in [0,120,400]:
 rows=[json.loads(line) for line in (here/f'release-{age}.log').read_text().splitlines() if line.startswith('{')]
 assert len(rows)==4,(age,len(rows))
 records+=rows
(out/'scene-observations.json').write_text(json.dumps(records,indent=2)+'\n')
