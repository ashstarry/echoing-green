import {compileStaging,localStaging,shows} from './sheet-v2.mjs';

// The small theatres share the real folding drawer, viewing places and
// curtain timing. The audience and the rest of town keep their own lives.
export const wingScores={
 railsky:{line:'The last train is crossing the Milky Way.',sky:'moonlit'},
 winter:{line:'Two little cable cars pass above the winter village.',sky:'golden'},
 garden:{line:'Paper flowers unfold and the wind wheels start to turn.',sky:'golden'},
 planet:{line:'A brass sun sets the little planets in motion.',sky:'moonlit'}
};
const stop=/不想|不要|別|别|取消|停止|不许|不用|只有|保持|除了|禁止|不下|不要再|留在原地|\b(?:no|without|not|never|stop|cancel|stay|keep|only|except|don['’]?t)\b/iu;
const together=/陪.{0,9}(?:走|散步|逛)|[一二两]个?人.{0,6}(?:并肩|一起|散步)|并肩|一起走走|散散步|walk.{0,18}(?:with|together|beside|alongside)|stroll.{0,18}(?:together|with)|side by side|company.{0,10}walk/i;
const sea=/鲸|大海|海浪|远海|\b(?:whale|whales|ocean|sea|sailboats?)\b/i;
export function wingFor(text,stage={}){
 const t=String(text||'');
 if(stop.test(t))return null;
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
 if(motifs.has('snow')&&motifs.has('mountain'))return 'winter';
 if(motifs.has('flower')&&motifs.has('butterfly'))return 'garden';
 return null;
}
export function stageReply(plan,text,current={}){
 const s=plan?.staging;
 if(!plan||!text||stop.test(text)||['refused','keep'].includes(plan.status)||s?.reading==='refusal'||
    s?.guard?.othersUnchanged||s?.guard?.lightsUnchanged||s?.guard?.weatherUnchanged||
    plan.resolution?.scopeGuard==='explicit-others-unchanged')return plan;
 const variant=wingFor(text,s);
 const soloFox=/(fox|狐狸)/i.test(text)&&/(hello|greet|wave|say hi|wag|paw|招呼|打个招呼|你好|摇尾|握手)/i.test(text);
 const company=together.test(text)&&!/(雨|伞|雪|fireworks|rain|umbrella|snow|花火|放烟花)/i.test(text);
 const note=/(tree|枝|树)/i.test(text)&&/(wish|hang|note|tie|思念|愿|纸笺|挂)/i.test(text);
 if(!variant&&(soloFox||company||note)&&!/(everyone|whole town|全镇|所有人)/i.test(text)){
  const action=soloFox?{kind:'object',target:'animal.garden_fox',action:'greet'}:
   company?{kind:'macro',target:'craft',action:'company'}:{kind:'macro',target:'paper',action:'hang'};
  const items=[action],choice=soloFox?'fox':company?'company_walk':'paper_hang';
  const line=soloFox?'A fox runs over to say hello.':company?'Two neighbours fall into step.':'A little note goes up in the branches.';
  return {...plan,items,staging:null,status:'change',event:soloFox?null:choice,pieceKind:null,
   summary:line+(s?.source==='local'?' (guessing)':''),
   resolution:{...plan.resolution,choice,localArrangement:true,musicUnchanged:!!s?.guard?.musicUnchanged}};
 }
 if(!variant||variant==='sea')return plan;
 const opts=wingScores[variant];
 const template=s||localStaging('Could the sea come to town?',current);
 const scene={...template,...shows.far_sea.defaults,show:'far_sea',scale:'town',reading:'request',wing:variant,
  place:'pond',line:opts?.line||'A whale rises through the paper waves.',lead:'anyone_nearby',runnerUp:null,
  sky:opts?.sky||'moonlit',precise:[],literals:[],literalPuppets:[],imagery:[],giant:false,link:undefined};
 const arranged=compileStaging(scene,current);
 arranged.resolution.localArrangement=true;
 arranged.resolution.wing=variant;
 return arranged;
}
