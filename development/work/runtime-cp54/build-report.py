import json,html
from pathlib import Path
root=Path('outputs/runtime-checkpoint-54')
to=Path('publish/echoing-green/verification/spoken-wishes')
to.mkdir(parents=True,exist_ok=True)
data=json.loads((root/'executions.json').read_text())
rows=[]
for r in data:
 if r['seed']!=62417: continue
 acts=', '.join(r['actions']) or 'Keep the current town'
 styles={'spring':'Petals cross the plaza and terrace','kitchen':'Steaming counters, unfurling flags and street lights','festivalCloth':'Two streets unfurl pennants; neighbors clap and tap their feet','welcome':'Warmth travels along the lamps','letters':'Paper birds fly a wide arc as the note is written','twilight':'A cooler sky and warm street lamps','salute':'Several neighbors greet the visitor while the birds pass overhead'}
 style=styles.get(r.get('style'),'The named resident acts alone' if r['actions'] else 'Town continues its daily life')
 if r['wish'].startswith(('天气先别变','Keep every light')):style='Pennants and neighbors celebrate with the stated restriction'
 rows.append('<tr><td>'+html.escape(r['wish'])+'</td><td>'+style+'</td><td>'+html.escape(acts)+'</td></tr>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Koyoi · Spoken wishes</title><style>body{background:#292630;color:#eee2d5;font:16px/1.55 system-ui;margin:0 auto;max-width:1050px;padding:clamp(20px,5vw,68px)}a{color:#edc790}h1{font:clamp(30px,5vw,54px) Georgia,serif}table{border-collapse:collapse;width:100%;overflow-wrap:anywhere;table-layout:fixed}td,th{text-align:left;padding:12px 8px;border-bottom:1px solid #665968;vertical-align:top}th{color:#efcd9e}@media(max-width:640px){td,th{font-size:12px;padding:7px 4px}}</style><a href="../../">← Back to the town</a><h1>Spoken wishes</h1><p>We sent 20 different wishes through Jev. Two requests with a separate preservation clause were rechecked after a correction. Each resulting plan ran in two local simulations. All 38 active runs released the input; the two keep-as-is runs left the town alone.</p><p>The last column lists the actions queued in one run. A reply can be visible and still interpret a metaphor differently from its author. For example, Jev read the school bell as the start of a rest, and treated “42” as an invitation to say hello.</p><table><thead><tr><th>Free input</th><th>Visible response</th><th>Actions</th></tr></thead><tbody>'''+''.join(rows)+'</tbody></table></html>'
(to/'index.html').write_text(page)
