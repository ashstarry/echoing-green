// lead: the words of the opening film (shared by the player, which shows them, and the score, which sounds them)
// Owner's review of the first version ("Open." / "Hang up a moon." / "Light the lamps."): "say it more clearly and say
// nothing useless: every line must tell the visitor that they can say anything, that the town will answer, and that
// it answers in kind; and the lines do not land on the beat". So the three lines ARE the promise, one layer each, and
// each one finishes typing on the exact frame of a beat the film already has (picture and sound), so the film seems to
// answer the sentence that has just been typed:
//   "Say anything."                    last letter on the latch: the box opens
//   "The whole town is listening."     last letter as the town seats itself in the open box
//   "Every word gets its own answer."  typed while the lamps come on one by one, each with its own note; last letter
//                                      on the last lamp
// then the slogan says the whole of it once, and the page's own tape takes over.
// The frames come from film.json's events, so a re-cut film keeps its words on its picture.
export function spellsOf(film){
 const ev=film?.events||{},mv=film?.movements||{},stop=mv.C_stop??121,latch=mv.D_bloom??146,risen=ev.town_risen??mv.F_showcase??216,
  lamps=ev.lamps_on||[232,268],settle=mv.E_settle??318;
 return {spells:[
   {text:'Say anything.',from:stop+3,to:latch,out:latch+26,beat:'latch'},
   {text:'The whole town is listening.',from:latch+32,to:risen,out:risen+12,beat:'seat'},
   {text:'Every word gets its own answer.',from:lamps[0],to:lamps[1],out:lamps[1]+18,beat:'lamp'}],
  creed:[lamps[1]+28,settle+28]};
}
// what the line shows at film frame n: which line, how many letters, whether it is leaving
export function spellAt(plan,n){
 let at=-1;for(let i=0;i<plan.spells.length;i++)if(n>=plan.spells[i].from)at=i;
 if(at<0)return {i:-1,chars:0,out:true,creed:false};
 const sp=plan.spells[at],chars=Math.max(0,Math.min(sp.text.length,Math.floor((n-sp.from)/Math.max(1,sp.to-sp.from)*(sp.text.length-1))+1));
 return {i:at,chars,out:n>=sp.out,creed:n>=plan.creed[0]&&n<plan.creed[1]};
}
