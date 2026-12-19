import{readFileSync}from'node:fs';
import{createWorld,step}from'../../src/simulation.mjs';
import{queueIntent}from'../../src/life-plans.mjs';
import{runInput,inputBusy}from'../../src/input-session.mjs';
import{objectCatalog}from'../../src/object-actions.mjs';
export {step,runInput,inputBusy,queueIntent};
const read=n=>JSON.parse(readFileSync(new URL('../../public/assets/'+n+'.json',import.meta.url)));
export function setup(seed=62417,warm=10){const nav=read('navigation');nav.activities=read('motion-activities');for(const[k,f]of Object.entries({rail:'rail-path',diners:'diner-clips',spaces:'activity-spaces',cycleStopPose:'cycle-stop-pose',dinerGestures:'diner-gestures',diningProps:'dining-props',paving:'paving-support',localSupport:'local-support',sockets:'actor-sockets',localRoutes:'local-routes',boarding:'boarding-config',eventTrips:'event-trips',seatedRigs:'seated-rigs',eventSupport:'event-support'}))nav.activities[k]=read(f);nav.activities.objectCatalog=objectCatalog(read('runtime-registry'));const s=createWorld(nav,seed);for(let i=0;i<warm*20;i++)step(s,nav);return{s,nav};}
