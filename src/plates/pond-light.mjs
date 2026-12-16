import {relay,leanAt} from '../district-relay.mjs';
import * as THREE from 'three';

// All positions are in the same XZ plane as the water plate. Its existing
// depth and coverage keep the pattern under the bridge, ducks and rocks.
export function pondUniforms(){
  return {
    pondCrest:{value:0},pondClock:{value:0}, pondAwake:{value:0}, pondWind:{value:0},
    pondLanterns:{value:[new THREE.Vector3(),new THREE.Vector3()]},
    pondSwimmers:{value:Array.from({length:4},()=>new THREE.Vector4())},
    pondFeeding:{value:new THREE.Vector3()}
  };
}
export function syncPond(u,s,entities,enabled){
  const t=s.time||0;
  u.pondClock.value=t;
  u.pondCrest.value=Math.max(0,leanAt(relay(s),8));
  u.pondAwake.value=enabled?THREE.MathUtils.smoothstep(t,.05,1.9):0;
  u.pondWind.value=Math.min(1,Math.max(0,s.windSpeed??.35));
  const floats=s.boatJourney?.floats;
  for(const [index,point] of u.pondLanterns.value.entries()){
    const id='water_lantern.pond_paper_lantern_'+index;
    const lamp=entities.get(id);
    if(lamp){
      lamp.getWorldPosition(point);
      point.y=point.z;
      point.z=lamp.visible?Math.min(1.3,s.objectControls?.[id]?.value??1):0;
    }else{
      const p=floats?.[id]?.p;
      if(p)point.set(p[0],-p[1],1);else point.set(0,0,0);
    }
  }
  for(let i=0;i<4;i++){
    const id=i<2?'animal.duck_'+i:'fish.pond_fish_'+(i-2);
    const m=s.movers?.[id],p=u.pondSwimmers.value[i];
    if(!m){p.set(0,0,0,0);continue;}
    const strength=(m.feeding?1.15:Math.min(1,Math.max(0,m.speed??0)))*(i<2?1:.36);
    p.set(m.p[0],-m.p[1],m.yaw,strength);
  }
  const feed=s.pondFeeding;
  if(feed&&t>=feed.started&&t<feed.until){
    u.pondFeeding.value.set(feed.target[0],-feed.target[1],Math.min(1,(feed.until-t)*2,(t-feed.started)*3));
  }else u.pondFeeding.value.z=0;
}

export const POND_GLSL=/* glsl */`
uniform vec3 pondLanterns[2],pondFeeding;
uniform vec4 pondSwimmers[4];
uniform float pondCrest,pondClock,pondAwake,pondWind;

float brokenRing(vec2 p,float t,float reach){
  float age=fract(t);
  float radius=.06+age*reach;
  float gap=abs(length(p)-radius);
  float band=1.-smoothstep(.009,.036,gap);
  return band*(1.-age)*smoothstep(0.,.1,age);
}
vec3 pondSurface(vec3 color,vec2 pos,vec3 light){
  float t=pondClock;
  vec2 along=vec2(.20791,.97815);
  vec2 across=vec2(along.y,-along.x);
  vec2 xy=vec2(dot(pos,across),dot(pos,along));
  // Broken, nearly horizontal bands like short brush strokes on dyed paper.
  float a=sin(xy.y*18.+sin(xy.x*4.6+t*.62)*1.8+t*(1.2+pondWind));
  float b=sin(xy.y*34.-xy.x*3.5+sin(xy.x*8.3-t*.71)+t*1.3);
  float waves=.58*a+.42*b;
  float facets=smoothstep(.63,.95,waves);
  float ambient=clamp(dot(light,vec3(.18,.59,.10)),.30,1.3);
  vec3 result=color*vec3(.51,.72,.988)+vec3(.0006,.002,.006)*ambient;
  result*=1.+waves*(.060+.063*pondWind);
  result+=vec3(.013,.027,.043)*facets*(.44+.2*pondWind);
  for(int i=0;i<2;i++){
    vec2 diff=pos-pondLanterns[i].xy;
    float y=dot(diff,along),x=dot(diff,across)+.051*waves;
    float streak=exp(-abs(x)*7.6-abs(y)*1.45)*smoothstep(-.23,.06,y);
    float scatter=exp(-dot(diff,diff)*5.);
    result+=vec3(1.,.435,.115)*pondLanterns[i].z*
      (.047*scatter+streak*(.052+.47*smoothstep(.19,.91,waves)));
  }
  // A grazing catch of the moon, broken into short strokes by the same crests.
  result+=vec3(.018,.038,.069)*smoothstep(.59,.91,a)*smoothstep(.04,.87,b)*ambient;
  float wake=0.;
  for(int i=0;i<4;i++){
    vec4 swimmer=pondSwimmers[i];
    vec2 p=pos-swimmer.xy;
    float radial=length(p);
    if(swimmer.w>0. && radial<.85){
      float edge=brokenRing(p,t*.50+float(i)*.41,.64);
      float tail=dot(p,vec2(sin(swimmer.z),cos(swimmer.z)));
      wake+=min(swimmer.w*3.7,i<2?1.:.42)*edge*(.48+.52*smoothstep(-.2,.12,tail));
    }
  }
  if(pondFeeding.z>0.)wake+=pondFeeding.z*brokenRing(pos-pondFeeding.xy,t*.92,.85);
  if(plWet>.01){
    vec2 cell=floor(pos*1.48);
    float offset=fract(sin(dot(cell,vec2(35.3,97.1)))*156.71);
    vec2 q=fract(pos*1.48)-.5+vec2(.14,-.15)*(offset-.5);
    wake+=plWet*.69*brokenRing(q,t*(.71+.26*offset)+offset,.39);
  }
  result+=vec3(.076,.153,.20)*min(wake,1.);
  if(pondCrest>.01){
    float ridges=sin(9.*pos.x+4.*pos.y+9.7*t+.8*a);
    result+=vec3(.11,.19,.21)*smoothstep(.68,.95,ridges)*(.3+.7*facets)*pondCrest;
  }
  return mix(color,result,pondAwake);
}
`;
