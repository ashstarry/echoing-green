// Short-lived folded birds for the cast of a small, accepted wish.
// They follow the same live participants as the camera, not screen pins.
import * as T from 'three';
import {smallWish} from '../small-wish.mjs';
import {paperKit,joint,ease} from './paper-props.mjs';

export const GUIDE_LENGTH=4.25;
export function flight(age,side){
 const arrival=ease(age/1.04),out=ease((age-3.02)/1.23),fold=1-arrival;
 const wave=age*7.35+.87*Math.sin(age*2.1);
 return {x:side*(.41+fold*2.26+out*1.37),y:.69+fold*1.18+Math.sin(fold*Math.PI)*.55+out*1.42+.067*Math.sin(wave),
  flap:(.33+.48*(out+fold))*Math.sin(wave)+.14,
  tip:.07+.25*Math.sin(Math.PI*ease((age-1.05)/.85))+.28*fold-.4*out,
  size:ease(age/.28)*(1-out)};
}

export function createCraneGuide({scene,camera,entities,parts}){
 const root=joint(scene);root.name='Folded messengers';root.visible=false;
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 const {node}=paperKit(x=>x,mat,'effect.wish_crane');
 function fold(i){
  const group=joint(root),russet=i?'#193c57':'#772134',red=i?'#247d81':'#d6291e',cream='#fff5d9',gold='#ffc25b';
  // The crimson neck folds back into the beak. Wings pivot at the spine.
  node(group,b=>{
   b.tri([-.57,.20,0],[-.11,-.16,.03],[.15,.015,.02],russet);
   b.tri([-.57,.20,0],[-.22,-.012,.09],[.14,.012,.02],cream);
   b.tri([-.27,-.005,.08],[.23,-.10,.10],[.07,.092,.12],gold);
   b.tri([-.22,-.012,.09],[.25,-.084,.12],[-.048,-.21,.094],red);
   b.tri([.048,-.165,.11],[.22,-.075,.12],[.38,.253,.095],russet);
   b.tri([.23,-.082,.125],[.415,.175,.114],[.38,.253,.097],cream);
   b.tri([.38,.253,.095],[.32,.12,.152],[.547,.015,.16],red);
   b.tri([.342,.129,.17],[.531,.018,.17],[.40,.105,.17],gold);
  });
  const wings=[-1,1].map(sign=>{
   const g=joint(group,0,.024,sign*.035);
   node(g,b=>{
    const p=[-.235,.48,sign*.405],m=[-.149,.124,sign*.27],u=[.155,0,0],d=[-.254,0,0];
    b.tri(d,p,m,sign===1?red:gold);
    b.tri(m,u,p,sign===1?red:cream);
    b.tri(m,[p[0],p[1],p[2]+.003],[-.218,.312,sign*.33+.006],cream);
    b.tri(m,d,u,sign===1?russet:cream);
   });
   return g;
  });
  return {group,wings};
 }
 const birds=[fold(0),fold(1)],v=new T.Vector3(),h=new T.Vector3(),axis=new T.Vector3();
 let id=null,start=0,cast=[],sides=[];
 function position(actor,out){
  const body=entities.get(actor);if(!body)return false;
  for(let x=body;x;x=x.parent)if(!x.visible)return false;
  body.getWorldPosition(out);
  const head=parts.get(actor+'/anim_head');
  if(head){head.getWorldPosition(h);out.y=Math.max(out.y+.38,h.y+.28);}
  else out.y+=actor.startsWith('resident.')?1.08:actor.includes('fox')?.52:.37;
  return Number.isFinite(out.x+out.y+out.z);
 }
 function frame(s){
  root.visible=false;const q=s.inputSession;
  if(!q||q.phase!=='running'||q.source==='resume'||q.staging?.show==='stillness')return;
  if(q.id!==id){id=q.id;cast=[];start=s.time;}
  if(!cast.length){
   if(s.time-q.activeAt>3.25)return;
   const local=smallWish(s);if(!local)return;
   const candidates=local.ids.filter(a=>!a.startsWith('craft.')&&position(a,v));
   if(!candidates.length)return;
   // If walking together the two separate escorts appear at once.
   cast=candidates.slice(0,2);start=s.time;
   axis.set(1,0,0).applyQuaternion(camera.quaternion);
   const xs=cast.map(a=>{position(a,v);return v.dot(axis);});
   const first=xs.length>1?(xs[0]<xs[1]?-1:1):(xs[0]>0?-1:1);
   sides=[first,-first];
  }
  const age=s.time-start;if(age<0||age>=GUIDE_LENGTH+.1)return;
  const right=axis.set(1,0,0).applyQuaternion(camera.quaternion);
  const zoom=Math.max(1,camera.zoom||1);
  for(const [i,b] of birds.entries()){
   const g=b.group,who=cast[i],a=age-i*.09;
   g.visible=false;
   if(!who||a<0||a>=GUIDE_LENGTH||!position(who,v))continue;
   const side=sides[i],f=flight(a,side);
   g.position.copy(v).addScaledVector(right,f.x/zoom);
   h.set(0,1,0).applyQuaternion(camera.quaternion);g.position.addScaledVector(h,f.y/zoom);
   g.quaternion.copy(camera.quaternion);g.rotateZ(side*f.tip);
   const size=f.size*Math.min(1.22,1.37/zoom);
   g.scale.set(-side*size,size,size);
   b.wings[0].rotation.x=.65+f.flap;b.wings[1].rotation.x=.84-f.flap;
   g.visible=true;root.visible=true;
  }
  if(root.visible)root.updateMatrixWorld(true);
 }
 return {root,frame,state:()=>({active:root.visible,cast:root.visible?[...cast]:[]})};
}
