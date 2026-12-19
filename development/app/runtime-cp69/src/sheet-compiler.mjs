import {rules,sheetQuestions} from './sheet-questions.mjs';
import {stageAnswers,compileStaging,shows} from './sheet-v2.mjs';
import {normalizeExperienceContext} from './experience-choices.mjs';
export const DEFAULT_STATE={weather:'clear',day_phase:'dusk',festival:'quiet',train:'auto',selected_entity:null,passenger_phase:'waiting',reader_book:'open',festival_auto:false};
export function createSheetCompiler({contract,registry,selectedCatalog,model}){
 function normalizeState(input={}){
  const s={...DEFAULT_STATE};
  for(const k of ['weather','day_phase','festival','train','light','breeze','occasion','music','street'])if(input[k]&&Object.hasOwn(contract.fields[k].choices,input[k])&&input[k]!=='keep')s[k]=input[k];
  if(Number.isInteger(input.memory_count)&&input.memory_count>=0&&input.memory_count<=6)s.memory_count=input.memory_count;
  if(Number.isInteger(input.paper_count)&&input.paper_count>=0&&input.paper_count<=6)s.paper_count=input.paper_count;
  if(typeof input.selected_entity==='string'&&(contract.fields[input.selected_entity]?.kind==='resident'||registry.entities.some(e=>e.id===input.selected_entity)))s.selected_entity=input.selected_entity;
  if(['waiting','riding'].includes(input.passenger_phase))s.passenger_phase=input.passenger_phase;
  if(typeof input.train_at_station==='boolean')s.train_at_station=input.train_at_station;
  if(typeof input.traveler_available==='boolean')s.traveler_available=input.traveler_available;
  if(['open','closed'].includes(input.reader_book))s.reader_book=input.reader_book;if(typeof input.festival_auto==='boolean')s.festival_auto=input.festival_auto;
  if(input.scene_direction===1){s.scene_direction=1;s.shore_ready=input.shore_ready===true;s.shore_companion=input.shore_companion===true;}
  s.experience_context=normalizeExperienceContext(input.experience_context);
  s.individual_overrides={light:input.individual_overrides?.light===true,breeze:input.individual_overrides?.breeze===true};return s;
 }
 function literalFields(current){
  const fields=Object.fromEntries(Object.entries(contract.fields).filter(([,d])=>['resident','object'].includes(d.kind)));
  const selected=selectedCatalog[current.selected_entity];
  if(selected?.actions.length)fields.selected_object={kind:'object',members:[selected.id],label:selected.id,choices:{keep:'Keep',...Object.fromEntries(selected.actions.map(a=>[a.id,a.label]))}};
  return fields;
 }
 function makeSheetRequest(text,input={}){
  if(typeof text!=='string'||!text.trim()||text.length>600)throw Error('Enter 1–600 characters');
  const normalized=normalizeState(input);
  const current={...normalized,light:normalized.light||'warm',breeze:normalized.breeze||'gentle',air:['petals','leaves'].includes(input.air)?input.air:'none',
  running_show:typeof input.running_show==='string'?input.running_show:null,completed_trips:!!input.completed_trips,
  history:(Array.isArray(input.history)?input.history:[]).slice(-2).map(x=>Object.hasOwn(shows,x)?x:null)};
  delete current.experience_context;
  const rituals=Object.fromEntries(['craft','paper','neighborhood','journey','cloud','train'].map(k=>[k,Object.keys(contract.fields[k].choices).filter(x=>x!=='keep')]));
  rituals.craft=[...new Set([...rituals.craft,'company'])];
  const questions=sheetQuestions(literalFields(current),selectedCatalog[current.selected_entity],registry.entities,{...current,rituals});
  return {model,state:JSON.stringify({user_utterance:text,current,rules}),questions,provider:{allow_fallbacks:false}};
 }
 function parseSheet(raw,request){
  const {current}=JSON.parse(request.state);
  return compileStaging(stageAnswers(raw,request,literalFields(current)),current);
 }
 return {normalizeState,makeSheetRequest,parseSheet};
}
