// Positions in the camera's right/up basis. The live orthographic view aims at the origin.
import {Vector3} from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
for(const version of [63,64]){
 const {model}=await import(new URL('../../app/runtime-cp'+version+'/scripts/offline-model.mjs',import.meta.url));
 const {scene,camera}=model(),right=new Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new Vector3(0,1,0).applyQuaternion(camera.quaternion);
 let left=Infinity,rightmost=-Infinity,roof=-Infinity,rail=Infinity;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  const rim=o.name==='districtScene_Collection',teahouse=o.name.startsWith('district02_Teahouse_Market'),track=o.name.startsWith('district04_Station_Tram');
  if(!rim&&!teahouse&&!track)return;
  const v=new Vector3(),attr=o.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
   if(rim){left=Math.min(left,v.dot(right));rightmost=Math.max(rightmost,v.dot(right));}
   if(teahouse)roof=Math.max(roof,v.dot(up));
   if(track)rail=Math.min(rail,v.dot(up));
  }
 });
 console.log(version,{rimWidth:rightmost-left,roofAboveCentre:roof,railBelowCentre:-rail});
}
