// A small visual coda and its score belong to the same request as the
// residents. Nothing here schedules another turn or edits simulation time.
export const glassWind=/风铃|風鈴|乘凉|凉快|太热|好热|热死|避暑|闷得慌|凉风|wind chimes?|cool (?:off|down)|too hot|beat the heat|scorcher|f[uū]rin/i;
const clearWeather=/雨停|雨过|放晴|雨后|彩虹|雨收|雨歇|雨散|rainbow|after (?:the )?(?:rain|storm)|rain.{0,10}(?:clear|over|gone|stopp|end)|sky.{0,6}clear/i;
const autumn=/秋|红叶|枫叶|落叶|楓|紅葉|\bautumn\b|maple|fall (?:leaves|foliage|colou?rs?)|fallen leaves/i;
const goodNews=/生日|恭喜|考上|毕业|升职|考过|通过了|好消息|庆祝|值得开心|如愿|birthday|congrat|celebrat|graduat|got (?:the|a) job|good news|just passed|promotion|anniversary/i;
const star=/许愿|流星|星星|看星|星空|心愿|愿望|星光|meteor|shooting star|wish upon|stargaz|count (?:the )?stars|look at (?:the )?stars/i;
const rest=/睡|晚安|做梦|安静|歇一会|放松|夏夜|夏天的晚上|困了|有点累|sleep|good ?night|rest a|quiet|lullaby|bedtime|summer evening|relax|unwind/i;
const morning=/天亮|早安|清晨|明天|日出|早上|wake up|morning|sunrise|sun rise|daybreak|new day/i;
export function momentWish(text){
 if(clearWeather.test(text))return 'rainbow';
 if(autumn.test(text))return 'maple';
 if(goodNews.test(text))return 'celebration';
 if(star.test(text))return 'comets';
 if(rest.test(text))return 'stillWater';
 if(morning.test(text))return 'morning';
 return '';
}
export function momentFor(q){
 // Falling crumbs disturb the water even when a single person is the
 // entire cast. Leave the street and its lights alone for this close-up.
 if(q?.items?.some(i=>i.action==='feed_pond')&&!q.staging?.guard?.othersUnchanged&&
    !q.staging?.guard?.lightsUnchanged)return 'ripples';
 if(!q||q.scoped||q.staging?.guard?.othersUnchanged||q.staging?.guard?.lightsUnchanged||
  q.staging?.show==='stillness'||q.staging?.wing||q.staging?.show==='far_sea'||q.staging?.precise?.length)return null;
 const text=q.sourceText||'',target=q.expectedSceneKind,tag=momentWish(text),show=q.staging?.show;
 if(target==='umbrella_walk')return 'drizzle';
 if(q.staging?.link?.from==='umbrella_bloom'&&show==='morning')return 'rainbow';
 if(target==='reopen'&&(tag==='rainbow'||q.weatherAtAcceptance==='rain'))return 'rainbow';
 if(tag==='maple'&&['leaf_sweep','quiet'].includes(target))return 'maple';
 if(target==='festival'&&tag==='celebration')return 'celebration';
 if(tag==='comets'&&['quiet','reunion','lantern'].includes(target))return 'comets';
 if(target==='quiet'&&glassWind.test(text))return 'coolAir';
 if(target==='homecoming')return 'porch';
 if(target==='market'||target==='supper')return 'supper';
 if((target==='quiet'||tag==='stillWater'&&target==='lantern')&&(!q.accent||q.accent.auto))return 'stillWater';
 if(target==='paper_hang'||show==='paper_note')return 'letter';
 if(target==='reopen'&&tag==='morning')return 'morning';
 return null;
}
export function momentLevel(q,now){
 if(!q?.moment||q.phase!=='running'&&q.phase!=='closing')return 0;
 return q.phase==='closing'?Math.max(0,1-(now-q.closingAt)/1.25):1;
}
const soft=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Window panes answer one another across the actual houses, then give
// the lights back to the current sky. No new light meshes or baked strips.
export function windowResponse(q,now,x,z,index){
 const m=q?.moment;
 if(m!=='porch'&&m!=='stillWater'&&m!=='letter')return 1;
 const level=momentLevel(q,now);if(!level)return 1;
 const age=now-q.activeAt,west=x< -5;
 const arrive=m==='porch'?2.1+Math.abs(z+3)*.24+Math.abs(x+8)*.41:
  m==='letter'?5.3+Math.hypot(x,z)*.21:1.9+(x+14)*.23;
 const t=age-arrive;
 const wake=soft(t/.78)*(1-soft((t-3.1)/2.22));
 if(m==='stillWater'){
  const hush=soft(t/1.4)*(1-soft((age-11.6)/2.9));
  return 1+level*hush*(index%5===0?.37:-.58);
 }
 const keep=west?.36*soft(t/1.1):0;
 return 1+level*(keep+(west?.86:.53)*wake);
}
