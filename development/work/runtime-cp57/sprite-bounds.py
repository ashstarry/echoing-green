"""Measure atlas silhouettes at the runtime alpha cutoff; exclude the thin lower stems."""
from pathlib import Path
import subprocess, json
src=Path('../../app/runtime-cp57')
png=src/'public/assets/shadow-puppets.png'
side=int(subprocess.check_output(['magick','identify','-format','%w',png]))
alpha=subprocess.check_output(['magick',str(png),'-alpha','extract','-depth','8','gray:-'])
cell=side//6
rows=[]
for idx in range(36):
 x0=idx%6*cell;y0=idx//6*cell
 spans=[]
 for y in range(cell):
  xs=[x for x in range(cell) if alpha[(y0+y)*side+x0+x]>=39]
  spans.append(xs)
 left=min(x for row in spans for x in row);right=max(x for row in spans for x in row)
 body=[y for y,row in enumerate(spans) if len(row)>max(5,(right-left)*.065)]
 rows.append([left,body[0],right+1,body[-1]+1])
(src/'src/puppet-atlas.mjs').write_text('// Pixel bounds of the black paper shapes, excluding the long lower sticks.\nexport const cellPixels='+str(cell)+';\nexport const silhouettes='+json.dumps(rows)+';\n')
