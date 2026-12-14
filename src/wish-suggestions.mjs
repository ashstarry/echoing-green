import {actionAvailability} from './action-availability.mjs';
// Curated examples use the same finite executor as the activity buttons.
// Rotation changes only the grey hint; it never performs an activity on its own.
const macro=(target,action)=>({kind:'macro',target,action});
const object=(target,action)=>({kind:'object',target,action});
const resident=(target,action)=>({kind:'resident',target,action});
export const WISH_PERIOD_MS=8000;
export const WISH_SUGGESTIONS=[
 ['tea','让一双手被一杯热茶暖一暖。','Warm a neighbor’s hands with a cup of tea.',[macro('craft','tea')],'component.restaurant_steamer'],
 ['paper','把思念挂在树上，留一张随风的纸笺。','Leave a little wish in the lantern tree.',[macro('paper','hang')],'tree.lantern_tree'],
 ['umbrella','这把伞，分一半给身旁的人吧。','Share an umbrella and a little walk.',[macro('craft','umbrella')]],
 ['company','把晚风分成两份，陪街坊走一小段。','Share the evening breeze with a little walk together.',[macro('craft','company')]],
 ['homecoming','留一盏灯，等晚归的人。','Leave a light for someone coming home.',[macro('neighborhood','homecoming'),macro('light','warm')],'component.home_welcome_door'],
 ['spring','让春天走进街角，花也伸个懒腰。','Let spring unfold in the corners of town.',[macro('neighborhood','spring'),macro('breeze','gentle')],'tree.lantern_tree'],
 ['fox','小狐狸，去和附近的街坊打个招呼吧。','Let the little fox say hello to a neighbor.',[object('animal.garden_fox','greet')],'animal.garden_fox'],
 ['laundry','让小布巾也闻一闻晚风。','Hang little cloths in the evening breeze.',[macro('craft','laundry')]],
 ['cloud','小云去街巷走走，只落一小片雨。','Let a little cloud wander with a tiny shower.',[macro('cloud','wander')],'weather.cp02_paper_cloud'],
 ['prepare','一起准备一个值得开心的晚上。','Prepare a lovely evening together.',[macro('neighborhood','prepare')],'tree.lantern_tree'],
 ['snack','揭开蒸笼，递一份热腾腾的点心。','Lift the steamer lid and offer a warm treat.',[macro('craft','snack')],'component.restaurant_steamer'],
 ['leaves','秋天落在脚边，替晚风收拾一下吧。','Gather the little leaves the breeze left behind.',[macro('craft','leaves')]],
 ['memory','把这个温柔的片刻，留作一件小纪念。','Keep a little memento of this gentle moment.',[macro('craft','remember')],'component.restaurant_steamer'],
 ['reopen','雨停了，把生活重新摆回街边。','After the rain, bring street life back outside.',[macro('weather','clear'),macro('neighborhood','reopen')]],
 ['music','让孩子们围着吉他手听一曲，小狐狸也来作伴。','Let children and the little fox gather by the guitarist.',[macro('music','play'),macro('street','gather')],'resident.musician'],
 ['parcel','接过电车刚捎来的小礼物。','Receive a little gift from the waiting tram.',[macro('journey','deliver')],'tram.tram_car_front'],
 ['pond','给池塘里的小鱼儿一点心意。','Let a neighbor feed the little pond fish.',[resident('resident.water_visitor','feed_pond')],'resident.water_visitor'],
 ['night','纸灯沿街亮起，留一晚温柔的光。','Let paper lanterns brighten a gentle night.',[macro('day_phase','night'),macro('light','warm')],'tree.lantern_tree']
].map(([id,zh,en,items,focus])=>({id,zh,en,items,focus}));
export function createWishRotation(now=0,{random=Math.random,state=()=>null,entries=WISH_SUGGESTIONS,period=WISH_PERIOD_MS,alternate=false}={}){
 let index=0,nextAt=now+period,recent=[0],offered=null,lastOffer=null;
 // Sharing one deck between automatic turns, the wheel and the replies
 // keeps a manual turn from replaying a line the visitor just saw.
 const seen=new Set([0]),read=new Set([0]);
 const lines=entries.map((e,i)=>alternate&&e.alternate&&(Math.floor(i/5)%2===alternate%2)?e.alternate:e);
 const all=entries.flatMap(e=>e.alternate?[e,e.alternate]:[e]);
 const locate=id=>entries.findIndex(e=>e.id===id||e.alternate?.id===id);
 const switchLine=i=>{const e=entries[i];if(e.alternate&&read.has(i))lines[i]=lines[i]===e?e.alternate:e;read.add(i);};
 const remember=i=>{
  if(i<0)return;
  seen.add(i);
  recent=[...recent.filter(k=>k!==i),i].slice(-Math.min(5,Math.max(1,entries.length-1)));
 };
 const available=i=>{
  const world=state(),line=entries[i];
  return !world||line.words||line.items.every(item=>actionAvailability(world,item).available);
 };
 const select=(next,time)=>{
  offered=null;index=next;switchLine(index);remember(index);nextAt=time+period;
  return lines[index];
 };
 function remaining(){
  const eligible=entries.map((_,i)=>i).filter(i=>!recent.includes(i)&&available(i));
  const fresh=eligible.filter(i=>!seen.has(i));
  const pool=fresh.length?fresh:eligible;
  if(!fresh.length&&eligible.length)seen.clear();
  // A contextual reply may already have used the next town scene.
  // Preserve breathing room on the automatic roll as well as the wheel.
  if(recent.slice(-3).some(i=>entries[i].alternate)){
   const plain=pool.filter(i=>!entries[i].alternate);
   if(plain.length)return plain;
  }
  return pool;
 }
 function advance(time){
  const choices=remaining();
  const next=choices.find(i=>i>index)??choices[0];
  if(next!=null){select(next,time);return true;}
  nextAt=time+period;return false;
 }
 return {
  current:()=>offered||lines[index],
  offer(line,time){offered=lastOffer=line;nextAt=time+period;},
  finished(act,line,time){
   const i=locate(act);
   remember(i);
   const j=line?locate(line.act):-1;
   if(j>=0&&!seen.has(j)&&!recent.includes(j)&&available(j)){
    remember(j);offered=lastOffer=line;nextAt=time+period;
   }else{
    offered=lastOffer=null;advance(time);
   }
  },
  refresh:time=>!offered&&!available(index)&&advance(time),
  interact(time){nextAt=time+period;},
  hold(time,locale,visible){
   nextAt=time+period;
   if(!visible)return;
   if(lastOffer&&lastOffer[locale==='zh'?'zh':'en']===visible){offered=lastOffer;return;}
   const old=all.find(w=>w[locale==='zh'?'zh':'en']===visible);
   const i=old?locate(old.id):-1;
   if(i<0||i===index||!available(i))return;
   if(recent.at(-2)===i){const skipped=recent.pop();seen.delete(skipped);read.delete(skipped);}
   else remember(i);
   index=i;lines[i]=old;
  },
  reroll(time){
   const choices=remaining();
   if(!choices.length){nextAt=time+period;return lines[index];}
   const pick=Math.min(choices.length-1,Math.max(0,Math.floor(random()*choices.length)));
   return select(choices[pick],time);
  },
  tick(time,{typed=false,focused=false,pending=false,hidden=false}={}){
   if(typed||focused||pending||hidden){nextAt=time+period;return false;}
   return time>=nextAt&&advance(time);
  },
  capture(value,locale,visible){
   const text=String(value||'').trim();
   if(text)return{source:'words',text};
   // The outgoing line still owns Enter until the ink actually changes.
   const lang=locale==='zh'?'zh':'en';
   const hit=visible&&all.find(w=>w[lang]===visible);
   const hint=hit||(visible&&lastOffer?.[lang]===visible?lastOffer:null)||offered||lines[index];
   if(hint.words)return{source:'words',text:hint[lang],example:hint.id};
   return{source:'suggestion',id:hint.id,text:hint[lang],items:hint.items.map(x=>({...x})),focus:hint.focus};
  }
 };
}
