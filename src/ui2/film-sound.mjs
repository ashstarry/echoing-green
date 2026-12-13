// The opening film's own sound, made to its picture (owner's review: "the fly-through at the start has no sound, no
// effects: strange"). Everything is synthesised here (no files): a night room, the clock, the paper cranes, the dive
// across the floor, the box winding itself as it comes nearer, the stop, the latch and the lid, the light coming out
// of the box (a chord that opens as the lid does), the stage rising, the lamps coming on as music-box notes, the
// settle onto the page.
// LEVEL (owner's review, twice: "the opening has no sound effects"): measured, the first version sat 9 dB under the
// page's music and most of it below 300 Hz, so on a laptop it was as good as silent. Now the bus is mastered to about
// the music's own level and every low voice carries a mid partner a small speaker can play.
// The page's music is in E major and opens on B: every pitched sound here is taken from B major pentatonic, so the
// lamps' notes lead into the music instead of fighting it.
// Cues are fired BY FILM FRAME (frame(n)), never by a timer, so a film that waits (buffering, the gate) keeps its
// sound in step, and a visitor whose first click comes in the middle joins at that frame: one-shots already past are
// dropped, the sustained ones (room, dive, lid, pad) come in part-way.
// buildCues() is pure data; play(ctx, dest, cue, when, skip) works in an OfflineAudioContext too (QA renders it).

const B=[493.88,554.37,622.25,739.99,830.61]; // B4 C#5 D#5 F#5 G#5
const note=(i,oct=0)=>B[((i%5)+5)%5]*2**(oct+Math.floor(i/5));
// deterministic scatter (the same film sounds the same every time)
import {spellsOf} from './film-words.mjs';
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

export function buildCues(film){
 const ev=film?.events||{},mv=film?.movements||{},fps=film?.fps||30,cues=[],r=rng(20261207);
 const add=(f,kind,o={})=>cues.push({f:Math.round(f),kind,len:0,...o});
 const rushA=mv.B_rush??45,rushB=mv.C_stop??121,bloom=mv.D_bloom??146,risen=ev.town_risen??mv.F_showcase??216,settle=mv.E_settle??318,ortho=mv.orthographic_from??366;
 const lamps=ev.lamps_on||[232,268],lidA=ev.lid_cracks??148,lidB=ev.lid_open??190;
 add(0,'room',{len:(ortho-0),sustain:true});
 // the wall clock, once a second while nothing else moves; once more in the held breath before the lid
 for(const f of [6,36])add(f,'tick',{hi:f===6});add(rushB+10,'tick',{hi:true});
 // far festival, through the window
 for(const f of ev.festival_flicker||[])add(f,'far');
 // the paper cranes stir as the camera lets go of them
 for(let i=0;i<8;i++)add(rushA-7+i*3+r()*2,'paper',{gain:.022+.03*r(),pan:-.7+.5*r(),hp:2600+2400*r(),dur:.03+.03*r()});
 add(rushA,'rush',{len:rushB-rushA,sustain:true,dur:(rushB-rushA)/fps});
 // things passed close by on the way down and across the floor
 const span=rushB-rushA;[[.43,-1,1],[.62,1,-1],[.8,-1,1]].forEach(([k,a,b],i)=>add(rushA+span*k,'swish',{from:a,to:b,gain:.11+.03*i}));
 // the box winds itself: far and dull at first, near and bright at the end; the last click lands as the camera stops
 {const a=ev.first_click??40,b=ev.last_click??124,N=17;for(let i=0;i<N;i++){const u=i/(N-1);add(a+(b-a)*Math.pow(u,.85),'ratchet',{near:u});}}
 add(rushB,'stop');
 add(bloom,'latch');
 add(lidA,'lid',{len:lidB-lidA,sustain:true,dur:(lidB-lidA)/fps});
 // the light comes out of the box: a chord whose filter opens with the lid, and the air that comes with it
 add(lidA,'bloom',{len:risen-lidA+40,sustain:true,dur:(risen-lidA)/fps});
 // the stage (the town) is cranked up out of the box, and seats
 {const a=(ev.flap_folded??lidA+24)+4;add(a,'stage',{len:risen-a,sustain:true,dur:(risen-a)/fps});add(risen,'seat');}
 add(lidB,'open');
 add(risen,'pad',{len:lamps[0]-risen+34,sustain:true,dur:(lamps[0]-risen+34)/fps});
 // the stars inlaid in the lid come on one by one (film.json lid_stars_on): seven very quiet high teeth of the comb (1.0-2.0 kHz: small bells, not whistles)
 {const st=ev.lid_stars_on;if(st)[6,5,8,7,9,8,10].forEach((s,i)=>add(st[0]+2+14*i/6,'comb',{hz:note(s,0),gain:.03,pan:-.6+1.2*i/6}));}
 // the lamps: six comb notes climbing the opening chord of the music
 {const seq=[0,3,5,7,8,10],n=seq.length;seq.forEach((s,i)=>add(lamps[0]+(lamps[1]-lamps[0])*i/(n-1),'comb',{hz:note(s),gain:.1-.005*i,pan:-.5+i/(n-1)}));}
 // the lines that type themselves: every letter is a hole punched in the tape (the letter i appears at the same frame
 // the player shows it: film-words.mjs spellAt); the last letter lands on a beat the film already sounds (the latch,
 // the town seating itself, the last lamp), with one comb tooth of its own on the first two so the full stop is heard
 spellsOf(film).spells.forEach((sp,k)=>{const n=sp.text.length;for(let i=0;i<n;i++){const ch=sp.text[i];if(ch===' ')continue;const f=sp.from+i*(sp.to-sp.from)/(n-1);
   if(i===n-1){if(sp.beat!=='lamp')add(sp.to,'comb',{hz:note([5,7][k]??7),gain:.07,pan:0});}else add(f,'key',{gain:.085+.03*r(),hp:1500+900*r(),line:k,letter:i});}});
 add(settle,'lift',{len:ortho-settle,sustain:true,dur:(ortho-settle)/fps});
 add(ortho,'lock');
 return cues.sort((a,b)=>a.f-b.f);
}

// ---- voices ---------------------------------------------------------------------------------------------------
const noiseCache=new WeakMap();
function noiseBuffer(ctx){let b=noiseCache.get(ctx);if(b)return b;const n=ctx.sampleRate*2;b=ctx.createBuffer(1,n,ctx.sampleRate);const d=b.getChannelData(0),r=rng(7);for(let i=0;i<n;i++)d[i]=r()*2-1;noiseCache.set(ctx,b);return b;}
// a parameter follows [[seconds, value], ...] from `when`, entering `skip` seconds in
function line(param,pts,when,skip=0){
 const at=t=>{if(t<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(t<=pts[i][0]){const [a,va]=pts[i-1],[b,vb]=pts[i];return va+(vb-va)*(t-a)/Math.max(1e-6,b-a);}return pts[pts.length-1][1];};
 param.setValueAtTime(at(skip),when);for(const [t,v] of pts)if(t>skip)param.linearRampToValueAtTime(v,when+t-skip);
}
export function play(ctx,dest,cue,when,skip=0){
 const made=[];const keep=n=>{made.push(n);return n;};
 const end=(src,t)=>{src.stop(t);src.onended=()=>{for(const n of made)try{n.disconnect();}catch{}};};
 const noise=()=>{const s=keep(ctx.createBufferSource());s.buffer=noiseBuffer(ctx);s.loop=true;s.loopStart=0;s.loopEnd=2;return s;};
 const osc=(type,hz)=>{const o=keep(ctx.createOscillator());o.type=type;o.frequency.value=hz;return o;};
 const gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
 const filt=(type,hz,q=.7)=>{const f=keep(ctx.createBiquadFilter());f.type=type;f.frequency.value=hz;f.Q.value=q;return f;};
 const pan=p=>{if(!ctx.createStereoPanner)return gain(1);const n=keep(ctx.createStereoPanner());n.pan.value=p;return n;};
 // a short burst: source -> [filters] -> envelope -> pan -> out
 const burst=(src,chain,{g,a=.003,d=.05,p=0,at=when})=>{const e=gain(0);e.gain.setValueAtTime(0,at);e.gain.linearRampToValueAtTime(g,at+a);e.gain.exponentialRampToValueAtTime(Math.max(1e-4,g*.001),at+a+d);
  let n=src;for(const c of chain){n.connect(c);n=c;}n.connect(e);const pn=pan(p);e.connect(pn);pn.connect(dest);src.start(at,src.buffer?Math.random()*1.5:0);end(src,at+a+d+.03);};
 const k=cue.kind,t=when;
 if(k==='room'){ // night air: low, steady, a little breath in it
  const s=noise(),f=filt('lowpass',380,.4),g=gain(0);line(g.gain,[[0,0],[.9,.085],[3.4,.07],[4.1,.05],[5,.08],[30,.08]],t,skip);
  const l=osc('sine',.13),lg=gain(.02);l.connect(lg);lg.connect(g.gain);l.start(t);s.connect(f);f.connect(g);g.connect(dest);s.start(t);
  return {stop(at,fade=.8){g.gain.cancelScheduledValues(at);g.gain.setTargetAtTime(0,at,fade/3);end(s,at+fade+.1);try{l.stop(at+fade+.1);}catch{}}};
 }
 if(k==='tick'){const hz=cue.hi?2300:1850;burst(noise(),[filt('bandpass',hz,7)],{g:.2,d:.03,p:.55});burst(osc('sine',hz*.52),[],{g:.03,d:.022,p:.55});return null;}
 if(k==='far'){const o=osc('sine',150);o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(52,t+.3);burst(o,[filt('lowpass',320,.5)],{g:.05,a:.012,d:.42,p:.6});
  burst(noise(),[filt('lowpass',700,.5)],{g:.014,a:.03,d:.5,p:.6,at:t+.02});return null;}
 if(k==='key'){burst(noise(),[filt('bandpass',cue.hp,2.2)],{g:cue.gain,a:.001,d:.022,p:0});burst(osc('sine',170),[],{g:cue.gain*.7,a:.002,d:.04,p:0});return null;}
 if(k==='paper'){burst(noise(),[filt('highpass',cue.hp,.6),filt('lowpass',9000,.5)],{g:cue.gain,a:.004,d:cue.dur,p:cue.pan});return null;}
 if(k==='rush'){ // the dive: air that brightens with speed and shuts as the camera stops
  const D=cue.dur,s=noise(),bp=filt('bandpass',300,.8),g=gain(0),pn=pan(0);
  line(bp.frequency,[[0,240],[D*.18,420],[D*.55,1250],[D*.8,1650],[D*.95,700],[D,260]],t,skip);
  line(g.gain,[[0,0],[D*.12,.05],[D*.5,.2],[D*.8,.27],[D*.93,.2],[D,.0]],t,skip);
  if(pn.pan)line(pn.pan,[[0,-.25],[D*.45,.3],[D*.75,-.2],[D,0]],t,skip);
  s.connect(bp);bp.connect(g);g.connect(pn);pn.connect(dest);s.start(t);
  const s2=noise(),lp=filt('lowpass',170,.6),g2=gain(0);line(g2.gain,[[0,0],[D*.3,.1],[D*.8,.22],[D,.0]],t,skip);s2.connect(lp);lp.connect(g2);g2.connect(dest);s2.start(t,.7);
  const rem=D-skip;end(s,t+rem+.06);s2.stop(t+rem+.06);return null;}
 if(k==='swish'){const s=noise(),bp=filt('bandpass',2400,1.6),g=gain(0),pn=pan(cue.from);bp.frequency.setValueAtTime(2600,t);bp.frequency.exponentialRampToValueAtTime(620,t+.3);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(cue.gain,t+.09);g.gain.exponentialRampToValueAtTime(1e-4,t+.34);if(pn.pan){pn.pan.setValueAtTime(cue.from,t);pn.pan.linearRampToValueAtTime(cue.to,t+.3);}
  s.connect(bp);bp.connect(g);g.connect(pn);pn.connect(dest);s.start(t,.3);end(s,t+.4);return null;}
 if(k==='ratchet'){const n=cue.near,lp=()=>filt('lowpass',900+5200*n*n,.5);
  burst(osc('square',1750+260*n),[lp()],{g:.008+.05*n*n,a:.002,d:.022,p:.25*(1-n)});burst(noise(),[filt('bandpass',640,3),lp()],{g:.01+.06*n*n,a:.002,d:.035,p:.25*(1-n)});return null;}
 if(k==='stop'){const o=osc('sine',118);o.frequency.setValueAtTime(118,t);o.frequency.exponentialRampToValueAtTime(50,t+.2);burst(o,[],{g:.24,a:.006,d:.3});
  {const m=osc('triangle',236);m.frequency.setValueAtTime(236,t);m.frequency.exponentialRampToValueAtTime(120,t+.16);burst(m,[],{g:.1,a:.004,d:.2});burst(noise(),[filt('bandpass',520,1.4)],{g:.1,a:.003,d:.1});}
  burst(noise(),[filt('lowpass',420,.5)],{g:.08,a:.004,d:.16});burst(osc('sine',note(5,1)),[],{g:.014,a:.004,d:.7,p:.3,at:t+.05});return null;}
 if(k==='latch'){for(const [dt,hz,g] of [[0,3300,.2],[.085,2500,.16]]){burst(noise(),[filt('bandpass',hz,9)],{g,d:.03,at:t+dt});burst(osc('triangle',hz*.5),[],{g:g*.3,d:.05,at:t+dt});}return null;}
 if(k==='lid'){ // the hinge, then light spilling out: a rising open fifth on B
  const D=cue.dur;
  if(skip<.7){const o=osc('sawtooth',66),bp=filt('bandpass',700,5),g=gain(0),am=osc('square',21),amg=gain(.5),vg=gain(.5);o.frequency.setValueAtTime(66,t);o.frequency.linearRampToValueAtTime(92,t+.7-skip);
   bp.frequency.setValueAtTime(620,t);bp.frequency.linearRampToValueAtTime(1150,t+.7-skip);line(g.gain,[[0,0],[.06,.16],[.45,.12],[.7,0]],t,skip);am.frequency.setValueAtTime(21,t);am.frequency.linearRampToValueAtTime(9,t+.7-skip);
   am.connect(amg);amg.connect(vg.gain);o.connect(bp);bp.connect(vg);vg.connect(g);g.connect(dest);o.start(t);am.start(t);end(o,t+.75-skip);am.stop(t+.75-skip);}
  const g=gain(0);line(g.gain,[[0,0],[D*.6,.05],[D,.075],[D+1.6,0]],t,skip);for(const [hz,v] of [[note(0,-1),1],[note(3,-1),.7],[note(0,0)*1.003,.35]]){const o=osc('sine',hz),og=gain(v);o.connect(og);og.connect(g);o.start(t);o.stop(t+D+1.7-skip);}
  const s=noise(),hp=filt('highpass',5200,.5),sg=gain(0);line(sg.gain,[[0,0],[D,.022],[D+1.2,0]],t,skip);s.connect(hp);hp.connect(sg);sg.connect(dest);s.start(t);g.connect(dest);end(s,t+D+1.7-skip);return null;}
 if(k==='bloom'){ // warm light out of the box: B major, the filter opening as the lid opens; air climbing with it
  const D=cue.dur,lp=filt('lowpass',420,.6),g=gain(0);line(lp.frequency,[[0,380],[D*.35,900],[D*.75,2400],[D,3000],[D+1.3,700]],t,skip);line(g.gain,[[0,0],[D*.25,.035],[D*.7,.08],[D,.075],[D+1.3,0]],t,skip);
  const stopAt=t+D+1.4-skip;
  for(const [hz,v,type] of [[note(0,-2),.55,'sine'],[note(0,-1),.9,'triangle'],[note(3,-1),.75,'triangle'],[note(0,0),.42,'sawtooth'],[note(2,0),.3,'sawtooth'],[note(3,0),.26,'sawtooth']])
   for(const det of [-1.8,2.1]){const o=osc(type,hz*2**(det/1200)),og=gain(v*.5);o.connect(og);og.connect(lp);o.start(t);o.stop(stopAt);}
  lp.connect(g);g.connect(dest);
  const s=noise(),bp=filt('bandpass',500,.8),sg=gain(0),pn=pan(0);line(bp.frequency,[[0,420],[D*.6,1700],[D,2600]],t,skip);line(sg.gain,[[0,0],[D*.3,.03],[D*.7,.06],[D,.03],[D+.9,0]],t,skip);
  s.connect(bp);bp.connect(sg);sg.connect(pn);pn.connect(dest);s.start(t,.2);end(s,stopAt);return null;}
 if(k==='stage'){ // the lift under the town: a small geared whirr that rises a little, felt more than heard
  const D=cue.dur,s=noise(),bp=filt('bandpass',330,2.4),g=gain(0),am=osc('sine',15),amg=gain(.45),vg=gain(.55);am.connect(amg);amg.connect(vg.gain);
  line(bp.frequency,[[0,300],[D,560]],t,skip);line(g.gain,[[0,0],[.18,.075],[D*.85,.06],[D,0]],t,skip);s.connect(bp);bp.connect(vg);vg.connect(g);g.connect(dest);s.start(t,.4);am.start(t);
  end(s,t+D-skip+.05);am.stop(t+D-skip+.05);return null;}
 if(k==='seat'){burst(noise(),[filt('bandpass',430,4)],{g:.17,a:.002,d:.07});burst(osc('sine',196),[],{g:.09,a:.003,d:.15});return null;}
 if(k==='glint'){const o=osc('sine',cue.hz),o2=osc('sine',cue.hz*2.76);burst(o,[],{g:cue.gain,a:.004,d:cue.dec,p:cue.pan});burst(o2,[],{g:cue.gain*.22,a:.003,d:cue.dec*.4,p:cue.pan});return null;}
 if(k==='open'){burst(noise(),[filt('lowpass',520,.5)],{g:.11,a:.05,d:.4});burst(noise(),[filt('bandpass',760,2.2)],{g:.09,a:.004,d:.09});burst(osc('triangle',164),[],{g:.07,a:.004,d:.22});const o=osc('sine',82);o.frequency.setValueAtTime(82,t);o.frequency.exponentialRampToValueAtTime(58,t+.3);burst(o,[],{g:.09,a:.03,d:.4});return null;}
 if(k==='pad'){const D=cue.dur,g=gain(0),lp=filt('lowpass',900,.5);line(g.gain,[[0,0],[.5,.05],[D*.45,.05],[D,0]],t,skip);
  for(const [hz,v] of [[note(0,-2),.7],[note(3,-2),.6],[note(0,-1),.8],[note(2,-1),.55],[note(3,-1)*1.002,.5],[note(0,0),.22]]){const o=osc('triangle',hz),og=gain(v);o.connect(og);og.connect(lp);o.start(t);o.stop(t+D+.05-skip);}
  lp.connect(g);g.connect(dest);return null;}
 if(k==='comb'){ // one tooth of a music-box comb: a clear fundamental, a soft high partial, a tiny pluck
  burst(osc('sine',cue.hz),[],{g:cue.gain,a:.003,d:1.1,p:cue.pan});if(cue.hz*3.01<16000)burst(osc('sine',cue.hz*3.01),[],{g:cue.gain*.2,a:.002,d:.35,p:cue.pan});if(cue.hz*5.42<16000)burst(osc('sine',cue.hz*5.42),[],{g:cue.gain*.07,a:.002,d:.12,p:cue.pan});
  burst(noise(),[filt('bandpass',cue.hz*2,4)],{g:cue.gain*.25,a:.001,d:.012,p:cue.pan});return null;}
 if(k==='lift'){const D=cue.dur,s=noise(),bp=filt('bandpass',900,.9),g=gain(0);line(bp.frequency,[[0,950],[D,300]],t,skip);line(g.gain,[[0,0],[D*.35,.1],[D,.0]],t,skip);s.connect(bp);bp.connect(g);g.connect(dest);s.start(t,1.1);end(s,t+D-skip+.05);return null;}
 if(k==='lock'){burst(noise(),[filt('bandpass',520,3)],{g:.22,a:.002,d:.05});burst(osc('square',1900),[filt('lowpass',3800,.5)],{g:.06,a:.002,d:.02,at:t+.012});return null;}
 return null;
}

// The bus every voice goes through: make-up gain into a fast limiter, so the score sits near the music's level without
// a peak ever clipping. (QA renders through the same function.)
export const SCORE_GAIN=2.6;
export function scoreBus(ctx,volume=SCORE_GAIN){
 const master=ctx.createGain(),limit=ctx.createDynamicsCompressor(),trim=ctx.createGain();
 master.gain.value=volume;limit.threshold.value=-11;limit.knee.value=5;limit.ratio.value=14;limit.attack.value=.002;limit.release.value=.16;trim.gain.value=.92;
 // lead: measured against the page's music, the score carried far more hiss above 5 kHz (paper, rush and swish
 // noise): -15 dB under its own level where the music sits -36 dB under. A shelf takes the edge off so the opening is
 // as warm as the music it hands over to; the notes (1-2 kHz) are untouched.
 const air=ctx.createBiquadFilter?.();
 if(air){air.type='highshelf';air.frequency.value=4200;air.gain.value=-8;master.connect(air);air.connect(limit);}else master.connect(limit);
 limit.connect(trim);trim.connect(ctx.destination);
 return {master,limit,trim,air};
}

// The film's running score. frame(n) is called for every film frame once sound is allowed.
export function createFilmScore(ctx,film,{volume=SCORE_GAIN}={}){
 const cues=buildCues(film),fps=film?.fps||30,{master,limit,trim}=scoreBus(ctx,volume);
 let next=0,joined=false,fired=0,room=null,stopped=false;
 function frame(n){
  if(stopped)return;const now=ctx.currentTime+.012;
  if(!joined){joined=true; // coming in at frame n: what is already over is dropped, what is sounding comes in part-way
   for(;next<cues.length&&cues[next].f<n-1;next++){const c=cues[next];if(c.sustain&&c.f+c.len>n+2){const h=play(ctx,master,c,now,(n-c.f)/fps);if(c.kind==='room')room=h;fired++;}}}
  for(;next<cues.length&&cues[next].f<=n;next++){const c=cues[next];if(c.line!=null)continue; // a typed letter: the player's typist strikes it on the sound clock (strike below)
   const h=play(ctx,master,c,now,0);if(c.kind==='room')room=h;fired++;}
 }
 function stop(fade=.9){if(stopped)return;stopped=true;const t=ctx.currentTime;room?.stop(t,fade);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(0,t+fade);setTimeout(()=>{try{master.disconnect();limit.disconnect();trim.disconnect();}catch{}},(fade+.3)*1000);}
 // the letters of line k, by letter index; strike(c, s) sounds one s seconds from now (scheduled ahead: even pace whatever the page is doing)
 const byLine=[];for(const c of cues)if(c.line!=null)(byLine[c.line]??=[])[c.letter]=c;
 const keys=k=>byLine[k]||null,strike=(c,s=0)=>{if(stopped)return;play(ctx,master,c,ctx.currentTime+.012+s,0);fired++;};
 return {frame,stop,keys,strike,cues,state:()=>({joined,fired,next,total:cues.length,stopped})};
}
