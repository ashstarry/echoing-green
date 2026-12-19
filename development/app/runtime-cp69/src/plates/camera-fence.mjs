import {Vector3} from 'three';

// The painted box is a rectangle in the GLB camera's right/up plane.
// Keep a little painted bleed for the lens kernel, including low quality.
const bleed=.28;
const clamp=(x,lo,hi)=>lo<=hi?Math.max(lo,Math.min(x,hi)):(lo+hi)/2;

export function createCameraFence(camera,controls,rect){
 const left=rect[0]+bleed,right=rect[1]-bleed,bottom=rect[2]+bleed,top=rect[3]-bleed;
 const R=new Vector3(1,0,0).applyQuaternion(camera.quaternion);
 const U=new Vector3(0,1,0).applyQuaternion(camera.quaternion);
 // A very wide/vertical window can show more than the painted sheet.
 // Centre that axis instead of cropping the town or losing the input strip.
 function fit(f){
  const w=f.right-f.left,h=f.top-f.bottom;
  const x=clamp(f.left,left,right-w),y=clamp(f.bottom,bottom,top-h);
  return {...f,left:x,right:x+w,bottom:y,top:y+h};
 }
 function limit(axis,a,b,lo,hi){
  const half=(b-a)*.5/camera.zoom,center=(a+b)*.5+camera.position.dot(axis);
  const d=clamp(center,lo+half,hi-half)-center;
  if(Math.abs(d)<1e-7)return false;
  camera.position.addScaledVector(axis,d);
  controls.target.addScaledVector(axis,d);
  // Cancel only the outward component of OrbitControls' inertia. Sliding
  // along the edge and dragging back on the very next pixel still work.
  const residual=controls._panOffset;
  if(residual){
   const speed=residual.dot(axis);
   if(d*speed<0)residual.addScaledVector(axis,-speed);
  }
  return true;
 }
 function contain(){
  const x=limit(R,camera.left,camera.right,left,right);
  const y=limit(U,camera.bottom,camera.top,bottom,top);
  if(x||y)camera.updateMatrixWorld(true);
 }
 controls.addEventListener('change',contain);
 return {fit,contain};
}
