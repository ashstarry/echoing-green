// UI5b: the re-rendered tape/slot sprites, the sheet that feeds UNDER the slot's lip, and the small loading slot
// (static checks of the shipped page files; pictures and timings are in outputs/koyoi-2.0-qa/cp64/ui5b/).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync,statSync} from 'node:fs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const html=read('index.html'),style=read('src/style.css'),css=read('src/ui2/ledge.css'),ledge=read('src/ui2/ledge.mjs');
const rule=sel=>{const i=css.indexOf('\n'+sel+'{')+1;assert(i>0,'missing rule '+sel);return css.slice(i,css.indexOf('}',i)+1);};

test('Both sprite sets ship the new tape, slot, slot-lip and loading-slot renders, and the page loads them by name',()=>{
 for(const dir of ['public/ui2/','public/ui2/hd/'])for(const n of ['tape-left','tape-mid','slot','slot-feeding','slot-lip','loading-slot'])assert(existsSync(new URL(dir+n+'.webp',root)),dir+n);
 assert(statSync(new URL('public/ui2/hd/slot-lip.webp',root)).size>statSync(new URL('public/ui2/slot-lip.webp',root)).size,'hd is the larger set');
 assert.match(ledge,/slot:\['slot','slot-lip'\]/);assert.match(ledge,/'loading-slot':\['loading-slot'\]/);
 for(const set of ['s','h'])assert.match(css,new RegExp(`html\\.k2-${set}-slot\\{[^}]*--k2-slot-lip-image:url\\("\\.\\./\\.\\./ui2/${set==='h'?'hd/':''}slot-lip\\.webp"\\)`));
});
test('One sheet: tape-left, tape-mid and the paper of slot-feeding move together inside a fixed outline traced from the render',()=>{
 assert.match(html,/<span class="k2-tape__mid"[^>]*><\/span><span class="k2-tape__end"[^>]*><\/span><span class="k2-tape__left"/);
 for(const f of ['feed-paper.svg','feed-plate.svg','feed-sheet.svg','tape-left-paper.svg'])assert(existsSync(new URL('src/ui2/'+f,root)),f);
 assert.match(rule('html.k2-s-tape.k2-s-slot-feeding .k2-tape__track'),/url\("feed-paper\.svg"\)/);
 assert.match(rule('.k2-tape__end'),/var\(--k2-slot-feeding-image,none\)/);assert.match(rule('.k2-tape__end'),/url\("feed-sheet\.svg"\)/);
 assert.match(rule('.k2-slot__feed'),/url\("feed-plate\.svg"\)/,'slot-feeding is drawn without its paper (no static ghost tongue)');
 assert(!/\.k2-tapeform\.is-empty \.k2-slot__feed\{opacity:0\}/.test(css),'the static tongue no longer fades on its own');
 assert(!/\.k2-slot__feed::(before|after)/.test(css),'no faked curl over the tongue');
});
test('The lip is drawn above the paper, the plate below it; the lip is the click target',()=>{
 assert.match(html,/<span class="k2-slot__lip" aria-hidden="true"><\/span>/);
 const z=sel=>+/z-index:(\d+)/.exec(rule(sel))[1];
 assert(z('.k2-slot__lip')>z('.k2-tape'));assert.equal(z('html.k2-s-tape.k2-s-slot-feeding .k2-slot__plate'),0);
 assert.match(rule('.k2-slot__lip'),/pointer-events:auto/);assert.match(ledge,/q\('\.k2-slot__lip'\)\?\.addEventListener\('click',\(\)=>doSubmit\(\)\)/);
});
test('The send is a transform of the strip only; a punch dimple cannot cancel it; nothing new runs at rest',()=>{
 const send=rule('.k2-tape.is-in .k2-tape__strip');assert.match(send,/transform:translateX\(104%\)/);assert.match(send,/transition:transform calc\(\d+ms \* var\(--k2-motion\)\) cubic-bezier\([\d.,]+\)\}/);
 assert.match(css,/@keyframes k2-dimple\{40%\{translate:0 \.6px\}\}/);assert(!/@keyframes k2-dimple\{[^}]*transform/.test(css));
 assert(!/transition:[^;}]*filter/.test(rule('.k2-tape__strip')),'no animated filter on the strip');
 assert.match(rule('.k2-tapeform:has(>.k2-tape.is-in) .k2-slot__feed'),/opacity:0;transition:opacity/);
 assert.match(css,/\.k2-tape\.is-in \.k2-tape__caret\{opacity:0\}/);
});
test('The paper keeps its lamplight under the night skies (registered colours, eased with the room, cut to the paper)',()=>{
 assert.match(css,/@property --k2-pw\{syntax:"<color>";inherits:true;initial-value:#fff\}/);
 assert.match(css,/@property --k2-pl\{syntax:"<color>";inherits:true;initial-value:#808080\}/);
 for(const sky of ['night','moonlit','day'])assert.match(css,new RegExp(`html\\[data-sky=${sky}\\]\\{--k2-pw:`));
 assert.match(css,/\.k2-tape__left::before,\.k2-tape__left::after\{[^}]*url\("tape-left-paper\.svg"\)/);
 assert.match(rule('.k2-slip'),/var\(--k2-tape-mid-image,url\("washi\.svg"\)\)/,'the slip is cut from the tape\'s washi');
 assert(!/#ecd3cb/.test(css),'the old pink tint is gone');
});
test('The loading page feeds its strip out of the small loading slot, from under its lip, and punches stars at the mouth',()=>{
 assert.match(html,/<span class="k2-feeder__lip"><\/span><\/div><span class="k2-feeder__slot"><\/span>/);
 assert.match(css,/\.k2-feeder__slot\{background:var\(--k2-loading-slot-image,var\(--k2-slot-image\)\)/);
 assert.match(style,/--fh:calc\(var\(--fs\) \* \.1917\)/);assert.match(style,/margin-right:calc\(var\(--fs\) \* 1\.6667 \* -\.74\)/);
 assert.match(style,/translateX\(calc\(\(var\(--fw\) - var\(--fs\) \* 1\.2\) \* \(1 - var\(--fp,0\)\) \+ var\(--fw\) \* \.08 \* var\(--fp,0\)\)\)/);
 assert.match(ledge,/const A=W-\.72\*S,B=\.08\*W,punchAt=W-\.53\*S-Math\.max\(3,W\*\.01\);/);
});
