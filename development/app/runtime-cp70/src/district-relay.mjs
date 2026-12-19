import {showOf} from './second-line.mjs';

// Animation and accompaniment follow the accepted choice, never keywords
// on the page. Each hand-off has a physical origin and destination.
const routes={
 far_sea:'garden tree tea west',spring:'garden hill tree west',play:'garden tree hill',
 morning:'west tea tree garden hill',paper_note:'tree station west',homecoming:'station tree west',
 tea:'tea tree west',tea_service:'tea tree west',market:'tea tree station garden',
 music:'tree tea hill',reunion:'station west tree tea',train:'hill station west',
 sky_lanterns:'tree garden hill',rest:'garden tree',umbrella_bloom:'hill garden tea west',
 prepare:'tea tree garden station',company_walk:'west tree garden'
};
const orders=Object.fromEntries(Object.entries(routes).map(([show,order])=>[show,order.split(' ')]));
const clamp=x=>Math.min(1,Math.max(0,x));
export const ease=x=>(x=clamp(x),x*x*(3-2*x));
export function breath(t,peak,spread=1){
 const x=(t-peak)/spread;
 return x<=-1||x>=1?0:.5+.5*Math.cos(x*Math.PI);
}
export function relay(s){
 const q=s?.inputSession;
 if(!q||!['running','closing'].includes(q.phase)||!Number.isFinite(q.activeAt)||q.scoped||
   q.source==='resume'||q.staging?.guard?.othersUnchanged||q.staging?.precise?.length)return null;
 const scene=showOf(q),link=q.staging?.link,route=orders[scene];
 if(!route)return null;
 const age=s.time-(q.showStartsAt??q.activeAt);
 if(age<0||age>11)return null;
 const closing=q.phase==='closing'?1-ease((s.time-q.closingAt)/.76):1;
 const windBlocked=q.staging?.guard?.weatherUnchanged||q.staging?.wind==='as_is'||s.weather==='snow';
 const spring=scene==='spring'||scene==='play',sea=scene==='far_sea',rain=scene==='umbrella_bloom';
 const returning=link?.from==='umbrella_bloom'&&scene==='morning';
 // The crest meets the bridge, hill, kite, shop blinds, then the west garden.
 const gust=windBlocked?0:sea?1:spring?.87:rain?.48:returning?.72:scene==='train'?.33:0;
 const start=sea?.68:0;
 return {scene,link,age,route,closing,light:!q.staging?.guard?.lightsUnchanged,sea,rain,spring,returning,
  gust:gust*closing,windAge:age-start};
}
export function leanAt(r,x=0){
 if(!r?.gust)return 0;
 const t=r.windAge-(10-x)*.188;
 return r.gust*(breath(t,.7,.78)-.23*breath(t,1.6,.51)+.14*breath(t,2.08,.48));
}
export function district(r,zone){
 if(!r?.light)return 0;
 const i=r.route.indexOf(zone);
 if(i<0)return 0;
 const index=i*(r.sea?.79:.61);
 const t=r.age-index-(r.sea?.65:0);
 // Home and table keep a glow for the end of the gesture; no new point lights.
 const arrive=(zone==='west'&&r.scene==='homecoming'||zone==='tea'&&r.link?.from==='homecoming');
 const strength=r.scene==='rest'?.19:r.link?.from ? .5 : .39;
 return r.closing*(strength*breath(t,.66,.69)+(arrive?.24*ease(t/.8)*(1-ease((t-4.3)/1.5)):0));
}
export function windTurn(r){
 if(!r?.gust)return 0;
 // An integral number of extra turns, so the wheel rejoins its own bearing.
 return 2*Math.PI*ease((r.windAge-.16)/2.73);
}
