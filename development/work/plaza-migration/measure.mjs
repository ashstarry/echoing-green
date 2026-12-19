import {cells,stands,warpPoint,floorPoint,plate,rootShift,plus} from './warp.mjs';
export function measureMaps(old,map){
  const oldCells=cells(old),failures=oldCells.filter(p=>!stands(map,warpPoint(p)));
  const raster=Array.from({length:25},()=>new Array(58).fill(' '));
  for(const [points,symbol] of [[oldCells,'.'],[failures,'X']])for(const [x,y] of points){
    const col=Math.floor((x-old.x0)/(old.nx*old.cell)*58);
    const row=24-Math.floor((y-old.y0)/(old.ny*old.cell)*25);
    raster[row][col]=symbol;
  }
  const roots=Object.entries(plate.roots);
  const error=f=>Math.max(...roots.map(([k,r])=>Math.hypot(...f(k,r.from).slice(0,2).map((v,i)=>v-r.to[i]))));
  return {total:oldCells.length,passed:oldCells.length-failures.length,newStand:cells(map).length,failures,
    ascii:raster.map(r=>r.join('')).join('\n'),roots:roots.length,rootMaxError:error((k,p)=>plus(p,rootShift(k))),
    genericRootMaxError:error((k,p)=>warpPoint(p)),genericRootMisses:roots.filter(([,r])=>Math.hypot(...warpPoint(r.from).map((v,i)=>v-r.to[i]))>1e-4).length};
}
// Maximal circle centered on a sampled cell. Boundary is the union of exposed
// horizontal/vertical cell edges. Tile grout belongs to the plaza surface.
export function plazaDisc(map,stretched){
  const center=[-.2679324150085449,-.5391082763671875];
  const radius=.80+12*.272+.257; // CP08 rebalance_space.py outer ring.
  const keys=new Set(),pts=[];
  for(let j=0;j<map.ny;j++)for(let i=0;i<map.nx;i++){
    if(map.stand[j][i]!=='1')continue;
    const p=[map.x0+(i+.5)*map.cell,map.y0+(j+.5)*map.cell];
    const q=stretched?floorPoint(p,{...plate,kx:1/plate.kx,ky:1/plate.ky}):p;
    if(Math.hypot(q[0]-center[0],q[1]-center[1])>radius)continue;
    keys.add(i+','+j);pts.push({i,j,p});
  }
  const edges=[];
  for(const {i,j} of pts)for(const [di,dj] of [[-1,0],[1,0],[0,-1],[0,1]]){
    if(!keys.has([i+di,j+dj].join(',')))edges.push([i+di/2,j+dj/2,di===0?.5:0,dj===0?.5:0]);
  }
  let bestSquared=0;
  let best={radius:0,center:null,eligible:pts.length};
  for(const {i,j,p} of pts){
    let d2=Infinity;
    for(const [x,y,hx,hy] of edges){
      d2=Math.min(d2,Math.max(0,Math.abs(i-x)-hx)**2+Math.max(0,Math.abs(j-y)-hy)**2);
      if(d2<=bestSquared)break;
    }
    if(d2>bestSquared){bestSquared=d2;best={...best,center:p,radius:Math.sqrt(d2)*map.cell};}
  }
  return best;
}
