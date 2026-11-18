import {decide} from '../../app/runtime-cp53/decision-api.mjs';
import {setup,context} from './audit-utils.mjs';
import {writeFileSync} from 'node:fs';
const {s,nav}=setup();
const fresh=process.argv[2]==='holdout';
const wishes=fresh?[
 '把一点空闲留给桥上的看客，让他安静地看游鱼。',
 'Give just the flowering tree a shake, the rest of the street can carry on.',
 'I hope nobody spends this evening by themselves. Let the whole neighborhood catch up.',
 '两位朋友沿水边散步，边走边聊。',
 '让桥边的红衣居民喂鱼。',
 '让街上下一场大雪。',
 'Only the windmill should slow down. Leave everyone else alone.',
 '不要聚会，也不要下雨。保持现在这样。'
]:[
  '把今天的好消息讲给全镇听，让每一个人都能开心一下。',
  '想让整个镇子的人彼此有个照应，今天过得温柔一点。',
  '今晚谁也别独自站着，让街坊们凑近说说话吧。',
  '我只想一个人看看水，静一会儿就好。别叫大家过来。',
  'Just a small pocket of stillness for one neighbor by the water.',
  '风把树上的春天吹落一点，旁人照常。',
  '让风活泼些，穿过广场，到树梢上玩一会儿。',
  'Keep the little town exactly as it is.'
];
const results=[];
const batch=process.argv[2]||'baseline';
for (const wish of wishes) {
  const answer=await decide(wish,context(s,nav));
  results.push({wish,...answer});
  writeFileSync(`outputs/runtime-checkpoint-53/${batch}.json`, JSON.stringify(results,null,2));
  console.log(wish,answer.plan.status, JSON.stringify(answer.plan.resolution), answer.plan.items.map(i=>i.target+'='+i.action).join(' '));
}
