import {eventKind} from './scene-events.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';
import {scopedWish} from './wish-scenery.mjs';

export const townKinds = new Set(['festival','market','supper','reunion','lantern','rain','snow','quiet']);
const nouns = 'bread letter snow sea moon cat train flower lantern music rain tea kite star bird fish fox bell book umbrella home wind light dance song river tree cake child dream'.split(' ');
const irregular = {child:'children',fox:'foxes',fish:'fishes'};
export function sceneSheet(plan, world, wishText='') {
 const items=plan.items||[], named=items.filter(i=>i.kind!=='macro');
 const kind=eventKind(Object.fromEntries(items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])))||items[0]?.action||'greeting';
 const leads=named.filter(i=>i.kind==='resident').map(i=>i.target);
 const keep=scopedWish(wishText).keep;
 const guard={othersUnchanged:!!plan.preserveOthers||plan.resolution?.scopeGuard==='explicit-others-unchanged',
  weatherUnchanged:keep.includes('weather'),lightsUnchanged:keep.includes('light')};
 const scale=named.length===1&&items.length===1?'solo':['company_walk','umbrella_walk','tea_service','paper_share','parcel_handoff','homecoming'].includes(kind)?'pair':townKinds.has(kind)?'town':'few';
 const energy=kind==='festival'?'festive':['market','supper','reunion'].includes(kind)?'lively':kind==='quiet'?'hush':'gentle';
 const entityId=named[0]?.target||({market:'resident.vendor_bread',supper:'resident.vendor_bread',music:'resident.musician',tea_service:'resident.vendor_bread',spring:'resident.gardener',homecoming:'resident.returning_resident',parcel_handoff:'resident.station_traveler',quiet:'tree.pond_willow'})[kind]||'tree.lantern_tree';
 const pos=kind==='festival'?FIREWORK_FOCUS:world.actors?.find(a=>a.id===entityId)?.p||world.activities?.objectCatalog?.[entityId]?.position||world.activities?.spaces?.residents?.[entityId]?.position||world.actors[0].p;
 const words=new Set(wishText.toLowerCase().match(/\b[a-z]+\b/g)||[]);
 return {kind,scale,energy,focus:{x:pos[0],y:pos[1],...(kind==='festival'?{}:{entityId})},leads,guard,
  imagery:nouns.filter(n=>words.has(n)||words.has(irregular[n]||n+'s'))};
}
