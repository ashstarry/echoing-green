// Coordinates in the fox frame. +X is back along the brush, +Y is
// across it (Three's -Z). Reserve the sweep, including the return to
// standing, so the simulation never needs to read a presentation frame.
// The widest walker hand socket is .307 from its owner's root in XY.
// Include the hand itself and allow the owner to turn in either direction.
export const RESIDENT_REACH=.36,TAIL_GAP=.12;
export const LENGTHS=[.15,.17,.17,.14],RADII=[.043,.069,.094,.112,.119,.112,.096,.061,.003];
const PERSONAL=RESIDENT_REACH+TAIL_GAP;
// The base is always reserved, even when the tip is carried high
// to pass a neighbour. Sitting also needs the extended brush on the way
// down and up, and the whole arc round the chosen side of the haunch.
const CORE=.16+PERSONAL,EXTENDED=.14+PERSONAL;
const SIDE=.28,CURLED=.57+PERSONAL;
export const seatedMove=name=>['sit','rest','greet','groom'].includes(name);
export const residentPoint=(s,a)=>s.eventGuests?.[a.id]?.active?s.eventGuests[a.id].p:s.localWalkers?.[a.id]?.root||a.p;
export const outdoors=(s,a)=>s.passengers?.[a.id]?.phase!=='riding'&&s.diners?.[a.id]?.phase!=='inside';

// The town's walking roster omits the counter staff, the musician and
// the mounted cyclist. Keep them out of invitations and route planning,
// but check their positions when choosing a side and posing the brush.
export function otherResidents(s){
 const points=[];
 for(const id in s.residents){
  if(s.actors.some(a=>a.id===id))continue;
  const p=id==='resident.cyclist'?s.movers?.['bicycle.street_bicycle']?.p:
   s.localWalkers?.[id]?.root||s.residents[id].restPosition;
  if(p)points.push(p);
 }
 return points;
}

// Signed squared-distance slack. Negative means inside a reservation.
export function tailGap2(dx,dy,c,s,side=0){
 const x=dx*c+dy*s,y=dy*c-dx*s;
 const core=(x-Math.max(.26,Math.min(.44,x)))**2+y*y-CORE**2;
 if(!side)return core;
 const extended=(x-Math.max(.44,Math.min(.96,x)))**2+y*y-EXTENDED**2;
 return Math.min(core,extended,(x-.24)**2+(y-side*SIDE)**2-CURLED**2);
}
export function approachesTail(m,from,to,berth=false){
 const c=Math.cos(m.yaw),s=Math.sin(m.yaw);
 const gap=p=>tailGap2(p[0]-m.p[0],p[1]-m.p[1],c,s,m.tailSide);
 const next=gap(to);
 // Future poses are spaced .16 apart. Give the moving base an extra
 // .108 of clearance between samples (.748² - .64² is about .15).
 return next<(berth?.15:0)&&next<gap(from)-1e-6;
}
export function tailRoom(m,people,side,snapshot){
 const c=Math.cos(m.yaw),s=Math.sin(m.yaw);
 const clear=p=>Math.abs(p[2]-m.p[2])>=1||tailGap2(p[0]-m.p[0],p[1]-m.p[1],c,s,side)>=0;
 return people.every(a=>clear(a.p))&&(!snapshot||otherResidents(snapshot).every(clear));
}
export function curlSide(m,people,snapshot){
 for(const side of [1,-1])if(tailRoom(m,people,side,snapshot))return side;
 return 0;
}
