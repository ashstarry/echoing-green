export function answerFixture(request,overrides={}){
 const answers={};
 for(const [id,q] of Object.entries(request.questions)){
  const ids=Object.keys(q.criteria),choice=overrides[id]??['keep','as_is','none','no','no_change','anyone_nearby','gentle','calm','town'].find(x=>ids.includes(x))??ids[0];
  if(!ids.includes(choice))throw Error('Invalid fixture for '+id);
  answers[id]={type:'choice',choice,probabilities:Object.fromEntries(ids.map(x=>[x,x===choice?.91:.09/(ids.length-1)]))};
 }
 return {answers};
}
