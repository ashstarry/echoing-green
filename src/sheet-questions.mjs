import {ASIDES} from './aside-choice.mjs';
import {shows,channels,places,leads,nouns} from './sheet-v2.mjs';
export const rules="A visitor typed or said this to a tiny paper town on a music box. The town never refuses, never explains and never answers in words: it answers with a performance of paper, lantern light, weather and neighbours. Read feelings, images, jokes and poems as invitations; a command is not required. Each question is answered independently for the same sentence. Choose what the town should PERFORM in reply. Use `as_is` or `none` only where a question offers it and its instruction allows it. Negation and the visitor's last correction win.";
const words=id=>id.replace(/^[^.]*\./,'').replaceAll('_',' ');
const criteria=ids=>Object.fromEntries(ids.map(id=>[id,words(id)]));
const q=(instructions,criteria)=>({type:'choice',instructions,criteria});
const ritualNames={tea:'Bring a cup of tea to a neighbour',snack:'Offer a steamed snack',homecoming:'Welcome someone at the lit door',prepare:'Set out stools, snacks and lamps for a celebration',reopen:'Reopen the street after rain',spring:'Bring out pots and unfold flowers',company:'Walk together',leaves:'Sweep leaves',remember:"Keep a memento with the visitor’s words",recall:'Read the memento',putaway:'Put the memento away',laundry:'Hang cloths',bring_in:'Bring cloths in',wander:'Send the rain cloud wandering',depart:'See someone off',welcome:'Welcome an arrival',deliver:'Send a parcel by tram',hold:'Hold the tram at the station',auto:'Resume regular tram service'};
export function sheetQuestions(fields,selected,entities,state){
 const exists=id=>entities.some(e=>e.id===id);
 const questions={
 reading:q('What kind of sentence is this?',{request:'Asks for something the town can do or show',feeling:'Feeling, memory, image, mood or poem without a command',impossible:'Surreal or impossible request',one_thing:'Precise request about one inhabitant, animal or object',greeting:'Greeting, thanks, small talk or question about the place',noise:'Unreadable fragment, numbers or nonsense',still:'Stop, do nothing, be quiet or keep everything as it is',hostile:'Dismissive or testing remark without a request'}),
 show:q('Which single performance best answers the visitor? Always pick the closest one, even when nothing fits exactly. For a dismissive remark pick the performance most likely to win the visitor over.',Object.fromEntries(Object.entries(shows).map(([id,d])=>[id,d.description])))};
 const hints={sky:'Which sky would make this reply most beautiful? Do not pick the current sky just because it is current; `as_is` only if any sky would do.',weather:'Which weather suits this reply? Use as_is only without a weather hint.',air:'What should drift through the air? Choose none for empty air or as_is without a hint.',glow:'How should lamps and windows glow? Use as_is without a hint.',wind:'What wind suits the sentence? Use as_is without a hint.',energy:'How big and fast should the town move?',mood:'What feeling should the town express?',scale:'How many neighbours take part?'};
 for(const [id,values] of Object.entries(channels))questions[id]=q(hints[id],criteria(values.split(' ')));
 questions.aside=q('A small folding paper theatre can open beside the town and send its own world across the streets while the main performance plays. Which of these best echoes the meaning, image or mood of the sentence? Prefer a fresh, poetic echo over repeating the main performance. Choose none only when the visitor wants quiet, less, or nothing more.',{...ASIDES,none:'Nothing more: the visitor wants calm, less, or no extra'});
 questions.place=q('Where should the reply centre?',Object.fromEntries(Object.entries(places).filter(([,v])=>exists(v[0])).map(([k,v])=>[k,v[1]])));
 questions.lead=q('Who should lead this reply?',criteria(Object.keys(leads).filter(k=>!leads[k]||exists(leads[k]))));
 for(const n of nouns)questions['image:'+n]=q('Does the sentence mention or clearly evoke '+n+'?',criteria(['yes','no']));
 questions.only_this=q('Does the visitor say that everyone or everything else should stay as it is?',criteria(['yes','no']));
 questions.negated=q('Is the main thing negated, merely hypothetical, or only praise of something past?',criteria(['yes','no']));
 for(const [id,d] of Object.entries(fields)){
  const name=id==='selected_object'?'the selected '+words(selected.id):words(id);
  questions[id]=q('Does the visitor independently ask '+name+' to act? A pronoun refers only to the selection. Choose keep for an unrelated, negated or unsupported action.',criteria(Object.keys(d.choices)));
  questions['scope:'+id]=q('Is '+name+' independently addressed by this sentence?',d.kind==='object'&&id!=='selected_object'?{no:'No',group:'This group or unique object',selected:'Only the selected member',unclear:'Ambiguous member'}:{yes:'Yes',no:'No',unclear:'Ambiguous reference'});
 }
 const rituals={none:'No clearly named ritual'};
 for(const [domain,actions] of Object.entries(state.rituals))for(const action of actions){
  if(domain==='craft'&&['recall','putaway'].includes(action)&&state.memory_count===0||domain==='paper'&&['read','collect'].includes(action)&&state.paper_count===0)continue;
  if(domain==='journey'&&action!=='rest'&&(state.train_at_station===false||state.traveler_available===false||['deliver','depart'].includes(action)&&state.passenger_phase==='riding'||action==='welcome'&&state.passenger_phase==='waiting'&&!state.completed_trips))continue;
  if(domain==='train'&&action==='hold'&&state.train_at_station===false)continue;
  rituals[domain+':'+action]=ritualNames[action]||(action==='rest'&&domain!=='cloud'?'End the current '+domain+' ritual':null)||({paper:words(action)+' a note',cloud:'Move the little rain cloud to '+(action==='rest'?'its home':action),craft:action==='umbrella'?'Share an umbrella':words(action)+' street craft',neighborhood:words(action)+' neighbourhood ritual',journey:'End the tram journey'})[domain];
 }
 questions.ritual=q('Does the visitor ask BY NAME for one of these small street rituals? Choose none unless clearly named.',rituals);
 return questions;
}
