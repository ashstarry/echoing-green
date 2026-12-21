import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,queueIntent,inputBusy,step} from './support/audit-utils.mjs';
import {beginInput,activateInput} from '../src/input-session.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {stageReply} from '../src/wing-story.mjs';
import {resolveActionItems,showFollowOns} from '../src/action-availability.mjs';
import {serialize,restore} from '../src/simulation.mjs';
import {farSeaPose} from '../src/far-sea.mjs';

const start=(s,nav,words)=>{
 const plan=stageReply(compileStaging(localStaging(words)),words);
 assert(beginInput(s,[],{source:'words',listening:true}).accepted);
 const c=nav.activities.objectCatalog;
 const {items}=showFollowOns(s,resolveActionItems(plan.items,c),plan);
 const opts={source:'words',plan,quietResponse:true,sourceText:words};
 const result=queueIntent(s,items,opts,c);assert(result.accepted);
 activateInput(s,items,result.receipt.id,opts);
};
for(const [words,wing,lead] of [
 ['想坐一次摩天轮。','fair'],['Take me to the aquarium.','reef'],['想看鲸鱼。','gull'],
 ['让水车在雨里转起来','mill','rain'],['夜市开张，让摩天轮也亮起来。','fair','market'],
 ['摩天轮上方放一场烟花。','fair','festival'],['Play the guitar with the animal band.','band','music']
])test('The tape returns at the end of '+words+' without opening a second turn',()=>{
 let {s,nav}=setup(601,3);
 start(s,nav,words);
 let seen=false,checked=false,home=null,due=null;
 for(let i=0;i<800;i++){
  step(s,nav);
  const q=s.inputSession,p=lead?q.accent:s.setPiece;
  if(p?.kind==='sea'&&s.time>=p.start){
   assert.equal(p.sea.variant,wing);due=p.end;
   const visible=farSeaPose(p,s.time).visible;
   if(visible){
    seen=true;
    assert(inputBusy(s));
    if(due-s.time<1&&!checked){
     assert(!beginInput(s,[]).accepted);
     s=restore(serialize(s),nav);assert(inputBusy(s));checked=true;
    }
   }else if(seen)home??=s.time;
   if(p.end>s.time)assert(inputBusy(s),'a retracting prop still owns the clock');
  }
  if(!inputBusy(s)){
   assert(seen&&checked&&home!==null);
   assert(s.time>=due-1e-8&&s.time-home<.49,'no serial bow after the drawer');
   assert(!s.setPiece);assert(s.festivalUntil<=s.time);
   assert.notEqual(s.sceneEvent?.phase,'closing');
   assert(beginInput(s,[],{source:'words',listening:true}).accepted);
   return;
  }
 }
 assert.fail('did not return the paper');
});

