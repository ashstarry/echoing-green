export function createPavingSupport(data){
 if(!data)return null;const cell=data.cell||.4,bins=new Map(),triangles=data.triangles;
 for(let i=0;i<triangles.length;i++){const t=triangles[i],xs=t.map(p=>p[0]),ys=t.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let y=Math.floor(Math.min(...ys)/cell);y<=Math.floor(Math.max(...ys)/cell);y++){const key=x+','+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(i);}}
 function heightAt(x,y){
  let z=-Infinity;
  for(const i of bins.get(Math.floor(x/cell)+','+Math.floor(y/cell))||[]){
   const [a,b,c]=triangles[i],bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
   const det=bx*cy-by*cx;
   if(Math.abs(det)<1e-12)continue;
   const u=((x-a[0])*cy-(y-a[1])*cx)/det,v=(bx*(y-a[1])-by*(x-a[0]))/det;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)z=Math.max(z,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
  }
  return Number.isFinite(z)?z:null;
 }
 return {heightAt,highest(bounds){const ids=new Set();for(let x=Math.floor(bounds[0]/cell);x<=Math.floor(bounds[1]/cell);x++)for(let y=Math.floor(bounds[2]/cell);y<=Math.floor(bounds[3]/cell);y++)for(const i of bins.get(x+','+y)||[])ids.add(i);let height=-Infinity;
  for(const i of ids){let polygon=triangles[i];for(const[axis,edge,sign]of [[0,bounds[0],1],[0,bounds[1],-1],[1,bounds[2],1],[1,bounds[3],-1]]){const next=[];for(let k=0;k<polygon.length;k++){const a=polygon[k],b=polygon[(k+1)%polygon.length],da=(a[axis]-edge)*sign,db=(b[axis]-edge)*sign;if(da>=-1e-8)next.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);next.push(a.map((v,j)=>v+(b[j]-v)*t));}}polygon=next;if(!polygon.length)break;}for(const p of polygon)height=Math.max(height,p[2]);}
  return Number.isFinite(height)?height:null;
 }};
}
