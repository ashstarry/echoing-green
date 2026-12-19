import test from'node:test';import assert from'node:assert/strict';import{advanceGroupCrowd}from'../src/group-crowd.mjs';
// A person who cannot get through should stand and wait, not twist left-right-left.
// Six residents cross through each other in a corridor five nodes wide; they
// block one another for most of the 20 simulated seconds. Count how often each
// one's heading changes turning direction (a swing of at least 0.10 rad each way).
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function reversals(yaws,threshold=.10){let n=0,dir=0,hi=0,lo=0,y=0;for(let i=1;i<yaws.length;i++){y+=angle(yaws[i-1],yaws[i]);if(dir>=0){hi=Math.max(hi,y);if(hi-y>threshold){if(dir>0)n++;dir=-1;lo=y;continue;}}if(dir<=0){lo=Math.min(lo,y);if(y-lo>threshold){if(dir<0)n++;dir=1;hi=y;}}}return n;}
function corridor(W,H){const nodes=[],grid={};for(let i=0;i<W;i++)for(let j=0;j<H;j++){grid[i+','+j]=nodes.length;nodes.push([i*.16,(j-(H-1)/2)*.16,.654,i,j]);}return{nodes,grid,origin:[0,-(H-1)/2*.16],step:.16,radius:.27,actors:[],activities:{clips:{},eventTrips:{},spaces:{residents:{}}}};}
function crossing(){const nav=corridor(21,5),nodeOf=p=>nav.grid[Math.round(p[0]/.16)+','+Math.round((p[1]-nav.origin[1])/.16)];
 const plan=[['a',[0,0],[3.2,0]],['b',[3.2,0],[0,0]],['c',[0,.32],[3.2,-.32]],['d',[3.2,-.32],[0,.32]],['e',[.16,-.32],[3.04,.32]],['f',[3.04,.32],[.16,-.32]]];
 const actors=plan.map(([id,p,goal])=>({id,p:[p[0],p[1],.638],yaw:Math.atan2(goal[1]-p[1],goal[0]-p[0])+Math.PI/2,scale:1,mobile:true,node:nodeOf(p),path:[],segment:0,phase:0,walked:0,gaitWeight:0,actualSpeed:0,speed:0,task:'fireworks'}));
 const s={time:0,tick:0,actors,movers:{},eventGuests:{},sceneEvent:{id:'event',kind:'festival',phase:'active',slots:Object.fromEntries(plan.map(([id,,goal])=>[id,nodeOf(goal)])),placePool:[]},residents:Object.fromEntries(plan.map(([id])=>[id,{}])),stats:{moves:0,completed:0}};
 return{s,nav,actors};}
test('Blocked residents in a crossing do not wriggle their heading back and forth',()=>{
 const{s,nav,actors}=crossing(),yaws=Object.fromEntries(actors.map(a=>[a.id,[]]));
 for(let i=0;i<400;i++){s.tick++;s.time=s.tick*.05;advanceGroupCrowd(s,nav,.05);for(const a of actors)yaws[a.id].push(a.yaw);}
 const counts=Object.fromEntries(actors.map(a=>[a.id,reversals(yaws[a.id])]));
 // Someone must actually be stuck for this to test anything.
 assert(actors.some(a=>a.mode==='yield'),'nobody was blocked: '+actors.map(a=>a.mode).join());
 for(const[id,n]of Object.entries(counts))assert(n<=3,`${id} reversed its heading ${n} times in 20 s (${JSON.stringify(counts)})`);
});
test('A resident who has stopped to wait keeps a steady heading',()=>{
 const{s,nav,actors}=crossing();for(let i=0;i<400;i++){s.tick++;s.time=s.tick*.05;advanceGroupCrowd(s,nav,.05);}
 const waiting=actors.filter(a=>a.mode==='yield'),before=waiting.map(a=>a.yaw);
 for(let i=0;i<60;i++){s.tick++;s.time=s.tick*.05;advanceGroupCrowd(s,nav,.05);}
 waiting.forEach((a,k)=>{if(a.mode==='yield')assert(Math.abs(angle(before[k],a.yaw))<.6,`${a.id} turned ${angle(before[k],a.yaw).toFixed(2)} rad while waiting`);});
});
