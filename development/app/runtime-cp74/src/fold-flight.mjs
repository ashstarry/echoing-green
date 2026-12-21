import * as T from 'three';
import {ease} from './district-relay.mjs';
import {HOME} from './neighborhood-world.mjs';

// Three folded birds share a single dynamic buffer. Each wing rotates at
// its own crease. The body follows the tangent and banks before a turn.
const V=T.Vector3;
const path=pts=>new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
const shore=path([[17,1.2,-1],[14.2,2.7,-.7],[10.5,2.8,2.2],[6,3.55,2.7],[2.6,5.5,.2],[6,5.45,-3.8],[11,4.2,-3.2],[16.9,2.6,-2.3]]);
const clear=path([[8.6,.82,1.7],[7.7,2.85,2.4],[4.1,3.85,3.2],[.3,4.6,.5],[-3.75,6.45,-1.8],[-9.3,6.35,-3.7],[-13.4,5,-4.3]]);
const fromTram=path([[-3,2.05,7.36],[-1.2,3,6.3],[-2.1,4,3.5],[-4.1,3.4,3.14],[-5.4,2.1,2.9],[-5.92,1.57,2.17]]);
const wing=(s,p)=>{
 const a=Math.sin(p),c=Math.cos(p);
 return [[.03,0,.12*s],[.33,.02,0],[.21,a*.43+.05,s*c*.43],[-.42,.09+a*.73,s*c*.82],[-.26,a*.26,s*c*.28]];
};
const pale=[0xffe8b1,0xfff8df,0xe4c29e,0xd19664,0xa57359,0xbd6846];
const red=[0xffbc89,0xffe3bc,0xee6a4e,0xc0412f,0x9e2824,0x923427];
function sheet(){
 const points=new T.BufferAttribute(new Float32Array(3*24*9),3).setUsage(T.DynamicDrawUsage);
 const colors=new T.BufferAttribute(new Float32Array(points.array.length),3).setUsage(T.DynamicDrawUsage);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',points);geometry.setAttribute('color',colors);
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
 mesh.name='origami-couriers';mesh.frustumCulled=false;mesh.visible=false;
 let i=0;
 const p=new V(),v=new V(),u=new V(),w=new V(),c=new T.Color(),up=new V(0,1,0);
 function bird(curve,t,phase,k,index,letter){
  curve.getPointAt(t,p);curve.getTangentAt(t,u);
  w.crossVectors(u,up).normalize();v.crossVectors(w,u);
  const bank=.24*Math.sin(phase*.41+index)+.14*Math.cos(phase*.63);
  const beat=Math.sin(phase)*(t>.35&&t<.62?.16:.5)+.22;
  p.y+=Math.sin(phase-1.2)*.072+index*.19;
  if(index)p.addScaledVector(w,index===1?.81:-1.03);
  v.applyAxisAngle(u,bank);w.applyAxisAngle(u,bank);
  function face(color,...verts){
   c.setHex((letter?red:pale)[color]);
   for(const [a,b,d] of verts){
    points.setXYZ(i,p.x+k*(u.x*a+v.x*b+w.x*d),p.y+k*(u.y*a+v.y*b+w.y*d),p.z+k*(u.z*a+v.z*b+w.z*d));
    colors.setXYZ(i++,c.r,c.g,c.b);
   }
  }
  for(const s of [-1,1]){
   const [base,nose,ridge,tip,fold]=wing(s,beat);
   face(s===1?0:1,base,nose,ridge);face(s===1?1:0,ridge,tip,base);
   face(2,tip,base,fold);face(3,fold,base,[-.29,-.018,0]);
   const keel=[-.08,-.155,0],neck=[.48,.27,0];
   face(s===1?2:3,base,nose,keel);face(4,base,keel,[-.68,.22,0]);
   face(1,nose,[.19,.04,.035*s],neck);face(5,neck,[.62,.16,0],[.43,.19,.018*s]);
   face(0,base,[-.68,.22,0],[-.26,.105,.02*s]);
  }
 }
 return {mesh,begin(){i=0;},bird,finish(){mesh.visible=i>0;geometry.setDrawRange(0,i);if(i){points.needsUpdate=colors.needsUpdate=true;}}};
}
export function createFoldFlight(scene){
 let flock,id,curve=null;
 return {frame(s,r){
  if(flock)flock.mesh.visible=false;
  if(!r||!r.closing||!(r.sea||r.returning||r.link?.to==='homecoming'))return;
  const letter=r.link?.to==='homecoming';
  if(r.sea&&(s.setPiece?.kind!=='sea'||s.setPiece.close!=null))return;
  if(id!==s.inputSession.id){
   id=s.inputSession.id;
   const a=r.link?.note&&s.paperWorld?.notes.find(n=>n.id===r.link.note&&n.location==='anchor')?.anchor;
   const d=HOME.door;
   curve=!letter?r.sea?shore:clear:a?path([[a[0],a[2],-a[1]],[a[0],2.8,1.95],[-.45,3.95,3.56],[-3.2,3.3,3.28],[-5.3,2.45,2.94],[d[0],1.61,-d[1]+.31]]):r.link.from==='train'?fromTram:null;
  }
  if(!curve)return;
  const age=r.sea?s.time-s.setPiece.start-1.6:r.age-(letter?.22:.68);
  const duration=letter?3.6:r.sea?7.32:5.25;
  if(age<=0||age>duration+1.2)return;
  if(!flock){flock=sheet();scene.add(flock.mesh);}
  flock.begin();
  for(let n=0;n<(letter?1:r.sea?3:2);n++){
   const t=(age-n*.38)/duration;
   if(t<=0||t>=1)continue;
   const k=(letter?1.07:.97-.095*n)*ease(t/.093)*(1-ease((t-.84)/.16))*r.closing;
   flock.bird(curve,t,age*8.1+n*2.15,k,n,letter);
  }
  flock.finish();
 }};
}
