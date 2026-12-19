import fs from 'node:fs';
import {createWorld,applyDecision,step} from '../../app/runtime-cp64/src/simulation.mjs';
import {loadTownNavigation} from '../../app/runtime-cp64/src/town-navigation.mjs';
import {passengerPose} from '../../app/runtime-cp64/src/passengers.mjs';
import {railPose} from '../../app/runtime-cp64/src/motion.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp64/public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(read,read('runtime-registry')),s=createWorld(nav,62417);
const events=[{occasion:'market'},{weather:'rain'},{weather:'clear',occasion:'reunion'},{festival:'fireworks'},{occasion:'quiet'}];
let stationary=new Map(),longest={},maxSeatError=0,riding=0,phases=new Set(),switches=0;
const actor=nav.activities.boarding.actor;
function check(o,path='state'){if(typeof o==='number'&&!Number.isFinite(o))throw Error(path+' '+o);if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))check(v,path+'.'+k);}
for(let i=0;i<36000;i++){
 if(i>=4800&&i%2400===0){applyDecision(s,events[switches%events.length]);switches++;}
 step(s,nav);if(i%20===0)check(s);
 const p=s.passengers[actor];phases.add(p.phase);
 if(p.phase==='riding'){
  if(p.vehicle!==nav.activities.boarding.vehicle)throw Error('detached rider');
  const pose=passengerPose(s,nav.activities).root,car=railPose(nav.activities.rail,s.train.distance);
  const x=.48*1.1,y=-.195*1.05,dy=pose[1]-car.p[1],dx=pose[0]-car.p[0];
  maxSeatError=Math.max(maxSeatError,Math.hypot(Math.cos(car.yaw)*dx+Math.sin(car.yaw)*dy-x,-Math.sin(car.yaw)*dx+Math.cos(car.yaw)*dy-y));riding++;
 }
 for(const a of s.actors){
 const n=a.path?.at(-1)??a.responseDestination??a.reservation;
 if(!a.mobile||n==null||n===a.node){stationary.delete(a.id);continue;}
 const old=stationary.get(a.id),row=old?.node===a.node?old:{node:a.node,start:s.time};stationary.set(a.id,row);
 const duration=s.time-row.start;if(duration>(longest[a.id]?.duration??0))longest[a.id]={duration,node:a.node,goal:n,task:a.task};
 }
}
console.log(JSON.stringify({switches,time:s.time,arrivals:s.train.arrivals,laps:s.train.laps,completed:s.passengers[actor].completedTrips,phases:[...phases],riding,maxSeatError,longest},null,2));
