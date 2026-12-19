// UI6a: the console's top edge is the music box's lip (src/ui2/rim.mjs), the opening push-in and the crank (static checks
// of the shipped files; pictures and timings in outputs/koyoi-2.0-qa/cp64/ui6a/).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {rimShape,straightRim,boardPath,underPath,bandPath,yAt,monotone,BAND_TOP,REF_SCALE} from '../src/ui2/rim.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
// a lip profile like boxProfile().lip at 1440x900: an elliptical front half, lowest (y 864) in the middle
const lip=Array.from({length:73},(_,i)=>{const a=Math.PI*(i/72),x=723-711*Math.cos(a),y=494+370*Math.pow(Math.sin(a),1.25);return [+x.toFixed(1),+y.toFixed(1)];});
const opts={top:731,width:1440,scale:REF_SCALE,dip:20};

test('The arc meets the real lip at both junctions, tangent-smooth, and dips about 20 px in the middle',()=>{
 const s=rimShape(lip,opts);assert(s.ok&&!s.straight);
 const [a,b]=s.arc,arc=s.line.slice(a,b+1),f=monotone(lip);
 // junctions: on the real lip, at the moulding's top = the box top
 for(const x of s.j)assert(Math.abs(f.y(x)-s.jy)<.6,'junction on the lip '+x);
 assert(Math.abs(s.jy+BAND_TOP*s.k-opts.top)<1e-6);
 // tangent: the arc's slope next to each junction matches the real lip's
 const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]);
 assert(Math.abs(slope(arc[0],arc[1])-f.d(arc[0][0]+1))<.12,'left tangent');
 assert(Math.abs(slope(arc.at(-2),arc.at(-1))-f.d(arc.at(-1)[0]-1))<.12,'right tangent');
 // lowest in the middle, about the dip below the junctions, monotone each side (no wobble)
 const low=arc.reduce((m,p)=>p[1]>m[1]?p:m);assert(Math.abs(low[1]-s.jy-20)<.5);assert(Math.abs(low[0]-720)<80);
 for(let i=1;i<arc.length;i++){if(arc[i][0]<=low[0])assert(arc[i][1]>=arc[i-1][1]-1e-6,'falls to the middle');else assert(arc[i][1]<=arc[i-1][1]+1e-6,'rises after it');}
 // the drawn moulding carries on along the real lip past each junction
 assert(s.line[0][0]<s.j[0]&&s.line.at(-1)[0]>s.j[1]);for(const p of [s.line[0],s.line.at(-1)])assert(Math.abs(f.y(p[0])-p[1])<.6);
});
test('Zoomed far out or far in, the console falls back to a straight lip; the board and tint outlines stay closed paths',()=>{
 assert.equal(rimShape(lip.map(([x,y])=>[x,y-300]),opts).ok,false,'lip above the console');
 assert.equal(rimShape([],opts).ok,false);
 const st=straightRim(opts);assert(st.straight&&st.line.length===2);
 for(const s of [rimShape(lip,opts),st]){
  for(const d of [boardPath(s,{top:731,width:1440,h:169}),underPath(s,{top:731,width:1440,h:169,feather:30})])assert.match(d,/^M[\d.,\s LZ-]+Z$/);
  assert.match(bandPath(s,-14,-12),/Z$/);
 }
 assert.equal(yAt([[0,1],[10,11]],5),6);assert.equal(yAt([[0,1],[10,11]],11),null);
});
test('The console grows at most 24 px at 1440x900 and keeps the town framing; the crank is the modeller\'s two sprites turning about one pivot',()=>{
 const css=read('src/ui2/ledge.css'),style=read('src/style.css'),html=read('index.html');
 assert.match(css,/--k2-rise:calc\(var\(--k2-u\) \* \.19\)/);   // .19 x 94.5 px = 18 px at 1440 wide
 assert.match(style,/--k2-s:min\(calc\(99\.75vw \/ 28\.541\),calc\(\(100vh - var\(--k2-h\) \+ var\(--k2-tuck\) - var\(--k2-sky\)\) \/ 13\.954\)\)/);
 // UI6b: the stand-in SVGs gave way to the renders (box-v1 manifest "crank": pivot 180,280 of 360x560)
 assert.match(css,/--k2-crank-boss-image:image-set\(url\("\.\.\/\.\.\/ui2\/crank-boss\.webp"\) 1x,url\("\.\.\/\.\.\/ui2\/hd\/crank-boss\.webp"\) 2x\);/);
 assert.match(css,/--k2-crank-arm-image:image-set\(url\("\.\.\/\.\.\/ui2\/crank-arm\.webp"\) 1x,url\("\.\.\/\.\.\/ui2\/hd\/crank-arm\.webp"\) 2x\);/);assert.match(css,/--k2-crank-pivot:50% 50%;/);
 for(const f of ['public/ui2/crank-boss.webp','public/ui2/crank-arm.webp','public/ui2/hd/crank-boss.webp','public/ui2/hd/crank-arm.webp','public/ui2/poster-box.jpg'])assert(existsSync(new URL(f,root)),f);
 assert.match(html,/<button class="k2-crank" type="button" aria-label="Look inside the box"/);
});
test('The opening: whole box first, a 0.5 s hold and a 1.6 s push-in, the console rising by transform; skipped when returning (PL5: not by reduced motion any more)',()=>{
 const ledge=read('src/ui2/ledge.mjs'),html=read('index.html'),css=read('src/ui2/ledge.css'),main=read('src/main.mjs');
 assert.match(ledge,/const PUSH_MS=1600,HOLD_MS=500,RISE_MS=1000;/);
 assert.match(html,/sessionStorage\.getItem\("koyoi\.opening\.seen\.v1"\)==="1"/);assert.doesNotMatch(html,/prefers-reduced-motion/);assert.match(html,/classList\.add\("k2-opening"\)/);
 assert.match(css,/html\.k2-opening \.k2-ledge\{transform:translateY\(/);assert.match(css,/html\.k2-rising \.k2-ledge\{transition:transform /);
 assert.match(ledge,/\['pointerdown',now\],\['keydown',now\],\['wheel',now\]/,'a click, key or wheel finishes it');
 assert.match(main,/function finishPushIn\(\)/);
});
