import {localStaging,compileStaging} from './sheet-v2.mjs';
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

export async function fetchSpokenDecision(url,words,original,current,{fetcher=fetch,offline=false,listen='v2'}={}) {
  try {
    if(offline)throw new TypeError('Offline');
    const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({poem:listen==='old'?words:original,state:current,listen}),signal:AbortSignal.timeout(listen==='old'?4500:21000)});
    const data=await response.json();
    if(response.ok&&(listen==='old'||data.plan?.staging))return data;
    if(listen==='v2'&&(response.ok||![401,403].includes(response.status)))throw new TypeError('Sheet unavailable');
    const error=new Error(data.error||'心愿暂时没有送到');
    error.unavailable=response.status>=500||response.status===429||data.error==='fetch failed';
    throw error;
  } catch(error) {
    if(listen==='v2'&&error instanceof SyntaxError||error instanceof TypeError || error.name==='TimeoutError'||error.unavailable) {
      if(listen==='v2')return {id:crypto.randomUUID(),model:null,ms:null,plan:compileStaging(localStaging(original,current),current)};
      const local=localWishReceipt(original,current.selected_entity);
      if(local)return local;
    }
    throw error;
  }
}
