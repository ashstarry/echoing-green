import * as T from 'three';
export const tau=2*Math.PI,clamp=x=>Math.min(1,Math.max(0,x));
export function ease(x){const a=clamp(x);return a*a*(3-2*a);}
export function joint(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
// One draw per articulated piece. All faces of a single moving part share a
// vertex-colour buffer, including the dark paper edge and the lighter fold.
export function card(){
 const pos=[],rgb=[],uv=[];
 const point=([x,y,z],c)=>{pos.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(x*.63,y*.53+z*.21);};
 const tri=(a,b,c,colour,light=1)=>{
  const tint=new T.Color(colour).multiplyScalar(light);point(a,tint);point(b,tint);point(c,tint);
 };
 const quad=(a,b,c,d,tint,k=1)=>{tri(a,b,c,tint,k);tri(a,c,d,tint,k);};
 function box(x,y,z,w,h,d,col){
  const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
  quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],col);
  quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],col,1.29);
  quad([b,c,g],[b,c,f],[b,e,f],[b,e,g],col,.53);
  quad([a,c,g],[a,c,f],[a,e,f],[a,e,g],col,.76);
  quad([a,c,f],[a,e,f],[b,e,f],[b,c,f],col,.65);
 }
 function line(x,y,u,v,z,w,col){
  const scale=w*.5/Math.max(.0001,Math.hypot(u-x,v-y)),dx=(y-v)*scale,dy=(u-x)*scale;
  quad([x+dx,y+dy,z],[u+dx,v+dy,z],[u-dx,v-dy,z],[x-dx,y-dy,z],col);
 }
 function disk(x,y,z,r,c,n=16,ry=r,depth=.018){
  for(let i=0;i<n;i++){
   const a=i*tau/n,b=(i+1)*tau/n;
   tri([x,y,z+depth],[x+r*Math.cos(a),y+ry*Math.sin(a),z],[x+r*Math.cos(b),y+ry*Math.sin(b),z],c,.96+.21*Math.sin(a+1.2));
  }
 }
 function rim(x,y,z,r,ry,w,c,n=40){
  for(let i=0;i<n;i++){
   const a=i*tau/n,b=(i+1)*tau/n;
   line(x+r*Math.cos(a),y+ry*Math.sin(a),x+r*Math.cos(b),y+ry*Math.sin(b),z,w,c);
  }
 }
 function leaf(x,y,z,angle,len,r,c){
  const dx=Math.cos(angle),dy=Math.sin(angle),a=[x,y,z],b=[x+dx*len,y+dy*len,z+.018];
  const mid=[x+.48*len*dx,y+.48*len*dy,z+.09*len];
  for(const k of [-1,1]){
   const side=[mid[0]-dy*r*k,mid[1]+dx*r*k,z+.006];
   tri(a,side,mid,c,k>0?1.2:.76);tri(mid,side,b,c,k>0?1:.64);
  }
 }
 function geometry(){
  const g=new T.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  return g;
 }
 return {tri,quad,disk,box,line,rim,leaf,geometry};
}
export function paperKit(track,material,id){
 const node=(parent,draw,n=1)=>{
  const b=card();draw(b);
  const g=track(b.geometry());
  const o=n===1?new T.Mesh(g,material):new T.InstancedMesh(g,material,n);
  if(n>1){o.instanceMatrix.setUsage(T.DynamicDrawUsage);track(o);}
  o.userData.runtime_effect_id=id;o.frustumCulled=false;parent.add(o);
  return o;
 };
 const tmp=new T.Object3D();
 function stamp(o,i,x,y,z,s,a=0,sx=1,sy=1){
  tmp.position.set(x,y,z);tmp.rotation.set(0,0,a);tmp.scale.set(s*sx,s*sy,s);tmp.updateMatrix();
  o.setMatrixAt(i,tmp.matrix);if(i===o.count-1)o.instanceMatrix.needsUpdate=true;
 }
 return {node,stamp};
}
