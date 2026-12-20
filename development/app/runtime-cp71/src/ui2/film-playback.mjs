// Keep three different things separate: the visitor's choice, the autoplay
// decision for THIS element and the actual audio track on an installed film.
export function filmPlayback(video,{onChange=()=>{},canPlay=()=>true,enabled=true}={}){
 let native=false,blocked=false,started=false,attempt=0;
 const state=()=>({enabled,native,blocked,started,audible:enabled&&native&&started&&!video.muted&&video.volume>0});
 function paint(){onChange(state());}
 function mute(value){video.defaultMuted=value;video.muted=value;}
 function prepare(embedded){
  native=!!embedded;
  mute(!native||!enabled);
  paint();
 }
 function playing(){
  started=true;
  if(native&&enabled)blocked=video.muted;
  paint();
 }
 // Invoke play() synchronously, including on a trusted pointer/key event.
 // Avoid turning a stale rejected promise into a mute after an unmute.
 async function play(){
  if(!canPlay())return;
  const n=++attempt;
  try{
   await video.play();
  }catch(error){
   if(n!==attempt||!canPlay())return;
   if(!native||video.muted||error.name!=='NotAllowedError')throw error;
   blocked=true;mute(true);paint();
   await video.play();
  }
  if(n===attempt&&canPlay()&&!video.paused)playing();
 }
 function unlock(){
  if(!enabled||!native)return;
  if(video.muted||blocked){
   ++attempt;
   mute(false);blocked=false;paint();
   if(canPlay())return play();
  }
 }
 function choose(on){
  enabled=!!on;blocked=false;
  if(!enabled){++attempt;mute(true);paint();return;}
  if(native)return unlock();
  paint();
 }
 return {prepare,play,playing,choose,unlock,state};
}
