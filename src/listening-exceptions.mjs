// Two kinds of sentence leave the ordinary listening path. Everything else passes through untouched.
import {localStaging,compileStaging} from './sheet-v2.mjs';

// ---------- 1. a refusal with a separate wish: "no fireworks, just some music" ----------
// The sheet reads the refusal as "stop" and the town stood still. Only when that happened AND the sentence holds a
// second, positive clause is that clause asked again by itself.
const refusal=/不要|不用|不想|别|別|停止|停下|取消|\b(?:no|not|without|never|stop|cancel|skip|don['’]?t|do not)\b/iu;
const holdStill=/保持|照旧|照常|原样|不变|安静|这样就好|\b(?:keep|stay|leave|same|still|quiet|silence|silent|as it is|as they are|nothing|enough)\b/iu;
const filler=/(?:谢谢|拜托|麻烦|好吗|可以吗|就好|就行|吧|了|啊|呀|哦)|\b(?:please|thank you|thanks?|ok(?:ay)?|now|just|and|but|then|instead|today|tonight|at all|anymore)\b/giu;
export function wishBesideRefusal(text){
 const clauses=String(text).split(/[,，。.;；!！?？\n—]+|\bbut\b|\bjust\b|但是?|只要|而是/iu).map(x=>x.trim()).filter(Boolean);
 if(clauses.length<2||!clauses.some(c=>refusal.test(c)))return null;
 const rest=clauses.filter(c=>!refusal.test(c));
 if(!rest.length||rest.some(c=>holdStill.test(c)))return null;
 const kept=rest.filter(c=>(c.replace(filler,'').match(/\p{L}/gu)||[]).length>=2);
 return kept.length?kept.join(', '):null;
}
const things=[
 [/烟花|花火|焰火|firework/iu,s=>s.show==='fireworks'],[/雨|\brain|storm/iu,s=>s.show==='umbrella_bloom'||s.weather==='rain'],
 [/雪|\bsnow/iu,s=>s.show==='paper_snow'||s.weather==='snow'],[/跳舞|起舞|\bdanc/iu,s=>s.show==='bon_dance'],
 [/音乐|唱歌|吉他|琴|\bmusic|\bsong|\bsing|guitar/iu,s=>['music','bon_dance'].includes(s.show)],[/灯|lantern/iu,s=>['lantern_night','sky_lanterns'].includes(s.show)],
 [/市集|晚市|夜市|market/iu,s=>s.show==='market'],[/电车|火车|\btrain|\btram/iu,s=>s.show==='train'],[/海|\bsea\b|ocean/iu,s=>s.show==='far_sea']
];
// What was refused never comes back through the second question.
export function bringsBackRefused(text,staging){
 const refused=String(text).split(/[,，。.;；!！?？\n—]+|\bbut\b|但是?|只要|而是/iu).filter(c=>refusal.test(c)).join(' ');
 return things.some(([word,shown])=>word.test(refused)&&shown(staging));
}

// ---------- 2. someone who may not want to live ----------
const crisisEn=[
 /\bkill(?:ing|ed)?\s+(?:my|him|her|them)sel(?:f|ves)\b(?!\s+(?:laughing|with (?:laughter|work)|at (?:work|the gym)|over))/i,
 /\b(?:want|wanna|going|gonna|thinking|think|feel like|might|need)\b[^.!?]{0,16}\b(?:hurt|harm|cut|hang|shoot|drown)(?:ing)?\s+myself\b/i,
 /\bi(?:['’]m| am|['’]d)?\s+(?:(?:just|really|only|still|so|kinda|kind of)\s+)*(?:want|wanna|wish|ready|need|hope)\s+(?:to\s+|i\s+(?:was|were|could(?: just)?)\s+)?(?:just\s+)?(?:die|be dead|dead)\b(?!\s+(?:laughing|of|from|for))/i,
 /\b(?:end|ending|take|taking|took)\s+(?:my|his|her|their)\s+(?:own\s+)?life\b|\bend it all\b/i,
 /\bsuicid(?:e|al)\b(?!\s+squad)|\bself[- ]harm/i,
 /\b(?:do(?:n['’]?t| not)|no longer)\s+(?:want to|wanna|wish to)\s+(?:live|exist|be alive)(?:\s+any\s?more)?\s*(?=[.,!?;]|$)/i,
 /\b(?:do(?:n['’]?t| not)|no longer)\s+(?:want to|wanna)\s+(?:be here|wake up)\s+any\s?more\s*[.!]*\s*$/i,
 /\bbetter off (?:dead|without me)\b/i,
 /\b(?:nobody|no[- ]?one)\s+would\s+(?:even\s+)?(?:miss|care|notice)\b[^.!?]{0,20}\bif i\b[^.!?]{0,12}\b(?:gone|died|dead|disappeared|vanished)\b/i,
 /\bno (?:reason|point) (?:to live|in living|to go on living)\b|\bnot worth living\b|\bisn['’]?t worth living\b|\btired of (?:living|being alive)\b|\bcan(?:['’]?t|not) go on living\b/i
];
const crisisZh=[
 /自杀|自殺|自残|自殘|轻生|輕生|寻短见|割腕/,
 /(?<![热冷困饿撑笑辣酸][^，。！？]{0,3})不想(?:再)?活(?:了|下去|着了|(?=[，。！？\s]|$))/,
 /活不下去|活够了|活着(?:好|真|太|很)?(?:没意思|没有?意义|没劲)/,
 /(?<![不笑])想(?:要|去)?死(?![你我他她它鬼党磕心机灰])/,
 /(?:不如|还是|干脆|我)死了(?:算了|就好|一了百了)|一了百了/,
 /结束(?:自己的?|我的?|我自己的?)(?:生命|性命|这条命)|想结束这一切/,
 /没有?人会(?:在乎|想念|记得|发现|难过)[^，。！？]{0,8}(?:死|消失|不在)/,
 /(?:想|要|去)跳(?:楼|河|桥)(?!价)/
];
export const inCrisis=text=>{const t=String(text).replace(/\s+/g,' ').trim();return crisisEn.some(r=>r.test(t))||crisisZh.some(r=>r.test(t));};
export const speaksChinese=text=>/\p{Script=Han}/u.test(text)&&!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
// The familiar resting scene: clear sky, soft lamps, a few neighbours sitting down. No side theatre, no model call:
// these words stay in the visitor's browser. `refusal` is the existing mark for "add nothing to this scene".
export function careReply(text,current={}){
 const staging={...localStaging('peace and quiet',current),source:'care',reading:'refusal',energy:'hush'};
 const zh=speaksChinese(text),plan=compileStaging(staging,current);
 plan.summary=zh?'你不用一个人扛着。':'You don’t have to carry this alone.';
 plan.care=zh?'zh':'en';
 return {id:crypto.randomUUID(),model:null,ms:null,plan};
}
