import {FIREWORK_BURSTS,FIREWORK_FLIGHT} from './firework-score.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';
import * as THREE from 'three';
// One GPU draw for all rockets, glowing red/gold heads and curved trailing sparks.
// VF4: each burst's colour stays on roofs and paving and fades over about 1.2 s (the flash itself is unchanged).
const LINGER=1.35,LINGER_PEAK=.72;
export function createFireworks(scene,camera,renderer){
 const effects=new THREE.Scene();
 const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),forward=camera.getWorldDirection(new THREE.Vector3());
 const center=(x,y)=>camera.position.clone().addScaledVector(forward,42).addScaledVector(right,x*(camera.right-camera.left)/2).addScaledVector(up,(y+1)*(camera.top-camera.bottom)/2+camera.bottom);
 const centers=[new THREE.Vector3(FIREWORK_FOCUS[0],FIREWORK_FOCUS[2],-FIREWORK_FOCUS[1])];const times=FIREWORK_BURSTS;
 // CP68: the main shells keep their approved place over the restaurant. Smaller ones answer across the open sky to the
 // right, a breath after the main shell they belong to (one sound carries both), few at first and most at the end:
 // the eye travels over the whole town instead of resting on one corner. [main shell, delay, right, up, size, willow]
 const home=centers[0],ANSWERS=[[1,.40,18.6,-.5,.62,1],[2,.34,20.0,-1.5,.66,0],[3,.30,17.3,-.2,.70,1],[4,.36,19.4,-1.9,.60,0],[5,.28,18.0,-.4,.82,1],[6,.30,20.2,-1.3,.62,0],[6,.56,16.9,-.9,.56,1],[7,.28,18.8,-.7,.84,1],[8,.22,19.9,-1.6,.78,1],[8,.46,17.2,-.2,.74,0],[8,.72,18.7,-3.0,.62,1]];
 const shells=[...times.map((at,i)=>({at,c:home,count:i%3===2?180:280,gold:i%4===1,scale:i%3===2?.8:1,willow:0})),
  ...ANSWERS.map(([i,late,x,y,scale,willow],n)=>({at:times[i]+late,c:home.clone().addScaledVector(right,x).addScaledVector(up,y),count:willow?120:150,gold:willow||n%3===0,scale,willow}))].sort((a,b)=>a.at-b.at);
 const arrays={position:[],ray:[],center:[],color:[],timing:[],size:[]};let seed=180026;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 function add(c,r,col,delay,trail,kind,speed,size){arrays.position.push(0,0,0);arrays.center.push(...c.toArray());arrays.ray.push(...r.toArray());arrays.color.push(...col);arrays.timing.push(delay,trail,kind,speed);arrays.size.push(size);}
 // Bursts are stored contiguously. The halo and the ink both use this draw range.
 const offsets=[];
 for(const {at:delay,c,count,gold,scale,willow} of shells){
  offsets.push(arrays.size.length);const small=c!==home;
  for(let j=0;j<count;j++){const theta=j*2.3999632297,z=1-2*(j+.5)/count,ring=Math.sqrt(Math.max(0,1-z*z));const r=right.clone().multiplyScalar(Math.cos(theta)*ring).addScaledVector(up,Math.sin(theta)*ring).addScaledVector(forward,z*.30);const speed=(1.65+rnd()*.35)*scale;const col=gold?[1,.30,.012]:(j%9===0?[1,.45,.018]:[1,.008+rnd()*.008,.004]);
   for(let k=0;k<18;k++)add(c,r,willow?[1,.40+.10*rnd(),.07]:col,delay,k*(willow?.095:.07),willow?.25:0,speed,(k===0?6.5:4.5-k*.14)*(small?.8:1));
  }
  for(let j=0;j<28;j++)add(c,up,[1,.35,.012],delay-FIREWORK_FLIGHT,j*.019,1,small?3.6:5.3,small?3.2:4.3);
 }
 offsets.push(arrays.size.length);
 const geometry=new THREE.BufferGeometry();for(const [name,size]of [['position',3],['ray',3],['center',3],['color',3],['timing',4],['size',1]])geometry.setAttribute(name,new THREE.Float32BufferAttribute(arrays[name],size));
 function presentBursts(elapsed,stop){
  // A spark lives 4.8 s beyond its own delay, the last trail point lags 17 x .095 s.
  // A few milliseconds of guard cover floating point precision at launch.
  let first=0,last=0;
  while(first<shells.length&&shells[first].at+4.8+17*.095+.004<elapsed)first++;
  last=first;
  const lastLift=Math.min(stop,elapsed)+FIREWORK_FLIGHT+.004;
  while(last<shells.length&&shells[last].at<=lastLift)last++;
  geometry.setDrawRange(offsets[first],offsets[last]-offsets[first]);
 }
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.NormalBlending,toneMapped:false,uniforms:{uTime:{value:0},uStop:{value:100},uPixel:{value:renderer.getPixelRatio()}},vertexShader:`
 attribute vec3 ray,center,color;attribute vec4 timing;attribute float size;uniform float uTime,uStop,uPixel;varying vec3 vColor;varying float vAlpha;
 void main(){float age=uTime-timing.x-timing.y;float sparkOn=step(0.,age)*step(timing.x-(timing.z<.5?${FIREWORK_FLIGHT}:0.),uStop);vec3 p=center;float alpha=0.;
 if(timing.z<.5){float radius=timing.w*(1.-exp(-max(0.,age)*.74));p+=ray*radius;p.y-=(timing.z>.1?.085:.025)*age*age;alpha=sparkOn*pow(max(0.,1.-age/4.8),1.05)*exp(-timing.y*1.35);}
 else{float progress=clamp(age/${FIREWORK_FLIGHT},0.,1.);p-=ray*(1.-progress)*timing.w;alpha=sparkOn*step(age,${FIREWORK_FLIGHT})*(1.-timing.y);}
 // The maximum fragment amplitude is 1.42 * alpha. Both passes discard below .002.
 if(alpha<.00135){vAlpha=0.;vColor=vec3(0.);gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);return;}
 vColor=color;vAlpha=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.,size*uPixel)*(alpha>.001?1.:0.);
 }`,fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){vec2 p=gl_PointCoord*2.-1.;float diamond=abs(p.x)+abs(p.y);float craft=1.-smoothstep(.15,.78,diamond);float halo=exp(-3.8*dot(p,p))*.42;float alpha=(craft+halo)*vAlpha;if(alpha<.002)discard;gl_FragColor=vec4(vColor,min(.98,alpha*2.0));
#include <colorspace_fragment>
}`});
 const sparks=new THREE.Points(geometry,material);sparks.frustumCulled=false;sparks.userData.entity_id='effect.festival_fireworks';effects.add(sparks);
 const haloMaterial=material.clone();haloMaterial.uniforms=material.uniforms;haloMaterial.blending=THREE.AdditiveBlending;haloMaterial.vertexShader=material.vertexShader.replace('size*uPixel','size*uPixel*3.2');haloMaterial.fragmentShader=`varying vec3 vColor;varying float vAlpha;void main(){vec2 p=gl_PointCoord*2.-1.;float alpha=exp(-5.*dot(p,p))*vAlpha*.15;if(alpha<.002)discard;gl_FragColor=vec4(vColor,alpha);
#include <colorspace_fragment>
}`;const glow=new THREE.Points(geometry,haloMaterial);glow.frustumCulled=false;effects.add(glow);sparks.renderOrder=2;glow.renderOrder=1;
 // VF3: the reflected light reads at town scale: higher over the plaza side, slower falloff, tinted by each burst.
 const reflected=new THREE.PointLight(0xff3910,0,26,1.1);reflected.name='festival firework reflection';reflected.position.set(FIREWORK_FOCUS[0]*.6,6.5,-FIREWORK_FOCUS[1]*.6);scene.add(reflected);const burstRed=new THREE.Color(0xff6040),burstGold=new THREE.Color(0xffb04a);
 return {render(){const clear=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(effects,camera);renderer.autoClear=clear;},update(s){const active=s.festivalUntil>s.time;const elapsed=s.time-(s.festivalStarted||0);sparks.visible=active;glow.visible=active;material.uniforms.uTime.value=elapsed;material.uniforms.uStop.value=s.festivalStop===null?100:(s.festivalStop-s.festivalStarted);if(active)presentBursts(elapsed,material.uniforms.uStop.value);let pulse=0,gold=0;for(const [i,at] of times.entries())if(at<=material.uniforms.uStop.value){const u=elapsed-at-.12,p=u<0?Math.exp(-Math.pow(u/.14,2)):LINGER_PEAK*Math.exp(-u/LINGER)+(1-LINGER_PEAK)*Math.exp(-Math.pow(u/.32,2));pulse+=p;if(i%4===1)gold+=p;}reflected.color.copy(burstRed).lerp(burstGold,pulse?gold/pulse:0);// PL2: the linger only follows a show that happened (festivalStarted unset made the idle town flash red at burst times)
reflected.intensity=active||(s.festivalStarted>0&&s.festivalUntil>0&&pulse>.02)?Math.min(8.5,pulse*7.4):0;},particleCount:arrays.size.length};
}
