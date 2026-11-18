import {decide} from '../../app/runtime-cp54/decision-api.mjs';
import {scopedWish} from '../../app/runtime-cp54/src/wish-scenery.mjs';
import {setup,context} from './audit-utils.mjs';
import {writeFileSync} from 'node:fs';
const held=process.argv.includes('--held');
const wishes=held?['星期三的口袋破了个洞。','42','I miss the color of the kitchen where I grew up.','把沉闷的空气抖一抖。','像放学铃响的那一刻！','Hello, little town.','给我造一座会走路的山。','Keep every light as it is; let the town celebrate.']:['今天有点灰，想让这里有一点盼头。','把冰凉的日子烤成刚出炉的面包。','今晚连影子都想跳舞。','给匆匆忙忙的心放半天假。','如果思念有颜色，大概会落在这里。','Let the whole place feel like someone left a light on for me.','芝麻咕噜哒，叮！','随便来点什么，让我眼前一亮。','只有桥边一个人安静看看水，其他人照常。','请保持现在这样，什么都不要动。','天气先别变，想让街坊们开心一点。','Give me the feeling of opening the curtains after a long winter.'];
const scopedRun=process.argv.includes('--constraints');
const inputs=scopedRun?['Keep every light as it is; let the town celebrate.','天气先别变，想让街坊们开心一点。']:wishes;
const {s,nav}=setup();const rows=[];
for(const wish of inputs){const words=scopedRun?scopedWish(wish).words:wish;const x=await decide(words,context(s,nav));rows.push({wish,submitted:words,...x});writeFileSync('outputs/runtime-checkpoint-54/'+(scopedRun?'constraints':held?'holdout':'original-plans')+'.json',JSON.stringify(rows,null,2));console.log(wish,x.plan.status,x.plan.resolution?.choice,x.plan.resolution?.source,x.plan.items.map(i=>i.target+'='+i.action).join(' '));}
