// PL1: per-lamp and per-window factors on top of the group weights. Each lamp (manifest.lamps) and each lit window
// (manifest.windows) has a position; its light group is weighted near it by its own factor, as a partition of unity
// by distance: f_group(x) = (sum_l phi_l(x) f_l + eps) / (sum_l phi_l(x) + eps), phi = gaussian of the plate-space
// distance. Far from every lamp of a group the factor is 1. Two small half-float maps over the stage carry the
// factors of seven channels (tree, tea, west, station | garden, hill, win); they are redrawn only when a factor changed.
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export const LAMP_CHANNELS=['tree','tea','west','station','garden','hill','win'];
const W=384,H=240,SIGMA=.85,EPS=.02;

export function createLampMaps({renderer,manifest,rect,basis}){
 const toThree=p=>new THREE.Vector3(p[0],p[2],-p[1]);
 const items=[];
 manifest.lamps.forEach((l,i)=>{const p=toThree(l.pos);items.push({kind:'lamp',name:l.name,entity:l.entity,group:l.group,ch:LAMP_CHANNELS.indexOf(l.group),u:p.dot(basis.R),v:p.dot(basis.U),f:1,world:p});});
 manifest.windows.forEach((w,i)=>{const p=toThree(w.pos);items.push({kind:'window',index:i,name:w.name,district:w.district,group:'win',ch:6,u:p.dot(basis.R),v:p.dot(basis.U),f:1,world:p});});
 const n=items.length,data=new Float32Array(Math.max(1,n)*4);
 const table=new THREE.DataTexture(data,Math.max(1,n),1,THREE.RGBAFormat,THREE.FloatType);table.minFilter=table.magFilter=THREE.NearestFilter;
 const targets=[0,1].map(()=>new THREE.WebGLRenderTarget(W,H,{depthBuffer:false,type:THREE.HalfFloatType,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}));
 // rect: u0,u1,v0,v1 ; the map's texture t runs with v (bottom row = v0)
 const r=new THREE.Vector4(rect[0],rect[1],rect[2],rect[3]);
 const quad=new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms:{table:{value:table},count:{value:n},rect:{value:r},base:{value:0},sigma:{value:SIGMA},eps:{value:EPS}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`precision highp float;uniform sampler2D table;uniform int count,base;uniform vec4 rect;uniform float sigma,eps;varying vec2 vUv;
   void main(){vec2 p=vec2(mix(rect.x,rect.y,vUv.x),mix(rect.z,rect.w,vUv.y));vec4 num=vec4(0.),den=vec4(0.);
    for(int i=0;i<1024;i++){if(i>=count)break;vec4 e=texelFetch(table,ivec2(i,0),0);int c=int(e.w)-base;if(c<0||c>3)continue;
     vec2 d=p-e.xy;float w=exp(-dot(d,d)/(2.*sigma*sigma));
     if(c==0){num.x+=w*e.z;den.x+=w;}else if(c==1){num.y+=w*e.z;den.y+=w;}else if(c==2){num.z+=w*e.z;den.z+=w;}else{num.w+=w*e.z;den.w+=w;}}
    gl_FragColor=(num+eps)/(den+eps);}`,
  depthTest:false,depthWrite:false,blending:THREE.NoBlending}));
 let dirty=true,changed=0;
 function pack(){items.forEach((it,i)=>{data[i*4]=it.u;data[i*4+1]=it.v;data[i*4+2]=it.f;data[i*4+3]=it.ch<0?-9:it.ch;});table.needsUpdate=true;}
 function update(){
  if(!dirty)return;dirty=false;pack();
  const prev=renderer.getRenderTarget();
  targets.forEach((t,k)=>{quad.material.uniforms.base.value=k*4;renderer.setRenderTarget(t);quad.render(renderer);});
  renderer.setRenderTarget(prev);
  changed=items.filter(it=>it.f!==1).length;
 }
 const byEntity=new Map(),byName=new Map();
 for(const it of items){if(it.kind!=='lamp')continue;if(it.entity){if(!byEntity.has(it.entity))byEntity.set(it.entity,[]);byEntity.get(it.entity).push(it);}byName.set(it.name,it);}
 const windows=items.filter(it=>it.kind==='window');
 function set(list,f){f=Math.max(0,+f);for(const it of list)if(it.f!==f){it.f=f;dirty=true;}}
 return {
  rect:r,textures:targets.map(t=>t.texture),update,
  channel:g=>LAMP_CHANNELS.indexOf(g),
  active:()=>changed>0||dirty,
  // id: an entity id (all its lamps), a lamp name from manifest.lamps, or a group name (every lamp of that group)
  setLamp(id,f){const list=byEntity.get(id)||(byName.has(id)?[byName.get(id)]:items.filter(it=>it.kind==='lamp'&&it.group===id));set(list,f);return list.length;},
  setWindow(i,f){if(windows[i])set([windows[i]],f);},
  setMany(fn){for(const it of items){const f=fn(it);if(f!=null&&it.f!==f){it.f=f;dirty=true;}}},
  items,windows,
  stats:()=>({lamps:items.length-windows.length,windows:windows.length,nonDefault:items.filter(it=>it.f!==1).length,map:[W,H]}),
 };
}
