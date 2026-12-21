import {navigationGraph} from './navigation.mjs';

export function routeZones(nav,stage){
 const {center,right,normal,width}=stage;
 const zones=new Int16Array(nav.nodes.length);
 for(const [i,p] of nav.nodes.entries()){
  const x=p[0]-center[0],y=p[1]-center[1];
  const gap=Math.hypot(x*normal[0]+y*normal[1],Math.max(0,Math.abs(x*right[0]+y*right[1])-width/2));
  if(gap<.53)zones[i]=-1;
 }
 const edges=navigationGraph(nav).edges;
 let zone=0;
 for(let i=0;i<zones.length;i++)if(!zones[i]){
  zone++;zones[i]=zone;
  const queue=[i];
  for(let j=0;j<queue.length;j++)for(const n of edges[queue[j]])if(!zones[n]){zones[n]=zone;queue.push(n);}
 }
 return zones;
}
export function encodeZones(zones){
 const ranges=[];
 for(let start=0;start<zones.length;){
  let end=start+1;while(end<zones.length&&zones[end]===zones[start])end++;
  ranges.push(end,zones[start]);start=end;
 }
 return ranges;
}
export function decodeZones(ranges,count){
 const zones=new Int16Array(count);let start=0;
 for(let i=0;i<ranges.length;i+=2){zones.fill(ranges[i+1],start,ranges[i]);start=ranges[i];}
 return zones;
}
