import {miniatureStock,grainProfile} from './miniature-stock.mjs';
// PL1: live things keep their real materials, but their light comes from the plates.
// Every lit material (standard, physical, lambert, phong, toon) in the scene is hooked once: its own
// onBeforeCompile (snow cover, glass, ...) runs first, then the lighting of the program is replaced at
// lights_fragment_end by the plates' light at the thing's feet (plate-shaders.mjs liveLightGLSL). Materials
// appear at runtime too (lantern garlands, set pieces, carried things), so scan() is called before every frame;
// a material is only hooked before it is first compiled, or recompiled once.
import * as THREE from 'three';
import {liveLightGLSL,liveFieldGLSL} from './plate-shaders.mjs';

const baseCompile=THREE.Material.prototype.onBeforeCompile,baseKey=THREE.Material.prototype.customProgramCacheKey;
const LIT=new Set(['MeshStandardMaterial','MeshPhysicalMaterial','MeshLambertMaterial','MeshPhongMaterial','MeshToonMaterial']);

// field (lead): read the light from the live light field (plate-field.mjs) instead of the per-pixel walk
export function createPlateLit({uniforms,set,keyIndex,field=false}){
 const hooked=new WeakSet(),glsl=field?liveFieldGLSL():liveLightGLSL(Math.max(1,set.groups.length),keyIndex);
 const stats={hooked:0,recompiled:0};
 const stock=miniatureStock();
 function hook(m){
  if(hooked.has(m)||!LIT.has(m.type)||m.userData?.plateSkip)return;
  // a clone that already carries this hook (handover-fade keeps the hooks of the faded dressing): never wrap twice
  if(m.onBeforeCompile?.plateLit){hooked.add(m);return;}
  hooked.add(m);stats.hooked++;
  const prevCompile=m.onBeforeCompile,prevKey=m.customProgramCacheKey;
  const ownCompile=prevCompile!==baseCompile;
  m.onBeforeCompile=Object.assign(function(shader,renderer){
   if(ownCompile)prevCompile.call(this,shader,renderer);
   if(!shader.fragmentShader.includes('#include <lights_fragment_end>'))return;
   Object.assign(shader.uniforms,uniforms);
   shader.uniforms.kStock={value:stock};
   shader.uniforms.kGrain={value:grainProfile(this)};
   shader.fragmentShader='uniform sampler2D kStock;uniform vec3 kGrain;varying vec2 kSurface;\n'+shader.fragmentShader;
   // PL5 item 9: the part's own origin too (batched / instanced / plain), for a stable light probe per part
   shader.vertexShader='varying vec2 kSurface;varying vec3 vPlateWorld;varying vec3 vPlateOrigin;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
kSurface=vec2(position.x+.37*position.z,position.y+.78*position.z+.09*position.x)*1.63;
vPlateWorld=(inverse(viewMatrix)*mvPosition).xyz;
{vec4 plO=vec4(0.,0.,0.,1.);
#ifdef USE_BATCHING
plO=batchingMatrix*plO;
#endif
#ifdef USE_INSTANCING
plO=instanceMatrix*plO;
#endif
vPlateOrigin=(modelMatrix*plO).xyz;}`);
   shader.fragmentShader=shader.fragmentShader
    .replace('void main() {','precision highp sampler2DArray;\n'+(field?'#define PL_FIELD_SHEEN\n':'')+(this.userData?.plNoPond?'#define PL_NO_POND\n':'')+glsl.replace('#include <packing>','')+'\nvoid main() {')
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    {
     vec3 plN=normalize(inverseTransformDirection(normal,viewMatrix));
     vec3 plKeyE;float plFound;
     vec3 plE=plLive(vPlateWorld,plN,plKeyE,plFound)*plLiveGain*plSweepF(vPlateWorld);
     vec3 plBase=material.diffuseColor;
     float plRough=.8;
     #ifdef STANDARD
      plRough=roughnessFactor;
      // metals keep a dim body colour from their specular colour (no environment map here)
      plBase+=material.specularColor*metalnessFactor*.55;
     #endif
     if(dot(kGrain,kGrain)>.001){
      float grain=dot(texture2D(kStock,kSurface).rgb-.5,kGrain);
      plBase*=1.+grain;
     }
     reflectedLight.directDiffuse=plBase*plE;
     reflectedLight.indirectDiffuse=vec3(0.);
     vec3 plV=-plF;
     vec3 plH=normalize(plKeyDir+plV);
     float plShin=clamp(2./(pow(plRough,4.)+.002)-2.,4.,400.);
     float plSpec=pow(max(dot(plN,plH),0.),plShin)*(plShin+8.)/(8.*3.14159)*max(dot(plN,plKeyDir),0.);
     float plCoat=(1.-plRough)*(1.-plRough);
     vec3 plSpecCol=vec3(.04);
     #ifdef STANDARD
      plSpecCol=material.specularColor;
     #endif
     reflectedLight.directSpecular=plKeyE*plSpec*plSpecCol*plGloss*(.35+plCoat*1.6)*plLiveGain;
     #ifdef PL_FIELD_SHEEN
      // lead: a broad sheen from the lamps around (the field's light direction): enamel, tin and lacquer answer the
      // station lamps and shop fronts as in the film; matte paper and felt (plCoat near 0) do not
      {vec3 plH2=normalize(normalize(plLdOut+vec3(0.,.6,0.))+plV);float plS2=pow(max(dot(plN,plH2),0.),mix(6.,34.,plCoat));
       // mostly the paint's own colour (a lacquer glows in its colour before it glints white)
       vec3 plTint=mix(vec3(1.),plBase/max(max(plBase.r,max(plBase.g,plBase.b)),.05),plSheenTint);
       reflectedLight.directSpecular+=plRestOut*plTint*plS2*plCoat*plSheen*plLiveGain;}
     #endif
     #ifdef PL_NO_POND
      // The carriage picks up warm bounce from the window light.
      float enamel=smoothstep(.06,.22,plBase.r-plBase.g*1.55);
      vec3 reflected=reflectedLight.directDiffuse;
      vec3 bounce=vec3(.115,.014,.003)*min(plBase.r*1.6,1.);
      bounce+=vec3(.086,-.006,.0)*max(plN.y,0.);
      reflectedLight.directDiffuse=mix(reflected,reflected*vec3(.97,.58,.30)+bounce,enamel);
      reflectedLight.directSpecular*=mix(vec3(1.),vec3(.38,.11,.059),enamel);
     #endif
     reflectedLight.indirectSpecular=vec3(0.);
    }`)
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=plEmissive;');
  },{plateLit:true});
  m.customProgramCacheKey=function(){return (prevKey===baseKey?(ownCompile?prevCompile.toString():''):prevKey.call(this))+(field?'|plate-lit-field-4':'|plate-lit-3')+(this.userData?.plNoPond?'|nopond':'');};
  // part-batches treats a material hooked only by this (no hook of its own) as an ordinary standard material
  m.onBeforeCompile.plateHook=m.customProgramCacheKey.plateHook=!ownCompile&&prevKey===baseKey;
  m.needsUpdate=true;
 }
 function scan(root){
  // Do not allocate an array for every material on every frame.
  root.traverse(o=>{
   if(!o.isMesh||o.userData.plateSkip)return;
   const m=o.material;
   if(Array.isArray(m)){for(const a of m)if(a&&!hooked.has(a))hook(a);}
   else if(m&&!hooked.has(m))hook(m);
  });
 }
 return {hook,scan,stats,isHooked:m=>hooked.has(m)};
}
