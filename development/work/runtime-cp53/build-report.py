from pathlib import Path
from html import escape
import json
root=Path.cwd()
out=root/'outputs/runtime-checkpoint-53'
site=root/'publish/echoing-green/verification/neighbors'
site.mkdir(parents=True,exist_ok=True)
def load(name): return json.loads((out/name).read_text())
rows=[]
for batch,label in [('revised','Repeated after revision'),('holdout','New wording')]:
 for row in load(batch+'.json'):
  plan=row['plan']
  result=', '.join(i['target']+' → '+i['action'] for i in plan['items']) or plan['status']
  rows.append('<tr><td>'+escape(row['wish'])+'</td><td>'+escape(result)+'</td><td>'+label+'</td></tr>')
html='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Koyoi · Neighbors in the square</title><style>body{margin:auto;padding:clamp(20px,5vw,70px);max-width:980px;background:#28252e;color:#eee0c9;font:16px/1.55 system-ui}a{color:#ecc793}h1{font:clamp(30px,6vw,52px) Georgia,serif}table{width:100%;border-collapse:collapse}td,th{padding:12px 8px;text-align:left;border-bottom:1px solid #655960;overflow-wrap:anywhere}th{color:#e8bd86}@media(max-width:600px){td,th{padding:8px 4px;font-size:13px}}</style><a href="../../">← Back to Koyoi</a><h1>Neighbors in the square</h1><p>Eight wishes were sent to Jev before and after the change. Eight additional wishes tested new wording and instructions to leave other people alone. The table lists the actions returned by the revised planner.</p><p>Seven active plans from the first group were played in three local simulations. The three crowds formed 11, 9 and 8 simultaneous conversations. Both members took a speaking turn. The solitary observer watched the pond for 7.5 simulated seconds. The tree-only gust released 12 petals and settled. All 21 interactions released the input.</p><table><thead><tr><th>Wish</th><th>Decision</th><th>Test group</th></tr></thead><tbody>'''+''.join(rows)+'</tbody></table></html>'
(site/'index.html').write_text(html)
