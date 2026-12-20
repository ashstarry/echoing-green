import {RESIDENT_ACTIONS} from './resident-actions.mjs';
import * as T from 'three';
import {Paper} from './plates/paper-mesh.mjs';
import {handWorldPoint} from './prop-attachment.mjs';
import {replyLevel,orderPhase} from './reply-actions.mjs';
import {STREET_ROPES,garlandTurn} from './street-dressing.mjs';

const tau=Math.PI*2;
const C=n=>new T.Color(n), ivory=C(0xffeac0),gold=C(0xe2a75a),ink=C(0x303347),red=C(0xbd3d32);
const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
function disc(m,x,y,z,r,c,n=12){
 const pt=a=>[x+r*Math.cos(a),y+r*Math.sin(a),z];
 for(let i=0;i<n;i++)m.face([x,y,z+.002],pt(i*tau/n),pt((i+1)*tau/n),c);
}
// A short split noren rolling down from the existing crosspiece. Each leaf
// is creased down the middle. The painted crest is part of the same buffer.
function noren(blue){
 const p=new Paper(),dye=C(blue?0x234976:0xb92f26);
 p.block([0,0,0],[.81,.038,.042],C(0x704329));
 for(const side of [-1,1]){
  const x=side*.184;
  const pt=(d,h)=>[x+d,-h,.022+.08*h+(d===0?.025:0)];
  for(const d of [-.178,.178])p.quad(pt(0,0),pt(d,0),pt(d,.61),pt(0,.638),dye.clone().multiplyScalar(d>0?1.08:.87));
  p.block([x,-.556,.105],[.332,.017,.008],gold);
  for(let i=0;i<5;i++){
   const a=i*tau/5;disc(p,x+.068*Math.sin(a),-.279+.068*Math.cos(a),.084,.045,ivory,7);
  }
  disc(p,x,-.279,.09,.028,gold);
 }
 return p.finish();
}
function fan(){
 const p=new Paper();
 for(let i=0;i<12;i++){
  const at=(n,r)=>[Math.sin(n*.186-1.116)*r,Math.cos(n*.186-1.116)*r,(n%2)*.024];
  const face=i%2?red:ivory;
  p.face([0,0,0],at(i,.34),at(i+1,.34),face);
  p.quad(at(i,.31),at(i,.327),at(i+1,.327),at(i+1,.31),gold);
  p.face([0,0,.01],at(i,.108),at(i+1,.108),i%2?ink:gold);
 }
 return p.finish();
}
// Cloth carp start at the timber posts, the head ring tied at the origin.
// Sections taper to an open fork. The hem and eye follow the same cloth.
function carp(blue){
 const p=new Paper(),hue=C(blue?0x396083:0xb73e2d),edge=C(blue?0x98c8cc:0xf0a35b);
 const ring=(i,j)=>{
  const a=tau*j/10,r=[.147,.17,.169,.152,.111,.085][i];
  return [[0,.054,.29,.61,.88,1.03][i],Math.cos(a)*r+.034*Math.sin(i*.92),Math.sin(a)*r*.7];
 };
 for(let i=0;i<5;i++)for(let j=0;j<10;j++){
  const a=ring(i,j),b=ring(i,j+1),c=ring(i+1,j+1),d=ring(i+1,j);
  p.quad(a,b,c,d,i===0?ivory:hue.clone().multiplyScalar(j<=4?1.16:.84));
  if(i===2||i===3){
   const mid=b.map((v,k)=>(a[k]+v)*.5+(d[k]-a[k])*.72);
   mid[2]*=1.07;
   p.face(a,b,mid,j%2?ivory:edge);
  }
 }
 for(const side of [1,-1]){
  p.face([.89,.00,.04],[1.09,.03,.032],[1.30,.19*side,.02],hue);
  p.face([.92,.09*side,0],[1.30,.19*side,.02],[.89,0,.04],edge);
 }
 disc(p,.172,.068,.126,.069,ivory);
 disc(p,.16,.067,.133,.045,ink);
 disc(p,.146,.081,.139,.013,gold,6);
 return p.finish();
}
function foldedLeaf(){
 const p=new Paper();
 p.face([-.11,0,0],[.01,.04,.018],[.12,0,0],ivory);
 p.face([-.11,0,0],[.015,-.065,.037],[.12,0,0],C(0xe2b782));
 return p.finish();
}
function stationFlag(){
 const p=new Paper();
 p.block([0,.22,0],[.018,.58,.018],ink);
 p.quad([0,.49,0],[.19,.49,.033],[.19,.24,.033],[0,.24,0],red);
 p.quad([.19,.49,.033],[.37,.46,0],[.37,.21,0],[.19,.24,.033],C(0xe64832));
 p.block([.093,.26,.036],[.175,.018,.008],ivory);
 return p.finish();
}
function bento(){
 const b=new Paper();
 b.block([0,0,0],[.314,.12,.225],red);
 b.block([0,.054,0],[.33,.035,.235],ivory);
 b.block([0,.076,0],[.05,.012,.24],gold);
 b.block([0,.078,0],[.33,.008,.022],red);
 b.bead([0,.092,0],[.042,.025,.034],gold);
 return b.finish();
}
function wishStrip(){
 const p=new Paper();
 p.block([0,-.079,0],[.009,.16,.009],gold);
 p.quad([-.085,-.143,0],[.085,-.143,0],[.085,-.36,.045],[-.085,-.36,.045],ivory);
 p.quad([-.085,-.36,.045],[.085,-.36,.045],[.085,-.61,.02],[-.085,-.61,.02],C(0xe6bd98));
 p.block([0,-.49,.05],[.009,.10,.004],ink);
 return p.finish();
}
const hues=[0xff9472,0x80c3d1,0xffdb86,0xfeb4cd,0x98be97].map(C);
export function createReplyDressing(scene,ctx){
 const root=new T.Group();
 root.name='Koyoi · neighbourhood gestures';root.userData.runtime_effect_id='effect.wish_gestures';
 scene.add(root);
 const stamp=new T.Object3D(),pos=new T.Vector3(),pool=[];
 const fabric=new T.MeshStandardMaterial({name:'HD parasol silk',vertexColors:true,roughness:.91});
 const lantern=new T.MeshBasicMaterial({color:0xffda78,toneMapped:false});
 const sparkle=new T.MeshBasicMaterial({color:0xffc64d,transparent:true,opacity:.15,depthWrite:false,blending:T.AdditiveBlending});
 function batch(name,geo,n,mat=fabric){
  const o=new T.InstancedMesh(geo,mat,n);
  o.name='Reply / '+name;o.userData.runtime_effect_id='effect.'+name;
  o.count=0;o.frustumCulled=false;o.visible=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pool.push(o);root.add(o);return o;
 }
 const awning=[batch('noren_red',noren(false),3),batch('noren_blue',noren(true),2)];
 // A travelling fold passes from the tied mouth to the two free tips.
 const silk=fabric.clone(),windTime={value:0};
 silk.onBeforeCompile=shader=>{
  shader.uniforms.wishWind=windTime;
  shader.vertexShader='uniform float wishWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   `#include <begin_vertex>
    float wave=wishWind*4.35-4.9*position.x+float(gl_InstanceID)*.67;
    transformed.y+=position.x*.070*sin(wave);
    transformed.z+=position.x*.125*cos(wave);`);
 };
 silk.customProgramCacheKey=()=>'koyoi-windsock';
 const kites=[batch('carp_rouge',carp(false),2,silk),batch('carp_indigo',carp(true),2,silk)];
 const signal=batch('signal_flag',stationFlag(),1);
 const parcels=batch('bento',bento(),3),other=new T.Vector3(),source=new T.Vector3();
 const fans=batch('uchiwa',fan(),6),wishes=batch('paper_wishes',wishStrip(),12);
 const flakes=batch('paper_breeze',foldedLeaf(),48),cores=batch('fireflies',new T.IcosahedronGeometry(.042,0),34,lantern);
 const glints=batch('firefly_glints',new T.IcosahedronGeometry(.083,0),34,sparkle);
 const drops=batch('eave_drop',new T.OctahedronGeometry(.027),36,new T.MeshBasicMaterial({color:0xb7d5e7,transparent:true,opacity:.68,depthWrite:false}));
 const foam=batch('rain_on_pond',new T.RingGeometry(.88,1,16),12,new T.MeshBasicMaterial({color:0xc0e1f2,transparent:true,opacity:.43,side:T.DoubleSide,depthWrite:false}));
 // Allocate per-instance tint buffers before any effect's first draw.
 for(const o of [wishes,flakes])o.setColorAt(0,ivory);
 function put(o,x,y,z,rx,ry,rz,sx,sy=sx,sz=sx,tint=null){
  if(sx<.003||sy<.003||o.count>=o.instanceMatrix.count)return;
  stamp.position.set(x,y,z);stamp.rotation.set(rx,ry,rz,'YXZ');stamp.scale.set(sx,sy,sz);
  stamp.updateMatrix();o.setMatrixAt(o.count,stamp.matrix);
  if(tint)o.setColorAt(o.count,tint);
  o.count++;
 }
 const memory={};
 function frame(s,actors){
  windTime.value=s.time;
  const q=s.inputSession,r=q?.echo,t=s.time,level=replyLevel(s),age=t-(r?.start??t);
  const dt=t-(memory.time??t);memory.time=t;
  if(dt<0||dt>1||!q||q.staging?.guard?.othersUnchanged||q.staging?.show==='stillness'){
   for(const key in memory)if(key!=='time')delete memory[key];
  }
  // During a fast change of scene, cloth and paper finish folding out of sight.
  function amount(name){
   if(level>0&&r?.effects.includes(name))return memory[name]=level;
   return memory[name]=Math.max(0,(memory[name]||0)-Math.max(0,dt)*2.3);
  }
  for(const o of pool)o.count=0;
  const shop=amount('shop'),breeze=amount('breeze'),blossom=amount('blossoms');
  const home=amount('welcome'),pond=amount('pond'),glow=amount('glow'),music=amount('music');
  const departure=amount('departure'),notes=amount('wishes');
  const snow=amount('flakes'),rain=amount('drips');
  if(shop>.002)for(let i=0;i<3;i++){
   const u=shop*ease((age-i*.32)/.58);
   const x=-3.26+1.56*i,y=2.03+1.17*i;
   put(awning[i%2],x,2.61,-y,.15+.09*Math.sin(3.2*t-i),.645,.022*Math.sin(4*t-i),1,u,1);
  }
  if(breeze>.002)for(let i=0;i<2;i++){
   const [x,y,h]=STREET_ROPES[i][0],k=breeze;
   if(k<.002||garlandTurn(s,i)>.001)continue;
   // Axial swing about the cord; the smaller carp trails the large one.
   for(let j=0;j<2;j++){
    const w=k*ease((age-.16*i-.32*j)/.72);
    const r=(1-.33*j)*w;
    put(kites[(i+j)%2],x,h-.39*j,-y,-.34+.14*Math.sin(3*t+.2*i),.10+.16*Math.sin(2.8*t+i-.35*j),
        .26+.16*Math.sin(3.8*t+i-.65*j),r*1.31,r*1.24,r*1.24);
   }
  }
  if(notes>.001){
   for(let i=0;i<9;i++){
    const a=i*tau/9,open=notes*ease((age-.15*i-.42)/.68);
    put(wishes,-.23+1.58*Math.cos(a),2.87+.17*Math.sin(a*4),.695+1.58*Math.sin(a),
       -.26+.23*Math.sin(t*2.8+i*1.1),.24*Math.cos(i),.32*Math.sin(3*t-i*.5),open,open,open,hues[i%5]);
   }
  }
  if(r?.orders?.length)for(const order of r.orders){
   const step=orderPhase(s,order);
   if(!step)continue;
   handWorldPoint(ctx,order.vendor,'right',source);
   handWorldPoint(ctx,order.vendor,'left',other);source.lerp(other,.5);
   handWorldPoint(ctx,order.id,'right',pos);
   handWorldPoint(ctx,order.id,'left',other);pos.lerp(other,.5);
   source.y=Math.max(source.y,1.28);
   source.lerp(pos,step.handover);
   const sz=step.reach*(1-step.leave);
   put(parcels,source.x,source.y+.052+.14*Math.sin(step.handover*Math.PI),source.z,0,.63,0,sz);
  }
  // A direct train wish already assigned the attendant's right hand.
  // Follow its existing socket, including during a stop outside a wish.
  const station='resident.station_attendant',call=s.residentActions?.[station];
  if(call?.action==='signal_train'&&ctx.parts.has(station+'/anim_elbow_right')&&
      (!q?.staging?.guard?.othersUnchanged||q.items.some(i=>i.target===station))){
   const u=ease(call.clock/.46)*ease((RESIDENT_ACTIONS.signal_train.duration-call.clock)/.65)*
     (call.cancelRemaining>0?ease(call.cancelRemaining/.46):1);
   handWorldPoint(ctx,station,'right',pos);
   put(signal,pos.x,pos.y,pos.z,-.36,.15,.52*Math.sin(call.clock*4.7),
      u*(.84+.32*departure));
  }
  if(actors?.length)for(const a of actors){
   if(!ctx.parts.has(a.id+'/anim_elbow_'+a.side))continue;
   handWorldPoint(ctx,a.id,a.side,pos);
   if(a.flag)put(signal,pos.x,pos.y,pos.z,-.32,.13,.52*Math.sin(t*4.2),a.open);
   else put(fans,pos.x,pos.y,pos.z,-.34,.17+.22*Math.sin(5.6*t),.29*Math.sin(5.9*t),a.open,.96*a.open,a.open);
  }
  const light=Math.max(home,pond,glow);
  if(light>.001&&!q?.staging?.guard?.lightsUnchanged){
   const n=home>0?18:30;
   for(let i=0;i<n;i++){
    const d=i/(n-1),j=2.4*i,u=Math.sin(t*1.7-j),v=Math.cos(t*.88+j);
    const b=home>0;
    const x=b?-1.6-4.35*d+.18*v:pond>=glow?7.96+2.27*Math.cos(j)+.26*v:-4.6+9.8*d+.16*v;
    const y=(b?.85:pond>=glow?.84:1.28)+.21*(1+u)+.27*Math.sin(t*.66+j)**2;
    const z=b?1.25+.87*d+.35*u:pond>=glow?1.15+Math.sin(j)*.72+.24*u:3.15-4.65*d+.48*Math.sin(j);
    const size=light*ease((age-1.8*d)/.55)*(.32+.75*(.5+.5*Math.cos(3.2*t+j)));
    put(cores,x,y,z,0,j,t,size);put(glints,x,y,z,0,j,t,size);
   }
  }
  if(rain>.001){
   for(let i=0;i<36;i++){
    const u=(t*1.74+i*.618)%1,a=i%12/11;
    const x=i<24?-3.82+4.7*a:4.89+2.80*a,y=i<24?2.52+3.54*a:3.80-1.05*a;
    put(drops,x+.015*u,2.38-u*u*1.60,-y,.05,.1,.1,rain,rain*(1+u*2.3),rain);
   }
   for(let i=0;i<12;i++){
    const u=(t*.88+i*.618)%1,rad=rain*Math.sin(u*Math.PI)*(.07+u*.13);
    put(foam,8+Math.cos(i*2.4)*1.84,.651,.92+Math.sin(i*2.4)*.88,-Math.PI/2,0,0,rad);
   }
  }
  if(blossom>.001||snow>.001||music>.001){
   const n=music>.001?15:42;
   for(let i=0;i<n;i++){
    const j=i*2.4,phrase=music>.001,ice=snow>.001;
    const u=(t*(phrase?.41:ice?.32:.39)+i*.618)%1;
    const x=phrase?-2.46+u*(1.1+.62*Math.cos(j)):ice?-5.65+11.5*i/n:-.25+1.4*Math.sin(j)+4*u;
    const y=phrase?1.18+u*2.3:ice?4.74-4*u:3.28-2.42*u;
    const z=phrase?1.52+.44*Math.sin(j+t):ice?.05+2.9*Math.sin(j):.65+1.42*Math.cos(j)+u*Math.sin(j+t);
    const k=Math.max(snow,blossom,music)*ease(Math.min(1-u,u)*6);
    put(flakes,x+.31*Math.sin(t*2+j),y,z,t*1.47+j,t*.82+j,t*2.37+j,k,k,k,ice?ivory:hues[phrase?2:i%3===0?0:3]);
   }
  }
  let total=0;
  for(const o of pool){
   o.visible=o.count>0;
   if(!o.visible)continue;
   total+=o.count;o.instanceMatrix.needsUpdate=true;
   if(o.instanceColor)o.instanceColor.needsUpdate=true;
  }
  root.visible=total>0;
 }
 return {frame,root,active:()=>Object.fromEntries(pool.filter(o=>o.visible).map(o=>[o.userData.runtime_effect_id,o.count]))};
}
