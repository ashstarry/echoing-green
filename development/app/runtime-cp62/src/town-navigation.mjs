import {objectCatalog} from './object-actions.mjs';
export async function loadTownNavigation(read,registry){
 const assets={"rail": "rail-path", "diners": "diner-clips", "spaces": "activity-spaces", "cycleStopPose": "cycle-stop-pose", "dinerGestures": "diner-gestures", "diningProps": "dining-props", "paving": "paving-support", "localSupport": "local-support", "sockets": "actor-sockets", "localRoutes": "local-routes", "eventTrips": "event-trips", "seatedRigs": "seated-rigs", "eventSupport": "event-support", "boarding": "boarding-config"};
 const [nav,activities]=await Promise.all([read('navigation'),read('motion-activities')]);
 await Promise.all(Object.entries(assets).map(async ([key,file])=>{activities[key]=await read(file);}));
 nav.activities=activities;activities.objectCatalog=objectCatalog(registry);
 for(const a of nav.actors){const row=registry.entities.find(e=>e.id===a.id);if(row)row.runtime_yaw=a.yaw;}
 return nav;
}
