// VF6 trial: larger, rounder heads for the residents, closer to the approved concept, so faces and hats read from the
// whole-town view. One switch turns it off. Each resident's head control (which carries its hat crown and folded hair)
// is scaled about its own neck pivot; children a little more. The torso widens a touch so the larger head does not
// look pinned on a stick. Upstairs diners use authored matrix poses and keep their heads.
export const BIG_HEADS=false;
export const HEAD_SCALE={adult:1.25,child:1.32,torso:1.06};
// Residents whose fixed place is under a low eave or in a doorway (the porch window, the station door and platform).
export const LOW_HEADROOM={'resident.porch_resident':1.1,'resident.station_traveler':1.1,'resident.waiting_passenger_2':1.1,'resident.water_visitor':1.12};
// Local neck translations for the enlarged silhouettes. Soles, seats and
// hand targets retain their rehearsed coordinates.
const neckFit={
 station_traveler:[0,-.06,.06],waiting_passenger:[.06,0,-.06],
 waiting_passenger_2:[-.06,-.06,-.06],vendor_bread:[.052,0,-.05],
 postman:[-.06,.025,-.06],listener:[-.11,-.08,-.03],
 elder:[-.085,-.045,.12],quiet_reader:[.05,.025,-.06]
};
export const isChildResident=id=>/child|runner|kid/.test(id);
export function headScaleFor(id,on=BIG_HEADS){return on&&!id.startsWith('resident.upper_diner')?LOW_HEADROOM[id]??(isChildResident(id)?HEAD_SCALE.child:HEAD_SCALE.adult):1;}
export function applyHeadScale({entities,parts,on=BIG_HEADS}){
 const report=[];if(!on)return report;
 for(const [id] of entities){
  if(!id.startsWith('resident.'))continue;const k=headScaleFor(id,on);if(k===1)continue;
  const head=parts.get(id+'/anim_head'),torso=parts.get(id+'/anim_torso');
  if(!head||head.matrixAutoUpdate===false)continue;
  const fit=neckFit[id.slice(9)];
  if(fit)head.position?.add({x:fit[0],y:fit[1],z:fit[2]});
  if(id==='resident.elder')head.rotateX(.20);
  head.scale.multiplyScalar(k);
  // The torso widens (not taller); the head is its child, so undo that widening on the head to keep it round.
  if(torso&&torso.matrixAutoUpdate!==false){torso.scale.x*=HEAD_SCALE.torso;torso.scale.z*=HEAD_SCALE.torso;if(head.parent===torso){head.scale.x/=HEAD_SCALE.torso;head.scale.z/=HEAD_SCALE.torso;}}
  head.updateMatrixWorld(true);report.push({id,scale:k});
 }
 return report;
}

// Horizontal footprint of the dressed head about its standing axis, in town units.
// Keep this view-derived measurement on navigation, outside the save format.
export function measureHeadRadii({entities,parts},nav,on){
 if(!on){delete nav.headRadii;return;}
 nav.headRadii={};
 for(const [id] of entities){
  const head=parts.get(id+'/anim_head');
  if(!id.startsWith('resident.')||!head)continue;
  head.updateWorldMatrix(true,true);
  const point=head.position.clone(),origin=entities.get(id).getWorldPosition(point.clone());
  let radius=0;
  head.traverse(o=>{
   if(!o.isMesh)return;
   const {attributes:{position},index}=o.geometry;
   for(let i=0;i<(index?.count??position.count);i++){
    point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld);
    radius=Math.max(radius,Math.hypot(point.x-origin.x,point.z-origin.z));
   }
  });
  if(radius)nav.headRadii[id]=radius;
 }
}

export function headGap(nav,a,b,minimum){
 const radii=nav.headRadii;
 return radii?Math.max(minimum,(radii[a]??0)+(radii[b]??0)+.035):minimum;
}
