// PL2: lights that are not in the plates (follow spot, firework reflections, response markers, set-piece lights,
// lantern garlands, the paper theatre's back light ...). Every three.js point/spot light the page creates keeps
// being driven by its own module; in plate mode it no longer lights anything by itself (all three.js lights are
// switched off for the colour pass), so this module reads them each frame and hands the strongest 12 to the plate
// and live shaders as deferred lights (plate-shaders.mjs plDeferred: Lambert on the plate normal, range falloff,
// spot cone, no shadows). The town's own lamp pools (art.lights) are already in the bake and are skipped.
import * as THREE from 'three';

const MAX=12;
// town-scale lights that the classic renderer made read through its tone mapping and AO: a stronger hand on the paint
const BOOST={'festival firework reflection':2.5};
export function createDeferredLights({scene,art,uniforms,exclude=new Set()}){
 const baked=new Set(art.lights||[]);let list=[],scan=0;
 const p=new THREE.Vector3(),t=new THREE.Vector3(),stats={candidates:0,used:0,names:[]};
 function visible(o){while(o){if(!o.visible)return false;o=o.parent;}return true;}
 function frame(){
  if(scan--<=0){list=[];scene.traverse(o=>{if((o.isPointLight||o.isSpotLight)&&!baked.has(o)&&!exclude.has(o)&&!o.userData.plateLight)list.push(o);});scan=30;stats.candidates=list.length;}
  const live=[];
  for(const l of list){if(!(l.intensity>0)||!visible(l))continue;const lum=(l.color.r+l.color.g+l.color.b)/3*l.intensity;if(lum<=1e-4)continue;live.push([lum,l]);}
  live.sort((a,b)=>b[0]-a[0]);
  const n=Math.min(MAX,live.length);uniforms.plDN.value=n;stats.used=n;stats.names=live.slice(0,n).map(([v,l])=>`${l.name||l.type}:${v.toFixed(2)}`);
  for(let i=0;i<n;i++){const l=live[i][1];l.updateWorldMatrix(true,false);p.setFromMatrixPosition(l.matrixWorld);
   uniforms.plDPos.value[i].set(p.x,p.y,p.z,l.distance||0);
   const k=l.intensity*(BOOST[l.name]||1);uniforms.plDCol.value[i].set(l.color.r*k,l.color.g*k,l.color.b*k,l.decay??2);
   if(l.isSpotLight){l.target.updateWorldMatrix(true,false);t.setFromMatrixPosition(l.target.matrixWorld).sub(p).normalize();
    uniforms.plDDir.value[i].set(t.x,t.y,t.z,Math.cos(l.angle));uniforms.plDPen.value[i]=Math.cos(l.angle*(1-(l.penumbra||0)));}
   else{uniforms.plDDir.value[i].set(0,0,0,-2);uniforms.plDPen.value[i]=1;}
  }
 }
 return {frame,stats:()=>({...stats})};
}
