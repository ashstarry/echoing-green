"""Rebind P1's audited line rules to the CP63 trunk, rejecting unknown revisions."""
from pathlib import Path
import re, hashlib,json,subprocess
here=Path(__file__).resolve().parent
app=here.parent.parent/'app'
def src(cp,name):return (app/f'runtime-cp{cp}'/'src'/f'{name}.mjs').read_text()
def digest(s):return hashlib.sha256(s.encode()).hexdigest()
files=[]
try:
 for module in ['warp','measure','navigation','source-anchors','run','warp.test']:
  s=(here/(module+'.mjs')).read_text().replace('runtime-cp61','runtime-cp63').replace("'out/'","'out-p2/'")
  for dep in ['warp','measure','navigation','source-anchors']:
   s=s.replace("'./"+dep+".mjs'","'./"+dep+"-p2-tmp.mjs'")
  if module=='source-anchors':
   rules={n:json.loads(r) for n,r in re.findall(r"'([\w-]+)':(\[[\d,]+\])",s.split('const pinned')[0])}
   for name,indices in rules.items():
    old,new=src(61,name).splitlines(),src(63,name).splitlines()
    mapped=[]
    for i in indices:
     if old[i-1] in new:mapped.append(new.index(old[i-1])+1)
     else:raise ValueError((name,i,old[i-1]))
    s=s.replace("'"+name+"':"+str(indices).replace(' ',''),"'"+name+"':"+str(mapped).replace(' ',''))
   s=s.replace("n===16","n===17").replace("'group-crowd':[","'sky-grade':[111,113], 'group-crowd':[")
   s=s.replace("const pinned=read(new URL('cp61-sources.json',import.meta.url));",'const pinned='+json.dumps({n:digest(src(63,n)) for n in [*rules,'sky-grade']})+';')
   s=s.replace("if(name==='train-journey')","if(name==='sky-grade'){const [dx,dy]=group(n===113?'west':'tea+hill');delta=[dx,-dy];}\n          if(name==='train-journey')")
  target=here/(module+'-p2-tmp.mjs');files.append(target);target.write_text(s)
 subprocess.run(['node',files[-2]],check=True)
 subprocess.run(['node','--test',files[-1]],check=True)
finally:
 for f in files:f.unlink()
