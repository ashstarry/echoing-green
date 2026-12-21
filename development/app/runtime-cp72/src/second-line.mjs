import {compileStaging,shows} from './sheet-v2.mjs';

// Resolve short replies against the single preceding performance. No extra
// network turn. Follow-up suggestions remain editable, ordinary user words.
const invitations={
 paper_note:['They’re coming home.','想念的人回来了。'],
 homecoming:['Let’s have dinner together.','一起吃顿饭吧。'],
 umbrella_bloom:['It’s over. Everyone out!','雨停了，大家都出来吧。'],
 far_sea:['Take that breeze to the flowers.','让海风吹开镇上的花。'],
 paper_snow:['Something warm for them.','给大家来点暖和的。'],
 train:['Leave a light for them.','给晚归的人留一盏灯。'],
 market:['Let’s dance after dinner.','吃完饭，大家跳支舞吧。'],
 lantern_night:['Send those wishes to the sky.','把心愿送上天空。']
};
const kinds={paper_hang:'paper_note',snow:'paper_snow',rain:'umbrella_bloom',lantern:'lantern_night',festival:'fireworks',sea:'far_sea',supper:'market'};
export function showOf(q){
 const kind=q?.expectedSceneKind;
 return q?.staging?.show||kinds[kind]||kind;
}
export function priorAct(s){
 const q=s.inputSession,from=showOf(q);
 if(!q||q.staging?.wing&&!['sea','gull'].includes(q.staging.wing)||!Object.hasOwn(invitations,from)||q.scoped||q.fallback||q.staging?.guard?.othersUnchanged||
   !Number.isFinite(q.activeAt)||s.time-q.activeAt>150||s.time<q.activeAt||
   ['aborted','unchanged','no_response','failed'].includes(q.outcome))return null;
 const prior={id:q.id,from};
 if(from==='lantern_night')prior.aloft=q.pieceKind==='sky'||s.setPiece?.kind==='sky';
 if(from==='paper_note'){
  const note=s.paperWorld?.notes?.find(n=>n.location==='anchor'&&n.created>=q.activeAt-.1&&n.anchor);
  if(!note)return null;
  prior.note=note.id;prior.actor=note.author;
 }else if(from==='homecoming'){
  prior.actor=s.neighborhoodWorld?.jobs?.find(j=>['home_return','home_arrive'].includes(j.recipe))?.actor;
 }
 return prior;
}
const nextAct={paper_note:'homecoming',homecoming:'market',umbrella_bloom:'dawn',
 far_sea:'spring',paper_snow:'tea',train:'homecoming',market:'dance',lantern_night:'night'};
export function nextLine(previous){
 const pair=previous?.aloft?['Dance under the lanterns.','趁着灯火，大家跳支舞吧。']:previous&&invitations[previous.from];
 return pair?{id:'reply-'+previous.from,act:previous.aloft?'dance':nextAct[previous.from],words:true,en:pair[0],zh:pair[1]}:null;
}
const independent=/不要|不想|先别|只有|保持|除了|[不没別别]|\b(?:no|not|never|only|except|without|stop|keep|don['’]?t|can['’]?t|stay|but)\b/iu;
const comeHome=/回来|回家|到家|归来|接[她他]|留一盏灯|接站|\b(?:back|welcome|arriv(?:ed|ing)|home|door|light for)\b/i;
function sequel(from,t){
 switch(from){
  case 'paper_note':case 'train':
   if(comeHome.test(t))return 'homecoming';
   break;
  case 'homecoming':
   if(/吃饭|吃顿|晚饭|开饭|吃点|饭桌|\b(?:dinner|supper|eat|table for|a meal)\b/i.test(t))return 'market';
   break;
  case 'umbrella_bloom':
   if(/雨停|放晴|都出来|天晴|出来玩|伞收|收伞|\b(?:all clear|sun(?:shine)? is out|come (?:back )?out|clear up|everyone out|rain.{0,14}(?:over|stopped|gone))\b/i.test(t))return 'morning';
   break;
  case 'far_sea':
   if(/春天|吹开|开花|花开|花园|\b(?:garden|flowers|spring|blossom|bloom)\b/i.test(t))return 'spring';
   break;
  case 'paper_snow':
   if(/暖和|热的|热茶|暖暖|\b(?:warm|hot tea|tea|warmth)\b/i.test(t))return 'tea';
   break;
  case 'market':
   if(/跳舞|跳支舞|共舞|\b(?:dance|dancing)\b/i.test(t))return 'bon_dance';
   break;
  case 'lantern_night':
   if(/跳舞|跳支舞|共舞|\b(?:dance|dancing)\b/i.test(t))return 'bon_dance';
   if(/飞上|升空|放飞|送上天空|孔明灯|\b(?:sky|float up|let them fly)\b/i.test(t))return 'sky_lanterns';
 }
 return null;
}
export function connectWords(plan,words,prior,current={}){
 const a=plan?.staging;
 if(!a||!prior||a.show==='stillness'||a.guard?.othersUnchanged||a.guard?.lightsUnchanged||
   a.guard?.weatherUnchanged||a.guard?.musicUnchanged||a.precise?.length||a.literals?.length||
   plan.status==='refused'||plan.status==='keep'||a.reading==='refusal')return plan;
 const t=words.trim();
 if(!t||t.length>96||independent.test(t))return plan;
 const to=sequel(prior.from,t);
 if(!to)return plan;
 // Preserve an independent explicit destination. A short pronoun reply
 // can be ambiguous to the model, so only the recognized pairs can redirect.
 const explicit=/烟花|花火|狐狸|下雪|下雨|吉他|龙|下班|\b(?:dragon|guitar|fox|snowfall|fireworks?|storm)\b/i;
 if(a.show!==to&&explicit.test(t))return plan;
 const link={from:prior.from,to,actor:prior.actor,note:prior.note,selected:a.show};
 if(a.show===to)return {...plan,staging:{...a,link}};
 const def=shows[to];
 const stage={...a,...def.defaults,show:to,place:def.place,imagery:[],literalPuppets:[],lead:'anyone_nearby',giant:false,
  precise:[],literals:[],line:undefined,runnerUp:null,reading:'request',link};
 const next=compileStaging(stage,current);
 next.resolution.contextual=true;
 return next;
}
