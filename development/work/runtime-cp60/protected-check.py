from pathlib import Path
import hashlib,json
here=Path(__file__).resolve().parent
app=here.parent.parent/'app/runtime-cp60'
prior=app.with_name('runtime-cp59')
out=here.parents[2]/'outputs/koyoi-2.0-kernel/k2f'
guard=['index.html','src/style.css','src/art-direction.mjs','src/sound.mjs','public/assets/town.glb','public/assets/shadow-puppets.png','public/assets/shadow-puppets.json']
guard+=sorted(str(f.relative_to(app)) for base in ['src/ui2','public/ui2'] for f in (app/base).rglob('*') if f.is_file())
guard+=sorted(str(f.relative_to(app)) for base,pat in [('src','*firework*'),('public/assets','*.wav')] for f in (app/base).glob(pat) if f.is_file())
results={f:hashlib.sha256((app/f).read_bytes()).digest()==hashlib.sha256((prior/f).read_bytes()).digest() for f in guard}
assert all(results.values())
(out/'protected.json').write_text(json.dumps(results,indent=2)+'\n')
