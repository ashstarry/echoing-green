import * as T from 'three';

// A shallow, double-sided set behind the upstairs split curtains. All parts
// share one static buffer. Distances use the curtain rail as the local origin.
export function teaAlcove(scene,rail){
 const vertices=[],colors=[],index=[];
 const color=(ink,k)=>new T.Color(ink).multiplyScalar(k);
 function quad(points,ink,shades=[1,1,1,1]){
  const n=vertices.length/3;
  points.forEach((p,i)=>{vertices.push(...p);colors.push(...color(ink,shades[i]).toArray());});
  index.push(n,n+1,n+2,n,n+2,n+3);
 }
 function front(x,y,z,w,h,c,v){
  quad([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],c,v);
 }
 function wood(x,y,z,w,h,d,c){
  front(x,y,z,w,h,c,[.62,.76,1,.88]);
  quad([[x,y,z-d],[x,y,z],[x,y+h,z],[x,y+h,z-d]],c,[.27,.36,.57,.43]);
  quad([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z-d],[x,y+h,z-d]],c,[1.4,1.2,.9,.99]);
 }
 function ceramic(x,y,z,profile,c,n=9){
  for(let i=0;i<n;i++){
   const a=Math.PI*2*i/n,b=Math.PI*2*(i+1)/n;
   const p=(row,t)=>[x+row[1]*Math.cos(t),y+row[0],z+row[1]*Math.sin(t)];
   for(let j=1;j<profile.length;j++){
    const u=profile[j-1],v=profile[j],l=.58+.42*Math.cos(a-2.3);
    quad([p(u,a),p(u,b),p(v,b),p(v,a)],c,[l*u[2],l*u[2],l*v[2],l*v[2]]);
   }
  }
 }
 const sill=-1.477;
 for(const [side,centre] of [[0,-1.90],[1,.99]]){
  // The rear paper sits behind the turning circle, even at the guest's
  // deepest step. Light falls off into the corners and the kickboard.
  const left=centre-.31,w=1.29,z=-1.129;
  front(left,sill,z-.025,w,1.43,'#532811');
  for(let i=0;i<6;i++){
   const x=left+i*w/6, k=.37+.63*Math.exp(-Math.pow((i-2.35)/1.87,2));
   front(x,sill+.032,z,w/6,.323,'#ffb669',[k*.52,k*.61,k,k*.93]);
   front(x,sill+.355,z,w/6,.33,'#ffd18a',[k*.82,k,k*.95,k*.89]);
   front(x,sill+.685,z,w/6,.47,'#edac6e',[k*.87,k*.96,k*.52,k*.49]);
   wood(x-.014,sill,z+.025,.027,1.23,.05,'#67371e');
  }
  for(const [dy,h] of [[0,.032],[.177,.017],[.349,.031],[.535,.018],[.68,.033],[.998,.028]])
   wood(left,sill+dy,z+.034,w,h,.046,'#62321e');
  // A narrow maple tread and a strip of matting stop behind the sill.
  const door=side?1.20:-1.88;
  // The sill is shaded by the fabric. Bake the paper lattice's soft
  // light into the inner boards with a warm falloff toward the shelf.
  const floorLight=(u,v)=>{
   const pool=Math.exp(-(((u-.68)/.42)**2+((v-.36)/.48)**2));
   const shadow=.78+.22*Math.sin((u+.24*v)*Math.PI*4)**2*Math.sin(v*Math.PI*3)**2;
   return (.24+pool*shadow*.63)*(1-.46*v);
  };
  for(let i=0;i<15;i++)for(let j=0;j<12;j++){
   const u=i/15,v=j/12,xx=(i+1)/15,vv=(j+1)/12;
   const a=door-.605+1.21*u,b=door-.605+1.21*xx,z=-1.13+v,d=-1.13+vv;
   quad([[a,sill,z],[b,sill,z],[b,sill,d],[a,sill,d]],side?'#c27747':'#9e603a',
     [floorLight(u,v),floorLight(xx,v),floorLight(xx,vv),floorLight(u,vv)]);
  }
  wood(door-.615,sill,-.075,1.23,.008,.041,'#885531');
  // The shallow return wall is at right angles to the rear screen.
  for(let j=0;j<4;j++){
   const x=centre+.662,q=-1.13+j*.207;
   quad([[x,sill,q],[x,sill,q+.21],[x,sill+1.21,q+.21],[x,sill+1.21,q]],'#cf7e3c',[.59,.41,.82,.95]);
   wood(x-.018,sill,q+.02,.032,1.23,.034,'#6f3b22');
  }
  for(const h of [.18,.43,.71])wood(centre+.641,sill+h,-.304,.032,.022,.85,'#663921');
  const x=centre+.49;
  wood(x-.127,sill,-.365,.274,.195,.49,'#50291e');
  wood(x-.145,sill+.195,-.343,.314,.032,.538,'#77371b');
  wood(x-.106,sill+.045,-.358,.21,.115,.012,'#803e24');
  wood(x-.019,sill+.088,-.338,.04,.018,.021,'#cf9354');
  const top=sill+.227;
  const cup=[[0,.035,.35],[.023,.052,.69],[.053,.072,.89],[.064,.064,1.25],[.051,.053,.57],[.039,0,.14]];
  if(!side){
   ceramic(x,top,-.571,[[0,.073,.49],[.029,.081,.84],[.132,.077,1.05],[.158,.053,1],[.172,.058,.43],[.185,.022,1.14],[.194,.013,.59],[.196,0,.9]],'#688880');
   ceramic(x+.032,top,-.42,cup,'#c89b72');
  }else{
   for(let i=0;i<3;i++)ceramic(x-.022,top+i*.039,-.51,cup,'#c4b69a');
   ceramic(x+.02,top,-.656,[[0,.046,.49],[.07,.066,1],[.119,.036,.82],[.176,.032,1],[.18,0,.36]],'#6f9995');
  }
  const lamp=centre+.455;
  ceramic(lamp,top,-.792,[[0,.072,.55],[.022,.077,1.1]],'#6f4027');
  ceramic(lamp,top+.022,-.792,[[0,.051,.37],[.016,.07,.62],[.041,.076,.88],[.087,.079,1.21],[.146,.076,1],[.176,.064,.67],[.185,.05,.43],[.188,0,.54]],'#ffa048');
  ceramic(lamp,top+.206,-.792,[[0,.076,.84],[.022,.081,.74],[.023,0,1.6]],'#81442a');
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(index);
 const room=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
 room.name='Upstairs tea room behind the noren';
 rail.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,false);
 room.matrixAutoUpdate=false;room.matrix.copy(scene.matrixWorld).invert().multiply(rail.matrixWorld);
 scene.add(room);return room;
}
