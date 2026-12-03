import {replenishStock} from './marketStock';
import type {CityId, Game, Newspaper, World} from './types';

/** Population and growth are fictional simulation values, not historical census figures. */
export const cities:Record<CityId,{name:string;region:string;x:number;y:number;description:string;economy:string;birthplace:string}>= {
 nekhen:{name:'Нехен',region:'Египет',x:36,y:72,description:'Древний центр Верхнего Египта на западном берегу Нила.',economy:'Земледелие и местный обмен',birthplace:'Нехен, Древний Египет'},
 memphis:{name:'Мемфис',region:'Египет',x:35,y:55,description:'Поселение в районе древней столицы на границе Верхнего и Нижнего Египта.',economy:'Земледелие, ремесло и обмен',birthplace:'Мемфис, Древний Египет'},
 uruk:{name:'Урук',region:'Месопотамия',x:75,y:46,description:'Один из ранних городских центров южной Месопотамии.',economy:'Орошение, ремесло и обмен',birthplace:'Урук, Шумер'},
 ur:{name:'Ур',region:'Месопотамия',x:82,y:57,description:'Древний город южной Месопотамии; его политическое значение менялось на протяжении эпохи.',economy:'Орошение, ремесло и речной обмен',birthplace:'Ур, Южная Месопотамия'},
 lagash:{name:'Лагаш',region:'Месопотамия',x:88,y:40,description:'Древний шумерский центр южной Месопотамии; власть и значение менялись на протяжении эпохи.',economy:'Орошение, ремесло и местный обмен',birthplace:'Лагаш, Южная Месопотамия'},
 susa:{name:'Сузы',region:'Элам',x:94,y:25,description:'Древний центр области Сузианы; его связи и политическое положение менялись на протяжении эпохи.',economy:'Земледелие, ремесло и обмен',birthplace:'Сузы, Сузиана'},
 byblos:{name:'Библ',region:'Левант',x:52,y:32,description:'Древнее прибрежное поселение Восточного Средиземноморья, связанное с обменом и морскими путями.',economy:'Ремесло, земледелие и обмен',birthplace:'Библ, Левант'},
 thebes:{name:'Фивы',region:'Египет',x:39,y:64,description:'Область древнего поселения на Ниле; Фивы стали важным центром значительно позже начала эпохи.',economy:'Земледелие, ремесло и местный обмен',birthplace:'Фивы, Древний Египет'},
 mohenjo:{name:'Мохенджо-Даро',region:'Долина Инда',x:86,y:81,description:'Археологический город цивилизации Инда III тысячелетия до н. э. Поселение условно доступно в игре на протяжении всей эпохи, в том числе вне времени расцвета.',economy:'Земледелие, ремесло и местный обмен',birthplace:'Мохенджо-Даро, долина Инда'}
};
export const cityIds:CityId[]=['nekhen','memphis','uruk','ur','lagash','susa','byblos','thebes','mohenjo'];
export function cityForOrigin(origin:string):CityId {return origin.startsWith('Мемфис')?'memphis':origin.startsWith('Урук')?'uruk':origin.startsWith('Ур,')?'ur':origin.startsWith('Лагаш')?'lagash':origin.startsWith('Сузы')?'susa':origin.startsWith('Библ')?'byblos':origin.startsWith('Фивы')?'thebes':origin.startsWith('Мохенджо-Даро')?'mohenjo':'nekhen';}
export const initialWorld=(year:number,origin='Нехен'):World=>({lastTreatment:null,currentCity:cityForOrigin(origin),initializedYear:year,cities:[{id:'nekhen',population:1800,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'memphis',population:3000,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'uruk',population:4500,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'ur',population:3500,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'lagash',population:3000,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'susa',population:2500,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'byblos',population:1800,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'thebes',population:1500,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}},{id:'mohenjo',population:2500,infrastructure:{irrigation:0,market:0,shrine:0,healing:0}}],newspapers:[]});
export const supportedWorld=(year:number)=>year>=-3000&&year< -1000;
export const historicalEvents=[
 {year:-2700,region:'Египет',title:'Начало эпохи Древнего царства',text:'Около этого времени в Египте складывается Древнее царство; датировка приведена приблизительно.',loss:0},
 {year:-2500,region:'Долина Инда',title:'Городская цивилизация Инда',text:'Около этого времени в долине Инда развивается городская цивилизация, одним из центров которой был Мохенджо-Даро. Датировка приблизительна.',loss:0},
 {year:-2334,region:'Месопотамия',title:'Возвышение Аккада',text:'Около 2334 г. до н. э. начинается правление Саргона Аккадского и расширение Аккадского государства.',loss:0},
 {year:-2200,region:'Египет',title:'Кризис в Египте',text:'В конце Древнего царства Египет переживает политические и хозяйственные потрясения. Дата в симуляции условна.',loss:3},
 {year:-2112,region:'Месопотамия',title:'Начало правления Ур-Намму',text:'Около этого времени Ур-Намму становится правителем Ура и основывает III династию; хронология приблизительна.',loss:0},
 {year:-2094,region:'Месопотамия',title:'Начало правления Шульги',text:'Около этого времени Шульги становится правителем государства III династии Ура; хронология приблизительна.',loss:0},
 {year:-2100,region:'Месопотамия',title:'Третья династия Ура',text:'Приблизительно в это время в южной Месопотамии усиливается государство III династии Ура.',loss:0},
 {year:-2055,region:'Египет',title:'Объединение Египта',text:'Около этого времени Ментухотеп II объединяет Египет; начало Среднего царства датируется приблизительно.',loss:0},
 {year:-2004,region:'Месопотамия',title:'Падение Ура',text:'Около 2004 г. до н. э. Ур подвергается разгрому, а власть III династии Ура прекращается; хронология приблизительна.',loss:0},
 {year:-1792,region:'Месопотамия',title:'Хаммурапи становится царём Вавилона',text:'Около 1792 г. до н. э. начинается правление Хаммурапи; хронология древнего Ближнего Востока приблизительна.',loss:0},
 {year:-1595,region:'Месопотамия',title:'Разграбление Вавилона',text:'Около 1595 г. до н. э. хеттское войско захватывает и разоряет Вавилон; точная датировка зависит от принятой хронологии.',loss:0},
 {year:-1550,region:'Египет',title:'Начало Нового царства',text:'Около 1550 г. до н. э. начинается эпоха Нового царства в Египте.',loss:0},
 {year:-1479,region:'Египет',title:'Тутмос III и Хатшепсут',text:'Около этого времени начинается царствование Тутмоса III; Хатшепсут действует как регент, позже становясь соправителем. Даты приблизительны.',loss:0},
 {year:-1279,region:'Египет',title:'Начало правления Рамсеса II',text:'Около этого времени Рамсес II становится правителем Египта; датировка приблизительна.',loss:0},
 {year:-1265,region:'Элам',title:'Унташ-Галь и Элам',text:'Около этого времени в среднеэламский период правил Унташ-Галь; хронология приблизительна.',loss:0},
 {year:-1274,region:'Египет',title:'Битва при Кадеше',text:'Около 1274 г. до н. э. египетские и хеттские войска сражаются у Кадеша.',loss:0},
 {year:-1200,region:'Месопотамия',title:'Потрясения бронзового века',text:'Около 1200 г. до н. э. ряд государств Восточного Средиземноморья и Ближнего Востока переживает кризис.',loss:0},
 {year:-671,region:'Египет',title:'Ассирийское вторжение в Египет',text:'В 671 г. до н. э. ассирийское войско вторглось в Египет и захватило Мемфис.',loss:0},
 {year:-612,region:'Месопотамия',title:'Падение Ниневии',text:'В 612 г. до н. э. войска вавилонян и мидян взяли Ниневию, столицу Ассирии.',loss:0},
 {year:-539,region:'Месопотамия',title:'Завоевание Вавилона персами',text:'В 539 г. до н. э. Вавилония перешла под власть персидского царя Кира II.',loss:0},
 {year:-525,region:'Египет',title:'Персидское завоевание Египта',text:'В 525 г. до н. э. Египет был завоёван персами при Камбисе II.',loss:0},
 {year:-332,region:'Египет',title:'Александр в Египте',text:'В 332 г. до н. э. Александр Македонский вошёл в Египет; начался македонский период.',loss:0}
];
/** Reference chronology, not evidence that the dynasty witnessed an event. */
export function historicalTimeline(year:number) {
 return historicalEvents.filter(event=>event.year<=year).slice().sort((a,b)=>b.year-a.year);
}
/** Route parameters are gameplay abstractions, not historical travel times. */
export function route(from:CityId,to:CityId) {
 const interregional=cities[from].region!==cities[to].region;
 return {days:interregional?90:30,cost:interregional?12:4,energy:20};
}
/** Cargo adds a surcharge per started block of ten units; estimates match journey execution. */
export function journeyQuote(g:Game,to:CityId) {
 const from=g.world.currentCity,base=route(from,to);
 const cargo=Object.values(g.economy.cargo).reduce((n,count)=>n+count,0);
 const blocks=Math.ceil(cargo/10),interregional=cities[from].region!==cities[to].region;
 const war=interregional&&(g.world.politics?.warYears??0)>0;
 const extra={days:blocks*(interregional?5:2)+(war?15:0),cost:blocks*(interregional?4:2)+(war?4:0),energy:blocks*2};
 return {days:base.days+extra.days,cost:base.cost+extra.cost,energy:base.energy+extra.energy,cargo,extra};
}
const yearSuffix=(year:number)=>`· ${year<0?`${Math.abs(year)} г. до н. э.`:`${year} г. н. э.`}`;
/** Close the previous year once, then evolve the new year. */
export function worldYear(before:Game, current:Game):Game {
 const home=before.world.currentCity;
 const population=before.world.cities.find(c=>c.id===home)?.population||0;
 // Day-by-day filler is intentionally omitted; full history remains in the chronicle.
 const entryIds:number[]=[];
 // Entries are only prepended. Reverse indices remain stable as the chronicle grows.
 for(let index=0;index<before.entries.length;index++){
  const e=before.entries[index];if(!e.date.endsWith(yearSuffix(before.year)))break;
  if(e.category!=='НОВЫЙ ДЕНЬ')entryIds.push(before.entries.length-1-index);
 }
 const newspaper={year:before.year,cityId:home,population,entryIds};
 const cityStates=current.world.cities.map((city,index)=>{
  if(!supportedWorld(current.year))return city;
  const drift=((current.seed+index*7)%9)-4;
  const growth=Math.round(city.population*(0.001+drift*0.00015+city.infrastructure.irrigation*0.0005+(city.policy&&city.policy!=='balanced'?0.0002:0)));
  return {...replenishStock(city),population:Math.max(100,Math.min(100000,city.population+growth))};
 });
 const localInfrastructure=supportedWorld(current.year)&&current.family.playerDeathYear===null?cityStates.find(c=>c.id===current.world.currentCity)!.infrastructure:null;
 const localShrine=localInfrastructure?.shrine??0,localHealing=localInfrastructure?.healing??0;
 let next:Game={...current,character:{...current.character,stats:{...current.character.stats,happiness:Math.min(100,current.character.stats.happiness+localShrine),health:Math.min(100,current.character.stats.health+localHealing*2)}},world:{...current.world,cities:cityStates,newspapers:[...current.world.newspapers,newspaper]}};
 for(const event of historicalEvents.filter(e=>e.year===current.year)){
  const local=cities[next.world.currentCity].region===event.region;
  const lost=local?Math.min(next.character.wealth,event.loss):0;
  const text=`${event.title}. ${event.text}${local&&event.loss?` Местное хозяйство теряет ${lost} припасов.`:''}`;
  next={...next,character:{...next.character,wealth:next.character.wealth-lost},entries:[{date:`1-й день ${yearSuffix(current.year)}`,category:'ИСТОРИЧЕСКОЕ СОБЫТИЕ',text,...(local?{personIds:[next.family.playerId]}:{})},...next.entries]};
 }
 return next;
}

/** Stable reverse references avoid duplicating narrative text in every annual issue. */
export function newspaperEntries(game:Game,paper:Newspaper) {return paper.entryIds.map(id=>game.entries[game.entries.length-1-id]).filter((entry):entry is Game['entries'][number]=>!!entry);}
