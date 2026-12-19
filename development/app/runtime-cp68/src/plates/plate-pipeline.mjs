// PL1: one tone path. The scene (BG pass with the page camera, then the town pass with the lifted camera) is drawn in
// LINEAR light into a 4x MSAA half-float target that also keeps its depth; the bloom adds onto it; the final pass blurs
// by depth (tilt-shift, focused on the plaza) and maps through lut.png (the bake's AgX view transform) to the screen.
import * as THREE from 'three';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const FINAL_FS=/* glsl */`precision highp float;
uniform sampler2D tColor,tDepth,tLut;uniform vec2 res;uniform float near,far,focusZ,band,bandNear,dofPerUnit,dofMax,dofOn,exposure,dither,sharpBelow,clampBelow,frontFrom,frontTo;uniform int lutNearest,showCoc;uniform mat4 camWorld;uniform vec4 camBox;uniform vec3 frontAxis;
varying vec2 vUv;
// Both contributions use the visible surface position, reconstructed from
// the same depth buffer as the painted houses, real actors and paving.
uniform vec4 leadA,leadB;
vec2 sideLight(vec3 w,vec4 actor){
 if(actor.w<=0.)return vec2(0.);
 vec3 d=w-actor.xyz;
 vec3 axis=vec3(-.64,1.,-.23);
 vec2 foot=d.xz-axis.xz*clamp(d.y-.48,0.,1.6);
 vec2 slope=vec2(dot(foot,vec2(.91,.414))*.64,dot(foot,vec2(-.414,.91)));
 float reach=1.-smoothstep(.03,1.83,dot(slope,slope));
 float pool=reach*smoothstep(-.68,-.13,d.y)*(1.-smoothstep(1.68,2.3,d.y));
 // Integrate a soft slant of dust in the light. Foreground roofs occlude
 // it. No screen sprite, hard edge or light painted across the scenery.
 vec3 eye=camWorld[2].xyz;
 vec3 projected=axis-eye*dot(axis,eye);
 float h=dot(projected,d)/max(.1,dot(projected,projected));
 vec3 nearest=d-h*axis;
 float z=dot(nearest,eye);
 float width=max(.20,1.13-h*.155);
 vec3 normal=nearest-eye*z;
 float haze=(1.-smoothstep(.035,1.05,dot(normal,normal)/(width*width)))
   *smoothstep(.25,1.24,h)*(1.-smoothstep(2.15,5.9,h))*(1.-smoothstep(-.25,.81,z));
 return actor.w*vec2(pool,haze);
}
float viewZ(vec2 uv){return near+texture2D(tDepth,uv).r*(far-near);}
// PL5: in FRONT of the plaza the rails, tram and station (the nearest, most detailed things) stay sharp; the far back
// and the rim plants at the very front edge still soften. Without a front gate (frontTo<=frontFrom) bandNear is used.
// in front of the plaza the blur is also gated by how far forward the pixel's ground position lies (world units along
// the view direction from the plaza): the tram's whole loop and the rails stay inside frontFrom, the rim plants are past it
float front(vec2 uv,float z){vec3 w=(camWorld*vec4(mix(camBox.x,camBox.y,uv.x),mix(camBox.z,camBox.w,uv.y),-z,1.)).xyz;return dot(w.xz,frontAxis.xy)+frontAxis.z;}
float coc(float z,vec2 uv){if(z<focusZ){if(frontTo<=frontFrom)return clamp((focusZ-z-bandNear)*dofPerUnit,0.,dofMax);return clamp((focusZ-z-band)*dofPerUnit,0.,dofMax)*smoothstep(frontFrom,frontTo,front(uv,z));}return clamp((z-focusZ-band)*dofPerUnit,0.,dofMax);}
vec3 lut(vec3 c){
 vec3 t=pow(clamp(c/16.,0.,1.),vec3(1./3.))*31.;
 if(lutNearest==1){t=floor(t+.5);vec2 uv=vec2((t.r+.5+t.b*32.)/1024.,1.-(t.g+.5)/32.);return texture2D(tLut,uv).rgb;}
 float b0=floor(t.b),fb=t.b-b0,b1=min(b0+1.,31.);
 vec2 uv=vec2((t.r+.5)/1024.,1.-(t.g+.5)/32.);
 return mix(texture2D(tLut,uv+vec2(b0/32.,0.)).rgb,texture2D(tLut,uv+vec2(b1/32.,0.)).rgb,fb);
}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec3 c=texture2D(tColor,vUv).rgb;
 float zc=viewZ(vUv),r=dofOn>.5?coc(zc,vUv):0.;
 // the console band (the box's own tags / tape / horn, PL3) stays sharp so it reads like a control, not scenery
 r*=smoothstep(sharpBelow-.004,sharpBelow+.018,vUv.y);
 if(r>.6){
  vec3 acc=c;float wsum=1.;
  const int N=28;
  for(int i=0;i<N;i++){
   float a=float(i)*2.39996323,rr=sqrt((float(i)+.5)/float(N))*r;
   vec2 o=vec2(cos(a),sin(a))*rr/res;
   vec2 q=vUv+o;
   float rq=coc(viewZ(q),q);
   // a tap counts if its own blur reaches the centre, and never more than the centre's own blur allows
   float w=clamp(min(rq,r)-rr+1.,0.,1.);
   acc+=texture2D(tColor,q).rgb*w;wsum+=w;
  }
  c=acc/wsum;
 }
 c*=exposure;
 float veil=0.,house=0.;
 if((leadA.w+leadB.w)>.001 && vUv.y>clampBelow){
  vec3 w=(camWorld*vec4(mix(camBox.x,camBox.y,vUv.x),mix(camBox.z,camBox.w,vUv.y),-zc,1.)).xyz;
  vec2 light=max(sideLight(w,leadA),sideLight(w,leadB));
  float k=max(leadA.w,leadB.w);
  c*=vec3(1.)-k*vec3(.22,.195,.154)+light.x*vec3(.82,.62,.34);
  veil=light.y;
  house=.115*k*(1.-smoothstep(.0,.9,light.x))*(1.-.55*light.y);
 }
 vec3 o=lut(c)+(ign(gl_FragCoord.xy)-.5)/255.*dither;
 // Ivory on dust, exposed by the lens. Suppress it on bright fabric.
 o*=1.-house*smoothstep(.17,.64,max(o.r,max(o.g,o.b)));
 o+=veil*vec3(.375,.307,.181)*(1.-clamp(o,0.,1.));
 // Compress the upper shoulder in display space. The hue and all middle
 // values survive, including the blue fill between warm lanterns.
 float peak=max(o.r,max(o.g,o.b));
 if(peak>.85){
  float v=peak-.85;
  float mapped=.85+v/(1.+1.91*v);
  o*=mapped/peak;
 }
 // the console band never goes white-hot (its brass glints top out just under 245/255)
 if(vUv.y<clampBelow)o=min(o,vec3(.955));
 if(showCoc==1)o=vec3(r/max(dofMax,1.));
 gl_FragColor=vec4(o,1.);
}`;

// PL5 item 2: 4x multisampling of the half-float target was what kept a Retina canvas at 27 fps (ratio 2, 1440x900:
// 26.9 fps with 4x, 33.1 with 2x, 56.6 without). On a 2x screen the device pixels are small enough to go without it;
// on a 1x screen it stays. ?msaa=N overrides (tests / comparisons).
const MSAA_Q=typeof location!=='undefined'?new URLSearchParams(location.search).get('msaa'):null;
const MSAA=MSAA_Q!=null?Math.max(0,Math.min(8,+MSAA_Q||0)):(typeof devicePixelRatio!=='undefined'&&devicePixelRatio>=1.5?0:4);
export function createPlatePipeline({renderer,lut}){
 const size=renderer.getDrawingBufferSize(new THREE.Vector2());
 const depthTexture=new THREE.DepthTexture(size.x,size.y,THREE.UnsignedIntType);
 const target=new THREE.WebGLRenderTarget(size.x,size.y,{type:THREE.HalfFloatType,samples:MSAA,depthTexture,colorSpace:THREE.NoColorSpace});
 target.texture.name='plate scene (linear)';
 const bloom=new UnrealBloomPass(new THREE.Vector2(size.x,size.y),.32,.35,3.2);
 const final=new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms:{leadA:{value:new THREE.Vector4(0,0,0,0)},leadB:{value:new THREE.Vector4(0,0,0,0)},tColor:{value:target.texture},tDepth:{value:depthTexture},tLut:{value:lut},res:{value:size.clone()},near:{value:.1},far:{value:200},
   focusZ:{value:40},band:{value:1.6},bandNear:{value:1.6},dofPerUnit:{value:2.2},dofMax:{value:7},dofOn:{value:1},exposure:{value:1},dither:{value:1},lutNearest:{value:0},showCoc:{value:0},sharpBelow:{value:-1},clampBelow:{value:-1},frontFrom:{value:0},frontTo:{value:0},camWorld:{value:new THREE.Matrix4()},camBox:{value:new THREE.Vector4()},frontAxis:{value:new THREE.Vector3()}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:FINAL_FS,depthTest:false,depthWrite:false}));
 const u=final.material.uniforms;
 function setSize(w,h){
  if(w==null)renderer.getDrawingBufferSize(size);else size.set(w,h);
  if(target.width!==size.x||target.height!==size.y){target.setSize(size.x,size.y);bloom.setSize(size.x,size.y);}
  u.res.value.copy(size);
 }
 // draw(fn): fn renders the scene into the bound target (no clears needed after the first). With `out` (an RGBA8
 // render target) the result goes there at out's size instead of the screen.
 function render(draw,{camera,out=null,bloomOn=true}={}){
  setSize(out?.width,out?.height);
  const prev=renderer.getRenderTarget(),auto=renderer.autoClear,cc=renderer.getClearColor(new THREE.Color()),ca=renderer.getClearAlpha();
  renderer.setRenderTarget(target);renderer.autoClear=false;renderer.setClearColor(0x000000,1);renderer.clear(true,true,true);
  try{draw();}finally{renderer.autoClear=auto;}
  if(bloomOn&&bloom.strength>0){bloom.render(renderer,null,target,0,false);}
  u.near.value=camera.near;u.far.value=camera.far;
  if(camera.isOrthographicCamera){u.camWorld.value.copy(camera.matrixWorld);const m=camera.projectionMatrixInverse.elements;
   u.camBox.value.set(m[12]-m[0],m[12]+m[0],m[13]-m[5],m[13]+m[5]);}
  renderer.setRenderTarget(out);final.render(renderer);
  renderer.setRenderTarget(prev);renderer.setClearColor(cc,ca);
 }
 return {render,setSize,target,bloom,final,uniforms:u,dispose(){target.dispose();depthTexture.dispose();bloom.dispose();final.dispose();}};
}
