import {withAchievements} from './achievements';
import {personAge} from './family';
import type {Asset, AssetKind, CareerId, CityId, Economy, Game} from './types';
import {cities} from './world';

/** This deliberately models only the early ancient setting, not later historical eras. */
export const careers:Record<CareerId,{name:string; education:number; strength:number; wage:number; description:string}>={
 farmer:{name:'Земледелец',education:0,strength:0,wage:5,description:'Уход за полями и урожаем.'},
 artisan:{name:'Ремесленник',education:2,strength:0,wage:6,description:'Изготовление орудий и утвари.'},
 merchant:{name:'Торговец',education:4,strength:0,wage:8,description:'Обмен товарами на местном рынке.'},
 scribe:{name:'Писец',education:8,strength:0,wage:10,description:'Учёт запасов и хозяйственных сделок.'}
};
export const assets:Record<AssetKind,{name:string; base:number; yield:number; description:string}>={
 field:{name:'Поле',base:30,yield:3,description:'Доля урожая с обрабатываемой земли.'},
 herd:{name:'Стадо',base:45,yield:4,description:'Скот приносит ежегодный приплод и продукты.'},
 workshop:{name:'Мастерская',base:80,yield:7,description:'Небольшое ремесленное производство.'},
 clayPit:{name:'Участок добычи глины',base:55,yield:3,description:'Условный доступ к местному источнику сырья и ежегодный доход.'}
};
export const initialEconomy=():Economy=>({reserve:0,cargo:{grain:0,linen:0,pottery:0,clay:0,cotton:0,cottonCloth:0,linenCloth:0},career:null,experience:0,lastWorkYear:null,lastWorkDay:null,assets:[],nextAssetId:1});
export const ancientEconomy=(year:number)=>year>=-3000 && year< -1000;
export function price(g:Game,kind:AssetKind){const fluctuation=(g.seed%7)-3; const local=(g.world.currentCity==='uruk'||g.world.currentCity==='ur'||g.world.currentCity==='lagash'||g.world.currentCity==='susa')?(kind==='field'?-10:5):g.world.currentCity==='memphis'?(kind==='workshop'?5:0):0;const market=g.world.cities.find(c=>c.id===g.world.currentCity)?.infrastructure.market||0;return Math.max(1,Math.round(assets[kind].base*(100+fluctuation*3+local-market*2)/100));}
export function level(experience:number){return Math.min(5,1+Math.floor(experience/5));}
export function pay(g:Game){return g.economy.career?careers[g.economy.career].wage+(level(g.economy.experience)-1)*2:4;}
function log(g:Game,text:string,category='ХОЗЯЙСТВО') {return {date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category,text,personIds:[g.family.playerId]};}
function alive(g:Game){return g.family.playerDeathYear===null;}
function chooseCareerRaw(g:Game,id:CareerId):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Профессии других эпох пока не реализованы.'};
 if(!Object.hasOwn(careers,id))return {game:g,error:'Неизвестная профессия.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Профессия доступна с 12 лет.'};
 if(g.character.education<careers[id].education)return {game:g,error:`Необходимо знаний: ${careers[id].education}.`};
 if(g.economy.career===id)return {game:g,error:'Вы уже занимаетесь этим делом.'};
 return {game:{...g,economy:{...g.economy,career:id,experience:0},entries:[log(g,`Вы выбрали профессию: ${careers[id].name}.`,'КАРЬЕРА'),...g.entries]}};
}
function leaveCareerRaw(g:Game):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!g.economy.career)return {game:g,error:'У персонажа нет выбранной профессии.'};
 return {game:{...g,economy:{...g.economy,career:null,experience:0},entries:[log(g,'Вы оставили свою профессию.','КАРЬЕРА'),...g.entries]}};
}
function buyAssetRaw(g:Game,kind:AssetKind):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Рынок этой эпохи ещё не реализован.'};
 if(!Object.hasOwn(assets,kind))return {game:g,error:'Неизвестное имущество.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Приобретение имущества доступно с 12 лет.'};
 if(!Number.isSafeInteger(g.economy.nextAssetId)||g.economy.nextAssetId<1||g.economy.nextAssetId>=Number.MAX_SAFE_INTEGER||g.economy.assets.some(a=>a.id>=g.economy.nextAssetId))return {game:g,error:'Невозможно безопасно назначить номер имущества.'};
 const cost=price(g,kind);if(g.character.wealth<cost)return {game:g,error:`Нужно ${cost} припасов.`};
 const asset={id:g.economy.nextAssetId,kind,acquiredYear:g.year,cityId:g.world.currentCity,level:0};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-cost},economy:{...g.economy,nextAssetId:asset.id+1,assets:[...g.economy.assets,asset]},entries:[log(g,`Приобретено имущество: ${assets[kind].name}, стоимость ${cost} припасов.`),...g.entries]}};
}
function sellAssetRaw(g:Game,id:number):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Рынок этой эпохи ещё не реализован.'};
 const matches=g.economy.assets.filter(a=>a.id===id);if(matches.length!==1)return {game:g,error:matches.length?'Номер имущества неоднозначен.':'Имущество не найдено.'};
 const asset=matches[0];
 if(asset.cityId && asset.cityId!==g.world.currentCity)return {game:g,error:'Для продажи нужно находиться в городе, где расположено имущество.'};
 const amount=saleValue(g,asset);
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+amount},economy:{...g.economy,assets:g.economy.assets.filter(a=>a.id!==id)},entries:[log(g,`Продано имущество: ${assets[asset.kind].name}, получено ${amount} припасов.`),...g.entries]}};
}
function workRaw(g:Game):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Труд и профессии этой эпохи ещё не реализованы.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Работа доступна с 12 лет.'};
 if(g.economy.lastWorkYear===g.year&&g.economy.lastWorkDay===g.day)return {game:g,error:'Сегодня вы уже работали.'};
 if(g.character.stats.energy<15)return {game:g,error:'Недостаточно сил. Сначала отдохните.'};
 const wage=pay(g), exp=g.economy.experience+(g.economy.career?1:0);
 const promoted=g.economy.career&&level(exp)>level(g.economy.experience);
 const text=`${g.economy.career?`Работа: ${careers[g.economy.career].name}`:'Подённая работа'}; получено ${wage} припасов.${promoted?` Мастерство выросло до уровня ${level(exp)}.`:''}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+wage,stats:{...g.character.stats,energy:g.character.stats.energy-15,strength:Math.min(100,g.character.stats.strength+1)}},economy:{...g.economy,experience:exp,lastWorkYear:g.year,lastWorkDay:g.day},actionsToday:g.actionsToday+1,entries:[log(g,text,'КАРЬЕРА'),...g.entries]}};
}
/** Improvement costs depend on the asset type and target level, not the fluctuating market. */
export function upgradeCost(a:Asset):number {return Math.ceil(assets[a.kind].base*(a.level+1)/2);}
export function saleValue(g:Game,a:Asset):number {
 let invested=0; for(let level=0;level<a.level;level++)invested+=upgradeCost({...a,level});
 return Math.floor((price(g,a.kind)+invested)*.6);
}
function upgradeAssetRaw(g:Game,id:number):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Улучшение имущества в этой эпохе ещё не реализовано.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Улучшение имущества доступно с 12 лет.'};
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return {game:g,error:matches.length?'Номер имущества неоднозначен.':'Имущество не найдено.'};
 const asset=matches[0];
 if(asset.cityId && asset.cityId!==g.world.currentCity)return {game:g,error:'Для улучшения нужно находиться в городе, где расположено имущество.'};
 if(asset.level>=3)return {game:g,error:'Достигнут максимальный уровень имущества.'};
 const cost=upgradeCost(asset);
 if(g.character.wealth<cost)return {game:g,error:`Для улучшения нужно ${cost} припасов.`};
 if(g.character.stats.energy<10)return {game:g,error:'Для улучшения нужно 10 сил.'};
 const next={...asset,level:asset.level+1};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-cost,stats:{...g.character.stats,energy:g.character.stats.energy-10}},economy:{...g.economy,assets:g.economy.assets.map(a=>a.id===id?next:a)},entries:[log(g,`Улучшено имущество: ${assets[asset.kind].name} № ${id}, уровень ${next.level}; вложено ${cost} припасов.`),...g.entries]}};
}
/** Explicitly assign a previously unlocated legacy asset; does not establish where it was acquired. */
export function registerAssetLocation(g:Game,id:number):{game:Game;error?:string} {
 if(!alive(g)||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Учёт имущества в этой эпохе ещё не реализован.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Учёт имущества доступен с 12 лет.'};
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return {game:g,error:matches.length?'Номер имущества неоднозначен.':'Имущество не найдено.'};
 const asset=matches[0];
 if(asset.cityId!==null)return {game:g,error:'Место имущества уже записано.'};
 if(g.character.wealth<5)return {game:g,error:'Для учёта нужно 5 припасов.'};
 if(g.character.stats.energy<5)return {game:g,error:'Для учёта нужно 5 сил.'};
 const city=g.world.currentCity;
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth-5,stats:{...g.character.stats,energy:g.character.stats.energy-5}},economy:{...g.economy,assets:g.economy.assets.map(a=>a.id===id?{...a,cityId:city}:a)},entries:[log(g,`Место имущества ${assets[asset.kind].name} № ${id} записано как ${cities[city].name}; потрачено 5 припасов. Предыдущее местоположение неизвестно.`),...g.entries]}});
}
export function upgradeAsset(g:Game,id:number){return withAchievements(upgradeAssetRaw(g,id));}
export function assetIncomeParts(g:Game,a:Asset) {
 const base=assets[a.kind].yield,improvements=a.level*2;
 const market=a.cityId?g.world.cities.find(c=>c.id===a.cityId)?.infrastructure.market||0:0;
 return {base,improvements,market,total:base+improvements+market};
}
export function assetIncome(g:Game,a:Asset):number {return assetIncomeParts(g,a).total;}
/** Snapshot of current property. Unknown legacy locations remain a distinct bucket. */
export function assetIncomeByLocation(g:Game):{cityId:CityId|null;count:number;income:number}[] {
 const groups=new Map<CityId|null,{cityId:CityId|null;count:number;income:number}>();
 for(const asset of g.economy.assets){
  const group=groups.get(asset.cityId)??{cityId:asset.cityId,count:0,income:0};
  group.count++;group.income+=assetIncome(g,asset);groups.set(asset.cityId,group);
 }
 return [...groups.values()];
}
/** Income at the next rollover if current property and infrastructure remain unchanged. */
export function nextAssetIncome(g:Game) {
 const year=g.year===-1?1:g.year+1;
 const available=ancientEconomy(year);
 const locations=assetIncomeByLocation(g);
 return {year,available,locations,total:available?locations.reduce((n,p)=>n+p.income,0):0};
}
export function economyYear(g:Game):Game {
 if(!ancientEconomy(g.year)||g.economy.assets.length===0)return g;
 const income=assetIncomeByLocation(g).reduce((sum,group)=>sum+group.income,0);
 return {...g,character:{...g.character,wealth:g.character.wealth+income},entries:[log(g,`Имущество принесло ${income} припасов за год.`),...g.entries]};
}

export function chooseCareer(g:Game,id:CareerId){return withAchievements(chooseCareerRaw(g,id));}

export function leaveCareer(g:Game){return withAchievements(leaveCareerRaw(g));}

export function buyAsset(g:Game,kind:AssetKind){return withAchievements(buyAssetRaw(g,kind));}

export function sellAsset(g:Game,id:number){return withAchievements(sellAssetRaw(g,id));}

export function work(g:Game){return withAchievements(workRaw(g));}
