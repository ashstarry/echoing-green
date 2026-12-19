from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse,unquote
import json,re,hashlib,os
app=Path('../../app/runtime-cp57').resolve()
out=Path('../../../outputs/koyoi-2.0-kernel/k2c')
def manifest(root):
 files={}
 for path,dirs,names in os.walk(root):
  rel=Path(path).relative_to(root)
  dirs[:]=[d for d in dirs if d not in ('node_modules','dist') and rel/d!=Path('public/assets')]
  for n in names:
   if n.startswith('.env') or n.endswith(('.pem','.key')):continue
   p=Path(path)/n;files[str(rel/n)]=hashlib.sha256(p.read_bytes()).hexdigest()
 return files
left,right=[manifest(app.parent/name) for name in ['runtime-cp55','runtime-cp56-ui']]
diff=sorted(f for f in left.keys()|right.keys() if left.get(f)!=right.get(f))
outside=[f for f in diff if f not in ['index.html','src/style.css','src/main.mjs','server.mjs','scripts/build.mjs'] and not f.startswith(('src/ui2/','public/ui2/'))]
dist=app/'dist'; checked=set();missing=[]
def resolve(base,ref):
 if ref.startswith(('data:','blob:','https:','#')):return
 url=urlparse(urljoin('https://offline.invalid/demo/'+base,ref)).path
 checked.add((base,ref))
 if not url.startswith('/demo/') or not (dist/unquote(url[6:])).is_file():missing.append((base,ref,url))
class Html(HTMLParser):
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if k in ('src','href'):resolve('index.html',v)
html=(dist/'index.html').read_text();Html().feed(html)
for f in dist.rglob('*.css'):
 for u in re.findall(r'url\(\s*["\']?([^"\')]+)',f.read_text()):resolve(str(f.relative_to(dist)),u)
for f in (dist/'src').rglob('*.mjs'):
 base=str(f.relative_to(dist));s=f.read_text()
 for u in re.findall(r'''(?:from\s*|import\(\s*)['"]([^'"]+)['"]''',s):
  if u=='three':u='/demo/vendor/three/build/three.module.js'
  if u.startswith('three/addons/'):u=u.replace('three/addons/','/demo/vendor/three/examples/jsm/')
  resolve(base,u)
 for u in re.findall(r'''new URL\(['"]([^'"]+)['"],\s*import.meta.url''',s):resolve(base,u)
for u in re.findall(r'''['"](\./(?:vendor|assets)/[^'"]+)['"]''',(dist/'src/main.mjs').read_text()):
 if u.endswith('/'):u+='draco_decoder.wasm'
 resolve('index.html',u)
for f in (app/'public/ui2').glob('*'):resolve('index.html','ui2/'+f.name)
data=dict(changedFiles=diff,outsideMerge=outside,subpath='/demo/',dependencies=len(checked),missing=missing)
(out/'static.json').write_text(json.dumps(data,indent=2)+'\n')
print(len(diff),len(outside),len(checked),missing)
