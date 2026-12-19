import {registerHooks} from 'node:module';
// Timing only. Run the original placement function with all arguments unchanged.
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(!url.endsWith('/runtime-cp58/src/paper-theatre.mjs'))return result;
 return {...result,source:String(result.source).replace('export function theatreLayout(',`export function theatreLayout(...args){
  const start=performance.now();
  try{return measuredLayout(...args);}finally{globalThis.layoutMilliseconds=performance.now()-start;}
 }
 function measuredLayout(`)};
}});
