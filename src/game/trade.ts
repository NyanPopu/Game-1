import {cityController,nativePolity} from './jurisdiction';
import type {CityId, Game, TradeGood} from './types';
import {personAge} from './family';
import {initialStock,stockAt,stockCapacity,stockPriceShift} from './marketStock';
import {harvestConditions} from './harvestConditions';
import {ancientEconomy} from './economy';
import {withAchievements} from './achievements';
import {cities,cityIds,journeyQuote} from './world';

/** Illustrative base prices, not historical price estimates. */
export const tradeGoods:Record<TradeGood,{name:string;prices:Record<CityId,number>}>={
 grain:{name:'Зерно',prices:{nekhen:6,memphis:9,uruk:13,ur:12,lagash:11,susa:12,byblos:10,thebes:7,mohenjo:9}},
 linen:{name:'Лён',prices:{nekhen:11,memphis:6,uruk:12,ur:11,lagash:10,susa:10,byblos:8,thebes:9,mohenjo:12}},
 pottery:{name:'Керамика',prices:{nekhen:13,memphis:11,uruk:6,ur:7,lagash:8,susa:9,byblos:10,thebes:11,mohenjo:7}},
 clay:{name:'Глина',prices:{nekhen:4,memphis:5,uruk:4,ur:5,lagash:4,susa:5,byblos:6,thebes:5,mohenjo:5}},
 cotton:{name:'Хлопок',prices:{nekhen:15,memphis:14,uruk:13,ur:12,lagash:13,susa:11,byblos:15,thebes:15,mohenjo:7}},
 cottonCloth:{name:'Хлопковая ткань',prices:{nekhen:17,memphis:17,uruk:16,ur:15,lagash:16,susa:14,byblos:17,thebes:17,mohenjo:10}},
 linenCloth:{name:'Льняная ткань',prices:{nekhen:12,memphis:10,uruk:16,ur:15,lagash:14,susa:14,byblos:13,thebes:12,mohenjo:17}}
};
export const cargoCapacity=30;
export const cargoSize=(g:Game)=>Object.values(g.economy.cargo).reduce((n,x)=>n+x,0);
/** Deterministic gameplay cycle, not historical market data or simulated supply/demand. */
export function annualTradeShift(year:number,city:CityId,good:TradeGood):number {
 const yearIndex=year<0?year+1:year; // historical calendar has no year zero
 const cityFactor:Record<CityId,number>={nekhen:0,memphis:1,uruk:2,ur:3,lagash:4,susa:5,byblos:6,thebes:7,mohenjo:8};
 const goodFactor:Record<TradeGood,number>={grain:0,linen:1,pottery:2,clay:3,cotton:4,cottonCloth:5,linenCloth:6};
 const factor=1+(cityFactor[city]+goodFactor[good])%4;
 const phase=((yearIndex+2981)%5*factor%5+5)%5;
 return phase<=2?phase:phase-5;
}
/** Markets lower all local prices; irrigation additionally lowers grain prices. */
export function tradeBuyPriceAt(g:Game,city:CityId,good:TradeGood,year=g.year):number {
 const local=g.world.cities.find(c=>c.id===city),infrastructure=local?.infrastructure;
 const policy=local?.policy??'balanced';
 const policyShift=policy==='harvest'?(good==='grain'?-1:1):policy==='commerce'?(good==='grain'?1:-1):0;
 return Math.max(2,tradeGoods[good].prices[city]+annualTradeShift(year,city,good)+(cityController(g,city)!==nativePolity(city)?1:0)+stockPriceShift(stockAt(g,city,good))+policyShift+((year===g.year&&(g.world.politics?.warYears??0)>0)?2:0)+(good==='grain'?harvestConditions(year,city).grainPriceShift:0)-(infrastructure?.market??0)-(good==='grain'?(infrastructure?.irrigation??0):0));
}
export const tradeSellPriceAt=(g:Game,city:CityId,good:TradeGood,year=g.year)=>Math.floor(tradeBuyPriceAt(g,city,good,year)*.8);
export const tradeBuyPrice=(g:Game,good:TradeGood)=>tradeBuyPriceAt(g,g.world.currentCity,good);
export const tradeSellPrice=(g:Game,good:TradeGood)=>tradeSellPriceAt(g,g.world.currentCity,good);
/** An illustrative sale: assumes no conflict surcharge in a future year, since peace is uncertain. */
export function cargoPlan(g:Game,destination:CityId) {
 const trip=destination===g.world.currentCity?null:journeyQuote(g,destination);
 const arrivalYear=trip && g.day+trip.days>360?(g.year===-1?1:g.year+1):g.year;
 const goods=(Object.keys(tradeGoods) as TradeGood[]).map(id=>({id,quantity:g.economy.cargo[id],unitPrice:tradeSellPriceAt(g,destination,id,arrivalYear),total:g.economy.cargo[id]*tradeSellPriceAt(g,destination,id,arrivalYear)}));
 const revenue=goods.reduce((total,item)=>total+item.total,0),travelCost=trip?.cost??0;
 const capacityAvailable=goods.every(item=>item.quantity+stockAt(g,destination,item.id)<=stockCapacity);
 return {goods,revenue,travelCost,arrivalYear,afterTravel:revenue-travelCost,capacityAvailable,available:ancientEconomy(g.year)&&ancientEconomy(arrivalYear)&&capacityAvailable};
}
/** Maximum quantity permitted by cargo and funds; action eligibility is checked separately. */
export function maxTradeQuantity(g:Game,good:TradeGood,operation:'buy'|'sell'):number {
 if(!Object.hasOwn(tradeGoods,good))return 0;
 return operation==='sell'?Math.min(g.economy.cargo[good],stockCapacity-stockAt(g,g.world.currentCity,good)):Math.max(0,Math.min(cargoCapacity-cargoSize(g),stockAt(g,g.world.currentCity,good),Math.floor(g.character.wealth/tradeBuyPrice(g,good))));
}
export function tradeError(g:Game,good:TradeGood,quantity:number,operation:'buy'|'sell'):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Торговля этой эпохи ещё не реализована.';
 if(personAge(g.character,g.year,g.day)<12)return 'Торговля доступна с 12 лет.';
 if(!Object.hasOwn(tradeGoods,good))return 'Неизвестный товар.';
 if(operation!=='buy'&&operation!=='sell')return 'Неизвестная операция.';
 if(!Number.isInteger(quantity)||quantity<1||quantity>cargoCapacity)return 'Некорректное количество товара.';
 const buying=operation==='buy';
 if(buying && cargoSize(g)+quantity>cargoCapacity)return `В обозе не более ${cargoCapacity} единиц товара.`;
 if(!buying && g.economy.cargo[good]<quantity)return 'Недостаточно товара для продажи.';
 const stock=stockAt(g,g.world.currentCity,good);
 if(buying&&quantity>stock)return `На местном рынке осталось ${stock} единиц товара.`;
 if(!buying&&stock+quantity>stockCapacity)return `Местный рынок примет не более ${stockCapacity-stock} единиц товара.`;
 const total=quantity*(buying?tradeBuyPrice(g,good):tradeSellPrice(g,good));
 if(buying && g.character.wealth<total)return `Нужно ${total} припасов.`;
 return undefined;
}
function tradeRaw(g:Game,good:TradeGood,quantity:number,operation:'buy'|'sell'):{game:Game;error?:string} {
 const error=tradeError(g,good,quantity,operation);if(error)return {game:g,error};
 const buying=operation==='buy';
 const total=quantity*(buying?tradeBuyPrice(g,good):tradeSellPrice(g,good));
 const text=`${buying?'Куплено':'Продано'}: ${tradeGoods[good].name}, ${quantity} ед. в поселении ${cities[g.world.currentCity].name}; ${buying?'потрачено':'получено'} ${total} припасов.`;
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+(buying?-total:total)},economy:{...g.economy,cargo:{...g.economy.cargo,[good]:g.economy.cargo[good]+(buying?quantity:-quantity)}},world:{...g.world,cities:g.world.cities.map(c=>c.id===g.world.currentCity?{...c,marketStock:{...(c.marketStock??initialStock()),[good]:stockAt(g,c.id,good)+(buying?-quantity:quantity)}}:c)},entries:[{date,category:'ТОРГОВЛЯ',text,personIds:[g.family.playerId]},...g.entries]}};
}
export const buyGoods=(g:Game,good:TradeGood,quantity=1)=>withAchievements(tradeRaw(g,good,quantity,'buy'));
export const sellGoods=(g:Game,good:TradeGood,quantity=1)=>withAchievements(tradeRaw(g,good,quantity,'sell'));

/** Compare theoretical proceeds; no claim that travel or sale will succeed. */
export function compareCargoDestinations(g:Game) {
 return cityIds.map(id=>({id,...cargoPlan(g,id)}))
  .sort((a,b)=>Number(b.available)-Number(a.available)||(a.available&&b.available?b.afterTravel-a.afterTravel:0)||cityIds.indexOf(a.id)-cityIds.indexOf(b.id));
}

/** Atomic sale of all cargo at local prices; no partial transactions. */
export function sellAllCargoError(g:Game):string|undefined {
 const goods=(Object.keys(tradeGoods) as TradeGood[]).filter(id=>g.economy.cargo[id]>0);
 if(!goods.length)return 'В обозе нет товаров для продажи.';
 for(const id of goods){const error=tradeError(g,id,g.economy.cargo[id],'sell');if(error)return `${tradeGoods[id].name}: ${error}`;}
 return undefined;
}
export function sellAllCargo(g:Game):{game:Game;error?:string} {
 const error=sellAllCargoError(g);if(error)return {game:g,error};
 const goods=(Object.keys(tradeGoods) as TradeGood[]).filter(id=>g.economy.cargo[id]>0);
 const revenue=goods.reduce((sum,id)=>sum+g.economy.cargo[id]*tradeSellPrice(g,id),0);
 const description=goods.map(id=>`${tradeGoods[id].name}: ${g.economy.cargo[id]} ед.`).join(', ');
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth+revenue},economy:{...g.economy,cargo:{grain:0,linen:0,pottery:0,clay:0,cotton:0,cottonCloth:0,linenCloth:0}},world:{...g.world,cities:g.world.cities.map(c=>{if(c.id!==g.world.currentCity)return c;const marketStock={...(c.marketStock??initialStock())};for(const id of goods)marketStock[id]+=g.economy.cargo[id];return {...c,marketStock};})},entries:[{date,category:'ТОРГОВЛЯ',personIds:[g.family.playerId],text:`Продан весь обоз в поселении ${cities[g.world.currentCity].name}: ${description}; получено ${revenue} припасов.`},...g.entries]}});
}
