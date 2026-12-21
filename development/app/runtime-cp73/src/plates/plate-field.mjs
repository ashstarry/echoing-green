// lead (after the owner's review: "light on the people and the fox changes very fast; the tram is ridged"):
// the light of live things comes from a small, smooth light field instead of a probe walked down per pixel.
//
// Before, every pixel (or every part) of a live thing walked down through the depth plate to the surface below it and
// read the full-resolution plate light there. Neighbouring pixels, parts and frames landed on different surfaces
// (sleeper / gap, deck / rail / water, eave / street): stripes on the tram, a disc on its roof, coats that flipped
// between dark and pale from one frame to the next.
//
// Now the same walk is done ONCE per cell of a coarse grid over the stage (x, z every 0.25 units, heights every 0.3):
//   A  the S light layers, decoded to linear and box-filtered to 1/16 (one small array, rebuilt when the layers change)
//   B  per cell: the walk down from the cell's centre -> how far below the plate surface is (static)
//   C  per frame: the light groups (weights, lamp factors, rim) of that surface from A -> total, key, tree, sky parts
//   D  per frame: a small blur over neighbouring cells, and the direction the light comes from (its gradient)
// A live fragment reads D at its own position (two height slices, bilinear): a few texture reads, smooth in space, so
// smooth in time as the thing moves. This is the light-probe-grid practice for dynamic things in a baked scene.
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {PLATE_COMMON} from './plate-shaders.mjs';

export const FIELD={x0:-15,x1:15,z0:-15,z1:15,nx:120,nz:120,y0:-.6,dy:.3,ny:14,down:16};
const VS='in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}';
const HEAD=`precision highp float;precision highp int;precision highp sampler2DArray;
#define texture2D texture
#include <packing>
${PLATE_COMMON}
uniform vec4 fGrid;uniform vec4 fDim;uniform float fDy; // x0,z0,dx,dz ; nx,nz,ny,y0
vec3 fCell(vec2 fc){float i=mod(floor(fc.x),fDim.x),k=floor(fc.x/fDim.x),j=floor(fc.y);return vec3(fGrid.x+(i+.5)*fGrid.z,fDim.w+k*fDy,fGrid.y+(j+.5)*fGrid.w);}
`;

export function createLiveField({renderer,live,n}){
 const G=FIELD,W=G.nx*G.ny,H=G.nz;
 const opt={depthBuffer:false,type:THREE.HalfFloatType,generateMipmaps:false,colorSpace:THREE.NoColorSpace};
 const walk=new THREE.WebGLRenderTarget(W,H,{...opt,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});walk.texture.name='live field walk';
 const raw=new THREE.WebGLRenderTarget(W,H,{...opt,count:4,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
 const out=new THREE.WebGLRenderTarget(W,H,{...opt,count:4,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 out.textures.forEach((t,i)=>{t.name='live field '+i;});
 let lo=null; // array of the light layers at 1/down, linear x scale
 const grid={fGrid:{value:new THREE.Vector4(G.x0,G.z0,(G.x1-G.x0)/G.nx,(G.z1-G.z0)/G.nz)},fDim:{value:new THREE.Vector4(G.nx,G.nz,G.ny,G.y0)},fDy:{value:G.dy}};
 const mat=(fragmentShader,uniforms)=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader,uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending});
 // A: one layer of a source array, decoded and averaged over down x down texels (8 x 8 bilinear reads)
 const downU={src:{value:null},layer:{value:0},texel:{value:new THREE.Vector2()},scale:{value:1},taps:{value:G.down/2}};
 const downQ=new FullScreenQuad(mat(`precision highp float;precision highp sampler2DArray;
uniform sampler2DArray src;uniform float layer,scale,taps;uniform vec2 texel;out vec4 o;
void main(){vec2 size=vec2(textureSize(src,0).xy);vec2 c=gl_FragCoord.xy*taps*2./size;vec3 s=vec3(0.);
 for(int i=0;i<16;i++){if(float(i)>=taps)break;for(int j=0;j<16;j++){if(float(j)>=taps)break;
  vec2 p=c+(vec2(float(i),float(j))-.5*(taps-1.))*2./size;s+=pow(texture(src,vec3(p.x,p.y,layer)).rgb,vec3(2.4));}}
 o=vec4(s/(taps*taps)*scale,1.);}`,downU));
 // B: the walk down from a cell's centre (the probe of PL2 .. PL5c, see plate-shaders plLive of plate-lit-3)
 const walkQ=new FullScreenQuad(mat(HEAD+`
uniform sampler2D plSDepth;uniform vec4 plSRect;uniform vec2 plSDR;uniform float plProbeWin,plProbeStep,plProbeOwn;out vec4 o;
float plSDepthAt(vec2 uv){vec2 st=plST(uv,plSRect);if(st.x<0.||st.x>1.||st.y<0.||st.y>1.)return 1e5;float n=plDecodeDepth(texture(plSDepth,st).rg);return n>=1.?1e5:plSDR.x+n*(plSDR.y-plSDR.x);}
void main(){vec3 Wp=fCell(gl_FragCoord.xy);float u=dot(Wp,plR),v=dot(Wp,plU),d=dot(Wp,plF);
 float found=0.,t=0.,hitT=0.;float fine=.84/plProbeStep;
 for(int i=0;i<64;i++){
  if(float(i)>=fine+14.)break;
  float st=float(i)<fine?plProbeStep:.22;t+=st;
  float dl=d-plF.y*t,ds=plSDepthAt(vec2(u,v-plU.y*t)),tt=t;
  if(ds<=dl+.04&&st>plProbeStep*1.5){float a=t-st,b=t;for(int j=0;j<6;j++){float m=.5*(a+b);if(plSDepthAt(vec2(u,v-plU.y*m))<=d-plF.y*m+.04)b=m;else a=m;}
   tt=b;dl=d-plF.y*b;ds=plSDepthAt(vec2(u,v-plU.y*b));}
  if(ds<=dl+.04&&ds>dl-plProbeWin){hitT=tt;found=1.;break;}
 }
 float own=found<.5&&plProbeOwn>.5&&plSDepthAt(vec2(u,v))<1e4?1.:0.;
 o=vec4(hitT,found,own,1.);}`,{...live,...grid}));
 // C: the light of the surface a cell found
 const rawU={...live,...grid,fWalk:{value:walk.texture},fLo:{value:null},fRectLo:live.plRectLo};
 const rawQ=new FullScreenQuad(mat(HEAD+`
uniform sampler2D fWalk;uniform sampler2DArray fLo;uniform vec4 fRectLo;
uniform vec3 plW[${n}];uniform int plCh[${n}];uniform int plKey,plTree,plSky,plHighSun,plLowSun;
uniform vec3 plFallback,plLiveSky;uniform float plLiveRim;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
void main(){vec3 Wp=fCell(gl_FragCoord.xy);vec4 w4=texelFetch(fWalk,ivec2(gl_FragCoord.xy),0);
 float u=dot(Wp,plR),v=dot(Wp,plU);vec2 uv=vec2(u,v-plU.y*w4.x);
 if(w4.y<.5&&w4.z<.5){o0=vec4(plFallback,0.);o1=vec4(0.,0.,0.,Wp.y);o2=vec4(0.);o3=vec4(0.);return;}
 vec3 rim=(1.+(plRimF(Wp)-1.)*plLiveRim)*plLiveSky;
 vec2 st=plST(uv,fRectLo);vec3 c=vec3(0.),kp=vec3(0.),tp=vec3(0.),sp=vec3(0.);
 for(int i=0;i<${n};i++){vec3 w=plW[i];if(w.r+w.g+w.b<=0.)continue;
  vec3 I=texture(fLo,vec3(st,float(i))).rgb*w*plLampFactor(plCh[i],uv);
  if(i==plHighSun||i==plLowSun)I*=plDayBeam(uv);
  // Reflected light wraps around the little painted figures.
  if(i==plKey)kp+=I;if(i==plHighSun)kp+=.39*I;if(i==plLowSun)kp+=.33*I;
  if(i==plTree)tp=I;if(i==plSky){I*=rim;sp=I;}c+=I;}
 o0=vec4(c-kp,w4.y);o1=vec4(kp,Wp.y-w4.x);o2=vec4(tp,0.);o3=vec4(sp,0.);}`,rawU));
 // D: blur over the neighbouring cells of the same slice, and the direction of the non-key light (PL5 item 9)
 const outU={...grid,r0:{value:raw.textures[0]},r1:{value:raw.textures[1]},r2:{value:raw.textures[2]},r3:{value:raw.textures[3]},plForm:live.plForm,fReach:{value:2}};
 const outQ=new FullScreenQuad(mat(`precision highp float;precision highp int;
uniform sampler2D r0,r1,r2,r3;uniform vec4 fDim,plForm;uniform float fReach;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
ivec2 at(ivec2 c,int di,int dj){int nx=int(fDim.x),k=c.x/nx,i=clamp(c.x-k*nx+di,0,nx-1);return ivec2(k*nx+i,clamp(c.y+dj,0,int(fDim.y)-1));}
float lum(ivec2 p){return dot(texelFetch(r0,p,0).rgb,vec3(.2126,.7152,.0722));}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);
 vec4 a0=vec4(0.),a1=vec4(0.),a2=vec4(0.),a3=vec4(0.);float ws=0.;
 for(int di=-1;di<=1;di++)for(int dj=-1;dj<=1;dj++){float w=(di==0?2.:1.)*(dj==0?2.:1.);ivec2 p=at(c,di,dj);
  a0+=texelFetch(r0,p,0)*w;a1+=texelFetch(r1,p,0)*w;a2+=texelFetch(r2,p,0)*w;a3+=texelFetch(r3,p,0)*w;ws+=w;}
 a0/=ws;a1/=ws;a2/=ws;a3/=ws;
 int r=int(fReach);float a=lum(at(c,r,0)),b=lum(at(c,-r,0)),e=lum(at(c,0,r)),f=lum(at(c,0,-r));
 vec2 g=vec2(a-b,e-f)/max(a+b+e+f,1e-4)*2.;float gl=length(g);
 vec2 dir=gl>1e-4?g/gl*plForm.y*smoothstep(0.,.25,gl)*a0.a:vec2(0.);
 o0=a0;o1=vec4(a1.rgb,texelFetch(r1,c,0).a);o2=vec4(a2.rgb,dir.x);o3=vec4(a3.rgb,dir.y);}`,outU));
 const uniforms={plFld0:{value:out.textures[0]},plFld1:{value:out.textures[1]},plFld2:{value:out.textures[2]},plFld3:{value:out.textures[3]},
  plFldGrid:{value:new THREE.Vector4(G.x0,G.z0,G.nx/(G.x1-G.x0),G.nz/(G.z1-G.z0))},plSheen:{value:+(new URLSearchParams(globalThis.location?.search||'').get('sheen')??2.4)},plSheenTint:{value:+(new URLSearchParams(globalThis.location?.search||'').get('sheentint')??.8)},plFldDim:{value:new THREE.Vector4(G.nx,G.nz,G.ny,G.y0)},plFldDy:{value:G.dy}};
 let seen={},built=0,walked=0;
 function rebuildLo(){
  const src=[live.plLA.value,live.plLB.value,live.plLC.value],first=src[0].image;
  const w=Math.max(1,Math.ceil(first.width/G.down)),h=Math.max(1,Math.ceil(first.height/G.down));
  if(!lo||lo.width!==w||lo.height!==h){lo?.dispose();lo=new THREE.WebGLArrayRenderTarget(w,h,n,{...opt,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});lo.texture.name='live field light layers';}
  for(let i=0;i<n;i++){const s=src[live.plArr.value[i]];downU.src.value=s;downU.layer.value=live.plLay.value[i];downU.scale.value=live.plSc.value[i];
   // a layer that is not loaded (sun, pit: the 1 x 1 blank array) is read as it is: its weight is 0 until it arrives
   downU.taps.value=s.image.width>4?G.down/2:1;renderer.setRenderTarget(lo,i);downQ.render(renderer);}
  rawU.fLo.value=lo.texture;built++;
 }
 // called once per rendered frame, before the live things are drawn
 function update(){
  const prev=renderer.getRenderTarget(),prevLayer=renderer.getActiveCubeFace?.()??0,auto=renderer.autoClear;renderer.autoClear=false;
  const now={a:live.plLA.value,b:live.plLB.value,c:live.plLC.value,d:live.plSDepth.value};
  if(now.a!==seen.a||now.b!==seen.b||now.c!==seen.c)rebuildLo();
  if(now.d!==seen.d){renderer.setRenderTarget(walk);walkQ.render(renderer);walked++;}
  seen=now;
  renderer.setRenderTarget(raw);rawQ.render(renderer);
  renderer.setRenderTarget(out);outQ.render(renderer);
  renderer.setRenderTarget(prev);renderer.autoClear=auto;
 }
 return {uniforms,update,grid:G,stats:()=>({cells:W*H,size:[W,H],lo:lo?[lo.width,lo.height,n]:null,built,walked}),targets:{walk,raw,out},
  dispose(){walk.dispose();raw.dispose();out.dispose();lo?.dispose();for(const q of [downQ,walkQ,rawQ,outQ]){q.material.dispose();q.dispose();}}};
}
