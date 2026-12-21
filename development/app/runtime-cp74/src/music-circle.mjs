import {navigationGraph} from './navigation.mjs';


export const MUSIC_CHILDREN=['resident.child_runner','resident.garden_child'];
export const MUSIC_FOCUS=[-2.4684,-1.58648,1.1];
const FOX='animal.garden_fox',LISTEN_AT=[-3.04,.380341507];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

const extended=new WeakMap();
export function prepareMusicSpace(s,nav,e){
 if(e.musicSpacePrepared)return;e.musicSpacePrepared=true;e.musicErrands=[];
 const spots=[[2.08,4.428341507],[3.36,2.799153327],[4.16,1.039153327],[2.72,0.748341507],[3.52,-0.723658493],[2.56,-2.563658493]],used=[];
 const eligible=s.actors.filter(a=>a.mobile&&!a.eventOnly&&!a.id.includes('child')&&!e.protectedIds?.includes(a.id)&&!a.interactionLock&&a.p[0]<2.7&&a.p[1]>-.8);
 for(const a of eligible){const options=spots.map(p=>nearest(nav,p)).filter(n=>!used.includes(n));const n=options.sort((x,y)=>distance(a.p,nav.nodes[x])-distance(a.p,nav.nodes[y]))[0];if(n===undefined)break;used.push(n);a.musicErrandNode=n;a.path=[];a.wait=.1;a.taskRevision=-1;delete a.courtesyDestination;delete a.courtesyExpires;a.crowd=null;e.musicErrands.push(a.id);}
}
export function musicRoaming(nav,original){
 if(extended.has(nav))return extended.get(nav);
 const connected=navigationGraph(nav),main=connected.components[nav.actors[0].entry.at(-1)];
 const selected=nav.nodes.map((p,i)=>({p,i})).filter(({p,i})=>connected.components[i]===main&&p[2]<.85),index=new Map(selected.map((v,i)=>[v.i,i]));
 const bike=nav.activities.clips?.['bicycle.street_bicycle'];
 const roamSouth=bike?Math.max(...bike.samples.map(p=>p[1]))+1.35:-Infinity;
 const data={...original,roamSouth,origin:nav.origin,nodes:selected.map(({p})=>[p[0],p[1],p[2]-.03]),adjacency:selected.map(({i})=>connected.edges[i].filter(j=>index.has(j)).map(j=>index.get(j)))};
 extended.set(nav,data);return data;
}
function nearest(nav,p){const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)];return nav.nodes.map((q,i)=>({i,d:distance(q,p)})).filter(x=>graph.components[x.i]===main).sort((a,b)=>a.d-b.d)[0].i;}
export function advanceMusicFox(s,nav,dt,gesture){
 const e=s.sceneEvent,m=s.movers[FOX];if(!m)return false;const control=s.objectControls?.[FOX];if(e?.kind==='music'&&control&&control.started>=e.started){if(s.musicCircle?.eventId===e.id)s.musicCircle.phase='done';return false;}
 if(e?.kind==='music'&&['gather','active'].includes(e.phase)&&s.musicCircle?.eventId!==e.id){
  s.musicCircle={eventId:e.id,phase:'approach',started:s.time,children:{},home:m.p.slice(),distance:0};
  const r=s.residentActions['resident.musician'];if(r?.action)r.cancelRemaining=.35;gesture('resident.musician','play_music');
 }
 const w=s.musicCircle;if(!w||w.eventId!==e?.id||e.kind!=='music'||!['gather','active'].includes(e.phase)){if(w&&w.phase!=='done'){w.phase='done';}return false;}
 for(const id of [...MUSIC_CHILDREN,'resident.child_listener']){const a=s.actors.find(a=>a.id===id);if(!a)continue;const at=id==='resident.child_listener'||e.slots[id]!==undefined&&(!!e.musicStanding?.[id]||distance(a.p,nav.nodes[e.slots[id]])<.20);if(at&&s.time-(w.children[id]??-100)>6){gesture(id,w.children[id]===undefined?'applaud':id==='resident.child_listener'?'tap_music':'applaud');w.children[id]=s.time;}}
 // The regular forward planner owns the feet, including during the song.
 // Listen at the open edge of the audience and keep playing there.
 if(w.phase==='approach'&&distance(m.p,LISTEN_AT)<1.18){w.phase='listen';w.arrived=s.time;}
 return false;
}
