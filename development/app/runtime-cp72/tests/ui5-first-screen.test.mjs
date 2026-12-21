// UI5: typeface files, the first screen, the tape's promise and the ledge's idle cost (static checks of the shipped
// page files; the pictures and timings are in outputs/koyoi-2.0-qa/cp64/ui5/).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const html=read('index.html'),typeCss=read('src/ui2/type.css'),style=read('src/style.css'),ledgeCss=read('src/ui2/ledge.css'),ledge=read('src/ui2/ledge.mjs'),boot=read('src/ui2/boot.mjs');
const fontDir=new URL('public/ui2/fonts/',root),fonts=readdirSync(fontDir).filter(f=>f.endsWith('.woff2')),size=f=>statSync(new URL(f,fontDir)).size;
const faces=[...typeCss.matchAll(/@font-face\{([^}]*)\}/g)].map(m=>({family:/font-family:"([^"]+)"/.exec(m[1])[1],file:/fonts\/([^"]+\.woff2)/.exec(m[1])[1],display:/font-display:(\w+)/.exec(m[1])[1]}));

test('Every declared face is a shipped woff2; nothing is loaded from another host',()=>{
 for(const f of faces)assert(fonts.includes(f.file),f.file);
 for(const f of fonts)assert(faces.some(x=>x.file===f),'unused font file '+f);
 for(const [name,text] of Object.entries({html,typeCss,style,ledgeCss}))assert(!/url\(\s*["']?(https?:)?\/\//.test(text)&&!/<link[^>]+href="https?:/.test(text),name);
});
test('Font weight: the shipped direction stays within 220 KB, the whole folder within 420 KB',()=>{
 const shipped=['CormorantGaramond.woff2','CormorantGaramond-Italic.woff2','EBGaramond.woff2','EBGaramond-Italic.woff2'];
 assert(shipped.reduce((a,f)=>a+size(f),0)<=220*1024);
 assert(fonts.reduce((a,f)=>a+size(f),0)<=420*1024);
 assert.match(typeCss,/--k2-display:"K Cormorant"/);assert.match(typeCss,/--k2-serif:"K Garamond"/);
 assert(!/--k2-serif:"Iowan/.test(style),'style.css must not override the text face');
});
test('The mark and promise face blocks (no fallback flash); text faces swap; the loading face is preloaded',()=>{
 for(const f of faces.filter(f=>f.family==='K Cormorant'))assert.equal(f.display,'block');
 for(const f of faces.filter(f=>f.family==='K Garamond'))assert.equal(f.display,'swap');
 assert.match(html,/<link rel="preload" as="font" type="font\/woff2" href="ui2\/fonts\/CormorantGaramond\.woff2" crossorigin>/);
 assert.match(html,/data-type|dataset\.type/);
});
test('Licences: OFL text and one copyright line per family',()=>{
 assert(existsSync(new URL('OFL.txt',fontDir)));const ofl=readFileSync(new URL('OFL.txt',fontDir),'utf8');assert.match(ofl,/SIL OPEN FONT LICENSE Version 1\.1/);
 const readme=readFileSync(new URL('README.md',fontDir),'utf8');for(const f of fonts)assert(readme.includes(f.replace(/\.woff2$/,'').split('-')[0]),f);
 for(const fam of ['Cormorant Garamond','EB Garamond','Fraunces','Shippori Mincho','Cormorant Infant'])assert.match(readme,new RegExp(fam+'[^\\n]*Copyright \\d{4} The '));
});
test('The first screen states the promise, keeps a status line and has a calm failure path',()=>{
 assert.match(html,/Say anything\. <span class="k2-veil__nb">The town will answer<\/span> in its own way\./);
 assert.match(html,/A paper town in a music box — it listens\./);
 assert.match(html,/<div id="loading" class="k2-sr" role="status"><span id="loadText">/);
 assert.match(html,/class="k2-veil__retry" type="button">Try again</);
 assert.match(ledge,/townFailed\(\)\{\s*root\.classList\.add\('k2-failed'\)/);
 assert.match(ledge,/location\.reload\(\)/);
});
test('Hand-over: 1.2 s minimum only on a first visit, at most 700 ms of motion, the poster kept aligned',()=>{
 assert.match(ledge,/returning\?0:Math\.max\(0,1200-performance\.now\(\)\)/);
 const waits=[...ledge.slice(ledge.indexOf('function handOver')).matchAll(/await wait\(m\?(\d+):0\)/g)].map(m=>+m[1]);
 assert.equal(waits.length,2);assert(waits[0]+waits[1]<=700,String(waits));
 assert.match(style,/--k2-poster-ratio:\.75/);assert.match(style,/--k2-poster-ty:\.4/);
});
test('Loading progress is observed, not invented: module bytes and the model stream; the town gets the same body',()=>{
 assert.match(boot,/PerformanceObserver/);assert.match(boot,/\/town\\\.glb/);assert.match(boot,/new Response\(body,\{status:res\.status/);
 assert.match(boot,/window\.fetch=pass/);
});
test('The film hands the tape to a playable line. The older non-plate invitation keeps its original wording',()=>{
 assert.match(ledge,/if\(plates\)return preview.*input\.placeholder/);
 assert.match(ledge,/const INVITE='Say anything \\u2014 the town will answer';/);
 assert.match(ledge,/if\(invite\|\|!wished\)return INVITE;/);
});
test('Between interactions the ledge runs no animation but the caret, and no backdrop filter at all',()=>{
 const css=style+ledgeCss;
 assert(!/backdrop-filter/.test(css));
 const infinite=[...css.matchAll(/([^{}]+)\{[^{}]*animation:[^;{}]*infinite/g)].map(m=>m[1].trim());
 for(const sel of infinite)assert(/:hover|is-breathing|is-listening|k2-tape__caret/.test(sel),'always-running: '+sel);
 assert.match(ledgeCss,/k2-caret 1\.3s steps\(/);
 assert(!/k2-tape__caret\{[^}]*will-change/.test(ledgeCss),'the caret must not be promoted to its own layer');
});
