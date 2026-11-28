import {personAge} from './family';
import type {AssetKind, CareerId, Economy, Game} from './types';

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
 workshop:{name:'Мастерская',base:80,yield:7,description:'Небольшое ремесленное производство.'}
};
export const initialEconomy=():Economy=>({career:null,experience:0,lastWorkYear:null,lastWorkDay:null,assets:[],nextAssetId:1});
export const ancientEconomy=(year:number)=>year>=-3000 && year< -1000;
export function price(g:Game,kind:AssetKind){const fluctuation=(g.seed%7)-3;return Math.max(1,Math.round(assets[kind].base*(100+fluctuation*3)/100));}
export function level(experience:number){return Math.min(5,1+Math.floor(experience/5));}
export function pay(g:Game){return g.economy.career?careers[g.economy.career].wage+(level(g.economy.experience)-1)*2:4;}
function log(g:Game,text:string,category='ХОЗЯЙСТВО') {return {date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category,text,personIds:[g.family.playerId]};}
function alive(g:Game){return g.family.playerDeathYear===null;}
export function chooseCareer(g:Game,id:CareerId):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Профессии других эпох пока не реализованы.'};
 if(!careers[id])return {game:g,error:'Неизвестная профессия.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Профессия доступна с 12 лет.'};
 if(g.character.education<careers[id].education)return {game:g,error:`Необходимо знаний: ${careers[id].education}.`};
 if(g.economy.career===id)return {game:g,error:'Вы уже занимаетесь этим делом.'};
 return {game:{...g,economy:{...g.economy,career:id,experience:0},entries:[log(g,`Вы выбрали профессию: ${careers[id].name}.`,'КАРЬЕРА'),...g.entries]}};
}
export function leaveCareer(g:Game):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(!g.economy.career)return {game:g,error:'У персонажа нет выбранной профессии.'};
 return {game:{...g,economy:{...g.economy,career:null,experience:0},entries:[log(g,'Вы оставили свою профессию.','КАРЬЕРА'),...g.entries]}};
}
export function buyAsset(g:Game,kind:AssetKind):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Рынок этой эпохи ещё не реализован.'};
 if(!assets[kind])return {game:g,error:'Неизвестное имущество.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Приобретение имущества доступно с 12 лет.'};
 const cost=price(g,kind);if(g.character.wealth<cost)return {game:g,error:`Нужно ${cost} припасов.`};
 const asset={id:g.economy.nextAssetId,kind,acquiredYear:g.year};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-cost},economy:{...g.economy,nextAssetId:asset.id+1,assets:[...g.economy.assets,asset]},entries:[log(g,`Приобретено имущество: ${assets[kind].name}, стоимость ${cost} припасов.`),...g.entries]}};
}
export function sellAsset(g:Game,id:number):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Рынок этой эпохи ещё не реализован.'};
 const asset=g.economy.assets.find(a=>a.id===id);if(!asset)return {game:g,error:'Имущество не найдено.'};
 const amount=Math.floor(price(g,asset.kind)*.6);
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+amount},economy:{...g.economy,assets:g.economy.assets.filter(a=>a.id!==id)},entries:[log(g,`Продано имущество: ${assets[asset.kind].name}, получено ${amount} припасов.`),...g.entries]}};
}
export function work(g:Game):{game:Game;error?:string} {
 if(!alive(g))return {game:g,error:'Сначала выберите наследника.'};
 if(!ancientEconomy(g.year))return {game:g,error:'Труд и профессии этой эпохи ещё не реализованы.'};
 if(personAge(g.character,g.year,g.day)<12)return {game:g,error:'Работа доступна с 12 лет.'};
 if(g.economy.lastWorkYear===g.year&&g.economy.lastWorkDay===g.day)return {game:g,error:'Сегодня вы уже работали.'};
 if(g.character.stats.energy<15)return {game:g,error:'Недостаточно сил. Сначала отдохните.'};
 const wage=pay(g), exp=g.economy.experience+(g.economy.career?1:0);
 const promoted=g.economy.career&&level(exp)>level(g.economy.experience);
 const text=`${g.economy.career?`Работа: ${careers[g.economy.career].name}`:'Подённая работа'}; получено ${wage} припасов.${promoted?` Мастерство выросло до уровня ${level(exp)}.`:''}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+wage,stats:{...g.character.stats,energy:g.character.stats.energy-15,strength:Math.min(100,g.character.stats.strength+1)}},economy:{...g.economy,experience:exp,lastWorkYear:g.year,lastWorkDay:g.day},actionsToday:g.actionsToday+1,entries:[log(g,text,'КАРЬЕРА'),...g.entries]}};
}
export function economyYear(g:Game):Game {
 if(!ancientEconomy(g.year)||g.economy.assets.length===0)return g;
 const income=g.economy.assets.reduce((sum,a)=>sum+assets[a.kind].yield,0);
 return {...g,character:{...g.character,wealth:g.character.wealth+income},entries:[log(g,`Имущество принесло ${income} припасов за год.`),...g.entries]};
}
