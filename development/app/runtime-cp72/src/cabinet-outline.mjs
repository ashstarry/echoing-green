import {cabinetOutline} from './town-footprint.mjs';
export {cabinetOutline};
export const slotCeiling=-.78;
export function cabinetEast(z){
 let east=-Infinity;
 for(let i=0;i<cabinetOutline.length;i++){
  const a=cabinetOutline[i],b=cabinetOutline[(i+1)%cabinetOutline.length];
  if((a[1]<z)!==(b[1]<z))east=Math.max(east,a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));
 }
 return east;
}
