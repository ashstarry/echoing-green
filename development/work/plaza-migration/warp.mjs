import fs from 'node:fs';
export const project = new URL('../../../', import.meta.url);
export const assets = new URL('development/app/runtime-cp61/public/assets/', project);
export const model = new URL('outputs/koyoi-2.0-model/', project);
export const read = url => JSON.parse(fs.readFileSync(url, 'utf8'));
export const plate = read(new URL('locked/plate-map.json', model));
export const plus = (p, [dx,dy]) => [p[0]+dx,p[1]+dy,...p.slice(2)];
export const floorPoint = ([x,y,...rest], m=plate) => [
  m.centre[0]+(x-m.centre[0])*m.kx, m.centre[1]+(y-m.centre[1])*m.ky,...rest
];
function rigidZone([x,y],m){
  if(Math.hypot(x-m.centre[0],y-m.centre[1])<m.pin_radius)return [0,0];
  return m.boxes.find(b=>x>=b.x0 && x<=b.x1 && y>=b.y0 && y<=b.y1)?.shift;
}
// Simulation and JSON use Blender XY ground, Z height. Three Vector3 = (x,z,-y).
export const toThree = ([x,y,z])=>[x,z,-y];
export const fromThree = ([x,y,z])=>[x,-z,y];
export function warpPoint(p,m=plate){
  const shift=rigidZone(p,m);
  return shift?plus(p,shift):floorPoint(p,m);
}
// Local differential on the selected branch, including at its boundary.
// A finite segment crossing two branches requires mapping both endpoints.
export function warpDirection(d,at,m=plate){
  return rigidZone(at,m)?[...d]:[d[0]*m.kx,d[1]*m.ky,...d.slice(2)];
}
export function rootShift(name,m=plate){
  const row=m.roots[name];
  if(row)return row.to.map((v,i)=>v-row.from[i]);
  return m.groups.find(g=>g.members.includes(name))?.shift;
}
export function rigidPoint(name,p,m=plate){
  const shift=rootShift(name,m);
  if(!shift)throw Error('No recorded root or group: '+name);
  return plus(p,shift);
}
export function stands(map,p){
  const i=Math.floor((p[0]-map.x0)/map.cell),j=Math.floor((p[1]-map.y0)/map.cell);
  return map.stand[j]?.[i]==='1';
}
export function cells(map){
  const out=[];
  for(let j=0;j<map.ny;j++)for(let i=0;i<map.nx;i++)
    if(map.stand[j][i]==='1')out.push([map.x0+(i+.5)*map.cell,map.y0+(j+.5)*map.cell]);
  return out;
}
export function segmentOK(map,a,b){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.04));
  for(let i=0;i<=n;i++)if(!stands(map,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;
  return true;
}
