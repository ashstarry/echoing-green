// A drawer is a single owned prop of the current turn. A name can ask for
// the drawer directly. An association is only a suggestion and can be skipped.
export const BOOK={
 fair:{sky:'moonlit',line:'The fair lights up, one carriage at a time.'},
 firefly:{sky:'moonlit',line:'Fireflies gather above a lacquer bridge.'},
 balloon:{sky:'golden',line:'The post sets sail under three silk balloons.'},
 mill:{sky:'golden',line:'A mountain stream turns the mill wheel.'},
 reef:{sky:'moonlit',line:'Tiny jellyfish drift through the coral.'},
 band:{sky:'festival',line:'Three woodland drummers take the stage.'}
};
export const namedWings=[
 ['fair',/摩天轮|游乐园|游艺场|ferris wheel|amusement park|funfair|fairground/i],
 ['mill',/水车|水磨坊|瀑布|水碓|water ?wheel|waterfall|water ?mill|mill (?:beside|by|on)/i],
 ['reef',/水族馆|海底|水母|珊瑚|深海|海洋馆|海葵|\b(?:aquarium|underwater|jellyfish|coral|reef|seabed|sea floor|deep sea)\b/i],
 ['firefly',/萤火|螢火|流萤|流螢|firefl(?:y|ies)|lightning bugs?|glow.?worms?/i],
 ['balloon',/热气球|熱氣球|气球|云中邮局|浮空艇|飞船|\b(?:balloons?|airship|zeppelins?)\b/i],
 ['band',/森林音乐会|森林乐[团队]|(?:小?动物|兔子|小熊)(?:乐[团队]|打鼓|鼓手)|(?:woodland|forest|animals?|rabbit|bear).{0,16}(?:band|drum|orchestra|concert)|动物.{0,6}奏乐/i]
];
const linkedMain=[
 ['fireworks',/烟花|花火|焰火|fireworks?|shower of sparks/i],
 ['market',/夜市|晚市|摆摊|排队买|肚子饿|肚子.*咕噜|hungry|(?:night |street )?market|food stalls?/i],
 ['music',/吉他|音乐响|弹一曲|奏一曲|play (?:a song|music)|guitar|sing along/i],
 ['umbrella_bloom',/下雨|雨里|雨天|雨中|一场雨|落雨|雨声|\brain(?:ing|s|y)?\b|downpour/i],
 ['paper_snow',/下雪|降雪|飘雪|雪花|snowfall|snowing|let it snow/i],
 ['bon_dance',/跳舞|共舞|跳支舞|\bdanc(?:e|ing)\b/i]
];
export const linkedShow=text=>linkedMain.find(([,pattern])=>pattern.test(text))?.[0];
// Everyday descriptions of a feeling or circumstance. The first match
// determines the main action. Only some of those actions get an echo.
const everyday=[
 ['homecoming','railsky',/下班.{0,8}(?:晚|累|迟|回家)|(?:工作|公司).{0,6}很晚|加班|错过.{0,4}(?:末班车|最后一班)|晚归|夜班|working late|miss(?:ed|ing)? (?:the |my )?last (?:bus|train|tram)|late (?:night|shift)|(?:got|getting|get) off work|overtime|long commute|missed the bus home/i],
 ['rest','reef',/凉快|太热|乘凉|热得|好热|热死|避暑|酷暑|\btoo hot\b|scorcher|cool (?:off|down)|beat the heat|sweltering|melting out/i],
 ['spring','balloon',/放个?假|透透?气|出门散心|出去旅行|散散心|好想出去|想出去玩|想去旅行|闷坏|fresh air|take a trip|vacation|day off|holiday away|need a break|get out of town|want to travel/i],
 ['lantern_night','firefly',/夏.{0,7}(?:夜|晚)|纳凉|虫鸣|蝉鸣|仲夏|晚风吹|summer (?:evening|night|breeze)|midsummer|crickets? (?:outside|at night)|evening breeze/i],
 ['market','fair',/周末|带孩子.{0,6}玩|有个派对|过节|庙会|逛街|赶集|痛快玩|weekend|day out|take the kids|carnival|night out|street fair/i],
 ['music','band',/听首歌|听点歌|放首.{0,4}歌|欢快的曲子|来点音乐|音乐.{0,6}热闹|摇滚|节奏感|合奏|伴奏|乐队|upbeat|cheerful (?:music|tune)|play something cheerful|live music|a concert|jam session|a catchy tune|something to dance to/i],
 ['umbrella_bloom','mill',/大雨|暴雨|雨下得.{0,4}大|雨真大|雨好大|雨声|雨不停|雨一直|下个不停|pouring|downpour|raining hard|sound of rain|rain on the roof|heavy rain/i],
 ['fireworks','fair',/生日|祝寿|岁.{0,8}祝福|值得庆祝|考上|毕业|升职|好消息|birthday|graduat(?:e|ion)|good news|got the job|promotion/i],
 ['spring','garden',/春游|春风|踏青|赏花|樱花季|spring breeze|cherry blossom season|take a picnic|picnic in/i]
];
export function everydayScene(text){
 const choices=everyday.filter(([, ,pattern])=>pattern.test(text));
 if(choices.length>1&&/周末|weekend/i.test(text))return choices.find(([kind])=>kind==='market')||choices[0];
 return choices[0];
}
// When the model itself gives a relevant theme or pairing, a detail can be
// enough. Ordinary weather or service commands alone stay on the main stage.
export function secondaryChoice(text,show,stage={}){
 const tags=new Set(stage.imagery||[]);
 if(show==='music'&&(tags.has('song')||/歌声|琴声|吉他手|guitarist|melody|sing together/i.test(text)))return 'band';
 if(show==='umbrella_bloom'&&(tags.has('river')||/屋檐|滴答|溪|雨天|drip|stream|roof/i.test(text)))return 'mill';
 if(show==='paper_snow'&&(tags.has('mountain')||/滑雪|白茫茫|holiday|mountains?|slopes?|skiing/i.test(text)))return 'winter';
 if(show==='lantern_night'&&(tags.has('star')||/微光|晚风|河边|沿岸|twinkle|riverside|riverbank/i.test(text)))return 'firefly';
 if(show==='market'&&(tags.has('festival')||/节日|热闹|周末|busy|crowd|festival|lively/i.test(text)))return 'fair';
 if(show==='spring'&&(tags.has('wind')||/风筝|风吹|breeze|windy/i.test(text)))return 'garden';
 if(show==='rest'&&(/海边|海底|水里|潮水|tide|under the waves/i.test(text)||tags.has('fish')))return 'reef';
 if(show==='morning'&&(tags.has('bird')||/阳光|晴空|blue sk(y|ies)|sunny/i.test(text)))return 'balloon';
 if(show==='sky_lanterns'&&(tags.has('star')||/星光|许个愿|星星|starlight|bright stars/i.test(text)))return 'planet';
 if(show==='homecoming'&&(tags.has('train')||stage.lead==='tram'))return 'railsky';
 return null;
}
// How many turns the same theatre rests after it has been out. Another one takes its place meanwhile.
export const QUIET_TURNS=3;
export function bookDrawer(s,q,plan){
 if(!s.wishMemory||q.source==='resume'||q.source==='opening'||q.staging?.show==='stillness')return;
 const m=s.wishMemory.drawer??={turn:0,previous:null,used:{}};
 m.turn++;
 const request=plan?.echo;
 const direct=q.selectedPiece==='sea'||q.pieceKind==='sea';
 if(direct&&!request){
  const name=q.staging?.wing||'sea';
  m.previous=m.turn;m.used[name]=m.turn;return;
 }
 if(!request||direct||q.scoped||q.staging?.guard?.othersUnchanged||s.retiringPiece)return;
 const {explicit=false,auto=false}=request,rested=k=>m.used[k]==null||m.turn-m.used[k]>QUIET_TURNS;
 const name=explicit?request.name:(request.ranked||[request.name]).find(rested);
 if(!name)return;
 if(!Object.hasOwn(BOOK,name)&&!['railsky','garden','winter','planet','gull','sea'].includes(name))return;
 const late=q.staging?.show==='homecoming';
 const delay=late?6.8:1.22;
 const duration=late?13.1:q.staging?.show==='music'?13.2:17;
 const start=q.activeAt+delay;
 q.accent={id:q.id+'/accompaniment',kind:'sea',start,end:start+duration,
  support:true,...(auto||name!==request.name?{auto:true}:{}),lead:q.staging?.show,sea:{variant:name==='sea'?undefined:name,fish:name==='gull'?0:3,whale:name==='gull',boats:0}};
 m.previous=m.turn;m.used[name]=m.turn;
}
export function dismissDrawer(s,q){
 const p=q.accent;
 if(!p||p.end<=s.time)return;
 if(s.time<=p.start){delete q.accent;return;}
 if(p.end-s.time>6){p.close=s.time;p.end=s.time+2.4;}
}
