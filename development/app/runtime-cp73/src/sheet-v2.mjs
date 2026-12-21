import {mourning} from './aside-choice.mjs';
import {palettes,defaultScale,replyLines,preciseLine,skyBase,nightVariant} from './show-palettes.mjs';
// Staging vocabulary. The event column names the existing foreground executor;
// other channels can therefore change without accidentally selecting a rain event.
import {explicitScene} from './explicit-scenes.mjs';
import {explicitWeather} from './explicit-intents.mjs';
import {plainGreeting,puppetTags} from './puppet-vocabulary.mjs';
import {rankedAsides} from './aside-choice.mjs';
import {scopedWish,preservationClause} from './wish-scenery.mjs';

const rows = [
 ['market','market','night clear none warm gentle','restaurant','occasion:market','Food, hunger, bustle or a party: stalls open and neighbours queue.'],
 ['fireworks','festival','night clear none bright calm','sky','festival:fireworks','Celebration, victory, good news, a birthday, New Year or awe: fireworks and upturned faces.'],
 ['lantern_night','lantern','night clear none warm gentle','plaza','','Welcome, warmth, evening or nightfall: carry lanterns along the street.'],
 ['sky_lanterns','reunion','night clear none warm gentle','sky','occasion:reunion','Hope, release or wishes for someone: paper lanterns rise past the moon.','sky'],
 ['bon_dance','reunion','dusk clear none bright lively','plaza','occasion:reunion','Dancing, singing, joy or festival: drum and ring dance.','bon'],
 ['shadow_play','reunion','dusk clear none soft calm','plaza','occasion:reunion','Dreams, stories, monsters or impossible places that are not the sea: shadow puppet theatre.','shadow'],
 ['umbrella_bloom','rain','dusk rain none warm gentle','pond','weather:rain','Rain, storms, thunder, tears or shared sadness: umbrellas open across town.','bloom'],
 ['paper_snow','snow','dusk snow none soft calm','everywhere','weather:snow','Winter, silence, cold or stillness: paper snow settles on roofs.'],
 ['music','music','dusk clear none warm gentle','plaza','music:play street:gather','Song, singing, a lullaby or gentle joy: a guitarist under the tree and listeners.'],
 ['reunion','reunion','dusk clear none warm gentle','plaza','occasion:reunion','Company, love, loneliness or friendship: neighbours gather and talk as the windows warm.'],
 ['paper_note','paper_hang','dusk clear leaves soft gentle','plaza','paper:hang','Missing someone, letters, thanks or memory: write and hang a note.'],
 ['tea','tea_service','dusk clear none warm calm','restaurant','craft:tea','A hard day, tiredness or care: bring someone a warm cup.'],
 ['homecoming','homecoming','night clear none warm calm','homes','neighborhood:homecoming','Missing home, return or belonging: a welcome at a lit window.'],
 ['train',null,'dawn clear none warm gentle','station','','Travel, goodbye or arrival: a farewell at the station.'],
 ['spring','spring','day clear petals bright gentle','garden','neighborhood:spring','Flowers, sunshine, summer, a bright afternoon, fresh starts and growth: carry pots and unfold paper flowers.'],
 ['morning','reopen','dawn clear none bright gentle','everywhere','neighborhood:reopen street:wander','Good morning, waking, sunrise, daybreak or a new day: morning light and opening streets.'],
 ['rest','quiet','dusk clear none soft calm','pond','occasion:quiet','Calm, peace, autumn, falling leaves, sleep, goodnight, bedtime or slowing down: sit by tree and water.'],
 ['play',null,'day clear petals bright lively','garden','street:wander','Childhood, silliness, boredom, energy, wind, kites, the fox or other animals: hopping children, kite and fox.'],
 ['stillness',null,'as_is as_is as_is soft as_is','everywhere','','Only for stop, do nothing or leave things as they are.'],
 ['far_sea','reunion','night clear none warm gentle','pond','occasion:reunion','The sea, ocean, waves, a beach, harbour, ships, a lighthouse, whales, the horizon or wanting to go somewhere far away: a folding paper screen opens onto a moving sea.','sea']
];
export const shows=Object.fromEntries(rows.map(([id,event,channels,place,macros,description,piece=null])=>
 [id,{event,defaults:Object.fromEntries(['sky','weather','air','glow','wind'].map((k,i)=>[k,channels.split(' ')[i]])),place,macros,description,piece}]));
export const places={
 plaza:['tree.lantern_tree','Plaza and lantern tree'],restaurant:['resident.vendor_bread','Restaurant street'],
 station:['resident.station_attendant','Tram station'],garden:['workstation.greenhouse_potting_table','Garden and greenhouse'],
 pond:['resident.water_visitor','Pond and bridge'],homes:['resident.postman','West homes and post office'],
 terrace:['resident.quiet_reader','Upper terrace'],sky:['moon.paper_crescent','Sky'],everywhere:['tree.lantern_tree','Everywhere']
};
export const leads={anyone_nearby:null,children:'resident.child_runner',elder:'resident.elder',vendors:'resident.vendor_bread',musician:'resident.musician',postman:'resident.postman',bridge_pair:'resident.water_companion',gardeners:'resident.gardener',fox:'animal.garden_fox',tram:'tram.tram_car_front',birds:'bird.paper_bird_0',no_one:null};
export const nouns='bread letter sea moon star cat dragon train flower lantern music tea kite bird fish fox bell book home wind dance river tree child dream fire ghost giant mountain'.split(' ');
export const channels={sky:'dawn day dusk night as_is',weather:'clear rain snow as_is',air:'petals leaves none as_is',glow:'warm bright soft as_is',wind:'calm gentle lively as_is',energy:'hush gentle lively festive',mood:'tender joyful longing playful calm wonder',scale:'one two few town'};
const macro=(target,action)=>({kind:'macro',target,action});
const cue=(target,action)=>({kind:target.startsWith('resident.')?'resident':'object',target,action});
export const garnishes={
 bread:cue('resident.vendor_bread','offer_food'),letter:cue('resident.postman','check_letter'),sea:cue('boat.pond_boat','bob'),
 moon:cue('moon.paper_crescent','glow'),star:cue('star.sky_star_00','twinkle'),cat:cue('animal.doorstep_cat','look'),
 dragon:cue('bird.paper_bird_0','glide'),train:cue('resident.station_attendant','signal_train'),flower:cue('plant.garden_planter_00','rustle'),
 lantern:cue('water_lantern.pond_paper_lantern_0','float'),music:cue('resident.listener','tap_music'),tea:cue('resident.elder','sip_tea'),
 kite:cue('resident.kite_child','kite_play'),bird:cue('bird.paper_bird_0','flap'),fish:cue('fish.pond_fish_0','nibble'),
 fox:cue('animal.garden_fox','play'),bell:cue('resident.station_attendant','signal_train'),book:cue('resident.quiet_reader','read_pages'),
 home:cue('resident.porch_resident','greet'),wind:cue('windmill.hill_windwheel','brisk'),dance:cue('resident.child_listener','tap_music'),
 river:cue('fish.pond_fish_0','swim'),tree:cue('tree.lantern_tree','rustle'),child:cue('resident.child_runner','hop'),
 dream:cue('moon.paper_crescent','glow'),fire:cue('star.sky_star_01','twinkle'),ghost:cue('bird.paper_bird_1','hover'),
 giant:cue('resident.elder','watch_sky'),mountain:cue('bird.paper_bird_2','glide')
};
export function hash(text){let h=2166136261;for(const c of text.trim().toLowerCase())h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;}
// PL5: meaningless input ("42", "asdf") gets one of four gentle scenes, turning with the visitor's own history of
// wishes (stable for the same words and history; never the scene that is still playing), not always the guitar
const NOISE_SHOWS=['lantern_night','spring','music','play'];
const noiseShow=(text,state={})=>{const n=Array.isArray(state?.history)?state.history.length:0;let k=(hash(text)+n)%NOISE_SHOWS.length;if(NOISE_SHOWS[k]===state?.running_show)k=(k+1)%NOISE_SHOWS.length;return NOISE_SHOWS[k];};
const down=(value,key)=>{const values=channels[key].split(' ');return values[Math.max(0,values.indexOf(value)-1)];};
const picked=(answers,id)=>answers[id]?.choice;
const prob=(answers,id)=>answers[id]?.probabilities?.[picked(answers,id)]??0;
const chance=(a,id,value)=>a[id]?.probabilities?.[value]??0;
const confidentLead=a=>prob(a,'lead')>=.6?picked(a,'lead'):'anyone_nearby';
// VF2 shadow puppets follow the words: the first imagery word in the sentence leads the play. Words without a
// silhouette use the nearest one (a whale swims as a large fish). "Giant" scales the lead; it is not a mountain.
const puppetWords={whale:'fish',tram:'train',streetcar:'train',submarine:'boat',ship:'boat',kitten:'cat',kitty:'cat',hilltop:'mountain',hill:'mountain',ghost:'smoke',fire:'light',flame:'light'};
const giantWords=/\b(giant|huge|enormous|gigantic|colossal|massive|bigger|biggest|towering)\b/i;
export function literalPuppets(text=''){
 const out=[];
 for(const w of String(text).toLowerCase().match(/[a-z]+/g)||[]){
  const forms=[w,w.length>3&&w.endsWith('s')?w.slice(0,-1):null,w.length>4&&w.endsWith('es')?w.slice(0,-2):null].filter(Boolean);
  const tag=forms.map(f=>puppetWords[f]??(puppetTags.includes(f)?f:null)).find(Boolean);
  if(tag&&!out.includes(tag))out.push(tag);
 }
 return out;
}
export function puppetOrder(imagery=[],text='',literal=literalPuppets(text)){
 const out=[],add=t=>{if(t&&puppetTags.includes(t)&&!out.includes(t))out.push(t);};
 for(const t of literal)add(t);
 for(const n of imagery)if(n!=='giant')add(puppetTags.includes(n)?n:({ghost:'smoke',fire:'light'})[n]);
 return out;
}
export const giantImage=(imagery=[],text='')=>imagery.includes('giant')||giantWords.test(String(text));
const families={
 joyful:['fireworks','bon_dance','market','play','spring'],
 tender:['reunion','tea','homecoming','paper_note','music'],
 longing:['paper_note','sky_lanterns','train','homecoming','far_sea'],
 playful:['play','bon_dance','shadow_play','market'],
 calm:['rest','music','paper_snow','tea','far_sea'],
 wonder:['sky_lanterns','shadow_play','fireworks','paper_snow','far_sea']
};
const rescueThreshold=.65, affinity=4.5;
// lead: "good afternoon" is a daytime hello: the garden in daylight, never a night of lanterns
// lead: "again!" / "encore" / "more" plays the last performance once more (the model has no way to know what it was)
export const encore=text=>/^\s*(?:again|encore|once more|one more time|more|more please|again please|do (?:it|that) again|another one)[.!~ ]*$/i.test(String(text));
const lastShow=state=>(Array.isArray(state?.history)?state.history:[]).filter(x=>x&&x!=='stillness'&&Object.hasOwn(shows,x)).at(-1)||null;
const DAYLIT=['market','music','reunion','paper_note','tea','homecoming','train','spring','rest','play','umbrella_bloom','paper_snow'];
export const spokenSky=text=>{const t=String(text);
 if(/\b(?:no|not|never|without|after|before|until|last|yesterday|tomorrow|if)\b|n't\b/i.test(t))return null;
 if(/\b(?:noon|midday|daytime|broad daylight|sunny|sunshine)\b/i.test(t))return 'day';
 if(/\b(?:afternoon|autumn|(?:falling|fallen|red|yellow|golden|dry) leaves|leaves (?:are )?(?:falling|turning)|october|november|harvest)\b/i.test(t))return 'golden';
 if(/\b(?:sunset|dusk|twilight|golden hour)\b/i.test(t))return 'dusk';
 return null;};
export const dayGreeting=text=>/^\s*(?:good\s+(?:afternoon|day)|afternoon|g'day)\b[\s\w,']{0,24}[.!~ ]*$/i.test(String(text));
function resolveStaging(a,text,state,precise,source){
 let reading=picked(a,'reading'),show=picked(a,'show'),energy=picked(a,'energy'),scale=picked(a,'scale');
 const confidence=prob(a,'show'),ranked=Object.entries(a.show.probabilities).sort((x,y)=>y[1]-x[1]);
 const runnerUp=ranked.find(([id])=>id!==show)?.[0]??null;
 const keep=new Set(scopedWish(text).keep);
 // Standalone locks also apply when there is no positive clause to strip.
 for(const clause of text.split(/[,，;；。.!！\n]+/u)){const lock=preservationClause(clause);if(lock)keep.add(lock);}
 const guard={othersUnchanged:chance(a,'only_this','yes')>=.6,weatherUnchanged:keep.has('weather'),lightsUnchanged:keep.has('light')};
 const impossible=chance(a,'reading','impossible')>=.3;
 const mood=picked(a,'mood'),lead=confidentLead(a);
 const directed=guard.othersUnchanged||chance(a,'reading','one_thing')>=.5;
 const literals=directed?[]:precise.filter(i=>i.kind!=='macro').slice(0,2);
 if(!directed)precise=precise.filter(i=>i.kind==='macro');
 if(impossible||reading==='greeting'&&!guard.othersUnchanged)precise=[];
 const ritual=precise.find(i=>i.kind==='macro');
 if(precise.length){
  show=null;
  if(ritual&&!guard.othersUnchanged){
   if(ritual.target==='paper')show='paper_note';
   if(['journey','train'].includes(ritual.target))show='train';
   if(ritual.target==='craft'&&['tea','snack'].includes(ritual.action))show='tea';
  }
  scale=ritual?'two':'one';
 }else if(guard.othersUnchanged){show=null;scale='one';}
 else if(encore(text)&&lastShow(state)){reading='request';show=lastShow(state);}
 else if(impossible){reading='impossible';show=confidence>=.6&&show!=='stillness'?show:'shadow_play';}
 else if(reading==='greeting'){
  show=dayGreeting(text)?'spring':confidence>=.45&&show!=='stillness'?show:noiseShow(text,state);
  scale=confidence>=.45&&show===picked(a,'show')||dayGreeting(text)?down(defaultScale[show],'scale'):'few';
  energy='gentle';
 }else if(reading==='noise'){show=noiseShow(text,state);energy='gentle';scale='few';}
 else{
  if(reading==='request'&&chance(a,'negated','yes')>=.6&&chance(a,'reading','feeling')<.3)reading='still';
  if(reading==='still')show='stillness';
  else{
   if(confidence<rescueThreshold&&(show==='lantern_night'||confidence<.45)){
    const weighted=([id,p])=>p*(families[mood]?.includes(id)?affinity:1);
    show=ranked.filter(([id])=>id!=='stillness').sort((x,y)=>weighted(y)-weighted(x))[0]?.[0]||'rest';
   }
   if(show==='stillness')show=runnerUp||'rest';
   else if(show===picked(a,'show')&&runnerUp&&runnerUp!=='stillness'&&state.history?.slice(-2).includes(show)&&a.show.probabilities[runnerUp]>=confidence*.5)show=runnerUp;
   if(confidence<.6)energy=down(energy,'energy');
  }
 }
 if(!precise.length&&!guard.othersUnchanged&&!['still','impossible','noise'].includes(reading)&&show!=='sky_lanterns'&&show!=='stillness'&&asksAloft(text))show='sky_lanterns';
 if(show&&!precise.length&&!['greeting','noise'].includes(reading)){
  scale=defaultScale[show];
  if(show!=='stillness'&&(picked(a,'scale')==='town'&&prob(a,'scale')>=.5||reading==='hostile'))scale='town';
  else if(reading==='one_thing'&&picked(a,'scale')==='one')scale='one';
 }
 const active=show&&!precise.length&&show!=='stillness';
 const s={source,reading,show,runnerUp,energy,mood,scale,lead,place:picked(a,'place')||shows[show]?.place||'plaza',
 imagery:nouns.filter(n=>chance(a,'image:'+n,'yes')>=.6),guard,precise,literals,confidence};
 const aside=rankedAsides(a.aside);if(aside)s.aside=aside;
 s.literalPuppets=literalPuppets(text);s.giant=giantImage(s.imagery,text);
 const current={sky:state.day_phase||'dusk',weather:state.weather||'clear',air:state.air||'none',glow:state.light||'warm',wind:state.breeze||'gentle'};
 for(const k of Object.keys(current)){
  let value=current[k];
  if(active){
   const pick=picked(a,k),biased=['sky','glow','wind'].includes(k);
   value=pick&&pick!=='as_is'&&(!biased||pick!==current[k]&&prob(a,k)>=.5)?pick:palettes[show][mood][k];
  }else if(show==='stillness'&&k==='glow')value='soft';
  s[k]=value;
 }
 // VF3: the palette may name a refined state (golden, festival, moonlit); the town's day phase is its base.
 const cell=active?palettes[show][mood].sky:null;
 if(active&&['sky_lanterns','fireworks','lantern_night','morning'].includes(show)&&skyBase(s.sky)!==shows[show].defaults.sky)s.sky=skyBase(cell)===shows[show].defaults.sky?cell:shows[show].defaults.sky;
 if(!guard.othersUnchanged&&show==='stillness'&&/turn .*off|lights out/i.test(text))s.sky='night';
 if(active&&['sky_lanterns','fireworks','umbrella_bloom','paper_snow','far_sea'].includes(show))s.weather=shows[show].defaults.weather;
 if(guard.weatherUnchanged)s.weather=current.weather;
 const explicit=k=>picked(a,k)!==current[k]&&picked(a,k)!=='as_is'&&prob(a,k)>=.5;
 if(active&&s.sky==='dusk'&&s.weather==='clear'&&!explicit('sky'))s.sky='dawn';
 // A plain night (asked for by the model or forced by the show) takes the mood cell's night state, or the show's.
 if(active&&s.sky==='night')s.sky=skyBase(cell)==='night'?cell:nightVariant[show]||'night';
 // Golden afternoons and clear moonlit nights are dry: under rain or snow a golden cell becomes dusk, and rain
 // clouds the moonlit night back to plain night.
 if(active&&s.weather!=='clear'&&s.sky==='golden')s.sky='dusk';
 if(active&&s.weather==='rain'&&s.sky==='moonlit')s.sky='night';
 if(active&&skyBase(s.sky)==='night'&&s.glow==='soft'&&show!=='rest'&&!explicit('glow'))s.glow='warm';
 // A time of day said in plain words sets the light, unless the show itself needs the night (or the dawn).
 const said=spokenSky(text);
 // Only everyday scenes follow the clock: the theatre, the far sea, the ring dance and the night shows keep their dark.
 if(active&&said&&DAYLIT.includes(show)&&!guard.lightsUnchanged){
  if(skyBase(s.sky)!==skyBase(said))s.sky=said==='golden'&&s.weather!=='clear'?'dusk':said;
  if(show==='market'&&skyBase(s.sky)==='day')s.line='The market opens in the daylight.';
  if(show==='rest')s.line=skyBase(s.sky)==='day'?(s.air==='leaves'?'Leaves drift down. The town rests.':'The day slows down. The town rests.'):s.sky==='dusk'?'The sun goes down. The town rests.':s.line;
 }
 if(active&&reading==='greeting'&&show==='spring'&&dayGreeting(text))s.sky='day';
 if(guard.lightsUnchanged){s.glow=current.glow;s.sky=current.sky;}
 return s;
}
// CP68: whoever names a sky lantern wants it to leave the ground, not to be carried along the street.
export const asksAloft=text=>!/(?:不要|不想|别再?|不用|先别|停止?)[^，。！？]{0,6}(?:天灯|孔明灯|放灯)|\b(?:no|don'?t|do not|without|stop|never)\b[^,.!?]{0,24}\blanterns?\b/i.test(text)&&
 /天灯|孔明灯|(?:纸灯|灯笼|灯|心愿|愿望)[^，。！？]{0,8}(?:飞上|飞向|飞到|飞起|升上|升起|升空|送上|送到天|放飞|飘上|飘向)|\bsky[- ]?lanterns?\b|\blanterns?\b[^,.!?]{0,30}\b(?:into the (?:sky|air|night)|to the (?:sky|moon|stars)|go(?:es|ing)? up|rise|float|fly|drift away|let go)\b|\b(?:release|let go of|send up|launch)\b[^,.!?]{0,20}\blanterns?\b/i.test(text);
// Without the model the words for a feeling still choose a scene that feels the same; the sentence picks which of them.
const FEELINGS=[
 [/(?:scared|afraid|fear) of the dark|so dark|too dark|in the dark|怕黑|好黑|太黑|黑漆漆/i,['lantern_night']],
 [/\bmoon(?:light)?\b|\bstars?\b|\buniverse\b|why (?:are we|am i) here|月亮|月色|月光|星空|宇宙|人为什么/i,['sky_lanterns','rest']],
 [/goodbye|farewell|moving (?:away|out|abroad)|(?:have|has|had|time|going|about) to leave|(?:she|he|they|you) (?:left|moved)|last day|告别|离别|分别|要走了|搬走|离开/i,['train','sky_lanterns','paper_note']],
 [/\b(?:forget|forgotten|grandm\w*|grandp\w*|granny|old days|used to|years ago|childhood|if only|regret\w*|wish i had|photo\w*)\b|忘不了|忘记|外婆|奶奶|爷爷|外公|小时候|以前|从前|后悔|旧照片|长大/i,['paper_note','sky_lanterns','lantern_night']],
 [/\b(?:sad|cry\w*|heartbr\w*|broken|hurts?|upset|miserable|depress\w*|alone|empty|sorry|grief|lost (?:my|him|her))\b|难过|伤心|哭|心碎|失恋|委屈|孤独|一个人|对不起|失去/i,['reunion','tea','lantern_night']],
 [/\b(?:anxious|worr\w*|nervous|afraid|scared|stress\w*|overwhelm\w*|pressure|exam\w*|deadline\w*|don['’]?t know|confus\w*|exhaust\w*|burn\w* out|give up)\b|焦虑|担心|紧张|害怕|压力|考试|迷茫|不知道|加班|好累|放弃|撑不住/i,['tea','rest','sky_lanterns']],
 [/\b(?:love\w*|in love|crush|kiss\w*|darling|marry|married|wedding|anniversary|date night|hold (?:my|your) hand)\b|喜欢(?:你|他|她|上)|爱你|爱上|恋爱|结婚|婚礼|纪念日|约会|牵手|心动/i,['lantern_night','spring','reunion']],
 [/\b(?:happy|happiest|excited|yay|hooray|amazing|wonderful|great|awesome|smil\w*|laugh\w*|won|passed|got (?:the|a|an|in|into)|finally|did it|no more (?:exams?|work|school|homework|meetings?|deadlines?)|joy|thrilled|lucky)\b|开心|高兴|快乐|太好了|太棒|成功|录取|终于|哈哈|幸福|幸运|赢了|买房/i,['bon_dance','music','market','play']]
];
export function localFeeling(text){
 if(mourning(text))return ['sky_lanterns','paper_note','lantern_night'][text.length%3];
 const row=FEELINGS.find(([re])=>re.test(text));if(!row)return null;let h=2166136261;for(const c of text.trim().toLowerCase())h=Math.imul(h^c.codePointAt(0),16777619);return row[1][(h>>>0)%row[1].length];
}
export function localStaging(text,state={}){
 const scene=asksAloft(text)?null:explicitScene(text),w=explicitWeather(text);
 // On a dropped connection keep the familiar cast and the right score.
 // A train shouldn't call rain, nor a teacup the rain for tears.
 const patterns={fireworks:/fireworks?|victory|celebrat|烟花|花火|焰火/i,far_sea:/\b(?:seas?|ocean|waves|beach|shore|harbou?r|ships?|boats?|sail|lighthouse|whales?|tide|horizon)\b|far away|faraway|somewhere far|take me away|大海|看海|海边|海浪|远方/i,sky_lanterns:/\bwish(?:es)?\b|\bhope\b|许愿|孔明灯/i,bon_dance:/danc|drum|起舞|跳舞|跳支舞|庆典/i,lantern_night:/lantern|welcome|灯笼|点灯|灯火/i,
 market:/market|stalls?|food|hungr|lunch|breakfast|bread|夜市|晚市|小吃|饿了|肚子饿|火锅|烧烤|拉面|饺子|做的(?:汤|饭|菜|面)|好吃|宵夜|\b(?:soup|noodles?|ramen|dumplings?|pizza|delicious|snacks?)\b|吃点什么|开饭|饭香|吃碗|吃饭了/i,
 shadow_play:/dragon|dream|puppet|giant|皮影|怪兽|巨龙|龙的故事/i,
 train:/\b(?:trains?|tram(?:s|way)?|railway|railroad|station|travel|goodbye)\b|电车|列车|站台|火车|末班车/i,
 paper_snow:/snow|winter|cold|雪|冬天/i,
 umbrella_bloom:/\brain\w*|\btears?\b|drizzle|umbrella|pouring|downpour|雨真大|大雨|小雨|雨团|打伞|细雨|下雨|雨落|撑(?:开|起)?[^，。！？]{0,4}伞/i,
 music:/music|song|guitar|lullaby|吉他|听歌|唱歌|琴声|音乐|欢快的歌/i,
 paper_note:/\b(?:miss(?:ing|ed)?|letters?|notes?|memory|memories|remember|nostalgia)\b|想念|思念|怀念|想家|想你|寄信|纸笺|纸条|写.{0,5}纸上|写.{0,4}信/i,
 reunion:/company|friend|lonely|朋友|孤单|团圆/i,tea:/tired|喝点热|\btea\b|泡.{0,4}茶|喝茶|热茶|杯茶|茶水|红茶|绿茶|抹茶|花茶|累了/i,homecoming:/home|porch light|到家|回家|归来|晚归/i,
 spring:/spring|flower|petal|春天|樱花|春日|sakura|开花|花开|鲜花|百花|开满花|花瓣|blossoms?|in bloom/i,morning:/morning|dawn|sunrise|sun rise|天亮|清晨|晨曦|日出/i,
 rest:/sleep|calm|quiet|peace|休息|睡不着|安静|睡觉|歇一会|夜深了/i,play:/play|kite|fun|\bfox(?:es)?\b|狐狸|风筝|玩耍|放学|出来玩/i};
 // PL5: times of day and supper have their own scenes (a keyword table; the model does this when it is reachable)
 // A time-of-day modifier must not swallow the event (e.g. 'a
 // warm night market'). Keep the explicit weather and time-of-day rules.
 // 'no sky lanterns, just rain' asks for rain
 const wanted=text.replace(/\b(?:no|without)\b(?! (?:place like|one\b|idea|matter|longer|regrets?|more (?:exams?|work|school|homework|meetings?|deadlines?)))\s+(?:[a-z]+\s+){0,2}[a-z]+/gi,' ')
  .replace(/^(?:please )?(?:stop|cancel|end|do ?n['’]?t (?:play|start|show|launch|let|make|do)|no more)\b(?! (?:exams?|work|school|homework|meetings?|deadlines?))[^,.;!?]*/i,' ')
  .replace(/(?:不要|不想要?|别再?|先别|不用|停止|停下|取消)(?=下|放|开|唱|弹|跳|刮|演|点|飞|吵|闹|音乐|烟花|花火|天灯|灯会|舞会|晚市|夜市)[^，。！？,.!?]*/g,' ');
 const refused=wanted!==text&&!/[\p{L}]{2}/u.test(wanted);
 const main=asksAloft(text)?'sky_lanterns':mourning(text)?undefined:Object.keys(patterns).find(k=>patterns[k].test(wanted));
 const time=scene||main&&!['morning','lantern_night','rest'].includes(main)?null:LOCAL_TIMES.find(([re])=>re.test(text))?.[1];
 let show=time?.show||({festival:'fireworks',lantern:'lantern_night',market:'market'})[scene?.kind]||({rain:'umbrella_bloom',snow:'paper_snow',clear:'morning'})[w?.action]||main;
 const reading=/^(?:please )?(?:stop|do nothing|turn everything off|leave (?:it|everything) (?:alone|as it is)|(?:do ?n['’]?t|do not) change (?:anything|a thing)|keep (?:it|everything) (?:as it is|like this|the same)|(?:就|都)?保持(?:现在)?(?:这样|原样|不变)|什么都不要变|别动|不要动|什么都别做|停下)[。！.! ]*$/i.test(text.trim())?'still':plainGreeting(text)||/^(thanks|thank you)[!. ]*$/i.test(text.trim())?'greeting':show?'request':refused?'request':localFeeling(text)?'feeling':'noise';
 show??=refused?'rest':localFeeling(text)||noiseShow(text,state);
 const choices={reading,show,energy:'gentle',scale:defaultScale[show],mood:'calm',lead:'anyone_nearby',place:shows[show].place,
 only_this:/\bonly (?:this|that|the|one|a single|spin|move|light|open|close|make)\b|\b(?:nobody|nothing|no one) else\b|leave (?:everyone|everything) else/i.test(text)?'yes':'no'};
 for(const k of ['sky','weather','air','glow','wind'])choices[k]='as_is';
 if(!['umbrella_bloom','paper_snow','fireworks','sky_lanterns','bon_dance','far_sea','morning'].includes(show)){if(/\brain(?:s|ing|y)?\b|下雨|下.{0,5}雨|雨天/i.test(wanted))choices.weather='rain';else if(/\bsnow(?:s|ing|y)?\b|下雪|下.{0,5}雪/i.test(wanted))choices.weather='snow';}
 if(time){choices.sky=time.sky;if(time.weather)choices.weather=time.weather;}
 for(const n of nouns)if(new RegExp('\\b'+n+'s?\\b','i').test(text))choices['image:'+n]='yes';
 const answers=Object.fromEntries(Object.entries(choices).map(([k,choice])=>[k,{choice,probabilities:{[choice]:1}}]));
 const precise=[];
 if(choices.only_this==='yes'){
  const roles={children:/\b(child|kid|kite)\b/i,fox:/\bfox\b/i,postman:/\bpostman\b/i,tram:/\b(tram|train)\b/i,
   birds:/\bbirds?\b/i,gardeners:/\bgardeners?\b/i,vendors:/\bvendors?\b/i,elder:/\belder\b/i,
   bridge_pair:/\bbridge pair\b/i,musician:/\b(musician|guitarist)\b/i};
  const role=Object.keys(roles).find(k=>roles[k].test(text));
  if(role){
   const [action,field]=roleActions[role];
   answers.lead={choice:role,probabilities:{[role]:1}};
   const target=field.startsWith('object.')?leads[role]:field;
   precise.push(role==='children'&&choices['image:kite']==='yes'?garnishes.kite:cue(target,action));
  }
 }
 const s=resolveStaging(answers,text,state,precise,'local');
 if(time&&s.show===time.show){s.line=time.line;if(time.sky==='day'||time.sky==='dusk')s.sky=time.sky;}
 return s;
}
// (pattern, its scene, the sky it asks for, the reply line); the first match wins, supper before evening
const LOCAL_TIMES=[
 [/\b(supper|dinner|evening meal)\b/i,{show:'market',sky:'night',line:'Supper time: the stalls light up and neighbours queue for something warm.'}],
 [/\bclear(?:ing)? sk(?:y|ies)\b|\bblue sk(?:y|ies)\b|\bskies clear\b/i,{show:'play',sky:'day',weather:'clear',line:'The sky clears: bright daylight, and the children run out to play.'}],
 [/\bsunny\b|\bsunshine\b|\bbright day\b|\bdaytime\b|\bmidday\b|\bnoon\b|\bafternoon\b/i,{show:'spring',sky:'day',line:'A bright day: the sun is up and the garden unfolds its paper flowers.'}],
 [/\bnight(?:fall| falls| fall)?\b|\bmidnight\b|\bnighttime\b|\bdark(?:ness)? falls\b/i,{show:'lantern_night',sky:'night',line:'Night falls: the lamps come on and lanterns go down the street.'}],
 [/\b(evening|dusk|sunset|twilight)\b/i,{show:'reunion',sky:'dusk',line:'Evening comes: the sky turns to dusk and neighbours gather to talk.'}],
];
// Role fields are wire question IDs. Object groups dispatch to one member.
export const roleActions={
 fox:['explore','object.fox'],tram:['signal_train','resident.station_attendant'],
 children:['hop','resident.child_runner','resident.kite_child','resident.garden_child','resident.child_listener'],
 postman:['letter_round','resident.postman'],birds:['fly','object.birds'],
 gardeners:['water_plants','resident.gardener','resident.assistant_gardener'],
 vendors:['offer_food','resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'],
 elder:['sip_tea','resident.elder'],bridge_pair:['look_pond','resident.water_visitor','resident.water_companion'],
 musician:['play_music','resident.musician']
};
function roleItem(a,current,fields,role,directed){
 if(!role)return null;
 const [fallback,first,...others]=role,kite=first==='resident.child_runner'&&chance(a,'image:kite','yes')>=.6;
 let best=null,bestScore=0;
 for(const id of kite?['resident.kite_child']:[first,...others]){
  const d=fields[id];
  // A strongly named AND independently scoped literal can also resolve a
  // split request/one_thing reading (e.g. the postman's last delivery).
  if(!d||!directed&&!(picked(a,'reading')==='request'&&prob(a,'lead')>=.8&&picked(a,'scope:'+id)==='yes'&&prob(a,'scope:'+id)>=.62))continue;
  for(const action of Object.keys(d.choices)){
   const score=chance(a,id,action);
   if(action==='keep'||!directed&&picked(a,id)!==action||score<.35||score<=bestScore)continue;
   const target=d.members?.includes(current.selected_entity)?current.selected_entity:d.members?.[0]||id;
   best={...cue(target,action),field:id};bestScore=score;
  }
 }
 if(best||!directed)return best;
 return kite?cue('resident.kite_child','kite_play'):cue(fields[first]?.members?.[0]||first,fallback);
}
// A positive group answer addresses a question family (e.g. all plants).
// Under exclusive scope, bind a named subset before dispatching the field.
function exclusiveTargets(items,a,text,current){
 if(items.length<=1)return items;
 const selected=items.find(i=>i.target===current.selected_entity);
 if(selected)return [selected];
 const singular=w=>w.replace(/ies$/,'y').replace(/s$/,'');
 const words=new Set((text.toLowerCase().match(/[a-z]+/g)||[]).map(singular));
 const score=i=>new Set(i.target.split(/[^a-z]+/).filter(w=>words.has(w))).size;
 const ordered=items.toSorted((x,y)=>score(y)-score(x)||prob(a,'scope:'+y.field)-prob(a,'scope:'+x.field)||prob(a,y.field)-prob(a,x.field));
 const first=ordered[0];
 const family=ordered.filter(i=>i.field===first.field&&score(i)===score(first));
 if(family.length===1)return family;
 return score(first)>0?family:[];
}
function preciseItems(a,current,fields,text){
 const items=new Map(),only=chance(a,'only_this','yes')>=.6;
 const role=roleActions[confidentLead(a)],directed=only||chance(a,'reading','one_thing')>=.5;
 const chosen=roleItem(a,current,fields,role,directed);
 if(chosen)items.set(chosen.target,chosen);
 if(chosen&&only)return [chosen];
 for(const [id,d] of Object.entries(fields)){
  const action=picked(a,id),scope=picked(a,'scope:'+id);
  if(!action||action==='keep'||!['yes','group','selected'].includes(scope)||prob(a,'scope:'+id)<(d.kind==='resident'?.62:.55)||prob(a,id)<.55)continue;
  if(role&&prob(a,'lead')>=.8&&!role.includes(id)&&prob(a,'scope:'+id)<.8)continue;
  if(chosen&&role.includes(id))continue;
  const probs=Object.values(a[id].probabilities).sort((x,y)=>y-x);
  if(probs[0]-probs[1]<.15)continue;
  if(id==='resident.station_traveler'&&['ride_once','alight','stay'].includes(action)&&(current.train_at_station===false||current.traveler_available===false||action==='ride_once'&&current.passenger_phase==='riding'||action==='alight'&&current.passenger_phase==='waiting'))continue;
  if(action==='hold'&&current.train_at_station===false)continue;
  const targets=d.kind==='resident'?[id]:id==='selected_object'||scope==='selected'?[current.selected_entity]:d.members;
  for(const target of targets)if(target&&(d.kind==='resident'||d.members.includes(target)))items.set(target,{kind:d.kind,target,action,field:id,label:d.choices[action],target_label:d.label});
 }
 const ritual=picked(a,'ritual');
 if(!only&&(!directed||!chosen)&&ritual&&ritual!=='none'&&prob(a,'ritual')>=.5){
  const [target,action]=ritual.split(':');
  const other=Object.entries(a.ritual.probabilities).filter(([id])=>id!==ritual);
  const margin=prob(a,'ritual')-Math.max(0,...other.map(([,v])=>v));
  if(margin>=.1-1e-12)items.set(target,macro(target,action));
 }
 const result=[...items.values()];
 return only?exclusiveTargets(result,a,text,current):result;
}
export function stageAnswers(raw,request,fields){
 const {user_utterance:text,current}=JSON.parse(request.state);
 for(const [id,q] of Object.entries(request.questions)){
  const a=raw?.answers?.[id];
  if(id==='image:time'||id==='aside')continue; // an answer without the side stage is still a complete answer
  if(raw?.error||a?.type!=='choice'||!Object.hasOwn(q.criteria,a.choice)||Object.keys(q.criteria).some(v=>!Number.isFinite(a.probabilities?.[v])||a.probabilities[v]<0||a.probabilities[v]>1))return localStaging(text,current);
 }
 return resolveStaging(raw.answers,text,current,preciseItems(raw.answers,current,fields,text),'model');
}
export function compileStaging(s,current={}){
 const def=shows[s.show],small=s.precise.length>0,active=!small&&def&&s.show!=='stillness';
 const items=[...s.precise],add=(i)=>{if(!items.some(x=>x.target===i.target))items.push(i);};
 let event=active?def.event:null,piece=active?def.piece:null;
 if(active){
  if(s.guard.othersUnchanged){event=null;piece=null;}
  if(s.guard.weatherUnchanged&&['rain','snow','festival'].includes(event)&&s.weather!==def.defaults.weather||piece==='sky'&&s.weather!=='clear') {event=null;piece=null;}
  if(s.guard.lightsUnchanged&&event==='festival')event=null;
  
  if(event||!def.event&&!s.guard.othersUnchanged)for(const spec of def.macros.split(' ').filter(Boolean)){const [k,v]=spec.split(':');add(macro(k,v));}
  if(!s.guard.lightsUnchanged&&!s.guard.othersUnchanged){add(macro('day_phase',skyBase(s.sky)));add(macro('light',s.glow));}
  if(!s.guard.weatherUnchanged&&!s.guard.othersUnchanged)add(macro('weather',s.weather));
  if(!s.guard.othersUnchanged)add(macro('breeze',s.wind));
  if(!s.guard.othersUnchanged){
   for(const item of s.literals||[]){
    if(s.guard.lightsUnchanged&&/^(light|moon|star|water_lantern)\./.test(item.target))continue;
    add(item);
   }
   const leader=leads[s.lead];
   if(leader&&!['train','paper_note','homecoming','tea'].includes(s.show)){
    const act={children:'hop',elder:'greet',vendors:'offer_food',musician:'play_music',postman:'check_letter',bridge_pair:'greet',gardeners:'inspect_leaf',fox:'greet',birds:'glide'}[s.lead];
    if(act)add(cue(leader,act));
    if(s.lead==='tram')add(cue('resident.station_attendant','signal_train'));
   }
   if(s.show==='train'){
    add(cue('resident.station_attendant','signal_train'));
    add(current.train_at_station!==false&&current.traveler_available!==false?macro('journey',current.passenger_phase==='riding'?'welcome':'depart'):cue('resident.waiting_passenger','greet'));
   }
   if(s.show==='play')for(const [id,act] of [['resident.child_runner','hop'],['resident.kite_child','kite_play'],['animal.garden_fox','play']])add(cue(id,act));
   if(s.air==='petals')add(cue('tree.lantern_tree','rustle'));
   
   for(const n of s.imagery.slice(0,3))if(!(s.guard.lightsUnchanged&&['moon','star','fire','dream','lantern'].includes(n)))add(garnishes[n]);
  }
 }else if(!small&&s.show==='stillness'&&!s.guard.lightsUnchanged&&!s.guard.othersUnchanged){add(macro('light','soft'));if(s.sky==='night')add(macro('day_phase','night'));}
 const line=s.line||replyLines[s.show]||(s.precise.length||s.guard.othersUnchanged?preciseLine(s.precise.length?s.precise:items,s.reading):items.length?items.map(i=>i.action.replaceAll('_',' ')).join(', ')+'.':replyLines.stillness);
 const summary=line+(s.source==='local'?' (guessing)':'');
 return {status:items.length?'change':'no_change',items,skipped:[],summary,staging:s,event,pieceKind:piece,resolution:{source:s.source,choice:s.show||s.reading,...(s.guard.othersUnchanged?{scopeGuard:'explicit-others-unchanged'}:{})}};
}
export function stagingSheet(base,s,world){
 const pos=id=>world.actors.find(a=>a.id===id)?.p||world.activities?.objectCatalog?.[id]?.position||world.activities?.spaces?.residents?.[id]?.position;
 const anchor=s.precise[0]?.target,lead=leads[s.lead],place=places[s.place]?.[0];
 const id=[anchor,s.precise.length?base.focus.entityId:null,place].find(x=>x&&pos(x)),p=id&&pos(id);
 const imagery=s.literalPuppets?puppetOrder(s.imagery,'',s.literalPuppets):s.imagery.map(n=>puppetTags.includes(n)?n:({ghost:'smoke',giant:'mountain',fire:'light'})[n]).filter(Boolean);
 return {...base,scale:({one:'solo',two:'pair'})[s.scale]||s.scale,energy:s.energy,mood:s.mood,place:s.place,guard:s.guard,imagery,...(s.giant||s.imagery.includes('giant')?{giant:true}:{}),leads:[...new Set([...base.leads,...(lead?[lead]:[])])],focus:p?{x:p[0],y:p[1],entityId:id}:base.focus};
}
