// PERF2: the greenhouse and tram glass without three.js's transmission pass.
// The glass ("WEB glass": transmission t = 0.14, roughness 0.32, thickness 0, no attenuation, opacity a = 0.26,
// normal alpha blending) is shaded by three.js as
//   out = a·[(1 - t)·D + t·(1 - F)·c·B' + S + E] + (1 - a)·dst
// D lit diffuse, S specular, E emissive, F the environment BRDF, c the glass colour, dst the frame behind the glass,
// and B' the opaque scene behind the pixel read from a separate screen copy: every frame three.js draws the opaque
// town a second time into a multisampled target, resolves it and builds its mip chain for that copy. B' is the same
// scene as dst, only blurred a little (the mip level for roughness 0.32). This material composes the same expression
// in one blended draw, using dst itself for B':
//   out = a·[(1 - t)·D + S + E] + [(1 - a) + a·t·(1 - F)·ĉ]·dst      (blend ONE, ONE_MINUS_SRC_ALPHA)
// ĉ is the mean of c's channels (c is the white glass colour times its pale vertex colour), F is grey for this
// dielectric. The B' term weighs a·t ≈ 3.6%, so the sharper read and the channel mean change a pixel by well under
// one 8-bit level. The glass keeps its draw position just after the opaque town and before other transparent things
// (renderOrder), as the transmissive list had it; double-sided glass keeps its back-then-front passes.
import * as THREE from 'three';

export const GLASS_RENDER_ORDER=-1e6;
function patch(material,t){
 material.onBeforeCompile=shader=>{
  shader.uniforms.glassT={value:t};
  shader.vertexShader='varying vec3 vGlassWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvGlassWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader='uniform float glassT;\nvarying vec3 vGlassWorld;\n'+shader.fragmentShader
   .replace('#include <transmission_fragment>',
`float glassK;{vec3 gv=normalize(cameraPosition-vGlassWorld);vec3 gn=inverseTransformDirection(normal,viewMatrix);
 vec3 F=EnvironmentBRDF(gn,gv,material.specularColor,material.specularF90,material.roughness);
 glassK=glassT*(1.0-dot(F,vec3(1.0/3.0)))*dot(material.diffuseColor,vec3(1.0/3.0));totalDiffuse*=(1.0-glassT);}`)
   .replace('#include <opaque_fragment>',
`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
gl_FragColor=vec4(outgoingLight*diffuseColor.a,1.0-((1.0-diffuseColor.a)+diffuseColor.a*glassK));`);
 };
 material.customProgramCacheKey=()=>'perf2-glass';
}

export function replaceGlassTransmission(root,{enabled=true}={}){
 const done=[];if(!enabled)return done;
 const meshes=new Map();root.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material))if(m?.transmission>0){if(!meshes.has(m))meshes.set(m,[]);meshes.get(m).push(o);}});
 for(const [m,list] of meshes){
  // only the case the identity covers: no refraction offset, no volume tint, no dispersion, no texture-driven terms,
  // straight (non-premultiplied) normal blending or opaque.
  if(m.thickness>0||m.dispersion>0||m.transmissionMap||m.thicknessMap||m.premultipliedAlpha||m.sheen>0||m.clearcoat>0||m.iridescence>0)continue;
  if(Number.isFinite(m.attenuationDistance)&&m.attenuationDistance>0&&!m.attenuationColor.equals(new THREE.Color(1,1,1)))continue;
  if(m.transparent&&m.blending!==THREE.NormalBlending)continue;
  const t=m.transmission,wasTransparent=m.transparent;
  m.transmission=0;m.transparent=true;// an opaque transmissive glass becomes a=1 in the same expression
  if(!wasTransparent)m.opacity=1;
  m.blending=THREE.CustomBlending;m.blendEquation=THREE.AddEquation;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.OneMinusSrcAlphaFactor;
  m.blendEquationAlpha=THREE.AddEquation;m.blendSrcAlpha=THREE.ZeroFactor;m.blendDstAlpha=THREE.OneFactor;
  patch(m,t);m.userData.perf2Glass={transmission:t};m.needsUpdate=true;
  for(const o of list)if(o.renderOrder===0)o.renderOrder=GLASS_RENDER_ORDER;
  done.push({material:m.name,t,roughness:m.roughness,opacity:m.opacity,meshes:list.map(o=>o.name)});
 }
 return done;
}
