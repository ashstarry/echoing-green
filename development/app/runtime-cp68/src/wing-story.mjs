import {momentWish,glassWind} from './season-moments.mjs';
import {BOOK,namedWings,linkedShow,everydayScene,secondaryChoice} from './wing-casting.mjs';
import {asideFor} from './aside-choice.mjs';
import {compileStaging,localStaging,shows} from './sheet-v2.mjs';

// The small theatres share the real folding drawer, viewing places and
// curtain timing. The audience and the rest of town keep their own lives.
export const wingScores={
 ...BOOK,
 railsky:{line:'The last train is crossing the Milky Way.',sky:'moonlit'},
 winter:{line:'Two little cable cars pass above the winter village.',sky:'golden'},
 garden:{line:'Paper flowers unfold and the wind wheels start to turn.',sky:'golden'},
 planet:{line:'A brass sun sets the little planets in motion.',sky:'moonlit'}
};
const stop=/不想|不要|別|别|取消|停止|不许|不用|只有|保持|除了|禁止|不下|不要再|留在原地|\b(?:no|without|not|never|stop|cancel|stay|keep|only|except|don['’]?t)\b/iu;
const wantSomeone=/stay(?: up)? with me|keep me company|(?:不想|不愿)(?:再|只|就)?(?:一个人|独自)|(?:don['’]?t want|hate|tired of)(?: to be| being| to walk| walking)? (?:alone|by myself)/i;
// "I can't sleep", "I'll never forget her", "特别开心", "停不下来": a feeling that happens to contain a word of refusal.
// Those phrases are read out before anything looks for a request to stop, to stay quiet or to leave things alone.
const feeling=new RegExp([
 String.raw`\b(?:can['’]?t|cannot|could ?n['’]?t|can not)(?: \w+)? (?:sleep|fall asleep|wait|stop (?:smiling|laughing|crying|thinking|dreaming|dancing|singing|talking|loving|missing)\b[^,.;!?]*)`,
 String.raw`\bi (?:do ?n['’]?t|do not|did ?n['’]?t) (?:(?:even|really) )?(?:know|care|understand|feel|think|have|believe|belong|remember|deserve|fit|expect)\b`,
 String.raw`\bi (?:do ?n['’]?t|do not|never) want (?:(?:this|it|the|today|summer|tonight)\b[^,.;!?]{0,24}\bend\b|to (?:grow up|go home|say goodbye|lose|forget|be forgotten))`,
 String.raw`\b(?:i|we|you|he|she|they|it)(?:['’]?(?:ll|ve|d|s|re))?(?: will| have| had| has)? never (?:forget|forgot|felt|been|thought|knew|known|seen|saw|had|got|met|give up|stop loving|said|told|came|learned)\b`,
 String.raw`\bnever (?:been|felt|better|give up|too late|alone)\b`,
 String.raw`\bno (?:place like|one\b|idea|longer|matter|more (?:exams?|work|school|homework|meetings?|deadlines?)|regrets?|school|work)`,
 String.raw`\b(?:if only|the only (?:one|person|thing)|only child|not only|quiet life|sleepless|sleepy|sleepover)\b`,
 String.raw`\b(?:(?:have|has|had|got|going|about|hard|time|want|wants|ready) to leave|(?:he|she|they|you|who|everyone|someone) (?:left|leaves?)|leave (?:home|town|work|school|the city|my job|early|tomorrow))\b`,
 String.raw`\bdo ?n['’]?t (?:give up|worry|cry|be (?:sad|afraid|scared)|forget (?:me|us))\b`,
 String.raw`睡不着|睡不好|睡不醒|没睡|失眠|特别|别人|别处|别墅|离别|告别|分别|道别|惜别|别(?:难过|伤心|怕|担心|放弃|灰心|哭|忘了我)|不要(?:放弃|难过|忘记我|离开我)|停不下来|忍不住|禁不住|停电|不停地?|取消了|只有(?:你|我|他|她|一个人|自己)|只要有你|安静不下来|不想(?:长大|分开|结束|回家|离开|说再见|忘记)`
].join('|'),'giu');
const plain=text=>String(text||'').replace(wantSomeone,' ').replace(feeling,' ');
const together=/陪.{0,9}(?:走|散步|逛)|[一二两]个?人.{0,6}(?:并肩|一起|散步)|并肩|一起走走|散散步|walk.{0,18}(?:with|together|beside|alongside)|stroll.{0,18}(?:together|with)|side by side|company.{0,10}walk/i;
const sea=/鲸|大海|海浪|远海|\b(?:whale|whales|ocean|sea|sailboats?)\b/i;
export function wingFor(text,stage={}){
 const t=String(text||'');
 if(stop.test(plain(t)))return null;
 const named=namedWings.find(([,pattern])=>pattern.test(t));if(named)return named[0];
 const skyTrain=/银河.{0,6}(?:火车|夜车|列车|电车|铁道)|星.{0,5}(?:铁道|列车|电车)|(?:列车|铁道|电车).{0,8}(?:夜空|星|银河|天上)|\b(?:night train|sky train|star express|star train|galaxy express|starlight express)\b/i;
 if(skyTrain.test(t)||(/train|tram|railway|locomotive/i.test(t)&&/stars?|milky way|galaxy|celestial|across the sky|clouds?/i.test(t)))return 'railsky';
 if(/缆车|雪山|雪谷|雪村|索道|富士山|cable.?cars?|funicular|snowy (?:village|mountains?|valley|peaks?)|gondolas?|mount fuji|alpine/i.test(t))return 'winter';
 if(/行星|星轨|星系|环游宇宙|太阳系|星空仪|天体|土星|星球|宇宙|银河|planet\w*|saturn|solar system|orbit\w*|cosmos|orrery|milky way|galax(?:y|ies)|constellations?/i.test(t))return 'planet';
 if(/风车|纸花园|风之庭|花海|花园里|花田|蝴蝶|pinwheel|windmill|butterfl(?:y|ies)|garden of (?:paper|wind)|paper garden|meadow|field of flowers/i.test(t))return 'garden';
 if(/鲸|whales?/i.test(t))return 'gull';
 if(sea.test(t)&&stage.show==='far_sea')return 'sea';
 // A combination in the model output can also supply the missing noun.
 const motifs=new Set(stage.imagery||[]);
 if(motifs.has('train')&&motifs.has('star'))return 'railsky';
 return null;
}
// Keep the model's main stage if it already fits. A side performance
// never changes its cast, time of day or weather.
function mainScene(plan,show,current){
 const old=plan.staging;
 if(old?.show===show&&old.reading!=='noise'&&plan.items?.length&&!old.precise?.length)return plan;
 const template=old||localStaging('Let us celebrate.',current);
 const def=shows[show];
 const scene={...template,...def.defaults,show,reading:'request',place:def.place,
  scale:show==='homecoming'||show==='paper_note'?'two':show==='music'||show==='rest'?'few':'town',
  imagery:[],precise:[],literals:[],literalPuppets:[],lead:'anyone_nearby',line:undefined,
  runnerUp:null,giant:false,link:undefined,wing:undefined};
 delete scene.line;delete scene.link;delete scene.wing;
 const p=compileStaging(scene,current);p.resolution.localArrangement=true;
 return p;
}
function duet(main,name,explicit){
 return {...main,echo:{name,explicit},resolution:{...main.resolution,drawer:name}};
}
// The side stage answers every wish that is not a request for less, for one thing only, or for things to stay as they are.
const less=/安静|别吵|不要|別|别|取消|停|不许|不用|只有|只要|保持|除了|禁止|仅|晚安|睡|\b(?:no|without|never|stop|cancel|only|except|don['’]?t|keep (?:the|it|this|that|everything|things|all)|as it is|quiet|silence|silent|hush|leave|good ?night|asleep|sleep)\b/iu;
const refuses=(text,s)=>s?.source==='model'&&s.aside?.length?/不要|別|别|取消|停|只有|保持|除了|禁止|\b(?:without|stop|cancel|only|except|don['’]?t|leave|keep (?:the|it|this|that|everything|things|all)|as it is)\b/iu.test(text):less.test(text);
export function stageReply(plan,text,current={}){
 const out=arrangeReply(plan,text,current),s=out?.staging;
 if(!out||!text||['refused','keep','no_change'].includes(out.status)||s?.reading==='still'||s?.reading==='refusal'||s?.show==='stillness'||s?.precise?.length||
    s?.guard?.othersUnchanged||s?.guard?.lightsUnchanged||s?.guard?.weatherUnchanged||out.resolution?.scopeGuard==='explicit-others-unchanged'||['shadow','sea'].includes(out.pieceKind)||s?.wing)return out;
 if(out.echo)return {...out,echo:{...out.echo,ranked:asideFor(out,text,current,out.echo.name)}};
 if(refuses(plain(text),s))return out;
 const ranked=asideFor(out,text,current);
 return ranked.length?{...out,echo:{name:ranked[0],explicit:false,auto:true,ranked}}:out;
}
function arrangeReply(plan,text,current={}){
 const s=plan?.staging,companyWanted=wantSomeone.test(text||'');
 if(!plan||!text||['refused','keep'].includes(plan.status)||s?.reading==='refusal'||
    s?.guard?.othersUnchanged||s?.guard?.lightsUnchanged||s?.guard?.weatherUnchanged||
    plan.resolution?.scopeGuard==='explicit-others-unchanged')return plan;
 if(stop.test(plain(text))){
  // Only act on a clearly affirmative, separate clause. "No dancing,
  // just tea" is an invitation for tea, not an invitation to the dance.
  const clauses=text.split(/[，,。.;；!?！？]/u).map(x=>x.trim()).filter(Boolean);
  const declined=clauses.filter(x=>stop.test(x));
  const ask=clauses.filter(x=>!stop.test(x)).join(' ');
  if(declined.some(x=>/跳舞|舞会|烟花|花火|表演|danc|fireworks?|show/i.test(x))&&
     /喝.*茶|杯.*茶|泡茶|\btea\b/i.test(ask)&&!declined.some(x=>/茶|\btea\b/i.test(x)))
    return mainScene(plan,'tea',current);
  if(declined.some(x=>/打雷|闪电|thunder|lightning/i.test(x))&&
     /细雨|小雨|雨小|毛毛雨|drizzle|light rain/i.test(ask))return mainScene(plan,'umbrella_bloom',current);
  // A rejected spectacle followed by a clear, separate positive wish.
  // Never bring the drawer out on a negative or preservation clause.
  if(/(?:不要|别放|no |without).{0,6}(?:烟花|花火|fireworks)[，,。.;；]/i.test(text)&&/(?:看星星|看星光|look at (?:the )?stars)/i.test(text))
   return mainScene(plan,'rest',current);
  return plan;
 }
 let variant=wingFor(text,s);
 const animateSubject=variant&&/(?:butterfl(?:y|ies)|firefl(?:y|ies)|jellyfish|stars?|蝴蝶|萤火虫|水母|星星).{0,16}(?:跳舞|起舞|dance|dancing)/i.test(text);
 const primary=animateSubject&&!/town|people|everyone|小镇|大家|街坊/i.test(text)?null:linkedShow(text);
 // A specific guitarist is fully compatible with a named backing band.
 // Preserve the two explicit parts even if the model called the first
 // one a solo. An actual "only" or "leave everyone else" already exited.
 const backing=variant==='band'&&primary==='music'&&s?.precise?.length&&
  s.precise.every(i=>i.target==='resident.musician'&&i.action==='play_music');
 if(variant&&primary&&variant!=='sea'&&(!s?.precise?.length||backing)){
  return duet(mainScene(plan,primary,current),variant,true);
 }
 // A free surprise after a storm should use the wet street it inherited.
 // Do not cast a kite flying scene and ask the rain to stay at the same time.
 if(!variant&&!s?.precise?.length&&s?.show==='play'&&s.weather==='rain'&&
    !/伞|umbrella|小雨云|little cloud|鸭|duck|狐狸|fox/i.test(text)){
  if(/雨|rain|showers?/i.test(text))return mainScene(plan,'umbrella_bloom',current);
  if(/惊喜|随便|随意|来点新鲜|意外|surprise|anything|something new|something different/i.test(text)){
   const next=mainScene(plan,'morning',current);
   next.resolution.rainbow=true;
   return next;
  }
  const fresh=compileStaging({...s,weather:'clear'},current);
  fresh.resolution.localArrangement=true;
  return fresh;
 }
 // A passing reference to a garden or a train should not replace the town.
 if(variant==='garden'&&/花园里/.test(text)&&!/(纸花园|花海|风车|蝴蝶|花田)/.test(text))variant=null;
 const tinyCloud=/小雨团|小雨云|小云|little cloud|tiny cloud|small cloud/i.test(text)&&/逛|走|去|散步|飘|挪|转|花园|温室|浇|stroll|wander|move|roam|float|garden|market|flowers/i.test(text);
 if(!variant&&tinyCloud){
  const action=/花园|温室|花圃|浇|garden|flower|greenhouse/i.test(text)?'garden':/摊|市集|夜市|餐厅|market|stall/i.test(text)?'market':'wander';
  return {...plan,status:'change',items:[{kind:'macro',target:'cloud',action}],
   staging:null,event:null,pieceKind:null,summary:({garden:'A little cloud waters the garden.',market:'A cloud stops by the market.',wander:'A small cloud wanders across the square.'})[action]+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice:'cloud',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 if(!variant&&!primary&&(!s?.precise?.length||s.precise.every(i=>/^(animal\.duck_|bird\.paper_bird_)/.test(i.target)))&&/(?:鸭子|小鸭|水鸭|鴨子|\bduck(?:s|lings?)?\b)/i.test(text)&&
    !/(?:睡|停|休息|别动|rest|stay|sleep|still|go away)/i.test(text)){
  const feed=current.weather!=='rain'&&/喂|饿|feed|hungry|crumb/i.test(text);
  return {...plan,staging:null,status:'change',event:null,pieceKind:null,items:[
   {kind:'macro',target:'pond',action:'swim'},
   {kind:'resident',target:'resident.water_visitor',action:feed?'feed_pond':'look_pond'}],
   summary:'Two little ducks paddle up to the bridge.'+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice:'duckCall',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 if(!variant&&!primary&&/归巢|回窝|归鸟|燕子|飞回家|鸟.{0,8}(?:落|回家|房顶|停)|(?:birds?|swallows?).{0,28}(?:land|nest|roost|perch|roof|home)/i.test(text)&&
    /飞鸟|小鸟|鸟儿|鸟|燕|\b(?:birds?|swallows?)\b/i.test(text)&&!/飞过|fly over/i.test(text)){
  return {...plan,staging:null,status:'change',event:null,pieceKind:null,items:[{kind:'macro',target:'birds',action:'fly'}],
   summary:'Two paper birds settle on the eaves of the station.'+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice:'eaves',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 // A borrowed umbrella is a hand-to-hand exchange. Ordinary rain
 // and town-wide requests still use the full shelter and weather scene.
 // In “把伞落在家里”, home describes the missing umbrella’s location.
 const leftBehind=/[伞傘]我?[给給也又都]?(?:忘[记記]?了?[带帶]|[没沒]有?[带帶]|(?:落|忘|[遗遺]忘|[丢丟])了?在了?我?(?:家|屋|房[间間]|宿舍|[学學]校|公司|[办辦]公室|店[里裡]|[车車]上))/u.test(text);
 const shared=leftBehind||/借.{0,7}伞|忘.{0,6}伞|没带伞|伞.{0,5}(?:一起|同撑|陪)|同撑.{0,6}伞|共.{0,4}伞|一把伞.{0,5}两个人|share.{0,9}umbrella|(?:borrow|forgot|lend|left|lost).{0,14}umbrella/i.test(text);
 const walkInRain=/(?:雨|rain|drizzle)/i.test(text)&&together.test(text);
 if(!variant&&(shared||walkInRain)&&(!primary||primary==='umbrella_bloom')&&
   !/(?:全镇|所有人|大家|街坊们|车站|末班车|火车|电车|everyone|all the|whole|train|tram|station|snow|雪)/i.test(text)){
  return {...plan,items:[{kind:'macro',target:'craft',action:'umbrella'}],staging:null,status:'change',event:'umbrella_walk',pieceKind:null,
   summary:'One umbrella, just wide enough for two.'+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice:'umbrella_walk',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 const soloFox=/(fox|狐狸)/i.test(text)&&/(hello|greet|wave|say hi|wag|paw|make (?:a |new )?friends?|play with|招呼|打个招呼|你好|摇尾|握手|交(?:个|一个|些)?新?朋友|做朋友|认识.{0,3}朋友|陪.{0,4}玩)/i.test(text);
 const company=(companyWanted||together.test(text)||/想有人陪|想找个伴|能陪陪我|陪(?:我|陪我)(?:坐|待|聊)|陪我一会|(?:sit|stay(?: up)?|hang out) (?:here |a while )?with me|need (?:a little |some )?company/i.test(text))&&!/(雨|伞|雪|fireworks|rain|umbrella|snow|花火|放烟花)/i.test(text);
 const note=/(tree|branch|枝|树)/i.test(text)&&/(wish|hang|note|tie|思念|愿|纸笺|挂)/i.test(text);
 if(!variant&&(soloFox||company||note)&&!/(everyone|whole town|全镇|所有人)/i.test(text)){
  const action=soloFox?{kind:'object',target:'animal.garden_fox',action:'greet'}:
   company?{kind:'macro',target:'craft',action:'company'}:{kind:'macro',target:'paper',action:'hang'};
  const items=[action],choice=soloFox?'fox':company?'company_walk':'paper_hang';
  const line=soloFox?'A fox runs over to say hello.':company?'Two neighbours fall into step.':'A little note goes up in the branches.';
  return {...plan,items,staging:null,status:'change',event:soloFox?null:choice,pieceKind:null,
   summary:line+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice,localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 if(!variant&&!s?.precise?.length&&!primary&&!s?.link){
  if(/风铃|風鈴|wind chimes?|f[uū]rin/i.test(text))return mainScene(plan,'rest',current);
  if(glassWind.test(text)&&!everydayScene(text))return mainScene(plan,'rest',current);
  if(/喂.{0,7}鱼|投喂.{0,5}池塘|feed.{0,18}(?:koi|fish)/i.test(text)&&current.weather!=='rain'){
   return {...plan,staging:null,items:[{kind:'resident',target:'resident.water_visitor',action:'feed_pond'}],
    status:'change',event:null,pieceKind:null,summary:'The fish follow the crumbs by the bridge.'+(s?.source==='local'?' (guessing)':''),
    resolution:{...plan.resolution,choice:'feed_pond',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
  }
  if(/明天.{0,9}(?:更好|好起来|好一点)|愿.*明天|better tomorrow|tomorrow.*better/i.test(text)&&!/(雪|风|雨|rain|snow|storm)/i.test(text))
   return mainScene(plan,'morning',current);
  // A visitor can ask the birds directly. Keep this separate from
  // lanterns or an unrelated full-town gathering.
  if(/(?:鸟|小鳥|birds?|swallows?)/i.test(text)&&/(?:飞|去哪里|哪里去|翅膀|fly|flap|glide|flight|where|soar)/i.test(text)&&
     !/(?:归巢|回家|鸟巢|落地|降落|栖息|sleep|nest|land on|come home)/i.test(text)){
   return {...plan,staging:null,items:[{kind:'macro',target:'birds',action:'fly'}],status:'change',event:null,pieceKind:null,
    summary:'The paper birds fly over the rooftops.'+(s?.source==='local'?' (guessing)':''),
    resolution:{...plan.resolution,choice:'flock',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
  }
  if(/积雪|下点雪|下场雪|飘点雪|满是雪|snow on|snowy rooftops|blanket of snow/i.test(text))return mainScene(plan,'paper_snow',current);
  if(/海边|大海|海浪|ocean|seaside|\b(?:beach|sea|shore)\b/i.test(text)&&!/(?:雨|雪|snow|rain)/i.test(text))return mainScene(plan,'far_sea',current);
  // Food gives the market its cue, unless someone is waiting with
  // dinner at home. The invitation belongs at a family doorway.
  if(/回家.{0,8}(吃|开饭|晚饭|午饭)|家里.{0,6}等.{0,5}(饭|吃)|饭.{0,6}等.{0,6}回家|home (?:for|to have|in time for) (?:a |some )?(?:supper|dinner|lunch|breakfast)|(?:dinner|supper|lunch|meal).{0,17}at home/i.test(text))
   return mainScene(plan,'homecoming',current);
  if(/吃点|开饭|晚饭|饭香|菜香|香味|吃碗|饿了|肚子.*(?:咕|饿)|想吃|吃饭|夜宵|宵夜|something to eat|bite to eat|starving|\bdinner\b|\bhungry\b/i.test(text)&&!/(?:茶|tea|给.*吃)/i.test(text))return mainScene(plan,'market',current);
  if(/想念|怀念|有点想(?:妈妈|爸爸|奶奶|外婆|你)|miss (?:my |you)/i.test(text)&&!/(?:春|夏|秋|冬|雪|雨|樱花|红叶|枫叶|summer|autumn|maple|winter|spring|rain|海边|train|bus|地铁|车)/i.test(text))return mainScene(plan,'paper_note',current);
 }
 if(!variant&&!s?.precise?.length&&s?.show!=='stillness'){
  const tag=momentWish(text);
  if(tag==='rainbow'&&(!primary||primary==='umbrella_bloom'))return mainScene(plan,'morning',current);
  if(!primary&&tag==='maple'){
   const items=['craft:leaves','day_phase:dusk','breeze:gentle','light:warm'].map(k=>{
    const [target,action]=k.split(':');return {kind:'macro',target,action};
   });
   return {...plan,items,status:'change',event:'leaf_sweep',staging:null,pieceKind:null,
    summary:'The neighbours gather the maple leaves.'+(s?.source==='local'?' (guessing)':''),
    resolution:{...plan.resolution,choice:'leaf_sweep',localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
  }
  if(!primary&&tag==='comets'&&s?.show!=='paper_note')return mainScene(plan,'sky_lanterns',current);
  if(!primary&&tag==='stillWater'&&/(安静|歇一会|休息|晚安|想睡|入睡|睡不着|失眠|good ?night|sleep|slumber|quiet|peace and quiet)/i.test(text))return mainScene(plan,'rest',current);
  const everyday=everydayScene(text);
  if(everyday){
   const [main,second]=everyday;
   const first=primary||main;
   if(first==='rest'&&second==='reef'){
    const quiet=mainScene(plan,'rest',current);
    const items=quiet.items.filter(i=>i.target!=='breeze'&&i.target!=='pond');
    items.push({kind:'macro',target:'breeze',action:'lively'},{kind:'macro',target:'pond',action:'swim'});
    return duet({...quiet,items,summary:'The breeze reaches the pond.'+(s?.source==='local'?' (guessing)':'')},second,false);
   }
   if(!primary||main===primary){
    return duet(mainScene(plan,first,current),second,false);
   }
  }
  // Use model-selected imagery to add occasional echoes, too.
  const choice=secondaryChoice(text,s?.show,s);
  if(choice&&!['shadow','sea'].includes(plan.pieceKind))return duet(plan,choice,false);
 }
 if(!variant||variant==='sea')return plan;
 const opts=wingScores[variant];
 const template=s||localStaging('Could the sea come to town?',current);
 const scene={...template,...shows.far_sea.defaults,show:'far_sea',scale:'town',reading:'request',wing:variant,
  place:'pond',line:opts?.line||'A whale rises through the paper waves.',lead:'anyone_nearby',runnerUp:null,
  sky:opts?.sky||'moonlit',precise:[],literals:[],literalPuppets:[],imagery:[],giant:false,link:undefined};
 delete scene.link;
 const arranged=compileStaging(scene,current);
 arranged.resolution.localArrangement=true;
 arranged.resolution.wing=variant;
 return arranged;
}
