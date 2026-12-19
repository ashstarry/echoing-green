"""Derive the coordinate ledger and file inventory from the assembled workspace."""
from pathlib import Path
import json,difflib
here=Path(__file__).resolve().parent
root=here.parents[2]; app=root/'development/app'; out=root/'outputs/koyoi-2.0-kernel/plaza'
before=app/'runtime-cp63';after=app/'runtime-cp64'
m=json.loads((here/'out-p2/manifest.json').read_text())
rows=['# CP63 → CP64 coordinate ledger','',
'World vectors use Blender east, north and height unless noted. The P1 generator logs source-anchor inputs and outputs before rounding. The final-source patch below is authoritative for Three X/Z light plots, paired interaction points and other hand refits.','',
'| Source | CP63 line | Before | Generated |','|---|---:|---|---|']
for name,s in m['sourceCandidates'].items():
 for e in s['entries']:
  fmt=lambda p:', '.join(f'{v:.6f}'.rstrip('0').rstrip('.') for v in p)
  rows.append(f'| {name} | {e["line"]} | {fmt(e["from"])} | {fmt(e["to"])} |')
rows+=['','## Final runtime source changes','','The unified diff includes each changed coordinate expression in context, including numeric bounds, procedural targets and the three CSS measurements.','', '```diff']
files=[]
for d in ['src','scripts','tests','public/assets','public/ui2']:
 for f in sorted((after/d).rglob('*')):
  if not f.is_file():continue
  rel=f.relative_to(after);old=before/rel
  if old.is_file() and old.read_bytes()==f.read_bytes():continue
  files.append(str(rel))
  if d=='src':
   rows.extend(l.rstrip('\n') for l in difflib.unified_diff(old.read_text().splitlines(True),f.read_text().splitlines(True),fromfile='cp63/'+str(rel),tofile='cp64/'+str(rel),n=0))
rows+=['```','','## Changed or added runtime files','',*(f'- `{k}`' for k in files)]
(out/'coordinates-p2.md').write_text('\n'.join(rows)+'\n')
