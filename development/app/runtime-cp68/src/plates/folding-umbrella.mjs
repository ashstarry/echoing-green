import * as T from 'three';

// All parts live in one geometry. Five scalar coordinates encode the bamboo
// directions, paper crease directions and the translating lower hub.
const sat=t=>Math.min(1,Math.max(0,t));
const ease=t=>(t=sat(t),t*t*(3-2*t));
const sin=Math.sin,cos=Math.cos;
const polarities={
 cinnabar:[0xb62620,0xd44026,0x771923,0xe5ac5c],
 indigo:[0x284970,0x496e8e,0x203955,0xe2be86],
 barley:[0xd4943c,0xf1bc68,0x9a5738,0xffdd98],
 neutral:[0xffffff,0xf6dbba,0x855644,0xffe5a1]
};

export function linkage(radius,drop,count){
 const L=Math.hypot(radius,drop),topAngle=Math.atan2(radius,drop);
 const beta=Math.PI/count;
 const A=.424*L,B=.506*L;
 const c=cos(topAngle)**2+sin(topAngle)**2*cos(beta);
 return {L,A,B,c,beta,topAngle};
}
export function foldedPose(s,q,out){
 const a=.037+(s.topAngle-.037)*sat(q);
 const r=sin(a),h=cos(a),x=r*cos(s.beta);
 // Preserve the angular separation of a crease and its neighbouring rib.
 // A panel has the same developed width at every point in the stroke.
 const b=Math.atan2(x,h)+Math.acos(Math.min(1,s.c/Math.hypot(x,h)));
 out[0]=r;out[1]=h;out[2]=sin(b);out[3]=cos(b);
 // Fixed stretcher length B, pinned at distance A from the crown.
 out[4]=s.A*h+Math.sqrt(Math.max(0,s.B*s.B-(s.A*r)**2));
 return out;
}
export function stroke(t){
 t=sat(t);
 // Unbind, push, then let the paper take up the final few degrees.
 return .105*ease(t/.25)+.855*ease((t-.14)/.74)+.04*ease((t-.78)/.22);
}
export function umbrellaPhase(action,clock,duration,held){
 if(action==='unfold')return sat(clock/duration);
 if(action==='close')return 1-sat(clock/duration);
 // After returning a closed umbrella, the lender wraps it for storage.
 // Do not play the open-to-closed motion a second time.
 return held?1:0;
}
export function armAngle(u){
 return 1.005*(1-ease((u-.014)/.861))+.039*Math.sin(Math.PI*sat(u/.29))-.035*Math.sin(Math.PI*sat((u-.64)/.36));
}
export function canopy(radius,top,hem,palette='cinnabar',count=20){
 const model=linkage(radius,top-hem,count),L=model.L,d=2*model.beta;
 const bases=foldedPose(model,1,[0,0,0,0,0]);
 const [dye,paper,edge,brass]=polarities[palette].map(x=>new T.Color(x));
 const pole=new T.Color(palette==='neutral'?0xac805d:0x945126);
 const pos=[],colors=[],uv=[],index=[],deltas=Array.from({length:5},()=>[]);
 // Linear coefficients for each vertex. They are uploaded once, even for a crowd.
 function vertex(p,color){
   const n=pos.length/3,v=p.slice(0,3);
   for(let k=0;k<5;k++){
    for(let j=0;j<3;j++){const w=p[3+k*3+j];deltas[k].push(w);v[j]+=bases[k]*w;}
   }
   pos.push(...v);colors.push(color.r,color.g,color.b);uv.push(.5+.5*v[0]/radius,.5+.5*v[2]/radius);return n;
 }
 function quad(a,b,c,d,color){
   const i=vertex(a,color),j=vertex(b,color),k=vertex(c,color),l=vertex(d,color);
   index.push(i,j,k,k,l,i);
 }
 function point(phi,t,crease=false,side=0,offset=0){
   const p=Array(18).fill(0),i=crease?9:3;
   p[0]=side*cos(phi);p[1]=top+offset;p[2]=-side*sin(phi);
   p[i]=L*t*sin(phi);p[i+2]=L*t*cos(phi);p[i+4]=-L*t;
   return p;
 }
 function hub(phi,r,y,slide=false){
   const p=Array(18).fill(0);p[0]=sin(phi)*r;p[1]=top+y;p[2]=cos(phi)*r;
   if(slide)p[16]=-1;
   return p;
 }
 function band(r0,r1,y0,y1,tone,slide){
   const n=10;
   for(let i=0;i<n;i++){
    const a=2*i*Math.PI/n,b=2*(i+1)*Math.PI/n;
    quad(hub(a,r0,y0,slide),hub(a,r1,y1,slide),hub(b,r1,y1,slide),hub(b,r0,y0,slide),tone);
   }
 }
 const rich=palette==='cinnabar';
 for(let i=0;i<count;i++){
   const a=d*i,b=a+d*.5,c=a+d;
   const skin=dye.clone().lerp(paper,.11+.09*Math.sin(2.54*i));
   const lit=skin.clone().lerp(paper,.50);
   const panels=rich?[[.042,.154,edge],[.154,.181,brass],[.181,.824,skin],[.824,.856,edge],[.856,.896,paper],[.896,.978,skin],[.978,1,edge]]:
    [[.047,.184,edge],[.184,.225,brass],[.225,.88,skin],[.88,.946,paper],[.946,1,edge]];
   for(const [s,e,col] of panels){
    quad(point(a,s),point(a,e),point(b,e,true),point(b,s,true),col);
    quad(point(b,s,true),point(b,e,true),point(c,e),point(c,s),col===skin?lit:col);
   }
   // Split bamboo, the outer binding and the braced inner hub.
   const w=.0056*radius,high=.0044*radius;
   quad(point(a,.10,false,-w,high),point(a,1.013,false,-w,high),point(a,1.013,false,w,high),point(a,.10,false,w,high),i%4?edge:brass);
   const len=model.A/L;
   quad(hub(a-.24,.026*radius,0,true),point(a,len,false,-w),point(a,len,false,w),hub(a+.24,.026*radius,0,true),pole);
   if(rich&&i%2===1){
    quad(point(a,.865,false,0,.006),point(a,.903,false,-.018,.006),point(a,.941,false,0,.006),point(a,.903,false,.018,.006),brass);
   }
 }
 band(.045*radius,.026*radius,.003,.061*radius,edge,false);
 band(.026*radius,0,.061*radius,.092*radius,brass,false);
 band(.04*radius,.04*radius,-.071*radius,.022*radius,pole,true);
 band(.043*radius,.043*radius,-.024*radius,-.008*radius,brass,true);
 const g=new T.BufferGeometry(),attr=a=>new T.Float32BufferAttribute(a,3);
 g.setAttribute('position',attr(pos));g.setAttribute('color',attr(colors));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
 g.computeVertexNormals();
 g.userData.koyoiFold={model,bases};
 g.morphTargetsRelative=true;g.morphAttributes.position=deltas.map(attr);
 g.boundingSphere=new T.Sphere(new T.Vector3(0,top,0),1.12*L);
 g.boundingBox=new T.Box3(new T.Vector3(-L*1.03,top-L*1.06,-L*1.03),new T.Vector3(L*1.03,top+.10*L,L*1.03));
 return g;
}
const tmp={morphTargetInfluences:[0,0,0,0,0]};
export function poseCanopy(mesh,amount,slot=null){
 const data=mesh?.geometry?.userData.koyoiFold;
 if(!data)return false;
 const {model,bases}=data;
 if(slot==null&&mesh.userData.lastFold===amount)return true;
 if(slot==null&&mesh.morphTargetInfluences?.length!==5)mesh.updateMorphTargets();
 const weights=slot==null?mesh.morphTargetInfluences:tmp.morphTargetInfluences;
 foldedPose(model,stroke(amount),weights);
 for(let i=0;i<5;i++)weights[i]-=bases[i];
 if(slot!=null){
   // Allocate the instance texture for the full capacity, not the first visible umbrella.
   const used=mesh.count;mesh.count=mesh.instanceMatrix.count;
   mesh.setMorphAt(slot,tmp);mesh.count=used;mesh.morphTexture.needsUpdate=true;
 }else mesh.userData.lastFold=amount;
 return true;
}
export function sizeAt(geometry,amount){
 const m=geometry.userData.koyoiFold.model;
 return m.L*foldedPose(m,stroke(amount),tmp.morphTargetInfluences)[2];
}
export function acrossShoulders(visual,u){
 const t=sat(u),turn=armAngle(t);
 visual.rotation.set(-turn,.29-.18*ease(t/.42),.032*turn,'YXZ');
 poseCanopy(visual.userData.canopy.children[0],u);
}
