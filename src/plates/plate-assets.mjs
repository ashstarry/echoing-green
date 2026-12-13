// PL1: load the pre-rendered plate sets (outputs/koyoi-2.0-model/box-v4/plates-v1/web, copied to public/plates)
// into GPU textures. Every image is decoded by the browser (createImageBitmap, no colour conversion, no
// premultiplication), uploaded once, and blitted on the GPU into its final texture:
//   albedo  RGBA8 with mipmaps (rgb = sqrt(albedo), a = coverage), full resolution
//   depth   RG8 (the 16-bit depth split in R and G, read with nearest filtering), full resolution
//   light   one RGBA8 array texture per set, one layer per light group, still gamma encoded (png^2.4 * scale),
//           optionally at a reduced resolution (opts.lightScale)
// Texture coordinates everywhere: s = (u - left) / (right - left), t = (top - v) / (top - bottom), i.e. t = 0 is the
// top row of the image, exactly as the image is stored.
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {take,HI_GROUPS,LO_GROUPS,EXTRA_GROUPS,depthFile} from './prefetch.mjs';

// The depth plates are shipped as lossless WebP (cwebp -lossless -exact; pixel-identical to the bake's PNGs, 1.3 MB less)
export const PLATE_BASE=new URL('../../plates/',import.meta.url).href;

async function bitmap(url){
 const blob=await (take(url)||fetch(url).then(r=>{if(!r.ok)throw Error('plate missing: '+url);return r.blob();}));
 return createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
}
function sourceTexture(bmp,nearest=false){
 const t=new THREE.Texture(bmp);t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=THREE.NoColorSpace;t.generateMipmaps=false;
 t.minFilter=t.magFilter=nearest?THREE.NearestFilter:THREE.LinearFilter;t.needsUpdate=true;return t;
}
// Blit `src` (or the region crop=[s0,t0,s1,t1] of it) into the current render target.
const blit=new FullScreenQuad(new THREE.ShaderMaterial({
 uniforms:{src:{value:null},crop:{value:new THREE.Vector4(0,0,1,1)},mode:{value:0}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
 // vUv.y = 0 is the bottom of the target = its texture row t = 0, which receives the source row t = crop.y
 fragmentShader:`precision highp float;uniform sampler2D src;uniform vec4 crop;uniform int mode;varying vec2 vUv;
  // Accumulate the paper grain once, in the original plate's coordinate
  // system. Mipmaps then carry it through zooming without temporal shimmer.
  float fleck(vec2 p) {
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    v+=dot(v,v.yzx+19.19);
    return fract((v.x+v.y)*v.z);
  }
  vec3 press(vec2 st,vec4 pixel) {
    vec2 size=vec2(textureSize(src,0)), p=st*size;
    float tooth=fleck(floor(p*.69))-.5;
    float pulp=fleck(floor(vec2(p.x*.145+p.y*.03,p.y*.63)))-.5;
    float longFibre=fleck(floor(vec2(p.x*.62-p.y*.19,p.y*.17)))-.5;
    vec4 nw=texture2D(src,st-vec2(1.4,1.7)/size);
    vec4 se=texture2D(src,st+vec2(1.4,1.7)/size);
    float lip=length(pixel.rgb-nw.rgb)*nw.a,foot=length(pixel.rgb-se.rgb)*se.a;
    float edge=smoothstep(.075,.46,lip+foot)*(.70+.30*tooth);
    vec3 dye=pixel.rgb;
    float value=dot(dye,vec3(.24,.67,.09));
    float strength=smoothstep(.04,.26,value)*(1.-smoothstep(.79,.99,value));
    // Slate / floor stone / stained timber: colour families in the miniature
    // have different wear, all in the same source-plate coordinate system.
    float slate=smoothstep(.045,.19,dye.b-dye.r);
    float wood=smoothstep(.06,.23,dye.r-dye.b)*(1.-smoothstep(.18,.39,dye.r-dye.g));
    float stone=1.-smoothstep(.025,.12,max(dye.r,max(dye.g,dye.b))-min(dye.r,min(dye.g,dye.b)));
    float meander=p.y+sin(.098*p.x+.17*p.y)*.85+sin(.21*p.x-.06*p.y)*.30;
    float streak=sin(meander*1.21+sin(meander*.38)+longFibre*.68);
    float fibre=tooth*.076+pulp*.059+longFibre*.044;
    fibre+=wood*(.029*streak+.026*pulp)+slate*(tooth*.052-longFibre*.043);
    fibre+=stone*(.062*(fleck(floor(p*.39))-.5)+.042*(fleck(floor(p*.106))-.5));
    vec3 bare=mix(vec3(.93,.838,.675),vec3(.63,.735,.79),slate);
    vec3 cut=mix(dye,bare,(.115+.052*slate+.049*wood)*edge*smoothstep(.03,.37,lip));
    vec3 shaded=cut*(1.+fibre-.104*edge*smoothstep(.04,.45,foot));
    return mix(dye,shaded,strength*(mode==4?.52:1.));
  }
  void main(){vec2 st=vec2(mix(crop.x,crop.z,vUv.x),mix(crop.y,crop.w,vUv.y));vec4 c=texture2D(src,st);
   if(mode>=3&&c.a>.03)c.rgb=press(st,c);
   gl_FragColor=mode==1?vec4(c.rg,0.,1.):mode==2?vec4(c.r,c.b,0.,1.):c;}`,
 depthTest:false,depthWrite:false,blending:THREE.NoBlending}));

function render(renderer,target,layer,src,crop,mode){
 const prev=renderer.getRenderTarget(),auto=renderer.autoClear;
 blit.material.uniforms.src.value=src;blit.material.uniforms.crop.value.fromArray(crop);blit.material.uniforms.mode.value=mode;
 renderer.setRenderTarget(target,layer);renderer.autoClear=false;blit.render(renderer);renderer.setRenderTarget(prev);renderer.autoClear=auto;
}

// Bounding box (in [0,1] texture coordinates, with margin) of the pixels with alpha > 0, from a small copy.
function alphaBox(bmp){
 const w=Math.max(8,Math.round(bmp.width/16)),h=Math.max(8,Math.round(bmp.height/16));
 const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bmp,0,0,w,h);
 const d=x.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++)if(d[(y*w+i)*4+3]>0){x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 if(x1<0)return [0,0,1,1];
 return [Math.max(0,(x0-2)/w),Math.max(0,(y0-2)/h),Math.min(1,(x1+3)/w),Math.min(1,(y1+3)/h)];
}

// PL2: light layers live in up to three array textures per set, at their own resolutions (VRAM, see the report):
//   A  'hi'  the lamp districts and win (local, detailed)           opts.tiers.hi.scale
//   B  'lo'  sky, fill, key, box (broad, low frequency)            opts.tiers.lo.scale
//   C  'extra' sunL, sunH, pit: loaded only when their weight leaves zero (loadExtra), freed after a while at zero
// opts: {crop, albedoScale, depthScale, noDepth, normalScale (S only: RG8 normal), tiers:{hi:{groups,scale},lo:{..},extra:{..}}}
// set.layers: [{g, arr:0|1|2, layer, scale}] in manifest group order (only groups the set has).
export {HI_GROUPS,LO_GROUPS,EXTRA_GROUPS};
function arrayTarget(w,h,n,name){const t=new THREE.WebGLArrayRenderTarget(w,h,Math.max(1,n),{depthBuffer:false,type:THREE.UnsignedByteType,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,colorSpace:THREE.NoColorSpace});t.texture.name=name;return t;}
export async function loadPlateSet({renderer,manifest,name,opts={}}){
 const set=manifest.sets[name],base=PLATE_BASE,has=g=>!!set.layers[g];
 const tiers=opts.tiers||{hi:{scale:1},lo:{scale:1},extra:{scale:1}};
 const tierGroups=[HI_GROUPS,LO_GROUPS,EXTRA_GROUPS].map(list=>manifest.groups.filter(g=>has(g)&&list.includes(g)));
 const t0=performance.now();
 const wantNormal=!!opts.normalScale;
 const [alb,dep,nrm,...lights]=await Promise.all([bitmap(base+set.files.albedo),opts.noDepth?null:bitmap(base+depthFile(set.files.depth)),wantNormal?bitmap(base+set.files.normal):null,...[...tierGroups[0],...tierGroups[1]].map(g=>bitmap(base+set.layers[g].file))]);
 const tDecode=performance.now()-t0;
 const crop=opts.crop?alphaBox(alb):[0,0,1,1];
 const [L,R,B,T]=set.hi.rect_units,rectHi=[L+crop[0]*(R-L),L+crop[2]*(R-L),T-crop[3]*(T-B),T-crop[1]*(T-B)];
 const lo=set.lo.rect_units;
 const lcrop=[(rectHi[0]-lo[0])/(lo[1]-lo[0]),(lo[3]-rectHi[3])/(lo[3]-lo[2]),(rectHi[1]-lo[0])/(lo[1]-lo[0]),(lo[3]-rectHi[2])/(lo[3]-lo[2])].map(v=>Math.min(1,Math.max(0,v)));
 const rectLo=[lo[0]+lcrop[0]*(lo[1]-lo[0]),lo[0]+lcrop[2]*(lo[1]-lo[0]),lo[3]-lcrop[3]*(lo[3]-lo[2]),lo[3]-lcrop[1]*(lo[3]-lo[2])];
 const hw=Math.max(1,Math.round(alb.width*(crop[2]-crop[0])*(opts.albedoScale||1))),hh=Math.max(1,Math.round(alb.height*(crop[3]-crop[1])*(opts.albedoScale||1)));
 const ds=opts.depthScale||1,dw=dep?Math.max(1,Math.round(dep.width*(crop[2]-crop[0])*ds)):1,dh=dep?Math.max(1,Math.round(dep.height*(crop[3]-crop[1])*ds)):1;
 const lsize=sc=>[Math.max(1,Math.round(set.lo.px[0]*(lcrop[2]-lcrop[0])*sc)),Math.max(1,Math.round(set.lo.px[1]*(lcrop[3]-lcrop[1])*sc))];
 // albedo: RGBA8, mipmapped unless opts.noMips (a plate seen at about its own resolution)
 const albedo=new THREE.WebGLRenderTarget(hw,hh,{depthBuffer:false,type:THREE.UnsignedByteType,generateMipmaps:!opts.noMips,minFilter:opts.noMips?THREE.LinearFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,colorSpace:THREE.NoColorSpace});
 albedo.texture.anisotropy=opts.noMips?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());albedo.texture.name=`plate ${name} albedo`;
 {const s=sourceTexture(alb);render(renderer,albedo,0,s,crop,name==='W'?0:name==='BG'?4:3);s.dispose();alb.close?.();}
 const depth=new THREE.WebGLRenderTarget(dw,dh,{depthBuffer:false,type:THREE.UnsignedByteType,format:THREE.RGFormat,generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,colorSpace:THREE.NoColorSpace});
 depth.texture.name=`plate ${name} depth`;
 if(dep){const s=sourceTexture(dep,true);render(renderer,depth,0,s,crop,1);s.dispose();dep.close?.();}
 // normal (S): RG8 = (x, z) of the three.js normal, y rebuilt as +sqrt(1-x^2-z^2)
 let normal=null,nw=0,nh=0;
 if(nrm){nw=Math.round(nrm.width*(crop[2]-crop[0])*opts.normalScale);nh=Math.round(nrm.height*(crop[3]-crop[1])*opts.normalScale);
  normal=new THREE.WebGLRenderTarget(nw,nh,{depthBuffer:false,type:THREE.UnsignedByteType,format:THREE.RGFormat,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,colorSpace:THREE.NoColorSpace});
  normal.texture.name=`plate ${name} normal`;const s=sourceTexture(nrm);render(renderer,normal,0,s,crop,2);s.dispose();nrm.close?.();}
 const arrays=[null,null,null],layers=[];
 let k=0;
 for(const t of [0,1]){const gs=tierGroups[t];if(!gs.length)continue;const sc=(t===0?tiers.hi:tiers.lo).scale;const [w,h]=lsize(sc);
  const rt=arrayTarget(w,h,gs.length,`plate ${name} light ${'AB'[t]}`);arrays[t]={rt,groups:gs,size:[w,h],scale:sc};
  gs.forEach((g,i)=>{const src=sourceTexture(lights[k]);render(renderer,rt,i,src,lcrop,0);src.dispose();lights[k].close?.();k++;layers.push({g,arr:t,layer:i});});}
 for(const g of tierGroups[2])layers.push({g,arr:2,layer:tierGroups[2].indexOf(g)});
 layers.sort((a,b)=>manifest.groups.indexOf(a.g)-manifest.groups.indexOf(b.g));
 const out={name,groups:layers.map(l=>l.g),layers,index:Object.fromEntries(layers.map((l,i)=>[l.g,i])),scales:layers.map(l=>set.layers[l.g].scale),means:layers.map(l=>set.layers[l.g].mean),
  rectHi,rectLo,lcrop,depthRange:set.depth_range,albedo:albedo.texture,depth:depth.texture,normal:normal?.texture||null,arrays,targets:[albedo,depth,normal].filter(Boolean),
  size:{albedo:[hw,hh],depth:[dw,dh],normal:[nw,nh],A:arrays[0]?.size,B:arrays[1]?.size},extraGroups:tierGroups[2],extraScale:tiers.extra.scale,
  ms:{decode:Math.round(tDecode),total:Math.round(performance.now()-t0)},crop,
  vram(){const arr=this.arrays.filter(Boolean).reduce((n,a)=>n+a.size[0]*a.size[1]*4*a.groups.length,0);return {albedo:hw*hh*4*(opts.noMips?1:4/3),depth:dep?dw*dh*2:0,normal:nw*nh*2,light:arr};},
  // load the extra (sun, pit) layers; resolves to true when they are in place
  async loadExtra(){
   if(this.arrays[2]||!this.extraGroups.length)return !!this.arrays[2];
   if(this._loading)return this._loading;
   this._loading=(async()=>{const bm=await Promise.all(this.extraGroups.map(g=>bitmap(base+set.layers[g].file)));const [w,h]=lsize(this.extraScale);
    const rt=arrayTarget(w,h,bm.length,`plate ${name} light C`);bm.forEach((b,i)=>{const src=sourceTexture(b);render(renderer,rt,i,src,lcrop,0);src.dispose();b.close?.();});
    this.arrays[2]={rt,groups:this.extraGroups,size:[w,h],scale:this.extraScale};this._loading=null;return true;})();
   return this._loading;
  },
  freeExtra(){if(this.arrays[2]){this.arrays[2].rt.dispose();this.arrays[2]=null;}},
  dispose(){for(const t of this.targets)t.dispose();for(const a of this.arrays)a?.rt.dispose();},
 };
 return out;
}

export async function loadManifest(){return take(PLATE_BASE+'manifest.json')||fetch(PLATE_BASE+'manifest.json').then(r=>r.json());}
export async function loadJacks(){return take(PLATE_BASE+'jacks.json')||fetch(PLATE_BASE+'jacks.json').then(r=>r.json());}
export async function loadLut(){
 const bmp=await bitmap(PLATE_BASE+'lut.png');const t=new THREE.Texture(bmp);
 // lut.png is a 1024x32 strip of 32 slices (r along x inside a slice, slice index = b, g along y). Row 0 of the file is
 // the TOP row; LP0 found g = 0 at the BOTTOM row of the file, i.e. texture t = 1 - (g+0.5)/32 with flipY = false.
 t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;t.name='plate LUT';return t;
}
