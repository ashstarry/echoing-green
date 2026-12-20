// Real legs for the two upstairs diners while they are on their feet (lead's own, owner: "the people upstairs clip
// visibly when they sit down").
//
// The authored clips (diner-clips.json) keep the walkers at seated height under the low eave by SHRINKING each thigh to a
// sliver (to 0.13 of its size) and letting the shins hang 0.2 in front of the pelvis: at the old size nobody saw it, in
// the plates the chest floats over a pair of loose shins. Here the clip keeps what it does well (the path, the turn, the
// chair, the feet stepping on the floor, the chest and the arms) and the legs are rebuilt every frame:
//   - the whole upper body rises by LIFT x (how far the clip says the diner has stood up), a stoop with soft knees
//     instead of a walk at chair height;
//   - thigh and shin are a two-bone chain from the hip (under the pelvis) to the ankle (on the clip's foot), full size,
//     knee forward. Seated, the chain is exactly the authored sitting pose, so nothing changes at the table.
import * as THREE from 'three';
const LEGS=[['pose_16','pose_03','pose_18',-.10],['pose_17','pose_04','pose_19',.10]];
const LOWER=new Set(LEGS.flatMap(l=>l.slice(0,3)));
// parent (root) space at rest: hip under the pelvis, knee at the front of the seat, ankle on top of the foot
const HIP=x=>new THREE.Vector3(x,.622,0),KNEE=x=>new THREE.Vector3(x,.622,.31),ANKLE=x=>new THREE.Vector3(x,.113,.31);
const L1=.31,L2=.509,FORWARD=new THREE.Vector3(0,.25,1).normalize();
export const DINER_LIFT=.2;
const smooth=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u);};
const m=new THREE.Matrix4(),t=new THREE.Matrix4(),q=new THREE.Quaternion();
function about(from,to,restDir,dir){ // the rigid move taking the rest joint `from` to `to` and the rest bone direction to `dir`
 q.setFromUnitVectors(restDir,dir);
 return new THREE.Matrix4().makeTranslation(to.x,to.y,to.z).multiply(m.makeRotationFromQuaternion(q)).multiply(t.makeTranslation(-from.x,-from.y,-from.z));
}
// `stood` 0..1 from the clip's own thigh track (1 seated .. 0.13 on its feet)
export function stoodAmount(thighMatrix){const e=thighMatrix.elements;return smooth((1-Math.hypot(e[0],e[1],e[2]))/.87);}
// parts: Map 'id/pose_NN' -> Object3D whose .matrix was just set from the clip. Returns what it did (for the checks).
export function poseDinerLegs(parts,id,lift=DINER_LIFT){
 const thigh0=parts.get(`${id}/pose_16`),pelvis=parts.get(`${id}/pose_01`);if(!thigh0||!pelvis)return null;
 const stood=stoodAmount(thigh0.matrix);if(stood<=1e-4)return {stood:0,rise:0};
 // how high the hips may go: the full lift, unless a leg could not reach its foot from there
 const hips=LEGS.map(([, ,foot,x])=>({hip:HIP(x).applyMatrix4(pelvis.matrix),ankle:ANKLE(x).applyMatrix4(parts.get(`${id}/${foot}`).matrix)}));
 let rise=lift*stood;
 for(const {hip,ankle} of hips){const flat=Math.hypot(ankle.x-hip.x,ankle.z-hip.z),reach=(L1+L2)*.985;if(flat<reach)rise=Math.min(rise,Math.max(0,ankle.y+Math.sqrt(reach*reach-flat*flat)-hip.y));else rise=0;}
 const up=new THREE.Matrix4().makeTranslation(0,rise,0);
 for(let k=0;k<20;k++){const key='pose_'+String(k).padStart(2,'0');if(LOWER.has(key))continue;const node=parts.get(`${id}/${key}`);if(node){node.matrix.premultiply(up);node.matrixWorldNeedsUpdate=true;}}
 LEGS.forEach(([thighKey,shinKey,,x],i)=>{
  const hip=hips[i].hip.clone();hip.y+=rise;const ankle=hips[i].ankle,span=ankle.clone().sub(hip);
  const d=Math.min(L1+L2-1e-4,Math.max(Math.abs(L1-L2)+1e-3,span.length()));span.normalize();
  const along=(L1*L1-L2*L2+d*d)/(2*d),out=Math.sqrt(Math.max(0,L1*L1-along*along));
  const pole=FORWARD.clone().addScaledVector(span,-FORWARD.dot(span)).normalize();
  const knee=hip.clone().addScaledVector(span,along).addScaledVector(pole,out),foot=hip.clone().addScaledVector(span,d);
  const thigh=parts.get(`${id}/${thighKey}`),shin=parts.get(`${id}/${shinKey}`);
  // seated, hip/knee/ankle are the rest joints and both moves are the identity: standing up starts without a jump
  const a=about(HIP(x),hip,new THREE.Vector3(0,0,1),knee.clone().sub(hip).normalize()),b=about(KNEE(x),knee,new THREE.Vector3(0,-1,0),foot.clone().sub(knee).normalize());
  thigh.matrix.copy(a);shin.matrix.copy(b);thigh.matrixWorldNeedsUpdate=shin.matrixWorldNeedsUpdate=true;
 });
 return {stood,rise};
}
