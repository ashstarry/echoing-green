const festivalPlaces={
 customer_one:[0.2,-4.665203977],customer_two:[2,-4.035658493],customer_three:[3.5,-2.885658493],market_browser:[0.6,-5.565203977],
 courier:[2,-1.850658493],postman:[-0.9,-4.665203977],strolling_parent:[-3.7,-2.195658493],garden_child:[4,-0.340846673],
 child_runner:[1.1,-2.2],child_parent:[3.1,-3.115658493],kite_child:[3.4,-1.218158493]
};
const shelterPlaces={
 customer_one:[-3.68,3.758281338],customer_two:[-2.24,4.858281338],customer_three:[-1.4,2.958281338],market_browser:[-4.7,2.558281338],
 courier:[-5.1,-2.126291549],postman:[-4.4,0.473708451],strolling_parent:[-3.9,-3.865203977],garden_child:[4.1,1.359153327],
 child_runner:[1.4,3.358281338],child_parent:[3.8,1.829341507],kite_child:[3.65,0.679341507]
};
export function eventCenter(id,task,fallback){const name=id.slice(9);return (task==='fireworks'?festivalPlaces[name]:task==='shelter'?shelterPlaces[name]:null)||fallback;}
export function eventScore(task,candidate,space,id){
 if(task!=='shelter')return 0;
 // Only the two nearest shop-side guests compete for the two separated roof slots.
 // Others use spacious umbrella sites instead of jamming the same narrow eave.
 const seekRoof=['resident.customer_one','resident.customer_two'].includes(id);
 return space.covered?(seekRoof?-8:2):0;
}
