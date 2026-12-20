import * as THREE from 'three';
import {Paper} from './paper-mesh.mjs';

// The original shaft stops short of the right mitten. A bent, bound grip
// meets the socket and stays on the same joint through the fold animation.
export const handAnchor=[-.14970,-1.19653,.21739];
export function bambooCrook(){
 const paper=new Paper();
 const bamboo=new THREE.Color(0xb3753e),gold=new THREE.Color(0xd7ac65);
 // One continuous shaft. The two original rod sections were offset.
 paper.solid(new THREE.CylinderGeometry(.014,.014,1.188,8).translate(0,-.49,0),bamboo);
 for(const y of [.043,-.088,-1.06])paper.solid(new THREE.CylinderGeometry(.019,.019,.028,8).translate(0,y,0),gold);
 const path=new THREE.CatmullRomCurve3([
  new THREE.Vector3(0,-1.077,0),
  new THREE.Vector3(-.014,-1.168,.024),
  new THREE.Vector3(-.0748,-1.235,.1087),
  new THREE.Vector3(-.088,-1.259,.128),
  new THREE.Vector3(-.116,-1.256,.168),
  new THREE.Vector3(...handAnchor),
  new THREE.Vector3(-.163,-1.149,.229)
 ]);
 paper.solid(new THREE.TubeGeometry(path,10,.016,6,false),bamboo);
 paper.bead([-.079,-1.25,.118],[.021,.017,.021],gold);
 paper.bead([-.163,-1.149,.229],[.021,.016,.021],gold);
 return paper.finish();
}

// Pigment, bamboo rib and hem all share the moving canopy's one buffer.
// These are dyed panels under tension. The hem rises a little between ribs.
const colors={
 cinnabar:[0xaf2930,0xca4030,0x762530,0xe8a55c],
 indigo:[0x39586d,0x597987,0x263b51,0xd3b58c],
 barley:[0xcb974d,0xe1b974,0x995034,0xffdda0],
 willow:[0x658174,0x82978a,0x374c4e,0xf4ce8a]
};
export function parasol(radius,top,hem,palette='cinnabar',ribs=16){
 const mesh=new Paper(),[dye,fold,rim,gold]=colors[palette].map(n=>new THREE.Color(n));
 const step=Math.PI*2/ribs;
 const at=(angle,r,sag=0)=>[radius*r*Math.sin(angle),
    top+(hem-top)*(r*(.70+.30*r)+sag*r),radius*r*Math.cos(angle)];
 const strip=(a,b,ri,ro,tone,sa=0,sb=0)=>{
  mesh.quad(at(a,ri,sa),at(a,ro,sa),at(b,ro,sb),at(b,ri,sb),tone);
 };
 for(let i=0;i<ribs;i++){
  const a=step*i,b=a+step,c=a+.5*step;
  const paint=dye.clone().lerp(fold,.12+.11*Math.sin(i*1.63));
  strip(a,b,.04,.18,rim);
  strip(a,b,.18,.205,gold);
  strip(a,c,.205,.84,paint,0,.035);
  strip(c,b,.205,.84,paint.clone().lerp(fold,.41),.035,0);
  strip(a,b,.84,.89,i%4===1?gold.clone().lerp(dye,.5):rim);
  strip(a,b,.89,.958,fold);
  strip(a,b,.958,1,rim);
  const rib=(r,f)=>[radius*r*Math.sin(a)+radius*f*Math.cos(a),at(a,r)[1]+radius*.008,
                          radius*r*Math.cos(a)-radius*f*Math.sin(a)];
  for(const [ri,ro] of [[.08,.205],[.205,.84],[.84,1.003]]){
    mesh.quad(rib(ri,-.007),rib(ro,-.007),rib(ro,.007),rib(ri,.007),i%4===0?gold:rim);
  }
 }
 mesh.solid(new THREE.CylinderGeometry(radius*.048,radius*.09,radius*.094,10)
    .translate(0,top,0),rim);
 mesh.bead([0,top+.05*radius,0],[.035*radius,.04*radius,.035*radius],gold);
 return mesh.finish();
}
