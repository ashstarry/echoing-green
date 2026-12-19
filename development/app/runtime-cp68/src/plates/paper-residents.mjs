import {sculptResident} from './carved-residents.mjs';
// Leave the rest skeleton, body scale and limb sockets in their authored places.
// All trims are folded into the existing mesh for the body part they follow.
const fabric = {
  assistant_gardener:['beret','apron',0xbab398], gardener:['straw','apron',0x92a074],
  child_listener:['knit','scarf',0xdbaa51], child_runner:['knit','scarf',0xe9cb8c],
  garden_child:['straw','scarf',0xe1a869], kite_child:['cap','vest',0xe6ab6f],
  child_parent:['short','vest',0xbca77b], strolling_parent:['bob','shawl',0x6f928b],
  courier:['cap','bag',0xba8354], postman:['cap','bag',0xc39965],
  customer_one:['beret','scarf',0xe9b49a], customer_two:['cap','vest',0xb8ab8c],
  customer_three:['short','scarf',0x78a4a1], market_browser:['beret','bag',0xbd8b66],
  elder:['bun','shawl',0xcead80], listener:['bob','shawl',0xe3b27d],
  musician:['cap','scarf',0xc88b53], porch_resident:['short','vest',0xbca979],
  quiet_reader:['beret','scarf',0x759095], returning_resident:['short','scarf',0xf2cb9b],
  station_attendant:['cap','vest',0x7d9fa4], station_traveler:['straw','bag',0x926b51],
  vendor_bread:['cap','apron',0xe2d0a7], vendor_flower:['short','apron',0xdbbd87],
  vendor_lamp:['cap','apron',0xc9a36d], waiting_passenger:['cap','scarf',0xe3bd8c],
  waiting_passenger_2:['beret','vest',0x81a79d], water_companion:['knit','scarf',0xceac8d],
  water_visitor:['beret','shawl',0xe6bf86], cyclist:['cap','coat',0xddc18a]
};

export function dressResident(batch,geometry,material){
 const [,id,part]=batch.split('/');
 if(!id?.startsWith('resident.'))return geometry;
 const name=id.slice(9);
 return sculptResident(name,part,geometry,material,fabric[name])||geometry;
}
