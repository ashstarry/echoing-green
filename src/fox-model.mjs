import * as THREE from 'three';
import {carvedBody} from './plates/fox-carving.mjs';
// Presentation-only refinement. The existing entity, head, tail and four leg
// control IDs remain the owners used by the simulation and saved towns.
export function refineFoxModel(root,parts){
 if(!root||root.userData.koyoiFox)return null;
 const id='animal.garden_fox',body=root.children.find(o=>!o.userData.part_id&&o.name.endsWith('body'));
 if(!body)return null;root.userData.koyoiFox=true;body.visible=false;
 const paper=color=>new THREE.MeshStandardMaterial({name:'HD fox felt',color,roughness:.95,flatShading:true});
 const orange=paper(0xc97539),sock=paper(0x4b3733),paw=paper(0x403332),knees=new Map(),paws=new Map();
 const torso=new THREE.Group();torso.name='fox-folded-torso';torso.position.set(.015,.445,0);root.add(torso);
 const add=(parent,geo,mat,x,y,z)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const coat=paper(0xffffff);coat.vertexColors=true;
 add(torso,carvedBody(),coat,0,0,0);

 for(let i=0;i<4;i++){
  const leg=parts.get(id+'/leg_'+i);if(!leg)continue;for(const o of leg.children)o.visible=false;
  const front=i===0||i===2;leg.position.set(front?-.195:.225,.398,i<2?.111:-.111);
  const thigh=new THREE.CylinderGeometry(front?.047:.062,.032,.18,8,3);
  const pos=thigh.attributes.position;
  for(let j=0;j<pos.count;j++){
   const u=(pos.getY(j)+.09)/.18;
   pos.setX(j,pos.getX(j)*(1+Math.sin(u*Math.PI)*(front?.24:.40))+(front?1:-1)*.012*Math.sin(u*Math.PI));
  }
  thigh.computeVertexNormals();
  add(leg,thigh,orange,front?.008:-.014,-.087,0);
  const knee=new THREE.Group();knee.name='fox-paper-knee-'+i;knee.position.set(front?.008:-.014,-.177,0);leg.add(knee);knees.set(i,knee);
  add(knee,new THREE.CylinderGeometry(.034,.029,.151,8),sock,0,-.073,0);
  const foot=new THREE.BoxGeometry(.105,.052,.07,2,1,2);
  const fp=foot.attributes.position;
  for(let j=0;j<fp.count;j++){
   const x=fp.getX(j),z=fp.getZ(j);
   if(Math.abs(x)>.05&&Math.abs(z)>.03){fp.setX(j,x*.8);fp.setZ(j,z*.74);}
   if(x<-.03&&fp.getY(j)>0)fp.setY(j,.012);
  }
  foot.computeVertexNormals();
  paws.set(i,add(knee,foot,paw,-.020,-.164,0));
 }
 const head=parts.get(id+'/head');if(head){head.position.y+=.054;head.scale.multiplyScalar(.94);}
 const tail=parts.get(id+'/tail');if(tail)tail.position.y+=.075;
 return {torso,knees,paws,legLength:.367,materials:[orange,coat,sock,paw]};
}
