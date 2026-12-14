import {WISH_SUGGESTIONS} from './wish-suggestions.mjs';
import {quickWishItems} from './quick-wishes.mjs';

// One winding of the tape. Separate the four carved scenes with wishes
// visitors might write in their own words. Reading a line never submits it.
export const TAPE_PERIOD_MS=4100;
const originals=new Map(WISH_SUGGESTIONS.map(w=>[w.id,w]));
const line=(id,en,zh,tag)=>{
 const entry=originals.get(id);
 if(!entry)throw Error('Unknown wish '+id);
 return {...entry,en,zh,tag};
};
const plaque=(id,en,zh)=>({id,tag:id,en,zh,items:quickWishItems(id)});
const words=(id,en,zh)=>({id,en,zh,words:true});
// Arrange by what the visitor sees. Alternate wide shots with the fox,
// the guitarist and the little hand-offs. The long catalogue stays playable
// by name, but repeated scenes and subtle variations stay off the tape.
export const TAPE_LINES=[
 words('sea','Could the sea come to town?','大海能来小镇做客吗？'),
 line('fox','Little fox, go say hello.','小狐狸，去和街坊打个招呼。'),
 plaque('festival','Fill the sky with fireworks.','在夜空里开一朵花火。'),
 line('paper','Tie my paper wish to the tree.','把我的心愿挂上枝头。'),
 words('railsky','A train across the Milky Way.','让银河列车驶过星空。'),
 words('dance','Will you dance with me?','愿意陪我跳舞吗？'),
 line('cloud','Send a little cloud for a stroll.','小雨云，去街上散散步。'),
 plaque('market','Open the night market.','今晚，夜市开张吧。'),
 line('music','Play a tune for the children.','给孩子和小狐狸弹一支曲子。'),
 words('garden','A garden of paper windmills.','让风车转遍纸花园。'),
 plaque('snow','Let it snow on the rooftops.','让雪轻轻落在屋顶上。'),
 words('shadow','A paper dragon chases the moon.','让皮影戏里的巨龙去追月亮。'),
 line('tea','Pour a steaming cup of tea.','用一杯热茶，暖一暖双手。'),
 line('spring','Let spring bloom in every lane.','让春天在街角舒展开来。'),
 words('gull','A whale beneath the moon.','让鲸鱼跃出月光下的海浪。'),
 line('parcel','A little gift came by tram.','去接电车捎来的小礼物。'),
 line('night','Light the lanterns one by one.','让纸灯一盏一盏亮起来。','lantern'),
 words('wind','A little wind to lift the kite.','让风筝乘上这阵风。'),
 words('storm','Let it rain. Open the umbrellas.','雨落下来，撑起满街的伞。'),
 words('planet','Set the little planets spinning.','让小行星围着太阳旋转。'),
 line('homecoming','Leave a light on for me.','等我回家，留一盏灯。'),
 line('company','Walk a little way with me.','陪我走一小段路吧。'),
 words('dawn','Let me see the dawn.','让我看看清晨的第一束光。'),
 words('winter','Cable cars over a snowy village.','让两辆缆车越过雪村。'),
 line('prepare','Get the square ready for a party.','一起准备一个值得庆祝的夜晚。'),
 line('umbrella','Share an umbrella with me.','这把伞，分一半给我吧。')
];
export const tagForText=new Map(TAPE_LINES.filter(w=>w.tag).flatMap(w=>[[w.en,w.tag],[w.zh,w.tag]]));

// Contextual replies and typed requests can stage one of the same shows.
// Remember the visible activity even if the wording or entry point differs.
const staged={
 far_sea:'sea',fireworks:'festival',festival:'festival',paper_hang:'paper',paper_note:'paper',
 bon_dance:'dance',paper_snow:'snow',snow:'snow',shadow_play:'shadow',tea_service:'tea',
 sky_lanterns:'night',lantern_night:'night',lantern:'night',play:'wind',train:'parcel',
 rain:'storm',umbrella_bloom:'storm',supper:'market',morning:'dawn',reopen:'dawn',
 umbrella_walk:'umbrella',company_walk:'company',parcel_handoff:'parcel'
};
export function tapeAct(q){
 if(q?.staging?.wing)return q.staging.wing;
 const kind=q?.staging?.show||q?.expectedSceneKind;
 if(q?.theatreFallback==='sky')return 'night';
 if(q?.items?.some(i=>i.target==='animal.garden_fox'))return 'fox';
 if(q?.items?.some(i=>i.target==='cloud'))return 'cloud';
 return staged[kind]||kind;
}
