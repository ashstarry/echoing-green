// Interpret the approved plan once. Scenery follows the same input lifetime
// as the actors, including pause, cancel, save and the closing fade.
const themes = {
  hopeful:'spring', spring:'spring', hearth:'kitchen', market:'kitchen',
  tender:'welcome', together:'welcome', reunion:'welcome', tea:'welcome',
  celebration:'festivalCloth', celebrate:'festivalCloth', music:'festivalCloth',
  quiet:'twilight', dream:'twilight', longing:'letters', gratitude:'letters',
  share:'letters', paper:'letters', night:'twilight', greeting:'salute'
};
const stages = new Set(Object.values(themes));
const smooth = t => { const u = Math.max(0,Math.min(1,t)); return u*u*(3-2*u); };

export function stageForWish(plan, text='', selected=null) {
  const r=plan.resolution || {};
  if (plan.status!=='change' || !plan.items.length || selected || r.scopeGuard || r.expression==='small') return null;
  const acknowledgement = ['jev-gentle-reply','local-connection-response'].includes(r.source) && r.choice==='greeting';
  if (!acknowledgement && plan.items.some(i=>i.kind!=='macro')) return null;
  const macros=Object.fromEntries(plan.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action]));
  if (macros.weather || macros.festival || macros.cloud || macros.journey || macros.day_phase && !themes[r.choice]) return null;
  const dayRequested = Boolean(macros.day_phase);
  const mood = themes[r.choice];
  const literal = {market:'kitchen',supper:'kitchen',quiet:'twilight',reunion:'welcome'}[macros.occasion]
    || {prepare:'festivalCloth',spring:'spring'}[macros.neighborhood];
  const everyday={tea:'kitchen',snack:'kitchen',company:'welcome'};
  const stageAction=macros.street==='gather'?'festivalCloth':macros.breeze==='lively'?'spring':
    macros.light==='warm'||macros.light==='bright'?'welcome':null;
  const style = mood || literal || everyday[macros.craft] || stageAction;
  if (!style) return null;
  // A restriction on the sky or lights also rules out a theatrical change
  // to their appearance, even when the weather and clock would stay put.
  const mentionsRestriction=/(?:不|别|照旧|原样|如常|保持)|\b(?:no|not|never|unchanged|alone|same|without|don't)\b/i.test(text);
  const skyRestricted=mentionsRestriction&&/(?:天气|天色|天空|光线|灯光|灯火|照明|weather|sky|light|lighting)/i.test(text);
  const only=/(?:只(?:想让|让|动|要|给|需)|仅限|别的.{0,6}照常|其他.{0,6}照常|\bonly\b|\bjust (?:one|the|this)\b|leave .* alone)/i.test(text);
  if (only) return null;
  return {style, flight:['letters','salute'].includes(style)&&!macros.birds&&!skyRestricted&&!(mentionsRestriction&&/(?:鸟|birds?)/i.test(text)), tint:!skyRestricted&&!dayRequested, lamps:!skyRestricted && !plan.items.some(i=>i.target==='light'&&i.action==='soft'&&style!=='twilight')};
}

export function stageStrength(s,delay=0) {
  const q=s.inputSession;
  if (!stages.has(q?.scenery?.style) || !['running','closing'].includes(q.phase)) return 0;
  const clock = q.phase==='closing'?q.closingAt:s.time;
  const opening = smooth((clock-q.activeAt-delay)/.85);
  return opening*(q.phase==='closing'?1-smooth((s.time-q.closingAt)/1.8):1);
}

export function streetLampWave(s,index) {
  const sc=s.inputSession?.scenery;
  if (!sc?.lamps || !['letters','welcome','twilight','kitchen','festivalCloth'].includes(sc.style)) return 0;
  return stageStrength(s,.45+index*.52);
}

export function prepareSpokenWish(plan,world,text,selected,keep=scopedWish(text).keep) {
  if(keep.length && plan.items.length){
    const items=plan.items.filter(i=>!keep.includes(i.target) &&
      !(keep.includes('light') && ['day_phase','festival'].includes(i.target)));
    if(items.length!==plan.items.length)
      plan={...plan,items,status:items.length?plan.status:'no_change',summary:[...new Set(items.map(i=>i.label).filter(Boolean))].join('，')||'小镇会保持现在的安排，继续自己的生活。'};
  }
  const scenery=stageForWish(plan,text,selected);
  if(keep.includes('weather')&&world.weather&&world.weather!=='clear'&&
     plan.items.some(i=>i.kind==='macro'&&['occasion','craft','paper','neighborhood','street','festival','day_phase','cloud'].includes(i.target)) &&
     scenery?.style!=='festivalCloth'){
    // Another foreground scene would end the ongoing precipitation.
    const items=plan.items.filter(i=>i.kind!=='macro'||['light','breeze','music'].includes(i.target));
    const summary=items.length?items.map(i=>i.label).filter(Boolean).join('，'):'先让这一场天气继续，街坊照常活动。';
    return {plan:{...plan,items,status:items.length?'change':'no_change',summary},scenery:null};
  }
  if(scenery&&keep.length){scenery.tint=false;if(keep.includes('light'))scenery.lamps=false;}
  if(scenery?.style==='festivalCloth' && !plan.items.some(i=>i.target==='music'&&i.action==='rest')
     && !/(?:不要|别|不用).{0,4}(?:鼓掌|跳舞|音乐|拍手)|(?:no|without|don't).{0,8}(?:music|danc|clap)/i.test(text)){
    const accompaniment=[
      ['resident.child_listener','applaud'],
      ['resident.elder','tap_music'],
      ['resident.waiting_passenger','tap_music']
    ].filter(([id])=>{
      const actor=world.residentActions?.[id];
      return actor&&!actor.requested&&!actor.queuedByUser&&!world.eventGuests?.[id]?.active;
    });
    const items=accompaniment.map(([target,action])=>({kind:'resident',target,action,field:target,
      label:action==='applaud'?'高高拍手应和':'踩着拍子应和',target_label:'街坊'}));
    if(keep.includes('weather')&&world.weather!=='clear'){
      return {scenery:items.length?scenery:null,plan:{...plan,items,status:items.length?'change':'no_change',summary:items.length?'街坊踩着拍子，拍手分享这一刻。':'先让这一场天气继续，街坊照常活动。'}};
    }
    return {scenery,plan:{...plan,items:[...plan.items,...items]}};
  }
  if (scenery?.style!=='salute') return {plan,scenery};
  const welcome=plan.items.find(i=>i.kind==='resident'&&i.action==='greet');
  if (!welcome) return {plan,scenery:null};
  const helpers=['resident.station_attendant','resident.quiet_reader'].filter(id=>{
    const resident=world.residentActions?.[id];
    return resident && !resident.requested && !resident.queuedByUser && !world.eventGuests?.[id]?.active;
  });
  if (!helpers.length) return {plan,scenery};
  const label='几个街角的居民听到了，抬手向你打招呼。';
  const summary=plan.summary.replace(welcome.label,label);
  return {scenery,plan:{...plan,summary,items:[...plan.items,...helpers.map(target=>({...welcome,target,field:target,label}))]}};
}

// Offset the existing flight path for one bounded pass; altitude always rises
// above the ordinary route. At both ends position and velocity match it.
export function wishFlight(s,id) {
  const q=s.inputSession;
  if(!q?.scenery?.flight || s.birds==='rest' || s.objectControls?.[id] || !['running','closing'].includes(q.phase)) return null;
  const index=Number(id.slice(-1));
  if(!Number.isInteger(index)||index>2)return null;
  const u=(s.time-q.activeAt-index*.38)/7;
  if(u<=0||u>=1)return null;
  const envelope=Math.sin(Math.PI*u)**2;
  const side=index===2?-1:1;
  return [side*5.5*envelope, .55*Math.sin(2*Math.PI*u)*envelope, (1.0+.20*index)*envelope];
}

// Extract only standalone, unambiguous preservation clauses. Keep the exact
// original for history/UI, and enforce the reserved field while staging.
export function preservationClause(text){
 const clause=text.trim();
    if(/^(?:keep (?:every light|(?:all |the )?lights?|the lighting) (?:as (?:it is|they are)|unchanged|the same)|(?:the )?lighting stays the same|(?:灯光|灯火|光线)(?:先)?(?:保持原样|保持不变|不变|别变|照旧))$/iu.test(clause))return 'light';
    else if(/^(?:keep (?:the )?weather (?:as it is|unchanged|the same)|(?:天气)(?:先)?(?:保持原样|保持不变|不变|别变|照旧))$/iu.test(clause))return 'weather';
 return null;
}
export function scopedWish(text) {
  const clauses=text.split(/[,，;；。.!！\n]+/u).map(x=>x.trim()).filter(Boolean);
  const keep=new Set(), rest=[];
  for(const clause of clauses){
    const lock=preservationClause(clause);if(lock)keep.add(lock);
    else rest.push(clause);
  }
  const positive=rest.join('。');
  if(!rest.length||!keep.size || (keep.has('weather')&&/\b(?:rain|snow|weather|drizzle)\b|下雨|下雪|天气/i.test(positive)) ||
     (keep.has('light')&&/\b(?:light|lights|lighting|lanterns?)\b|灯光|灯火|亮灯/i.test(positive)))return {words:text,keep:[]};
  return {words:positive,keep:[...keep]};
}
