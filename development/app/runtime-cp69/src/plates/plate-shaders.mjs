import {pondUniforms,POND_GLSL} from './pond-light.mjs';
// PL1: shaders of the plate renderer.
//  - plate quads (BG, S, W): albedo x re-weighted light groups, gl_FragDepth from the depth plate
//  - props (P): their real meshes, coloured by projecting the P set at their rest position
//  - live things: any lit three.js material gets its lighting replaced by the plates' light at its feet
// All three write LINEAR light; the final pass applies tilt-shift, then lut.png.
import * as THREE from 'three';

// --- shared GLSL ------------------------------------------------------------------------------------------------
// plate coordinates of a three.js world point: u = P.R, v = P.U, d = P.F; texture coords s,t (t = 0 at the top)
export const PLATE_COMMON=/* glsl */`
uniform vec3 plR,plU,plF;
// xy follows the folded sun. z fades with the day and the rain.
uniform vec3 plDay;
vec3 plDayBeam(vec2 uv){
 // Warm slant across the paving, cool open shade at the lip of the box.
 float d=abs(dot(uv-vec2(1.,.4),vec2(-.48,.88)));
 return mix(vec3(1.),mix(vec3(1.06,1.,.96),vec3(.53,.66,.79),smoothstep(1.,10.,d)),plDay.z);
}
uniform vec4 plLampRect;          // u0,u1,v0,v1 covered by the lamp-factor maps
uniform sampler2D plLampA,plLampB; // per-lamp-group factors (partition of unity of the lamps' own factors)
uniform float plLampOn;
uniform sampler2D plKeyMap,plContactMap;  // live-only shadow maps (RGBA-packed depth)
uniform mat4 plKeyMatrix,plContactMatrix;
uniform vec2 plKeyTexel,plContactTexel;
uniform float plKeyOn,plContactOn,plContactRange,plKeyStrength,plContactStrength,plNoMip;
vec4 plAlbedo(sampler2D t,vec2 st){return plNoMip>.5?textureLod(t,st,0.):texture2D(t,st);}
vec2 plST(vec2 uv,vec4 r){return vec2((uv.x-r.x)/(r.y-r.x),(r.w-uv.y)/(r.w-r.z));}
float plDecodeDepth(vec2 rg){return (floor(rg.r*255.+.5)*256.+floor(rg.g*255.+.5))/65535.;}
float plIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// factor of light-group channel ch (-1: none) at plate point uv
float plLampFactor(int ch,vec2 uv){
 if(ch<0||plLampOn<.5)return 1.;
 vec2 st=clamp(vec2((uv.x-plLampRect.x)/(plLampRect.y-plLampRect.x),(uv.y-plLampRect.z)/(plLampRect.w-plLampRect.z)),0.,1.);
 return ch<4?texture2D(plLampA,st)[ch]:texture2D(plLampB,st)[ch-4];
}
float plKeyShadow(vec3 w){ // 1 = lit by the key, 0 = a live thing stands between the key and w
 if(plKeyOn<.5)return 1.;
 vec4 c=plKeyMatrix*vec4(w,1.);c.xyz/=c.w;
 if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
 float s=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float d=unpackRGBAToDepth(texture2D(plKeyMap,c.xy+vec2(float(i),float(j))*plKeyTexel*1.25));s+=step(c.z-.0015,d);}
 return mix(1.,s/9.,plKeyStrength);
}
uniform sampler2D plTreeMap;uniform mat4 plTreeMatrix;uniform vec2 plTreeTexel;uniform float plTreeOn,plTreeStrength;
// the lantern tree's lamps (a spot looking down from the crown): live things cast radial shadows in its pool
float plTreeShadow(vec3 w){
 if(plTreeOn<.5)return 1.;
 vec4 c=plTreeMatrix*vec4(w,1.);if(c.w<=0.)return 1.;c.xyz/=c.w;
 if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
 float s=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float d=unpackRGBAToDepth(texture2D(plTreeMap,c.xy+vec2(float(i),float(j))*plTreeTexel*1.5));s+=step(c.z-.0006,d);}
 return mix(1.,s/9.,plTreeStrength);
}
// PL2: deferred lights on the painting (follow spot, firework reflections, markers, set pieces, garlands ...):
// position from depth, Lambert on the normal, range falloff (three.js punctual style), no shadows.
#define PL_MAXD 12
uniform int plDN;uniform vec4 plDPos[PL_MAXD],plDCol[PL_MAXD],plDDir[PL_MAXD];uniform float plDPen[PL_MAXD];uniform float plDGain;
vec3 plDeferred(vec3 w,vec3 n){
 vec3 c=vec3(0.);
 for(int i=0;i<PL_MAXD;i++){
  if(i>=plDN)break;
  // Most miniature lights occupy a tiny part of the page. Reject a point
  // outside its authored range before normalising and computing falloff.
  vec3 L=plDPos[i].xyz-w;
  float radius=plDPos[i].w,distSq=dot(L,L);
  if((radius>0.&&distSq>=radius*radius)||dot(n,L)<=0.)continue;
  float d=sqrt(distSq);L/=max(d,1e-4);
  float att=1./max(plDCol[i].w==2.?distSq:pow(d,plDCol[i].w),.01);
  if(radius>0.){float q=distSq/(radius*radius);float falloff=1.-q*q;att*=falloff*falloff;}
  if(plDDir[i].w>-1.5){float cd=dot(-L,plDDir[i].xyz);att*=smoothstep(plDDir[i].w,plDPen[i],cd);}
  c+=plDCol[i].rgb*att*max(dot(n,L),0.);
 }
 return c*plDGain;
}
uniform float plWet,plSnowOn;
// PL5: rim moonlight. The sky group is scaled per pixel by 1 + k * smoothstep(r0, r1, d) * tint, d = the ground-plane
// distance of the lit point from the lantern tree: the warm pool keeps its balance, the rim of the stage gets a cool,
// readable moonlight (plRim = k, r0, r1; plRimC = the tree's x, z)
uniform vec4 plRim;uniform vec2 plRimC;uniform vec3 plRimTint;
vec3 plRimF(vec3 w){if(plRim.x<=0.)return vec3(1.);return 1.+plRim.x*smoothstep(plRim.y,plRim.z,length(w.xz-plRimC))*plRimTint;}
// PL5b snow cue: a cool sweep across the whole house from the lid (back) to the front. plSweep = the band's edge on the
// back axis (model units from the tree, + towards the lid), its soft half-width, the amount; everything behind the
// edge takes the cool tint
uniform vec4 plSweep;uniform vec3 plSweepTint;
vec3 plSweepF(vec3 w){if(plSweep.z<=0.)return vec3(1.);vec2 b=normalize(plU.xz+vec2(1e-4,0.));float s=dot(w.xz-plRimC,b);
 float k=smoothstep(plSweep.x-plSweep.y,plSweep.x+plSweep.y,s);
 // plSweep.w > 0: a band of that depth instead of everything behind the edge (a shadow or a light crossing the town)
 if(plSweep.w>0.)k*=1.-smoothstep(plSweep.x+plSweep.w-plSweep.y,plSweep.x+plSweep.w+plSweep.y,s);
 return mix(vec3(1.),plSweepTint,plSweep.z*k);}
vec3 plNormalRG(vec2 rg){vec2 xz=rg*2.-1.;return vec3(xz.x,sqrt(max(0.,1.-dot(xz,xz))),xz.y);}
// paper snow on an upward face at w (exposure from the GLB top-depth map made at load)
uniform sampler2D plSnowDepth;uniform float plSnow;
float plSnH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float plSnN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(plSnH(i),plSnH(i+vec2(1.,0.)),f.x),mix(plSnH(i+vec2(0.,1.)),plSnH(i+vec2(1.,1.)),f.x),f.y);}
float plSnowCover(vec3 w,float ny){
 if(plSnow<=.002)return 0.;
 vec2 su=vec2(w.x,-w.z)/29.2+.5;float sky=20.-(texture2D(plSnowDepth,su).r*23.9+.1);float ex=smoothstep(-.045,.025,w.y-sky);
 // lead: snow lies in soft drifts (smooth noise, patches about half a unit wide), never per-cell salt and pepper,
 // which read as television static from afar
 float drift=plSnN(w.xz*1.7)*.68+plSnN(w.xz*5.3+7.1)*.32;
 return smoothstep(0.,.3,plSnow-.1-drift*.24)*smoothstep(.28,.82,ny)*ex;
}
// soft darkening right under live things (the lowest live surface seen from below, within plContactRange above w)
float plContact(vec3 w){
 if(plContactOn<.5)return 1.;
 vec4 c=plContactMatrix*vec4(w,1.);c.xyz/=c.w;
 if(c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;
 float o=0.;
 const int N=12;
 for(int i=0;i<N;i++){
  float a=float(i)*2.39996,r=sqrt((float(i)+.5)/float(N))*5.;
  vec2 q=c.xy+vec2(cos(a),sin(a))*r*plContactTexel;
  float d=unpackRGBAToDepth(texture2D(plContactMap,q));
  if(d>=.9999)continue;
  float h=(d-c.z)*plContactRange; // world units the live surface floats above w
  o+=(1.-smoothstep(.0,.38,h))*step(-.06,h)*(1.-smoothstep(.45,1.,r/5.));
 }
 return 1.-plContactStrength*clamp(o/float(N)*1.9,0.,1.);
}
`;

// sum of the light groups of one set over its (up to three) array textures: entry i lives in array Arr[i], layer Lay[i]
export function lightSum(n,prefix){
 return /* glsl */`
uniform sampler2DArray ${prefix}LA,${prefix}LB,${prefix}LC;
uniform float ${prefix}Sc[${n}];
uniform vec3 ${prefix}W[${n}];
uniform int ${prefix}Ch[${n}],${prefix}Arr[${n}],${prefix}Lay[${n}];
uniform int ${prefix}Key,${prefix}HighSun,${prefix}LowSun;
uniform int ${prefix}Tree;
uniform int ${prefix}Sky;
uniform vec4 ${prefix}RectLo;
// total light (weights, lamp factors, live key/tree shadow) of this set at plate point uv; the key part separately;
// rim: the factor on the sky group (PL5 rim moonlight, plRimF of the lit point)
vec3 ${prefix}TreePart; // PL5c item 6: the tree group's share of the last ${prefix}LightR call
vec3 ${prefix}SkyPart; // lead: the sky group's share of the last ${prefix}LightR call (what still reaches a roof)
vec3 ${prefix}LightR(vec2 uv,float keyShadow,float treeShadow,vec3 rim,out vec3 keyPart){
 vec2 st=plST(uv,${prefix}RectLo);
 vec3 c=vec3(0.);keyPart=vec3(0.);${prefix}TreePart=vec3(0.);${prefix}SkyPart=vec3(0.);
 for(int i=0;i<${n};i++){
  vec3 w=${prefix}W[i];
  if(w.r+w.g+w.b<=0.)continue;
  vec3 p=vec3(st,float(${prefix}Lay[i]));int a=${prefix}Arr[i];
  vec3 e=a==0?texture(${prefix}LA,p).rgb:a==1?texture(${prefix}LB,p).rgb:texture(${prefix}LC,p).rgb;
  vec3 I=pow(e,vec3(2.4))*${prefix}Sc[i]*w*plLampFactor(${prefix}Ch[i],uv);
  // The baked sunlight includes the buildings, but not the people.
  // Only direct light receives the moving shadow; keep skylight in it.
  if(i==${prefix}Key||i==${prefix}HighSun||i==${prefix}LowSun){
   float direct=i==${prefix}Key?1.:(i==${prefix}HighSun?.70:.51);
   if(i!=${prefix}Key)I*=plDayBeam(uv);
   I*=mix(1.,keyShadow,direct);keyPart+=direct*I;
  }
  if(i==${prefix}Tree){I*=treeShadow;${prefix}TreePart=I;}
  if(i==${prefix}Sky){I*=rim;${prefix}SkyPart=I;}
  c+=I;
 }
 return c;
}
vec3 ${prefix}Light(vec2 uv,float keyShadow,float treeShadow,out vec3 keyPart){return ${prefix}LightR(uv,keyShadow,treeShadow,vec3(1.),keyPart);}`;
}
// uniforms of a set's light sum (prefix s or pl); blankArray: bound where a set has no such array (yet)
export function lightUniforms(set,prefix,blankArray){
 const tex=k=>set.arrays[k]?.rt.texture||blankArray;
 return {[prefix+'LA']:{value:tex(0)},[prefix+'LB']:{value:tex(1)},[prefix+'LC']:{value:tex(2)},
  [prefix+'Sc']:{value:set.scales.slice()},[prefix+'W']:{value:set.groups.map(()=>new THREE.Vector3(1,1,1))},[prefix+'Ch']:{value:set.groups.map(()=>-1)},
  [prefix+'Arr']:{value:set.layers.map(l=>l.arr)},[prefix+'Lay']:{value:set.layers.map(l=>l.layer)},
  [prefix+'HighSun']:{value:set.index.sunH??-1},[prefix+'LowSun']:{value:set.index.sunL??-1},
  [prefix+'Key']:{value:set.index.key??-1},[prefix+'Tree']:{value:set.index.tree??-1},[prefix+'Sky']:{value:set.index.sky??-1},[prefix+'RectLo']:{value:new THREE.Vector4(...set.rectLo)}};
}

const DEPTH_TO_GL=/* glsl */`
uniform mat4 plProj;
float plFragDepth(vec3 world){vec4 c=plProj*viewMatrix*vec4(world,1.);return clamp(c.z/c.w*.5+.5,0.,1.);}
`;

// --- plate quads --------------------------------------------------------------------------------------------------
export function plateMaterial(set,shared,{overlay=false}={}){
 const n=Math.max(1,set.groups.length);
 const uniforms={
  ...shared,
  ...(overlay?pondUniforms():{}),
  pAlb:{value:set.albedo},pDepth:{value:set.depth},pRect:{value:new THREE.Vector4(...set.rectHi)},pDR:{value:new THREE.Vector2(...set.depthRange)},
  ...lightUniforms(set,'s',shared.plBlankArray.value),
  pEps:{value:.03},pMode:{value:0},pBias:{value:overlay?.03:0},pNormal:{value:set.normal},pHasNormal:{value:set.normal?1:0},pDeferred:{value:set.name==='BG'?0:1},
  pTint:{value:new THREE.Vector3(1,1,1)},pSkyFar:{value:8},pPond:{value:new THREE.Vector4(0,-1,0,-1)},pPondD:{value:new THREE.Vector2(0,-1)},pPondAlpha:{value:.75},pHaze:{value:new THREE.Vector3()},pInk:{value:new THREE.Vector3()},pInkAmount:{value:0},
 };
 const m=new THREE.ShaderMaterial({
  name:'plate '+set.name,uniforms,
  vertexShader:/* glsl */`attribute vec2 plate;varying vec2 vPlate;void main(){vPlate=plate;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
  fragmentShader:/* glsl */`precision highp float;precision highp sampler2DArray;
   #include <packing>
   ${PLATE_COMMON}
   ${lightSum(n,'s')}
   ${DEPTH_TO_GL}
   uniform sampler2D pAlb,pDepth,pNormal;uniform vec4 pRect;uniform vec2 pDR;uniform float pEps,pBias,pHasNormal,pDeferred,pInkAmount,pSkyFar,pPondAlpha;uniform vec4 pPond;uniform vec2 pPondD;uniform vec3 pTint,pHaze,pInk;uniform int pMode;
   ${overlay?POND_GLSL:''}
   varying vec2 vPlate;
   void main(){
    vec2 st=plST(vPlate,pRect);
    ${set.name==='BG'?`// Only visible when a window is wider or taller than the whole
    // painting. Let the lacquer fall into shadow beyond the fixed edge.
    vec2 sampleAt=clamp(vPlate,pRect.xz+.025,pRect.yw-.025);
    float extra=length(sampleAt-vPlate);st=plST(sampleAt,pRect);`:`
    vec2 sampleAt=vPlate;
    if(st.x<0.||st.x>1.||st.y<0.||st.y>1.)discard;`}
    vec4 a=plAlbedo(pAlb,st);
    float n=plDecodeDepth(texture2D(pDepth,st).rg);
    if(n>=1.||a.a<.02)discard;
    float d=pDR.x+n*(pDR.y-pDR.x);
    vec3 w=vPlate.x*plR+vPlate.y*plU+d*plF;
    ${set.name==='S'?`// The original pond has two raised, painted wakes at y=.664…668, even
    // after their ducks swim away. Restore just that blue inlay to the bed.
    // The water pass draws moving wakes, and keeps real fish above the bed.
    bool oldWake=pMode==0 && vPlate.x>pPond.x && vPlate.x<pPond.y &&
      vPlate.y>pPond.z && vPlate.y<pPond.w && abs(w.y-.666)<.009 && a.b>a.r+.048;
    if(oldWake){
      w+=plF*((.585-w.y)/plF.y);
      a.rgb=vec3(.258,.332,.413);
    }`:''}
    vec3 world=w;
    gl_FragDepth=plFragDepth(world-plF*pBias);
    ${set.name==='BG'?`// the box's back wall and lid lining act as a painted sky: live things in the sky (sky lanterns, the far-sea
    // screen's waves, birds) pass in front of it, never behind
    if(d>pSkyFar)gl_FragDepth=.99999;`:''}
    vec3 alb=a.rgb*a.rgb;
    vec3 nn=pHasNormal>.5?plNormalRG(texture2D(pNormal,st).rg):vec3(0.,1.,0.);
    ${set.name==='S'?'if(oldWake)nn=vec3(0.,1.,0.);':''}
    float cov=plSnowCover(world,nn.y);alb=mix(alb,vec3(.83,.86,.83),cov*${set.name==='BG'?'.06':'(world.y<1.2?.5:.9)'}); // lead: on the box itself (dark felt deck, lacquer frame) only a breath of frost: any more reads as static from afar
    alb*=1.-.14*plWet*smoothstep(.5,.95,nn.y);
    vec3 kp;
    vec3 L=sLightR(sampleAt,plKeyShadow(world),plTreeShadow(world),${set.name==='BG'?'vec3(1.)':'plRimF(world)'},kp)*plContact(world)*plSweepF(world);
    if(pDeferred>.5)L+=plDeferred(world,nn);
    vec3 col=max(alb,vec3(pEps))*L;
    // rain: wet upward faces mirror a little of the light they receive
    col+=plWet*smoothstep(.6,.98,nn.y)*.16*L*vec3(.92,.96,1.);
    ${set.name==='BG'?`// the box lining takes the backdrop's tint, a low warm haze and the wish's ink (classic: the paper room behind the town)
    // Bounce from the paper sun on the blue felt, kept off the red case.
    if(plDay.z>0.&&sampleAt.y>0.){
     float felt=smoothstep(.004,.034,a.b-a.r)*smoothstep(1.,5.5,sampleAt.y);
     vec2 dv=sampleAt-plDay.xy;
     vec3 bounce=vec3(.016,.036,.053)+vec3(.169,.104,.039)*exp(-.34*dot(dv,dv));
     col+=bounce*(felt*plDay.z);
    }
    col=mix(col,vec3(.003,.004,.011),smoothstep(0.,1.6,extra));
    col*=pTint;col+=pHaze*alb*.35*smoothstep(.9,-.3,st.y);
    {float l=dot(col,vec3(.2126,.7152,.0722));col=mix(col,pInk*l*2.4+col*.31,pInkAmount*.55);}`:''}
    ${set.name==='S'?`// The pale stone and the recessed joints lose separation in high sun.
    // Use the existing paving pigment and height, not an overlaid grid.
    // The overcast, dusk and night plates keep their original lighting.
    if(plDay.z>.53){
     float floorBand=smoothstep(.575,.616,world.y)*(1.-smoothstep(.69,.77,world.y));
     float dryStone=floorBand*smoothstep(.40,.59,a.g)*smoothstep(-.018,.057,a.r-a.b);
     float sun=smoothstep(.53,.995,plDay.z)*(1.-cov);
     float joint=1.-smoothstep(.635,.766,a.g);
     col*=1.-sun*dryStone*(.303+.215*joint);
    }`:''}
    if(pMode==1)col=vec3(fract(d));
    if(pMode==2)col=alb;
    if(pMode==3)col=L*.2;
    if(pMode==4)col=vec3(16.);
    if(pMode==6)col=vec3(plKeyShadow(world)*4.);
    if(pMode==7)col=vec3(plContact(world)*4.);
    if(pMode==8){vec4 kc=plKeyMatrix*vec4(world,1.);col=vec3(kc.xy,unpackRGBAToDepth(texture2D(plKeyMap,kc.xy)))*8.;}
    if(pMode==5)col=vec3(0.);
    ${overlay?`float alpha=a.a;if(vPlate.x>pPond.x&&vPlate.x<pPond.y&&vPlate.y>pPond.z&&vPlate.y<pPond.w&&d>pPondD.x&&d<pPondD.y){
      alpha*=pPondAlpha;
      if(pMode==0&&pondAwake>0.&&abs(world.y-.635)<.085){
        col=pondSurface(col,world.xz,L);
      }
    }`:''}
    gl_FragColor=vec4(col,${overlay?'alpha':'1.'});
   }`,
  depthTest:true,depthWrite:!overlay,transparent:overlay,
  blending:overlay?THREE.NormalBlending:THREE.NoBlending,toneMapped:false,
 });
 return m;
}
// a quad covering the set's rect on the plane d = 0 (plate coordinates in attribute `plate`)
export function plateQuad(set,material,basis){
 const [l,r,b,t]=set.rectHi,g=new THREE.BufferGeometry();
 const pad=set.name==='BG'?96:0;
 const corners=[[l-pad,b-pad],[r+pad,b-pad],[r+pad,t+pad],[l-pad,t+pad]];
 const pos=[],pl=[];for(const[u,v]of corners){const p=basis.R.clone().multiplyScalar(u).addScaledVector(basis.U,v);pos.push(p.x,p.y,p.z);pl.push(u,v);}
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('plate',new THREE.Float32BufferAttribute(pl,2));g.setIndex([0,1,2,0,2,3]);
 const m=new THREE.Mesh(g,material);m.frustumCulled=false;m.name='plate quad '+set.name;m.castShadow=false;m.receiveShadow=false;m.userData.plate=set.name;
 return m;
}

// --- props (P): real geometry, projected colour ----------------------------------------------------------------
export function propMaterial(set,shared){
 const n=Math.max(1,set.groups.length);
 const uniforms={...shared,pAlb:{value:set.albedo},pRect:{value:new THREE.Vector4(...set.rectHi)},
  ...lightUniforms(set,'s',shared.plBlankArray.value),
  pEps:{value:.03},pCut:{value:.35},pMode:{value:0}};
 return new THREE.ShaderMaterial({
  name:'plate props P',uniforms,side:THREE.DoubleSide,
  vertexShader:/* glsl */`attribute vec4 plateRest;varying vec4 vRest;varying vec3 vWorld;varying vec3 vN;uniform float plRestPose;
   void main(){vRest=plateRest;vec4 w=plRestPose>.5?vec4(plateRest.xyz,1.):modelMatrix*vec4(position,1.);vWorld=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:/* glsl */`precision highp float;precision highp sampler2DArray;
   #include <packing>
   ${PLATE_COMMON}
   ${lightSum(n,'s')}
   uniform sampler2D pAlb;uniform vec4 pRect;uniform float pEps,pCut;uniform int pMode;
   varying vec4 vRest;uniform vec2 plSeason;varying vec3 vWorld;varying vec3 vN;
   void main(){
    vec2 uv=vec2(dot(vRest.xyz,plR),dot(vRest.xyz,plU));
    vec3 nn=normalize(vN);if(dot(nn,plF)>0.)nn=-nn;
    vec2 st=plST(uv,pRect);
    vec4 a=plAlbedo(pAlb,st);
    if(a.a<pCut)discard;
    vec3 kp;
    vec3 L=sLightR(uv,plKeyShadow(vWorld),plTreeShadow(vWorld),plRimF(vWorld),kp)*plContact(vWorld)*plSweepF(vWorld)+plDeferred(vWorld,nn);
    vec3 alb=a.rgb*a.rgb;
    if(vRest.w>.0&&plSeason.x>.001){
     // Only the actual planted surfaces change dye, never the roofs,
     // coats or paving seen between them.
     float edge=1.-smoothstep(plSeason.y-3.,plSeason.y+3.,vRest.x+.48*vRest.z);
     float height=vRest.w>.6?smoothstep(1.02,1.82,vRest.y):.61;
     float vein=clamp(.41+.29*sin(vRest.x*3.3-vRest.z*1.8)+.23*nn.y+.19*cos(vRest.z*8.),0.,1.);
     float tone=.51+.87*dot(alb,vec3(.26,.60,.14));
     vec3 leaf=mix(vec3(.5,.017,.007),vec3(.96,.27,.018),vein);
     alb=mix(alb,leaf*tone,plSeason.x*edge*height);
    }
    alb=mix(alb,vec3(.83,.86,.83),plSnowCover(vWorld,nn.y)*.85);
    vec3 col=max(alb,vec3(pEps))*L;
    if(pMode==2)col=a.rgb*a.rgb;
    if(pMode==5)col=vec3(0.);
    gl_FragColor=vec4(col,1.);
   }`,
  toneMapped:false,
 });
}

// --- live things: replace the lighting of any lit three.js material ---------------------------------------------
// Light at the thing's feet: from the fragment straight down (world -y) until the S depth plate is reached; the S
// light groups there (same weights, lamp factors) are the light that arrives. A form term from the key (and the
// two suns), a hemispherical term for the rest, a soft gloss from the key, the live key shadow at the fragment.
export function liveLightGLSL(n,keyIndex,sunL,sunH){
 return /* glsl */`
#include <packing>
${PLATE_COMMON}
${lightSum(n,'pl')}
uniform sampler2D plSDepth;uniform vec4 plSRect;uniform vec2 plSDR;
uniform vec3 plKeyDir,plSunLDir,plSunHDir;uniform vec3 plFallback,plPondLight;uniform vec4 plPond;uniform float plPondY;uniform float plEmissive,plGloss,plLiveGain;
// PL5 item 9: form and colour of live things (plForm: x step of the light probe around the feet in world units,
// y lateral strength, z cool floor share, w lit-side gain; plTone: x desaturation of bright warm light, y its
// luminance knee, z pond floaters' light share, w their desaturation; plFloorTint: the cool floor's tint)
uniform vec4 plForm,plTone;uniform vec3 plFloorTint;uniform float plPondDef;uniform vec2 plLiveTree;uniform float plShadowOff,plProbeY,plProbeWin,plProbeStep,plProbeOwn,plProbeRefine;uniform vec3 plLiveSky;uniform float plLiveRim;uniform vec3 plTreeTop;uniform vec3 plRoof;uniform float plLiveFloor;
varying vec3 vPlateWorld;varying vec3 vPlateOrigin;
float plSDepthAt(vec2 uv){vec2 st=plST(uv,plSRect);if(st.x<0.||st.x>1.||st.y<0.||st.y>1.)return 1e5;float n=plDecodeDepth(texture2D(plSDepth,st).rg);return n>=1.?1e5:plSDR.x+n*(plSDR.y-plSDR.x);}
// returns irradiance for normal N (world) at W; keyOut = key irradiance normal to the key direction
vec3 plLive(vec3 W,vec3 N,out vec3 keyOut,out float found){
 // PL5 item 9: probe straight down from the part's origin when the fragment is near it (a figure's head, arm,
 // shoe ...): every pixel of the part then finds the same ground, instead of neighbouring pixels alternating between
 // two surfaces (the hatched look on figures over bridges and edges). Large things (tram, boat) keep the fragment.
 // PL5b item 4: the whole origin (height too): with the pixel's own height the rows of a coat started the walk down at
 // different heights and stopped on different surfaces (deck / rail / water), in horizontal bands
 vec3 Wp=W;if(plForm.x>0.&&length(W.xz-vPlateOrigin.xz)<.45){Wp.xz=vPlateOrigin.xz;if(plProbeY>.5)Wp.y=min(W.y,vPlateOrigin.y);}
 float u=dot(Wp,plR),v=dot(Wp,plU),d=dot(Wp,plF);
 vec2 hit=vec2(u,v);found=0.;float t=0.;
 // PL2: a sample counts as the ground under W only when the plate surface there is within 0.6 of the vertical line;
 // surfaces well in front of it (eaves, a bench seen from above) are passed; no ground -> the plate at W's own spot
 // PL5b item 4: fine steps near the start (plProbeStep, was .06): with the coarse step neighbouring rows of a figure
 // stepped over a thin rail or landed on it, in turn -> horizontal bands on coats (bridge, balconies)
 float fine=.84/plProbeStep;
 for(int i=0;i<64;i++){
  if(float(i)>=fine+14.)break;
  float st=float(i)<fine?plProbeStep:.22;t+=st;
  vec2 q=vec2(u,v-plU.y*t);float dl=d-plF.y*t;float ds=plSDepthAt(q);
  // PL5c item 1: a coarse step (.22) that first reaches a surface is bisected back to where the line meets it. Without this a
  // thing high over the stage (the kite) walks in .22 steps, longer than the .2 window: neighbouring rows met the
  // plaza just inside or just past the window in turn -> bands. A depth jump (eave edge) still refines to a surface
  // well in front, which is passed as before.
  if(ds<=dl+.04&&plProbeRefine>.5&&st>plProbeStep*1.5){float a=t-st,b=t;for(int j=0;j<6;j++){float m=.5*(a+b);if(plSDepthAt(vec2(u,v-plU.y*m))<=d-plF.y*m+.04)b=m;else a=m;}
   q=vec2(u,v-plU.y*b);dl=d-plF.y*b;ds=plSDepthAt(q);}
  if(ds<=dl+.04&&ds>dl-plProbeWin){hit=q;found=1.;break;}
 }
 vec3 kp;
 bool own=found<.5&&plProbeOwn>.5&&plSDepthAt(vec2(u,v))<1e4;
 // PL5c item 4: live things take only a share (plLiveRim) of the rim's moonlight gain: at the plates' full gain the sky
 // group flattened a tram at the station to pink and its roof to white; plLiveSky (per frame) holds a bright sky down
 vec3 rimW=(1.+(plRimF(W)-1.)*plLiveRim)*plLiveSky; // PL5b: the sky group's share on live things (its cool tint)
 // PL5b item 3: under the crown the tree's own lanterns light a live thing from above (the film): its crown does not
 // shade what stands beneath it. The tree's live shadow fades in only outside plLiveTree.x .. .y from the trunk.
 float treeSh=mix(1.,plTreeShadow(W+N*plShadowOff),smoothstep(plLiveTree.x,plLiveTree.y,length(W.xz-plRimC)));
 vec3 all=found>.5?plLightR(hit,1.,treeSh,rimW,kp):own?plLightR(vec2(u,v),1.,1.,rimW,kp):plFallback;
 // PL5c item 6: near the trunk the tree's own lanterns hang above a live thing: their light (the tree group's share at
 // the ground below it) falls on it from above as well, x plTreeTop.x on up-facing surfaces, fading out between
 // plTreeTop.y and .z from the trunk (hats and shoulders of the group under the crown go pale, as in the film)
 vec3 treeUp=(found>.5||own)?plTreePart*plTreeTop.x*(1.-smoothstep(plTreeTop.y,plTreeTop.z,length(W.xz-plRimC))):vec3(0.);
 // lead: the light gathered at the ground under a tall thing (lamps under the eaves, lit windows, the pools) hangs
 // below its top: it does not land on a tram's roof from above. The sky and the key still do. plRoof: height above the
 // probed ground where this starts / is complete, and how much of that light is taken off up-facing surfaces. Without
 // it the roof at the station took the forecourt's full light and the red enamel washed out to pink.
 if(found>.5&&plRoof.z>0.){float rc=smoothstep(plRoof.x,plRoof.y,t)*plRoof.z*max(N.y,0.);all-=max(all-kp-plSkyPart,vec3(0.))*rc;}
 // things high above the stage (cloud, birds) are lit by the stage's mean light rather than one spot below them
 float high=found>.5?smoothstep(1.3,3.2,t):own?0.:1.;all=mix(all,plFallback,high);kp*=1.-high;
 // things floating in the pond: the ground under them is the dark painted bed below the water; they take the
 // water surface's mean light instead (W set means x weights), the key kept for their form
 bool pond=u>plPond.x&&u<plPond.y&&v>plPond.z&&v<plPond.w&&W.y>plPondY-.12;
 if(pond){all=max(all,(plPondLight+kp)*plTone.z);}
 // lead: a live thing is never unlit: when the probe lands on a dark surface in front of it (a cap rising behind a
 // roof's edge) it keeps a share of the stage's mean light, so nobody turns into a black cut-out for a moment
 all=max(all,plFallback*plLiveFloor);
 vec3 rest=all-kp;
 // PL5 item 9: the non-key light has a direction. The plate light a short step around the feet on four sides: the
 // brighter side is towards the lamps, shop fronts, the tree; with "up" it gives a light direction for a wrapped
 // cosine, over a cool floor (the shadow side goes cool-dark, never black). The probe footprint is wide (plForm.x)
 // and the plate light smooth, so the direction does not flicker as a figure walks.
 vec3 Ld=vec3(0.,1.,0.);
 if(found>.5&&high<.99&&plForm.y>0.&&!pond){
  vec3 Rh=normalize(vec3(plR.x,0.,plR.z)),Fh=normalize(vec3(plU.x,0.,plU.z)+1e-4);
  vec2 dr=vec2(dot(Rh,plR),dot(Rh,plU))*plForm.x,df=vec2(dot(Fh,plR),dot(Fh,plU))*plForm.x;vec3 k2;
  float a=dot(plLightR(hit+dr,1.,1.,rimW,k2)-k2,vec3(.2126,.7152,.0722)),b=dot(plLightR(hit-dr,1.,1.,rimW,k2)-k2,vec3(.2126,.7152,.0722));
  float c=dot(plLightR(hit+df,1.,1.,rimW,k2)-k2,vec3(.2126,.7152,.0722)),e=dot(plLightR(hit-df,1.,1.,rimW,k2)-k2,vec3(.2126,.7152,.0722));
  vec2 g=vec2(a-b,c-e)/max(a+b+c+e,1e-4)*2.;
  vec3 Dh=g.x*Rh+g.y*Fh;float gl=length(Dh);
  Ld=normalize(vec3(0.,1.,0.)+(gl>1e-4?Dh/gl:vec3(0.))*plForm.y*smoothstep(0.,.25,gl));
 }
 float wr=.45,cw=max((dot(N,Ld)+wr)/(1.+wr),0.);
 float rl=dot(rest,vec3(.2126,.7152,.0722));
 vec3 floorC=mix(rest,vec3(rl),.35)*plFloorTint;
 vec3 restF=mix(floorC,rest*cw*plForm.w,1.-plForm.z);
 if(plForm.y<=0.)restF=rest*clamp(.62+.38*N.y,.15,1.);
 // the key arrives at the ground at cos = keyDir.y: undo it, then apply the fragment's own (wrapped) cosine
 vec3 kn=kp/max(plKeyDir.y,.3);
 float wrap=.25;
 float ck=max((dot(N,plKeyDir)+wrap)/(1.+wrap),0.);
 // PL5b item 4: the live thing's own key shadow is read a little off its surface (normal offset, plShadowOff): with
 // the depth bias alone a figure shadowed itself in bands ("shadow acne", the striped coat on the bridge)
 float sh=plKeyShadow(W+N*plShadowOff);
 keyOut=kn*sh;
 // the floaters' own lanterns (deferred lights on the water) reach them less than a point light would: half
 vec3 E=restF+kn*ck*sh+plDeferred(W,N)*(pond?plPondDef:1.)+treeUp*max(N.y,0.);
 // keep the thing's own paint under warm light: the irradiance tint desaturates towards its luminance as it gets
 // bright (the film's tone curve does this to the plates), more on the pond's floaters
 float el=dot(E,vec3(.2126,.7152,.0722));
 float ds=plTone.x*smoothstep(plTone.y*.25,plTone.y,el);if(pond)ds=max(ds,plTone.w);
 return mix(E,vec3(el),clamp(ds,0.,1.));
}`;
}

// lead: the same lighting of a live thing, read from the live light field (plate-field.mjs) instead of walking down
// per pixel. plFld0 = non-key light at the surface below (rgb), found (a); plFld1 = key part (rgb), height of that
// surface (a); plFld2 = the tree group's part (rgb), light direction x (a); plFld3 = the sky group's part (rgb), light
// direction z (a). Every fragment reads at its OWN position: the field is smooth, so a figure, its parts and a long
// tram car are lit continuously, and the light changes smoothly as they move.
export function liveFieldGLSL(){
 return /* glsl */`
#include <packing>
${PLATE_COMMON}
uniform sampler2D plFld0,plFld1,plFld2,plFld3;uniform vec4 plFldGrid,plFldDim;uniform float plFldDy;
uniform vec3 plKeyDir,plSunLDir,plSunHDir;uniform vec3 plFallback,plPondLight;uniform vec4 plPond;uniform float plPondY;uniform float plEmissive,plGloss,plLiveGain;
uniform vec4 plForm,plTone;uniform vec3 plFloorTint;uniform float plPondDef;uniform vec2 plLiveTree;uniform float plShadowOff;uniform vec3 plTreeTop;uniform vec3 plRoof;uniform float plLiveFloor;
vec3 plLdOut,plRestOut; // direction and colour of the lamp light of the last plLive call (the sheen uses them)
uniform float plSheen,plSheenTint;
varying vec3 vPlateWorld;varying vec3 vPlateOrigin;
void plField(vec3 P,out vec4 a,out vec4 b,out vec4 c,out vec4 d){
 float fx=clamp((P.x-plFldGrid.x)*plFldGrid.z,.5,plFldDim.x-.5),fz=clamp((P.z-plFldGrid.y)*plFldGrid.w,.5,plFldDim.y-.5);
 float fy=clamp((P.y-plFldDim.w)/plFldDy,0.,plFldDim.z-1.),k0=floor(fy),k1=min(k0+1.,plFldDim.z-1.),f=fy-k0;
 vec2 s=vec2(1./(plFldDim.x*plFldDim.z),1./plFldDim.y),p0=vec2(k0*plFldDim.x+fx,fz)*s,p1=vec2(k1*plFldDim.x+fx,fz)*s;
 a=mix(textureLod(plFld0,p0,0.),textureLod(plFld0,p1,0.),f);b=mix(textureLod(plFld1,p0,0.),textureLod(plFld1,p1,0.),f);
 c=mix(textureLod(plFld2,p0,0.),textureLod(plFld2,p1,0.),f);d=mix(textureLod(plFld3,p0,0.),textureLod(plFld3,p1,0.),f);
}
// returns irradiance for normal N (world) at W; keyOut = key irradiance normal to the key direction
vec3 plLive(vec3 W,vec3 N,out vec3 keyOut,out float found){
 float u=dot(W,plR),v=dot(W,plU);
 vec4 f0,f1,f2,f3;plField(W,f0,f1,f2,f3);
 found=f0.a;vec3 kp=f1.rgb;float t=max(W.y-f1.a,0.);
 // under the crown the tree's own lanterns light a live thing from above; its live shadow fades in outside (PL5b)
 float trunk=length(W.xz-plRimC);
 float treeSh=mix(1.,plTreeShadow(W+N*plShadowOff),smoothstep(plLiveTree.x,plLiveTree.y,trunk));
 vec3 all=f0.rgb+kp-f2.rgb*(1.-treeSh);
 vec3 treeUp=f2.rgb*plTreeTop.x*(1.-smoothstep(plTreeTop.y,plTreeTop.z,trunk));
 // the lamp light gathered at the ground does not land on the top of a tall thing (a tram's roof); sky and key do
 if(plRoof.z>0.){float rc=found*smoothstep(plRoof.x,plRoof.y,t)*plRoof.z*max(N.y,0.);all-=max(all-kp-f3.rgb,vec3(0.))*rc;}
 // things high above the stage (cloud, birds, the kite) take the stage's mean light
 float high=found*smoothstep(1.3,3.2,t);all=mix(all,plFallback,high);kp*=1.-high;
 // owner's review ("a strange frame on the tram"): the pond's rectangle was tested at the fragment's own place on the
 // plate, so the roof of a tram passing in FRONT of the pond lay inside it and took the floaters' light, with the
 // rectangle's edges drawn on its lacquer. Now the footprint at the water's level is tested, soft at the edges, and
 // things that never float (the tram: PL_NO_POND) are left out.
 float u0=dot(vec3(W.x,plPondY,W.z),plR),v0=dot(vec3(W.x,plPondY,W.z),plU);
 float pw=smoothstep(plPond.x-.15,plPond.x+.15,u0)*(1.-smoothstep(plPond.y-.15,plPond.y+.15,u0))*smoothstep(plPond.z-.15,plPond.z+.15,v0)*(1.-smoothstep(plPond.w-.15,plPond.w+.15,v0))*step(plPondY-.12,W.y);
#ifdef PL_NO_POND
 pw=0.;
#endif
 all=mix(all,max(all,(plPondLight+kp)*plTone.z),pw);
 all=max(all,plFallback*plLiveFloor);
 vec3 rest=all-kp;
 vec3 Ld=vec3(0.,1.,0.);
 if(plForm.y>0.)Ld=normalize(mix(vec3(f2.a,1.,f3.a)*vec3(1.-high,1.,1.-high),vec3(0.,1.,0.),pw));
 plLdOut=Ld;plRestOut=rest;
 float wr=.45,cw=max((dot(N,Ld)+wr)/(1.+wr),0.);
 float rl=dot(rest,vec3(.2126,.7152,.0722));
 vec3 floorC=mix(rest,vec3(rl),.35)*plFloorTint;
 vec3 restF=mix(floorC,rest*cw*plForm.w,1.-plForm.z);
 if(plForm.y<=0.)restF=rest*clamp(.62+.38*N.y,.15,1.);
 vec3 kn=kp/max(plKeyDir.y,.3);
 float wrap=.25;
 float ck=max((dot(N,plKeyDir)+wrap)/(1.+wrap),0.);
 float sh=plKeyShadow(W+N*plShadowOff);
 keyOut=kn*sh;
 vec3 E=restF+kn*ck*sh+plDeferred(W,N)*mix(1.,plPondDef,pw)+treeUp*max(N.y,0.);
 float el=dot(E,vec3(.2126,.7152,.0722));
 float ds=plTone.x*smoothstep(plTone.y*.25,plTone.y,el);ds=max(ds,plTone.w*pw);
 return mix(E,vec3(el),clamp(ds,0.,1.));
}`;
}
