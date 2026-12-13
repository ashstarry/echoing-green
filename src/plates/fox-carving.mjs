import * as THREE from 'three';
import {Paper} from './paper-mesh.mjs';

// Low-relief carved sections. Consecutive rings pinch the breast, cheeks
// and hocks, and keep light along the old fold line. Local -X is forward.
const dye=c=>new THREE.Color(c);
const copper=dye(0xc67235),rust=dye(0x9d4f29),toast=dye(0xd78843);
const ivory=dye(0xf6ddb5),chocolate=dye(0x483130),ink=dye(0x241d25);
function loft(p,profile,paint,n=12){
 const point=([x,y,ry,rz],a)=>[x,y+ry*Math.cos(a),rz*Math.sin(a)];
 for(let j=1;j<profile.length;j++){
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
   const low=profile[j-1],high=profile[j],u=point(low,a),v=point(low,b),w=point(high,b),z=point(high,a);
   const c=paint(Math.cos((a+b)*.5),j,i).clone().multiplyScalar(.987+.048*Math.sin(i*12.81+j*7.67));
   p.face(u,v,w,c,false);p.face(u,w,z,c,false);
  }
 }
}
export function carvedBody(){
 const p=new Paper();
 loft(p,[[-.349,.024,.001,.001],[-.272,.026,.157,.117],[-.184,.012,.179,.143],
    [-.034,.013,.152,.128],[.094,.013,.141,.121],[.198,-.006,.161,.149],
    [.293,-.015,.12,.112],[.351,-.025,.001,.001]],(h,j,i)=>{
      if(j===1&&h<.34||j===2&&h<-.56||h<-.85)return ivory;
      if(j>2&&h<-.36)return rust;
      return h>.8?copper.clone().lerp(rust,.34):h>.55?toast:copper;
    });
 // Cream neck meets the head even when the fox tilts toward a visitor.
 p.bead([-.224,.032,0],[.132,.179,.125],ivory,10);
 for(const s of [-1,1]){
   p.face([-.292,.132,.076*s],[-.226,-.094,.138*s],[-.124,.026,.148*s],ivory);
   p.face([-.256,.102,.097*s],[-.175,-.036,.158*s],[-.146,.052,.138*s],ivory.clone().multiplyScalar(.91));
 }
 const braid=new THREE.TorusGeometry(.14,.014,5,14).rotateY(Math.PI/2).rotateZ(-.26).translate(-.219,.069,0);
 p.solid(braid,dye(0x41575c));
 p.bead([-.31,-.048,.015],[.026,.032,.03],dye(0xd39742));
 return p.finish();
}
export function carvedFoxHead(){
 const p=new Paper();
 loft(p,[[-.401,.120,.003,.003],[-.327,.139,.062,.069],[-.257,.165,.111,.11],
  [-.16,.176,.161,.146],[-.067,.167,.144,.132],[.013,.145,.099,.09],[.049,.138,.001,.001]],
  (h,j)=>h<-.32||j<=2&&h<.28?ivory:h>.72?toast:copper);
 for(const side of [-1,1]){
   const a=[-.189,.237,.036*side],b=[-.142,.213,.145*side],c=[-.067,.21,.101*side],peak=[-.093,.443,.128*side];
   p.face(a,b,peak,rust);p.face(b,c,peak,chocolate);p.face(c,a,peak,copper);
   p.face([-.187,.263,.059*side],[-.146,.256,.134*side],[-.116,.396,.12*side],dye(0xd39b76));
   p.face([-.12,.376,.094*side],[-.108,.376,.137*side],peak,chocolate);
   p.face([-.307,.108,.061*side],[-.154,.082,.133*side],[-.13,.176,.168*side],ivory);
   p.face([-.308,.107,.059*side],[-.123,.175,.168*side],[-.222,.166,.122*side],ivory);
   const z=.107*side;
   p.bead([-.253,.20,z],[.022,.019,.015],ink);
   p.bead([-.267,.211,z+.007*side],[.006,.005,.006],ivory,6);
   p.bead([-.227,.244,z],[.028,.009,.012],ivory);
 }
 p.bead([-.396,.129,0],[.029,.024,.033],ink);
 p.bead([-.408,.145,.008],[.009,.004,.01],dye(0xb59278),6);
 return p.finish();
}
