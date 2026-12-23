import {localStaging,compileStaging} from './sheet-v2.mjs';
import {wishBesideRefusal,bringsBackRefused,inCrisis,careReply} from './listening-exceptions.mjs';
export function listenMode(query,stored){return (new URLSearchParams(query).get('listen')||stored)==='old'?'old':'v2';}
import {explicitWeather} from './explicit-intents.mjs';
import {explicitScene} from './explicit-scenes.mjs';

// When the service is unreachable, acknowledge locally and identify that
// fact in the receipt. An exact built-in scene can still execute as authored.
export function localWishReceipt(words,selected=null) {
  const scene=explicitScene(words),weather=explicitWeather(words);
  const changes=scene?.changes || (weather?{weather:weather.action}:null);
  let label,items,choice;
  if(changes) {
    label='心愿服务暂时未连接，小镇按熟悉的安排回应了。';
    items=Object.entries(changes).map(([target,action])=>({kind:'macro',target,action,field:target,label,target_label:'小镇'}));
    choice=scene?.kind||weather.action;
  } else {
    if(selected || /(?:不|别|仅|只|保持|照旧|照常|如果|假如)|\b(no|never|stop|not|only|just|if|keep|unchanged|without|alone|don't)\b/i.test(words))return null;
    label='街坊听见了，向你挥挥手。';
    items=[{kind:'resident',target:'resident.vendor_flower',action:'greet',field:'resident.vendor_flower',label,target_label:'回应'}];
    choice='greeting';
  }
  const summary=changes?label:'心愿服务暂时未连接。'+label;
  return {id:crypto.randomUUID(),model:null,ms:null,plan:{status:'change',summary,items,skipped:[],resolution:{source:'local-connection-response',choice}}};
}

async function listenForSheet(url,original,current,{fetcher,offline,onLate}){
 const local=()=>({id:crypto.randomUUID(),model:null,ms:null,plan:compileStaging(localStaging(original,current),current)});
 if(offline)return local();
 let timer,expired=false;
 async function ask(poem){
  const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({poem,state:current,listen:'v2'}),signal:AbortSignal.timeout(21000)});
  if(!response.ok)throw Error('Sheet unavailable');
  const data=await response.json();
  if(!data.plan?.staging)throw Error('Invalid sheet');
  return data;
 }
 async function request(){
  let data=await ask(original);
  const wish=data.plan.staging.show==='stillness'&&wishBesideRefusal(original);
  if(wish){const second=await Promise.race([ask(wish).catch(()=>null),new Promise(r=>setTimeout(r,1500,null))]),s=second?.plan.staging;if(s&&s.show!=='stillness'&&!bringsBackRefused(original,s))data=second;}
  if(expired&&data.plan.staging.source==='model')onLate(data.id);
  return data;
 }
 const timeout=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve(null);},4000);});
 try{return await Promise.race([request(),timeout])??local();}
 catch{return local();}
 finally{clearTimeout(timer);}
}

export async function fetchSpokenDecision(url,words,original,current,{fetcher=fetch,offline=false,listen='v2',onLate=()=>{}}={}) {
  if(inCrisis(original))return careReply(original,current);
  if(listen==='v2')return listenForSheet(url,original,current,{fetcher,offline,onLate});
  try {
    if(offline)throw new TypeError('Offline');
    const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({poem:words,state:current,listen}),signal:AbortSignal.timeout(4500)});
    const data=await response.json();
    if(response.ok)return data;
    const error=new Error(data.error||'心愿暂时没有送到');
    error.unavailable=response.status>=500||response.status===429||data.error==='fetch failed';
    throw error;
  } catch(error) {
    if(error instanceof TypeError || error.name==='TimeoutError'||error.unavailable) {
      const local=localWishReceipt(original,current.selected_entity);
      if(local)return local;
    }
    throw error;
  }
}
