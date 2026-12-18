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
const interchangeable=(line,alternate)=>({...line,alternate});
// Six windows on the drawer per turn of the long roll. The folded set
// behind each window changes on the next winding. Same controls and sky.
export const TAPE_LINES=[
 interchangeable(words('sea','Take me to the beach.','有点想去海边了。'),
   words('reef','Let’s visit the aquarium.','想去水族馆看看。')),
 line('fox','Little fox, go say hello.','小狐狸，去和街坊打个招呼。'),
 plaque('festival','Fill the sky with fireworks.','在夜空里开一朵花火。'),
 line('paper','Tie my paper wish to the tree.','把我的心愿挂上枝头。'),
 words('dance','Will you dance with me?','愿意陪我跳舞吗？'),
 interchangeable(words('railsky','I missed the last train.','今天又错过了末班车。'),
   words('fair','Can we ride the Ferris wheel?','想坐一次摩天轮。')),
 line('cloud','Send a little cloud for a stroll.','小雨云，去街上散散步。'),
 plaque('market','Open the night market.','今晚，夜市开张吧。'),
 line('music','Play a tune for the children.','给孩子和小狐狸弹一支曲子。'),
 plaque('snow','Let it snow on the rooftops.','让雪轻轻落在屋顶上。'),
 interchangeable(words('garden','Remember those paper windmills?','还记得小时候的纸风车吗？'),
   words('firefly','I miss catching fireflies.','好想再去捉萤火虫。')),
 words('shadow','Tell me a story about a dragon.','给我讲个关于龙的故事。'),
 line('tea','Pour a steaming cup of tea.','用一杯热茶，暖一暖双手。'),
 line('spring','Let spring bloom in every lane.','让春天在街角舒展开来。'),
 line('parcel','A little gift came by tram.','去接电车捎来的小礼物。'),
 interchangeable(words('gull','Have you ever seen a whale?','你见过鲸鱼吗？'),
   words('balloon','I’d love a hot air balloon ride.','我想坐一次热气球。')),
 line('night','Light the lanterns one by one.','让纸灯一盏一盏亮起来。','lantern'),
 words('wind','A little wind to lift the kite.','让风筝乘上这阵风。'),
 words('storm','Let it rain. Open the umbrellas.','雨落下来，撑起满街的伞。'),
 words('maple','I love the autumn leaves.','我喜欢秋天的红叶。'),
 interchangeable(words('planet','Can we see Saturn tonight?','今天能看到土星吗？'),
   words('band','What if the animals had a band?','去听小动物乐队演出吧。')),
 line('homecoming','Leave a light on for me.','等我回家，留一盏灯。'),
 line('company','Walk a little way with me.','陪我走一小段路吧。'),
 words('dawn','Let me see the dawn.','让我看看清晨的第一束光。'),
 words('stillWater','Good night, little town.','晚安，小镇。'),
 interchangeable(words('winter','A cable car ride in the snow.','想坐缆车看看雪山。'),
   words('mill','Take me to the waterfall.','带我去看看瀑布吧。')),
 line('prepare','Get the square ready for a party.','一起准备一个值得庆祝的夜晚。'),
 line('umbrella','Share an umbrella with me.','这把伞，分一半给我吧。'),
 words('rainbow','A rainbow after the rain.','雨后会有彩虹吗？'),
 words('comets','Let’s watch the shooting stars.','一起看流星吧。')
];
export const ALL_TAPE_LINES=TAPE_LINES.flatMap(w=>w.alternate?[w,w.alternate]:[w]);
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
 if(q?.accent?.sea?.variant&&!q.accent.auto)return q.accent.sea.variant;
 if(['maple','rainbow','comets','stillWater'].includes(q?.moment))return q.moment;
 const kind=q?.staging?.show||q?.expectedSceneKind;
 if(q?.theatreFallback==='sky')return 'night';
 if(q?.items?.some(i=>i.target==='animal.garden_fox'))return 'fox';
 if(q?.items?.some(i=>i.target==='cloud'))return 'cloud';
 return staged[kind]||kind;
}
