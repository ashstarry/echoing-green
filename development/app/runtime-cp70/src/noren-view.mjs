import * as T from 'three';
import {teaAlcove} from './tea-alcove.mjs';
import {poseDinerLegs,DINER_LIFT} from './diner-legs.mjs';

const railId='curtain.restaurant_upper_noren';
const clamp=u=>Math.max(0,Math.min(1,u));
const ease=u=>{u=clamp(u);return u*u*(3-2*u);};
const windowed=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));

// The seated clips run in opposite directions. Their roots cross the sill
// at 3.13 and 1.67 seconds. Derive contact from the same interpolated clock,
// so a paused, resumed or low frame rate town shows exactly the same pose.
export function doorwayPose(d,guest=0){
 const inward=d.phase==='exit';
 if(!inward&&d.phase!=='enter')return null;
 const t=d.clock,delay=guest*.066,dir=inward?-1:1;
 const a=(inward?1.87:.61)-delay,b=(inward?2.51:1.20)-delay;
 const release=inward?3.53:2.01,end=inward?4.46:2.87;
 const wave=Math.max(0,t-release);
 const brush=inward?windowed(t,1.47-delay,2.01,2.82,3.60):windowed(t,.39-delay,.88,1.47,2.14);
 const open=windowed(t,a,b,release,end);
 const second=windowed(t,a+.115,b+.09,release+.075,end+.105);
 const tail=Math.max(0,t-end);
 const flow=dir*(second-.19*windowed(t,release+.25,end,end+.04,end+.34));
 const bow=inward?windowed(t,1.75,2.39,3.29,4.16):windowed(t,.53,1.09,2.02,2.68);
 const pivot=inward?(t-1.79)/.59:(t-2.39)/.64;
 const lead=windowed(t,inward?1.42:2.12,inward?1.85:2.41,inward?2:2.57,inward?2.4:3.03);
 const gait=inward?windowed(t,2.28,2.82,4.12,4.72):windowed(t,.06,.55,1.8,2.35);
 const step=Math.sin((t-(inward?2.70:.90))*Math.PI*2/.90)*gait;
 return {inward,dir,open,second,flow,brush,bow,lead,step,gait,pivot,
  lift:DINER_LIFT-.105*bow-.017*Math.abs(step),
  recoil:dir*Math.sin(Math.PI*tail/.18)*Math.exp(-6*tail)*.066*(1-ease(tail/.34)),
  hem:Math.sin(wave*8.4)*Math.exp(-3*wave)*.043*(1-ease((wave-.8)/.47))};
}

const rot=new T.Matrix4(),basis=new T.Matrix4(),translate=new T.Matrix4();
function about(x,y,z,pitch,yaw,roll){
 rot.makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
 return basis.makeTranslation(x,y,z).multiply(rot).multiply(translate.makeTranslation(-x,-y,-z));
}
function apply(node,m){if(node){node.matrix.premultiply(m);node.matrixWorldNeedsUpdate=true;}}
const vec=(p)=>new T.Vector3(p[0],p[2],-p[1]);

// Pin the hand to the inner edge while the shoulder passes. Use the
// current lengths of the wooden upper arm and forearm, including the
// differences between the diner's resting and serving hands.
function guideHand(root,nodes,arm,contact,amount,side){
 const [hand,fore,upper]=nodes;
 const S=vec(arm.shoulder).applyMatrix4(upper.matrix);
 const E=vec(arm.elbow).applyMatrix4(fore.matrix);
 const H=vec(arm.hand).applyMatrix4(hand.matrix);
 const oldA=E.clone().sub(S),oldB=H.clone().sub(E);
 const a=oldA.length(),b=oldB.length();
 const dir=root.worldToLocal(contact).sub(S);
 const len=Math.max(Math.abs(a-b)+.002,Math.min(a+b-.003,dir.length()));
 dir.normalize();
 const along=(a*a-b*b+len*len)/(2*len);
 const down=new T.Vector3(.48*side,-1,-.15);
 down.addScaledVector(dir,-down.dot(dir)).normalize();
 const elbow=dir.clone().multiplyScalar(along).addScaledVector(down,Math.sqrt(Math.max(0,a*a-along*along)));
 const wrist=dir.multiplyScalar(len).sub(elbow);
 function arc(from,to){
  const goal=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
  return new T.Quaternion().slerp(goal,amount);
 }
 const upperTurn=arc(oldA.clone(),elbow),lowerTurn=arc(oldB,wrist);
 const place=(origin,to,turn)=>basis.makeTranslation(to.x,to.y,to.z).multiply(rot.makeRotationFromQuaternion(turn))
  .multiply(translate.makeTranslation(-origin.x,-origin.y,-origin.z));
 apply(upper,place(S,S,upperTurn));
 const joint=oldA.applyQuaternion(upperTurn).add(S);
 const bend=place(E,joint,lowerTurn);
 apply(fore,bend);apply(hand,bend);
}

function passThrough(root,parts,id,meta,g,edge){
 const at=k=>parts.get(id+'/'+k);
 // Small alternating heel lifts keep the turn from looking like a swivel.
 if(g&&g.pivot>0&&g.pivot<1){
  for(const [key,offset]of [['pose_19',0],['pose_18',.46]]){
   const foot=at(key);if(!foot)continue;
   const u=clamp((g.pivot-offset)/.54);
   const lift=Math.sin(Math.PI*u)**2;
   foot.matrix.elements[13]+=.045*lift;
   foot.matrix.elements[14]+=.042*lift;
  }
 }
 // Each lifted boot advances while the planted one travels backwards
 // relative to the pelvis. Keep vertical contact from the original clip.
 if(g?.gait)for(const [key,sign] of [['pose_18',1],['pose_19',-1]]){
  const foot=at(key);if(!foot)continue;
  const e=foot.matrix.elements;
  const z=sign*.106*g.step+.02;
  e[14]+=(z-(-sign*.1*e[2]+.31*e[10]+e[14]))*g.gait;
 }
 const legs=poseDinerLegs(parts,id,g?.lift);
 if(!g||!legs?.stood||!meta||!root)return;
 const {bow,lead,brush,step}=g;
 const lift=legs.rise;
 const head=about(0,.98+lift,.03,bow*.21,.31*lead,-.05*brush);
 for(const key of meta.headParts)apply(at(key),head);
 const torso=about(0,.65+lift,.02,bow*.184,.13*lead+.038*step,-.055*bow+.025*step);
 for(const j of [0,2,5,6,7,8,9,10,11,12,13,14,15])apply(at('pose_'+String(j).padStart(2,'0')),torso);
 for(const name of ['left','right']){
  const arm=meta.arms[name],sign=name==='left'?-1:1;
  const nodes=arm.parts.map(at);
  if(!nodes.every(Boolean))continue;
  const shoulder=vec(arm.shoulder).applyMatrix4(nodes[2].matrix);
  const swing=about(shoulder.x,shoulder.y,shoulder.z,-sign*.22*step+.12*bow,0,.045*sign*bow);
  for(const node of nodes)apply(node,swing);
  if(edge&&brush>0&&sign===-g.dir)guideHand(root,nodes,arm,edge(),brush,sign);
 }
}

// Split only long edges in the four original fabric leaves. The embroidered
// diamond, hems, authored UVs and projected dye coordinates stay on the cloth.
function refine(g){
 const pos=g.getAttribute('position'),idx=g.index?.array||Array.from({length:pos.count},(_,i)=>i);
 const attrs=Object.entries(g.attributes).filter(([k])=>['position','normal','color','uv'].includes(k))
  .map(([k,b])=>({k,n:b.itemSize,data:Array.from({length:b.count*b.itemSize},(_,i)=>b.getComponent(Math.floor(i/b.itemSize),i%b.itemSize))}));
 const p=attrs.find(a=>a.k==='position').data,mid=new Map(),faces=[];
 function half(a,b){
  const key=Math.min(a,b)*65536+Math.max(a,b);
  if(mid.has(key))return mid.get(key);
  const j=p.length/3;
  for(const {data,n} of attrs)for(let k=0;k<n;k++)data.push(.5*(data[a*n+k]+data[b*n+k]));
  mid.set(key,j);return j;
 }
 const distance=(a,b)=>(p[3*a]-p[3*b])**2+(.82*(p[3*a+1]-p[3*b+1]))**2;
 function face(a,b,c){
  const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a),largest=Math.max(ab,bc,ca);
  if(largest<.108**2){faces.push(a,b,c);return;}
  if(largest===bc)[a,b,c]=[b,c,a];else if(largest===ca)[a,b,c]=[c,a,b];
  const m=half(a,b);face(a,m,c);face(m,b,c);
 }
 for(let i=0;i<idx.length;i+=3)face(idx[i],idx[i+1],idx[i+2]);
 const cloth=new T.BufferGeometry();
 for(const {k,data,n}of attrs)cloth.setAttribute(k,new T.Float32BufferAttribute(data,n));
 cloth.setIndex(faces);cloth.computeBoundingSphere();cloth.boundingSphere.radius+=.56;
 return cloth;
}
function leaf(panel,side,travel){
 let mesh;
 panel?.traverse(o=>{if(!mesh&&o.isMesh)mesh=o;});
 if(!mesh)return ()=>{};
 const cloth=refine(mesh.geometry);mesh.geometry=cloth;
 const pos=cloth.attributes.position,base=pos.array.slice();pos.setUsage(T.DynamicDrawUsage);
 cloth.computeBoundingBox();
 const width=cloth.boundingBox.max.x-cloth.boundingBox.min.x,height=-cloth.boundingBox.min.y;
 const weights=[];let tip=0,dist=Infinity;
 for(let i=0;i<pos.count;i++){
  const u=clamp(.5-side*pos.getX(i)/width),v=clamp(-pos.getY(i)/height);
  const e=Math.abs(v-.737)+2*(1-u);if(e<dist){tip=i;dist=e;}
  const tuck=ease(v/.28)*(.88+.12*v);
  const pleat=Math.sin(Math.PI*(u*4+.19*v))*Math.sin(Math.PI*u);
  weights.push([side*travel*tuck*(.055+.945*u),(.06+.94*u*u)*(.14+travel*.20)*v,
   (.24+.76*u)*.205*v,pleat*(.035+travel*.10)*tuck,v*u]);
 }
 let last=0,prev=0,lastHem=0;
 const deform=(amount,fall,hem)=>{
  if(amount===last&&fall===prev&&hem===lastHem)return;
  last=amount;prev=fall;lastHem=hem;
  for(let i=0;i<weights.length;i++){
   const [gather,rise,arc,wave,corner]=weights[i],j=i*3;
   pos.setXYZ(i,base[j]+gather*amount,base[j+1]+rise*amount+hem*corner,
    base[j+2]+arc*fall+wave*amount);
  }
  pos.needsUpdate=true;
 };
 deform.contact=()=>mesh.localToWorld(new T.Vector3().fromBufferAttribute(pos,tip));
 return deform;
}
export function createNorenView({scene,entities,parts,gestures}){
 const rail=entities.get(railId),sets=[];
 if(rail){
  rail.userData.tailoredNoren=true;
  teaAlcove(scene,rail);
  // The right guest crosses to the left of the split, so that flap
  // needs more room. Both leaves remain attached to the same lintel.
  for(const [index,left,right]of [[0,.35,.295],[4,.50,.149]]){
   const key=railId+'/panel_0';
   sets.push([leaf(parts.get(key+index),-1,left),leaf(parts.get(key+(index+1)),1,right)]);
  }
 }
 return function pose(id,d,controls){
  const guest=id.endsWith('_1')?1:0;
  const g=doorwayPose(d,guest);
  if(!sets[guest]){poseDinerLegs(parts,id);return;}
  const manual=controls?.[railId];
  const m=manual&&manual.action!=='sway'?clamp(manual.value||0):0;
  if(g)g.brush*=1-m;
  sets[guest].forEach((deform,i)=>{
   const open=m+(1-m)*(i?(g?.second||0):(g?.open||0));
   deform(open,m*.36+(1-m)*((g?.flow||0)+(g?.recoil||0)),(1-m)*(g?.hem||0));
  });
  passThrough(entities.get(id),parts,id,gestures?.[id],g,sets[guest][0].contact);
 };
}
