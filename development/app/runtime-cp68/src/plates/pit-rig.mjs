// lead: the crew under the town as live rigid-part figures (public/plates/crew-rig.glb, crew-rig.json).
// One small shared shader for the whole crew, in two materials ("crew paper", "crew metal"): vertex colour (paint x
// ambient occlusion, linear) x the pit's light read at the figure's feet (the cut-outs' gain / tint logic, so the crew
// sits in the room and follows the page's light; a per-figure paint grade brings each figure to the mean colour of
// its old pictures, which were rendered under different lamps: the sprites much warmer, the granny lighter) x a simple form term (soft light from above and a little from the old
// camera's left, where the hanging lamp is, a fill and a faint warm rim); metal adds a small bright highlight.
// Each figure is drawn in the old pictures' view: its parts are laid on the page camera's basis and turned 12 degrees,
// so a rig in an old pose looks like the old picture (pit-room.mjs). Depth is squeezed about each figure's own depth in
// the vertex shader (an orthographic view does not change on screen): the figures stay in the thin slab the cut-outs
// used, in front of the floor and behind the jacks' pillars, while keeping their own depth order inside.
// Meshes write their own world matrices (no scene-graph walk); nothing here allocates per frame.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {PLATE_COMMON,lightSum as lightSumGLSL} from './plate-shaders.mjs';
import {TILT} from './pit-room.mjs';

const PLATES=new URL('../../plates/',import.meta.url).href;
const DRACO=new URL('../../vendor/three/examples/jsm/libs/draco/gltf/',import.meta.url).href;

export async function loadCrewRig(){
 const draco=new DRACOLoader();draco.setDecoderPath(DRACO);draco.setWorkerLimit(1);
 const loader=new GLTFLoader();loader.setDRACOLoader(draco);
 try{
  const [gltf,spec]=await Promise.all([loader.loadAsync(PLATES+'crew-rig.glb'),fetch(PLATES+'crew-rig.json',{priority:'low'}).then(r=>{if(!r.ok)throw Error('crew-rig.json '+r.status);return r.json();})]);
  const parts={};
  gltf.scene.traverse(o=>{if(!o.isMesh)return;let n=o;while(n&&!(n.name in spec.parts))n=n.parent;const name=n?.name||o.name;
   (parts[name]??=[]).push({geometry:o.geometry,metal:/metal/.test(o.material?.name||'')});});
  // the mallet's handle (wood) and head (brass) apart, so a long-handled mallet keeps a round head
  const m=parts.t_mallet;if(m){const head=m.find(p=>p.metal),handle=m.filter(p=>!p.metal);if(head){head.geometry=head.geometry.clone().translate(-.26,0,0);parts.t_mallet_head=[head];}parts.t_mallet=handle;}
  return {parts,spec};
 }finally{draco.dispose();}
}

// ---- the crew's shader
export function crewMaterials({lightUniformsFrom,lightGroups,gain=2.2,tint=.22,form={}}){
 const F={key:[-.42,.80,.43],keyK:.62,fill:.46,rim:.22,spec:1.25,shine:34,...form};
 const vs=/* glsl */`
  uniform float figDepth,squash;
  varying vec3 vC;varying vec3 vN;varying vec3 vV;
  void main(){
   #ifdef USE_COLOR_ALPHA
    vC=color.rgb;
   #elif defined(USE_COLOR)
    vC=color;
   #else
    vC=vec3(.8);
   #endif
   vN=normalize(normalMatrix*normal);
   vec4 vp=modelViewMatrix*vec4(position,1.);
   vV=-normalize(vp.xyz);
   vp.z=figDepth+(vp.z-figDepth)*squash;
   gl_Position=projectionMatrix*vp;
  }`;
 const fs=metal=>/* glsl */`precision highp float;precision highp sampler2DArray;
  #include <packing>
  ${PLATE_COMMON}
  ${lightSumGLSL(lightGroups,'s')}
  uniform vec2 figLight;uniform vec3 figGrade,figKey;uniform vec4 figShade;uniform float figFade,gain,tint,rim,spec,shine,all;
  varying vec3 vC;varying vec3 vN;varying vec3 vV;
  void main(){
   float a=figFade*all;if(a<.999&&plIgn(gl_FragCoord.xy)>a)discard;
   vec3 kp;vec3 L=sLight(figLight,1.,1.,kp);float l=dot(L,vec3(.2126,.7152,.0722));
   vec3 lit=mix(vec3(l),L,tint)*gain;
   vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
   // per figure: where its lamp is (figKey, view space) and how hard it models (figShade: fill, key, how warm the fill is).
   // The granny stands under the hanging lamp: a strong, nearly white key and a deep warm shadow side, as in her old
   // pictures (lead's review: with the sprites' soft, even light her blue dress looked like plastic in a warm room).
   float k=dot(n,figKey),wrap=k*.5+.5;
   vec3 form=figShade.x*mix(vec3(1.),vec3(1.3,.6,.3),figShade.z)+(figShade.y*wrap*wrap+.18*max(k,0.))*mix(vec3(1.),vec3(1.,.93,.82),figShade.z);
   float r=pow(1.-clamp(n.z,0.,1.),3.)*rim;
   // figShade.w: contrast of the paint itself (1 = as baked). Her old pictures hold the dark dress darker against the pale apron than even light on the baked paint does.
   vec3 c=pow(max(vC,vec3(0.)),vec3(figShade.w))*figGrade*lit*form+vec3(1.,.72,.45)*r*l*gain*.5;
   ${metal?`vec3 h=normalize(figKey+vec3(0.,0.,1.));c+=lit*mix(vec3(1.),vC*2.,.5)*spec*pow(max(dot(n,h),0.),shine);`:''}
   gl_FragColor=vec4(c,1.);
  }`;
 const all={value:0};
 const make=metal=>{
  const m=new THREE.ShaderMaterial({name:metal?'crew metal':'crew paper',
   uniforms:{...lightUniformsFrom(),figLight:{value:new THREE.Vector2()},figGrade:{value:new THREE.Vector3(1,1,1)},figKey:{value:new THREE.Vector3(...F.key).normalize()},figShade:{value:new THREE.Vector4(F.fill,F.keyK,0,1)},figDepth:{value:0},figFade:{value:1},squash:{value:.25},
    gain:{value:gain},tint:{value:tint},rim:{value:F.rim},spec:{value:F.spec},shine:{value:F.shine},all},
   vertexShader:vs,fragmentShader:fs(metal),vertexColors:true,transparent:true,blending:THREE.NoBlending,depthWrite:true,depthTest:true,side:THREE.DoubleSide});
  m.userData.current=null;return m;};
 return {paper:make(false),metal:make(true),all};
}

// ---- one figure: its root on the page, its light, its fade; meshes per part
const RX=new THREE.Matrix4().makeRotationX(TILT);
export function figureRoot(frame,out=new THREE.Matrix4()){
 // page = origin + k (R v.x + U v.y - F v.z), v = Rx(12) g
 const {R,U,F,k,origin}=frame;
 out.set(R.x*k,U.x*k,-F.x*k,origin.x, R.y*k,U.y*k,-F.y*k,origin.y, R.z*k,U.z*k,-F.z*k,origin.z, 0,0,0,1);
 return out.multiply(RX);
}
export function createFigure({group,mats,name,order,light,frame,grade=[1,1,1],key=[-.42,.80,.43],shade=[.46,.62,0,1]}){
 const fig={name,order,light:light.clone(),grade:new THREE.Vector3(...grade),key:new THREE.Vector3(...key).normalize(),shade:new THREE.Vector4(...shade),fade:1,root:figureRoot(frame),depthOrigin:frame.origin.clone(),visible:true,meshes:[],
  // a camera-facing world offset of the whole figure (walkers move along the floor), in figure units along view x
  slide:0,
  // optional: the lamp given in the figure's own frame (it then turns with the figure: a sprite's lamp follows its face
  // card, so the card is lit and its rim, turned away, is not), and a darker grade for the parts other than the card
  keyLocal:null,partGrade:1};
 const MV=new THREE.Matrix4();
 const onBefore=function(renderer,scene,camera,geometry,material){
  const u=material.uniforms,e=camera.matrixWorldInverse.elements,o=fig.depthOrigin;
  const d=e[2]*o.x+e[6]*o.y+e[10]*o.z+e[14];
  const pk=this.userData.card?1:fig.partGrade;
  if(material.userData.current!==fig||material.userData.pk!==pk||u.figDepth.value!==d||u.figFade.value!==fig.fade){material.userData.current=fig;material.userData.pk=pk;u.figLight.value.copy(fig.light);u.figGrade.value.copy(fig.grade).multiplyScalar(pk);
   if(fig.keyLocal){MV.multiplyMatrices(camera.matrixWorldInverse,fig.root);u.figKey.value.copy(fig.keyLocal).transformDirection(MV);}else u.figKey.value.copy(fig.key);
   u.figShade.value.copy(fig.shade);u.figDepth.value=d;u.figFade.value=fig.fade;material.uniformsNeedUpdate=true;}
 };
 fig.add=(prims,key,{card=false}={})=>{
  const list=[];
  for(const p of prims){const m=new THREE.Mesh(p.geometry,p.metal?mats.metal:mats.paper);m.name='crew '+name+' '+key;m.userData.card=card;m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;m.frustumCulled=false;m.renderOrder=order;m.onBeforeRender=onBefore;group.add(m);list.push(m);fig.meshes.push(m);}
  return {list,set(local){for(const m of list)m.matrixWorld.multiplyMatrices(fig.root,local);},show(v){for(const m of list)m.visible=v;}};
 };
 return fig;
}

// ---- soft contact shadows: one instanced quad for the whole crew, each instance lying in its figure's ground plane
export function createShadows({group,count=40,lightUniformsFrom,lightGroups}){
 // (the soft round falloff is computed in the shader: the canvas gradient texture used before came out with almost no
 // alpha in the page, so the shadows were all but invisible except where several overlapped)
 const geo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const alpha=new THREE.InstancedBufferAttribute(new Float32Array(count),1);alpha.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('aAlpha',alpha);
 const mat=new THREE.ShaderMaterial({uniforms:{all:{value:0},squash:{value:.25}},
  vertexShader:/* glsl */`attribute float aAlpha;varying vec2 vUv;varying float vA;uniform float squash;
   void main(){vUv=uv;vA=aAlpha;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    vec4 vp=viewMatrix*w,vo=viewMatrix*o;vp.z=vo.z+(vp.z-vo.z)*squash+.002;gl_Position=projectionMatrix*vp;}`,
  fragmentShader:/* glsl */`uniform float all;varying vec2 vUv;varying float vA;
   void main(){float f=clamp((1.-2.*length(vUv-.5))/.6,0.,1.);float a=f*f*(3.-2.*f)*vA*all;if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}`,
  // black laid over with its own alpha, like the cylinder's shadow: the pit's floor and wall are composited under this
  // layer afterwards, so a multiply (which leaves the layer's alpha alone) did not show on them at all
  transparent:true,depthWrite:false,depthTest:true,blending:THREE.NormalBlending});
 const mesh=new THREE.InstancedMesh(geo,mat,count);mesh.name='crew contact shadows';mesh.frustumCulled=false;mesh.renderOrder=2;mesh.count=0;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3();
 let n=0;
 return {mesh,material:mat,
  begin(){n=0;},
  // a blob at local ground point (x, z) of a figure (ground height y), sx by sz units (figure frame), opacity a
  put(fig,x,z,sx,sz,a,yaw=0,y=0){if(n>=count||a<=.004)return;Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,yaw);M.compose(P.set(x,y+.002,z),Q,S.set(sx,1,sz)).premultiply(fig.root);mesh.setMatrixAt(n,M);alpha.array[n]=a;n++;},
  end(){mesh.count=n;mesh.instanceMatrix.needsUpdate=true;alpha.needsUpdate=true;}};
}
