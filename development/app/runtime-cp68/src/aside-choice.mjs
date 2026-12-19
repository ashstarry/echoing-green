// CP68: every wish can bring a second, smaller answer from the side stage. Jev is asked directly which one belongs to
// the sentence (question "aside"); without that answer (an older server, a dropped connection) the scene it chose, its
// imagery and the words decide. Either way the result is a ranked list, so a theatre seen a moment ago gives way to the next.
export const ASIDES={
 firefly:'Fireflies fly out over the town: summer nights, falling in love, small hopes, gentle comfort, something tiny and precious, a quiet secret, darkness that needs a little light.',
 reef:'Paper fish swim through the air of the town: heat, wanting to cool down, floating, drifting off, being overwhelmed, swimming, deep calm, the underwater world.',
 balloon:'Hot air balloons drift over the roofs: freedom, travel, holidays, leaving work, fresh starts, ambition, sending something far away, looking down on everything.',
 railsky:'A night train crosses the sky: long journeys, commuting, late nights, distance, parting, going home, growing up, time moving on, not knowing where life is heading.',
 planet:'Little planets and stars hang over the town: the universe, big questions, wonder, science, destiny, wishes, eternity, insomnia, feeling small.',
 garden:'Butterflies and petals cross the streets: flowers, spring, gardens, beauty, a first date, gratitude, healing, good weather.',
 mill:'Autumn leaves blow through from a water mill: autumn, harvest, hard patient work, rivers, the countryside, rain on a roof, change, letting go.',
 winter:'A gust of snow from a mountain village: winter, cold, mountains, holidays at home, silence, a clean page, loneliness in a warm way.',
 band:'Three woodland animals play and the notes dance through town: music, laughter, friends, cheering someone up, silliness, animals, celebration at home.',
 gull:'A whale surfaces and white gulls circle the town: the sea, courage, something enormous, being far from shore, wanting to escape, deep sadness, big dreams.',
 fair:'A little Ferris wheel sends toy balloons over town: childhood, weekends, birthdays, good news, playfulness, crowds, nostalgia, sweets, a day out.'
};
export const asideIds=Object.keys(ASIDES);
// Jev's ranking. "none" only wins when it is plainly the answer.
export function rankedAsides(answer){
 const p=answer?.probabilities;if(!p)return null;
 if(answer.choice==='none'&&p.none>=.6)return [];
 return asideIds.filter(k=>p[k]>=.03).sort((a,b)=>p[b]-p[a]).slice(0,5);
}
const images={sea:'gull',fish:'reef',river:'mill',mountain:'winter',train:'railsky',star:'planet',moon:'planet',kite:'balloon',bird:'gull',wind:'balloon',flower:'garden',tree:'mill',
 music:'band',dance:'band',child:'fair',fire:'firefly',letter:'balloon',home:'railsky',dream:'planet',lantern:'firefly',giant:'gull',dragon:'reef',cat:'band',fox:'band',tea:'mill',
 bread:'fair',book:'planet',ghost:'firefly',bell:'winter'};
const scenes={market:['fair','balloon','band'],fireworks:['fair','planet','balloon'],lantern_night:['firefly','planet','railsky'],sky_lanterns:['planet','firefly','railsky'],
 bon_dance:['band','fair','firefly'],umbrella_bloom:['mill','reef','railsky','gull'],paper_snow:['winter','railsky','planet'],music:['band','firefly','garden'],reunion:['firefly','fair','balloon'],
 paper_note:['railsky','balloon','firefly'],tea:['mill','winter','garden'],homecoming:['railsky','firefly','winter'],train:['railsky','balloon','gull'],spring:['garden','balloon','mill'],
 morning:['balloon','gull','garden'],rest:['reef','firefly','mill','gull'],play:['fair','garden','balloon','band'],
 fox:['garden','band','firefly'],company_walk:['firefly','garden','planet'],paper_hang:['firefly','railsky','planet'],cloud:['mill','reef'],duckCall:['reef','mill'],eaves:['gull','balloon'],
 flock:['gull','balloon'],leaf_sweep:['mill','garden'],umbrella_walk:['mill','reef','railsky'],feed_pond:['reef','mill']};
// What the words themselves bring to mind, for when nobody has been able to ask Jev.
const words=[['firefly',/\bdark(?:ness)?\b|\blov(?:e|ing)\b|\bsecret|\bhope|\bcrush\b|怕黑|黑暗|喜欢|爱|秘密|希望/i],['garden',/\bm(?:o|u)ms?\b|\bmother|\bgrandm|\bthank|\bgarden|妈妈|母亲|外婆|奶奶|谢谢|感谢|院子|花/i],
 ['balloon',/\bfree(?:dom)?\b|\bquit|\btravel|\btrip\b|\bescape|\bholiday|\bnew (?:job|start|life|city)|辞职|旅行|自由|出发|逃|新工作|新生活|搬家/i],['planet',/\bmoon\b|\bstars?\b|\buniverse|\bfuture|\bforever|\bwhy\b|月亮|星|未来|永远|为什么|宇宙/i],
 ['reef',/\bhot\b|\bsummer|\bswim|\boverwhelm|\bsleep|\btired|\bexhaust|热|夏|游泳|睡|累|喘不过气/i],['gull',/\bsea\b|\bbrave|\bcourage|\bcry|\btears?\b|\balone\b|\bbig\b|海|勇敢|勇气|哭|眼泪|孤独|一个人/i],
 ['mill',/\bautumn|\bfall is\b|\bleaves\b|\bwork(?:ing)?\b|\bchang|\blet(?:ting)? go|秋|落叶|工作|改变|放下|变了/i],['winter',/\bcold\b|\bwinter|\bchristmas|\bcoz|\bcos(?:y|ier)|\bsnow|冷|冬|圣诞|雪/i],
 ['railsky',/\bfar\b|\byears?\b|\btime\b|\bgrow(?:ing)? up|\bleft\b|\bgoodbye|\bhome\b|远|时间|长大|离开|告别|再见|回家|加班/i],['band',/\blaugh|\bsong|\bsing|\bfriends?\b|\bsilly|\bfunny|\bparty|笑|唱|歌|朋友|热闹|哈哈/i],
 ['fair',/\bweekend|\bbirthday|\bkids?\b|\bchild|\bcandy|\bwon\b|\bpassed\b|\bdid it|周末|生日|小时候|孩子|糖|赢|考上|成功/i]];
// Someone, or some animal, has died: the town may be gentle, never jolly.
export const mourning=text=>!/dead (?:tired|battery|line)|(?:phone|battery|laptop|car|wifi|connection|party)(?: just| has| is)? (?:died|dead)|died laughing/i.test(text)&&
 /\b(?:died|dead|dying|death|passed away|funeral|buried|put (?:him|her|them) to sleep|no longer with us)\b|去世|过世|离世|逝世|葬礼|病逝|不在了|永远离开|(?<![累笑饿热冷困气忙吓烦急想渴撑闷痛美帅爱酸甜难])死了/i.test(text);
const solemn=['firefly','railsky','planet','gull'];
const hash=t=>{let h=2166136261;for(const c of String(t).trim().toLowerCase())h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
// wet paper: what has wings or a flame stays in the drawer; daylight: what needs the dark does too
const outdoors=(kind,{weather,sky})=>!(weather==='rain'&&['firefly','garden','balloon','fair'].includes(kind))&&!(weather==='snow'&&['firefly','garden'].includes(kind))&&
 !(['day','golden','dawn'].includes(sky)&&['firefly','planet'].includes(kind));
export function asideFor(plan,text,current={},first=null){
 const s=plan.staging,scene=s?.show||plan.resolution?.choice,now={weather:s?.weather||current.weather,sky:s?.sky||current.day_phase};
 if(s?.aside&&!s.aside.length&&!first)return [];
 const grief=mourning(String(text)),base=grief?solemn:scenes[scene]||['firefly','band','planet'],turn=hash(text)%base.length;
 const all=[first,...(s?.aside||[]),...(s?.aside?.length||grief?[]:words.filter(([,re])=>re.test(text)).map(([k])=>k)),...(grief?[]:s?.imagery||[]).map(n=>images[n]),...base.map((_,i)=>base[(i+turn)%base.length])];
 return [...new Set(all.filter(Boolean))].filter(k=>k===first||(!grief||solemn.includes(k))&&outdoors(k,now)).slice(0,7);
}
