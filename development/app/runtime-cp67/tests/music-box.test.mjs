// VF7: the walnut music box under the town (src/music-box-shape.mjs; the three.js body is src/music-box.mjs).
import test from 'node:test';import assert from 'node:assert/strict';
import {cabinetOutline,footprintHash} from '../src/town-footprint.mjs';
import {BOX,MOUTH,TERRAIN_EXTENT,BOX_GLOW,BOX_BOUNCE,wallLoop,wallAt,wallEast,wallBays,boxGlow,drawerApex} from '../src/music-box-shape.mjs';
import {WING,PLINTH} from '../src/far-sea.mjs';
const inside=(poly,[x,z])=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
// the camera's horizontal direction toward the viewer (azimuth 12 degrees east of south)
const FACE=[Math.sin(12*Math.PI/180),Math.cos(12*Math.PI/180)];
test('The walnut wall encloses the planted outline and the terrain front band; the lip stays on the old plinth top',()=>{
 const L=wallLoop();
 assert.equal(TERRAIN_EXTENT.hash,footprintHash,'terrain extent measured from the same GLB as the outline');
 for(const p of cabinetOutline){const q=[BOX.cx+(p[0]-BOX.cx)*.999,BOX.cz+(p[1]-BOX.cz)*.999];assert(inside(L.pts,q),'outline point inside the wall '+p);}
 for(const [k,r] of TERRAIN_EXTENT.pts){const a=k/TERRAIN_EXTENT.buckets*2*Math.PI,q=[BOX.cx+Math.cos(a)*r*.999,BOX.cz+Math.sin(a)*r*.999];assert(inside(L.pts,q),'terrain band inside the wall '+k);}
 // smooth: no step between neighbouring wall points larger than the sampling step, normals turn gently
 for(let i=0;i<L.n;i++){const a=L.pts[i],b=L.pts[(i+1)%L.n];assert(Math.hypot(b[0]-a[0],b[1]-a[1])<L.ds*1.01);const na=L.nor[i],nb=L.nor[(i+1)%L.n];assert(na[0]*nb[0]+na[1]*nb[1]>.98,'no kink at '+i);}
 assert.equal(BOX.top,PLINTH.top);assert.equal(PLINTH.foot,BOX.baseLow);
 const h=BOX.top-BOX.baseLow;assert(h>=5.8&&h<=6.2,'lip to base '+h);assert(BOX.ground<BOX.baseLow,'feet below the base');
});
test('Mostly walnut: a few grouped panels of different widths, a window at the front, a crank in a field, a door-like panel in each lower corner',()=>{
 const {arc,bays,mouth}=wallBays(FACE,18.9);
 for(let i=1;i<bays.length;i++)assert(Math.abs(bays[i].s0-bays[i-1].s1)<1e-6,'contiguous at '+i);
 assert(bays[0].s0<=arc[0]&&bays.at(-1).s1>=arc[1],'the visible arc is covered');
 const panels=bays.filter(b=>b.type==='panel'),fields=bays.filter(b=>b.type==='field');
 assert(panels.length>=4&&panels.length<=7,'only a few lit panels: '+panels.length);
 const len=t=>bays.filter(b=>b.type===t).reduce((n,b)=>n+b.s1-b.s0,0);assert(len('field')>2*len('panel'),'the wall is mostly walnut');
 const w=panels.map(b=>+(b.s1-b.s0).toFixed(2));assert(new Set(w).size>=3,'panel widths vary');assert(new Set(panels.map(b=>b.level)).size>=3,'panel lights differ');
 const d=bays.filter(b=>b.type==='drawer');assert.equal(d.length,1);assert.deepEqual([d[0].s0,d[0].s1],mouth);
 for(const z of [WING.zBack,WING.zFront]){const s=wallEast(z).s;const u=((s-d[0].s0)%(wallLoop().len)+wallLoop().len)%wallLoop().len;assert(u<=d[0].s1-d[0].s0+1e-6,'drawer bay spans the wing '+z);}
 const win=bays.filter(b=>b.type==='window');assert.equal(win.length,1);
 const i=bays.indexOf(win[0]);assert(bays[i-2].type==='panel'&&bays[i+2].type==='panel','a wide panel each side of the window');
 const crank=fields.filter(b=>b.crank!=null);assert.equal(crank.length,1);assert(crank[0].crank>win[0].s1,'crank on the left of the window');
 for(const side of ['left','right']){const c=bays.filter(b=>b.corner===side);assert.equal(c.length,1,side);assert(c[0].type==='panel'&&c[0].door,side+' corner: a door-like panel with hinges');}
});
test('The paper panels breathe with the seven sky states: night low amber, day almost off, festival warmest',()=>{
 const g=BOX_GLOW;assert(g.day<.05&&g.day<g.dawn&&g.dawn<g.golden&&g.golden<g.dusk&&g.dusk<g.moonlit&&g.moonlit<g.night&&g.night<g.festival);
 assert(g.festival<=.45,'never a light show');
 for(const k of Object.keys(g))assert(BOX_BOUNCE[k]>0,'warm bounce in '+k);assert(BOX_BOUNCE.night>BOX_BOUNCE.day);
 assert.equal(boxGlow({night:1}),g.night);assert(Math.abs(boxGlow({dusk:.5,night:.5})-(g.dusk+g.night)/2)<1e-9);assert.equal(boxGlow({}),g.dusk);
});
test('The drawer mouth sits under the lip, as wide as the drawer, and the bow front closes flush with the wall',()=>{
 assert.equal(MOUTH.top,BOX.lipLow);assert(MOUTH.bottom>BOX.panelTop-.5&&MOUTH.bottom<WING.deck);
 const apex=drawerApex();for(let k=0;k<=10;k++){const z=MOUTH.zBack+(MOUTH.zFront-MOUTH.zBack)*k/10;assert(wallEast(z).x<=apex+1e-9);}
 const w=wallAt(0);assert(Math.abs(Math.hypot(...w.n)-1)<1e-9);
});
