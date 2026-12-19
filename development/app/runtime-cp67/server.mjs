import http from 'node:http';
import {execFile} from 'node:child_process';
import {available,decide,MODEL} from './decision-api.mjs';
import {readFile,stat} from 'node:fs/promises';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const mime={'.mp3':'audio/mpeg','.wav':'audio/wav','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.jpg':'image/jpeg','.jpeg':'image/jpeg','.txt':'text/plain; charset=utf-8','.csv':'text/csv; charset=utf-8','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.css':'text/css','.svg':'image/svg+xml'};
export function localOrigin(host,origin){
 return /^(?:127\.0\.0\.1|localhost):\d+$/.test(host||'')&&(!origin||origin===`http://${host}`);
}
export async function createServer({port=Number(process.env.PORT||4240)}={}){
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   if(url.pathname==='/api/health'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,application:'borrowed-wind-town',checkpoint:67,listen:['v2','old'],decision_model:MODEL,semantic:await available()}));return;}
   if(url.pathname==='/api/decision'&&req.method==='POST'){
    const host=req.headers.host,origin=req.headers.origin;
    if(!localOrigin(host,origin)){res.writeHead(403);res.end();return;}
    let body='';try{for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>12000)throw Error('输入太长');}const input=JSON.parse(body);const result=await decide(input.poem,input.state,input.listen==='old'?'old':'v2');res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result));}catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:String(e.message).replace(/sk-or-[A-Za-z0-9_-]+/g,'[REDACTED]')}));}return;
   }
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
   if(url.pathname==='/qa'){const html=(await readFile(resolve(root,'index.html'),'utf8')).replace('</body>','<script type="module" src="/qa-harness.mjs"></script></body>');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;}
   if(url.pathname==='/qa-harness.mjs'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(await readFile(resolve(root,'qa-harness.mjs')));return;}
   let base,rel;
   if(url.pathname.startsWith('/vendor/three/')){base=resolve(root,'node_modules/three');rel=url.pathname.slice(14);}
   else if(url.pathname.startsWith('/src/')){base=resolve(root,'src');rel=url.pathname.slice(5);}
   else if(url.pathname.startsWith('/assets/')){base=resolve(root,'public/assets');rel=url.pathname.slice(8);}
   else if(url.pathname.startsWith('/film/')){base=resolve(root,'public/film');rel=url.pathname.slice(6);}
   else if(url.pathname.startsWith('/plates/')){base=resolve(root,'public/plates');rel=url.pathname.slice(8);}
   else if(url.pathname.startsWith('/ui2/')){base=resolve(root,'public/ui2');rel=url.pathname.slice(5);}
   else if(url.pathname==='/'||url.pathname==='/index.html'){base=root;rel='index.html';}
   else{res.writeHead(404);res.end();return;}
   const file=resolve(base,decodeURIComponent(rel));if(!file.startsWith(base+'/')){res.writeHead(403);res.end();return;}
   // every file is sent with its length and answers partial requests, like the real host does: without them a browser
   // cannot seek in the music or the film, and the looping music died at the end of its first pass (owner's report:
   // "after a while the background music is gone")
   const data=await readFile(file),head={'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
   const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
   if(range&&(range[1]||range[2])){
    let a=range[1]?+range[1]:Math.max(0,data.length-+range[2]),b=range[1]&&range[2]?Math.min(+range[2],data.length-1):data.length-1;
    if(a>b||a>=data.length){res.writeHead(416,{'Content-Range':`bytes */${data.length}`});res.end();return;}
    res.writeHead(206,{...head,'Content-Range':`bytes ${a}-${b}/${data.length}`,'Content-Length':b-a+1});res.end(req.method==='HEAD'?undefined:data.subarray(a,b+1));return;
   }
   res.writeHead(200,{...head,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)});return server;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4240),url=`http://127.0.0.1:${port}`;
 try{await createServer({port});console.log(`今宵已准备好：${url}\n关闭此窗口会停止本地服务，小镇存档仍保留在浏览器里。`);}
 catch(e){if(e.code!=='EADDRINUSE')throw e;const h=await fetch(url+'/api/health').then(r=>r.json()).catch(()=>null);if(h?.application!=='borrowed-wind-town'||h?.checkpoint!==67)throw e;console.log(`今宵已经在运行：${url}`);}
 if(process.argv.includes('--open'))execFile('/usr/bin/open',[url]);
}
