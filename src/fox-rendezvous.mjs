import {navigationGraph,pathTo} from './navigation.mjs';
const FOX='animal.garden_fox',D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// The decision selects greet. Resolve a named recipient against eligible
// residents, without adding a second model call or turning a bystander into
// the addressee. A word boundary keeps 'child_parent' out of the cohort.
const children=new Set(['resident.garden_child','resident.child_runner','resident.child_listener','resident.kite_child']);
export function foxAudience(q){
 if(!q?.items?.some(i=>i.target===FOX&&i.action==='greet'))return null;
 const words=q.sourceText||'';
 if(/(?:不要|别|绕开|避开).{0,8}(?:小朋友|孩子|小孩)|\b(?:not|avoid|except) (?:the )?(?:kids?|child(?:ren)?)\b/iu.test(words))return 'adults';
 if(/小朋友|小孩|孩子|孩童|小姑娘|小男孩|小女孩|小家伙们|\b(?:kid[s]?|child(?:ren)?|boys?|girls?|little ones?)\b/iu.test(words)
     ||q.staging?.lead==='children'||q.staging?.imagery?.includes('child'))return 'children';
 return null;
}
export function canGreet(f,id){
 if(!f.audience)return true;
 return f.audience==='children'?children.has(id):!children.has(id);
}
export function foxMeetingActive(s,a){return !!a.foxGreetingFor&&s.foxBehavior?.command==='greet'&&s.foxBehavior.invitedNeighbor===a.id&&s.time<a.foxGreetingUntil;}
// One neighbor may step out of an old crowd to a free, existing piece of paving.
// The same crowd walker handles the trip; no actor position is reassigned.
export function inviteFoxNeighbor(s,nav,preferredId=null){
 const f=s.foxBehavior,c=s.objectControls?.[FOX],m=s.movers?.[FOX];if(!nav||!f||f.invitedNeighbor||c?.preserveOthers||f.command!=='greet')return false;
 const candidates=s.actors.filter(a=>canGreet(f,a.id)&&a.mobile&&!a.eventOnly&&!a.interactionLock&&!a.manual&&!a.id.includes('kite')&&!s.eventGuests?.[a.id]?.active&&!s.residentActions?.[a.id]?.requested&&!s.sceneEvent?.protectedIds?.includes(a.id)&&D(a.p,m.p)<(f.audience?11:5.5));
 const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)],anchors=[[2.56,.932341507],[1.44,-.88],[-1.28,-.40],[-3.20,-1.735658493],
  // A named child and the fox can meet on either side of the flower beds
  // without sending one around the north and one around the south of the tree.
  ...(f.audience==='children'?[[3.20,-1.8],[2.24,-2.12],[1.36,1.52],[.72,2.26],[-.96,1.76]]:[])
 ].sort((a,b)=>D(a,m.p)-D(b,m.p));
 for(const anchor of anchors){
  const nodes=nav.nodes.map((p,i)=>({p,i})).filter(({p,i})=>graph.components[i]===main&&!nav.noStopping.has(i)&&D(p,anchor)<.65&&D(p,m.p)>2.0&&s.actors.every(a=>D(a.p,p)>.5)&&D(p,s.movers['bicycle.street_bicycle'].p)>1.05).sort((a,b)=>D(a.p,anchor)-D(b.p,anchor)).slice(0,8);
  for(const a of candidates.sort((a,b)=>Number(b.id===preferredId)-Number(a.id===preferredId)||D(a.p,anchor)-D(b.p,anchor)))for(const n of nodes){
   if(!pathTo(nav,a.node,n.i).length)continue;
   a.courtesyDestination=n.i;a.courtesyExpires=s.time+35;a.courtesyArrivedAt=null;a.foxGreetingFor=c.action+':'+c.started;a.foxGreetingUntil=s.time+35;a.path=[];a.target=null;a.reservation=null;a.wait=0;a.taskRevision=-1;a.crowd=null;a.localActionUntil=0;
   const r=s.residentActions[a.id];if(r?.action)r.cancelRemaining=.3;s.residents[a.id].reason='停一步，看看来打招呼的小狐狸';f.invitedNeighbor=f.neighbor=a.id;f.meetingPoint=nav.nodes[n.i].slice();f.pavingNeeded=true;return true;
  }
 }
 return false;
}

export function settleFoxMeeting(s,near){
 const f=s.foxBehavior,c=s.objectControls?.[FOX],a=near?.actor;if(a&&f.invitedNeighbor&&f.invitedNeighbor!==a.id){const old=s.actors.find(x=>x.id===f.invitedNeighbor);if(old){delete old.foxGreetingFor;delete old.foxGreetingUntil;old.courtesyExpires=s.time;}f.invitedNeighbor=null;}
 if(!a||c?.preserveOthers||!a.mobile||a.eventOnly||a.interactionLock||a.manual||s.residentActions?.[a.id]?.requested)return;
 a.courtesyDestination=a.node;a.courtesyExpires=s.time+7;a.courtesyArrivedAt=null;
 a.foxGreetingFor=c.action+':'+c.started;a.foxGreetingUntil=s.time+7;
 a.path=[];a.target=null;a.reservation=null;a.wait=0;a.crowd=null;a.localActionUntil=0;
 f.invitedNeighbor=a.id;
}
