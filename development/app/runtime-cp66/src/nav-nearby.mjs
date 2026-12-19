// Walk only grid cells inside the query bounds. Empty cells have index -1.
const grids=new WeakMap();
export function nearby(nav,p,r,visit){
 if(!nav.size){
  for(const [n,point] of nav.nodes.entries())if(Math.abs(point[0]-p[0])<=r&&Math.abs(point[1]-p[1])<=r)visit(n,point);
  return;
 }
 let cells=grids.get(nav);
 if(!cells){
  cells=new Int32Array(nav.size[0]*nav.size[1]).fill(-1);
  for(let i=0;i<nav.nodes.length;i++){const n=nav.nodes[i];cells[n[3]+n[4]*nav.size[0]]=i;}
  grids.set(nav,cells);
 }
 const x=(p[0]-nav.origin[0])/nav.step,y=(p[1]-nav.origin[1])/nav.step,d=r/nav.step;
 const endX=Math.min(nav.size[0]-1,Math.floor(x+d)),endY=Math.min(nav.size[1]-1,Math.floor(y+d));
 for(let j=Math.max(0,Math.ceil(y-d));j<=endY;j++)for(let i=Math.max(0,Math.ceil(x-d));i<=endX;i++){
  const n=cells[i+j*nav.size[0]];if(n>=0)visit(n,nav.nodes[n]);
 }
}
