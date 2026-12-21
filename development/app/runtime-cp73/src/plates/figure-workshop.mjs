import * as T from 'three';
import {Paper} from './paper-mesh.mjs';

// All surfaces remain attached to their original rigid part. The sculpture and
// paint are computed once while loading the HD cast. Nothing is added to the frame loop.
const tau=Math.PI*2,{sin,cos,abs,max,min}=Math;
const ink=new T.Color('#231b24'),oat=new T.Color('#ffe8bc'),bronze=new T.Color('#b27436');
const dye=h=>new T.Color(h);
function hash(name){let v=21;for(let j=0;j<name.length;j++)v=(31*v+name.charCodeAt(j))>>>0;return v;}
const tint=(base,f)=>base.clone().multiplyScalar(f);
function rings(m,n,rows,point){
 const start=m.vertices.length/3;
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const [x,y,z,c]=point(j,tau*i/n,i);
  m.vertices.push(x,y,z);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
  if(j){const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;
   m.indices.push(a,b,a+n,a+n,b,b+n);}
 }
}
function lathe(m,rows,n=16){
 rings(m,n,rows.length,(j,t,i)=>{
  const [r,h,c,d=r,off=0,x=0]=rows[j];
  return [x+r*sin(t),h,off+d*cos(t),typeof c==='function'?c(t,i):c];
 });
}
function finished(m){
 const g=m.finish();g.computeVertexNormals();
 return g;
}
function bead(m,x,y,z,w,h,d,c,n=10,v=5){
 m.solid(new T.SphereGeometry(1,n,v).scale(w,h,d).translate(x,y,z),c);
}
function arc(m,fn,steps,c){
 const start=m.vertices.length/3;
 for(let j=0;j<=steps;j++){
  for(let side of [-1,1]){
   const p=fn(j/steps,side);
   m.vertices.push(...p);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
  }
  if(j){const k=start+(j-1)*2;m.indices.push(k,k+2,k+1,k+1,k+2,k+3);}
 }
}
const faceTone=[0xe6ac7f,0xe0a374,0xdba077,0xf0b98a,0xeab086].map(dye);
const seated=new Set(['elder','cyclist','listener','musician','waiting_passenger','waiting_passenger_2','quiet_reader']);
const lower=id=>seated.has(id)?-.03:0;
const isChild=name=>name.includes('child')&&!name.includes('parent');
const pigment=name=>faceTone[hash(name)%faceTone.length];
function form(name){
 const child=isChild(name),y=lower(name);
 const rx=child?.145:.142,ry=child?.161:.166,rz=child?.143:.140;
 const cy=y+.110,cz=.009;
 const depth=(x,h)=>cz+rz*Math.sqrt(max(0,1-(x/rx)**2-((h-cy)/ry)**2));
 return {child,y,rx,ry,rz,cy,cz,depth};
}
function sourceColor(g,axis=0){
 const a=g.attributes.color;
 return a?new T.Color().fromBufferAttribute(a,axis):dye('#624339');
}
const thread=dye('#dfb377'),milk=dye('#f6dec0');
function clothGrid(m,w,h,fn){
 const start=m.vertices.length/3;
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  const [x,y,z,c]=fn(i/w,j/h,i,j);
  m.vertices.push(x,y,z);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
  if(i&&j){
   const b=start+j*(w+1)+i,a=b-w-2;
   m.indices.push(a,a+1,b,a,b,b-1);
  }
 }
}
function blossom(m,x,y,z,r,petal,centre){
 for(let i=0;i<5;i++){
  const a=i*tau/5;
  bead(m,x+.57*r*cos(a),y+.37*r*sin(a),z-.39*r*sin(a),.435*r,.33*r,.39*r,i%2?petal:tint(petal,.85),6,4);
 }
 bead(m,x,y+.133*r,z+.124*r,.299*r,.277*r,.29*r,centre,7,3);
}

export {tau,ink,oat,bronze,dye,hash,tint,rings,lathe,finished,bead,arc,clothGrid,blossom,seated,lower,isChild,pigment,form,sourceColor,thread,milk};
