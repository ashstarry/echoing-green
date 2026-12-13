// The opening's own WAV continues to provide the clock and the home theme.
// Cue audio is fetched only after a matching wish, and a failed request never
// pulls down the main track. A new cue waits for the previous one to fade out.
const scores={
  umbrella_bloom:'rain', rain:'rain', paper_snow:'snow', snow:'snow',
  lantern_night:'lantern', lantern:'lantern', market:'lantern', supper:'lantern', bon_dance:'lantern',
  morning:'tram', train:'tram', reopen:'tram', far_sea:'sea', sea:'sea',
  company:'letters',company_walk:'letters',tea:'letters',tea_service:'letters',
  paper_note:'letters', paper_share:'letters', paper_hang:'letters', homecoming:'letters', reunion:'letters',
  play:'fox', spring:'fox', shadow_play:'shadow', shadow:'shadow', sky_lanterns:'shadow',
  fireworks:'fire', festival:'fire'
};
export function cueFor(s){
  const q=s.inputSession;
  if(!q||q.phase!=='running'||q.staging?.guard?.othersUnchanged||q.staging?.guard?.musicUnchanged)return null;
  if(q.items?.some(item=>item.target==='music'&&item.action==='rest'))return null;
  if(q.items?.some(item=>item.target==='animal.garden_fox'&&['greet','play'].includes(item.action)))return 'fox';
  const kind=q.staging?.show || q.expectedSceneKind || (q.sceneId&&q.sceneId===s.sceneEvent?.id?s.sceneEvent.kind:null);
  return Object.hasOwn(scores,kind)?scores[kind]:null;
}

export function createSceneScore(makeAudio){
  let cue=null,requested=null,requestId=null,master=null;
  let mix=0,lastTime=null,blockedId=null;
  const resume=new Map();
  function release(){
    if(!cue)return;
    const {audio,name}=cue;
    if(audio.currentTime>0)resume.set(name,audio.currentTime);
    cue=null;
    audio.pause();
    audio.removeAttribute?.('src');
    audio.load?.();
  }
  function stop(){
    release();
    mix=0;
    if(master)master.volume=1;
    requested=null;requestId=null;lastTime=null;master=null;
  }
  function play(name,id){
    const audio=makeAudio(new URL('../assets/score/'+name+'.mp3',import.meta.url).href);
    const next=cue={audio,name,ready:false};
    audio.loop=true;audio.volume=0;audio.playbackRate=1;
    // Browsers which force media elements to full volume must never stack tracks.
    if(audio.volume>.001){blockedId=id;release();return;}
    const fail=()=>{
      if(cue!==next)return;
      blockedId=requestId;
      if(master)master.volume=1;
      mix=0;release();
    };
    audio.addEventListener?.('error',fail,{once:true});
    audio.addEventListener?.('loadedmetadata',()=>{
      if(cue===next && resume.has(name)&&audio.duration>1)audio.currentTime=resume.get(name)%audio.duration;
    },{once:true});
    audio.addEventListener?.('waiting',()=>{if(cue===next)next.ready=false;});
    audio.addEventListener?.('playing',()=>{if(cue===next)next.ready=true;});
    try{
      Promise.resolve(audio.play()).then(()=>{
        if(cue!==next){audio.pause();return;}
        next.ready=true;
      },fail);
    }catch{fail();}
  }
  function update(s,main){
    if(!main||main.paused||s.paused){if(cue)stop();return;}
    if(master&&main!==master)stop();
    master=main;
    const dt=Math.min(.12,Math.max(0,s.time-(lastTime??s.time)));
    lastTime=s.time;
    const q=s.inputSession;
    if(q?.phase==='running'&&q.id!==requestId){
      requestId=q.id;requested=cueFor(s);
    }else if(!q||q.phase==='closing'||q.phase==='done')requested=null;
    if(!cue&&requested&&blockedId!==requestId)play(requested,requestId);
    if(!cue)return;
    const staying=cue.name===requested;
    if(staying&&cue.ready)mix=Math.min(1,mix+dt/3.4);
    else mix=Math.max(0,mix-dt/(staying?.32:2.55));
    if(!staying&&mix===0){release();main.volume=1;return;}
    const angle=mix*mix*(3-2*mix)*Math.PI/2;
    main.volume=Math.cos(angle);
    cue.audio.volume=Math.sin(angle);
  }
  return {update,stop,status:()=>({cue:cue?.name||null,mix,ready:!!cue?.ready})};
}
