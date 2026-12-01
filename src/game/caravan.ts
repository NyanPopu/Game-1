import type {Caravan,CityId,Game,TradeGood} from './types';
import {personAge} from './family';
import {cities,route,supportedWorld} from './world';
import {cargoCapacity,cargoSize,tradeGoods,tradeSellPriceAt} from './trade';
import {initialStock,stockAt,stockCapacity} from './marketStock';

export const dispatchEnergy=8;
const date=(g:Game)=>`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
const log=(g:Game,text:string,personId:string)=>({date:date(g),category:'КАРАВАН',text,personIds:[...new Set([personId,g.family.playerId])]});
const interregional=(from:CityId,to:CityId)=>cities[from].region!==cities[to].region;
/** Dispatch quote covers outbound carriage; the empty return is funded by the original fee. */
export function caravanQuote(g:Game,destination:CityId,quantity:number){
 const from=g.world.currentCity,base=route(from,destination),blocks=Math.ceil(quantity/10),far=interregional(from,destination),war=far&&(g.world.politics?.warYears??0)>0;
 return {days:base.days+blocks*(far?5:2)+(war?15:0),cost:base.cost+blocks*(far?4:2)+(war?4:0),returnDays:base.days+(war?15:0),maxReturnDays:base.days+(far?15:0)};
}
export function dispatchError(g:Game,destination:CityId,good:TradeGood,quantity:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Караваны этой эпохи ещё не реализованы.';
 if(personAge(g.character,g.year,g.day)<18)return 'Отправлять караван можно с 18 лет.';
 if(g.economy.caravan)return 'У рода уже есть действующий караван.';
 if(!Object.hasOwn(cities,destination)||destination===g.world.currentCity)return 'Выберите другое известное поселение.';
 if(!Object.hasOwn(tradeGoods,good))return 'Неизвестный товар.';
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>cargoCapacity)return 'Укажите целое количество товара от 1 до 30.';
 if(g.economy.cargo[good]<quantity)return 'В обозе недостаточно товара.';
 const quote=caravanQuote(g,destination,quantity);
 if(g.character.wealth<quote.cost)return `Для отправки нужно ${quote.cost} припасов.`;
 if(g.character.stats.energy<dispatchEnergy)return `Для отправки нужно ${dispatchEnergy} сил.`;
 // Reserve time for a possible wartime return, before the end of the supported era.
 if(g.year+Math.floor((g.day-1+quote.days+quote.maxReturnDays)/360)>-1001)return 'Караван не успеет вернуться до конца поддерживаемой эпохи.';
 return undefined;
}
export function dispatchCaravan(g:Game,destination:CityId,good:TradeGood,quantity:number):{game:Game;error?:string} {
 const error=dispatchError(g,destination,good,quantity);if(error)return {game:g,error};
 const q=caravanQuote(g,destination,quantity),caravan:Caravan={sentBy:g.family.playerId,startedYear:g.year,origin:g.world.currentCity,destination,good,quantity,phase:'outbound',daysRemaining:q.days,proceeds:0};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-q.cost,stats:{...g.character.stats,energy:g.character.stats.energy-dispatchEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,[good]:g.economy.cargo[good]-quantity},caravan},entries:[log(g,`Из ${cities[caravan.origin].name} в ${cities[destination].name} отправлен караван: ${tradeGoods[good].name}, ${quantity} ед. Дорога туда ${q.days} дней, оплачено ${q.cost} припасов и ${dispatchEnergy} сил.`,caravan.sentBy),...g.entries]}};
}
function returnDays(g:Game,caravan:Caravan){return route(caravan.destination,caravan.origin).days+(interregional(caravan.origin,caravan.destination)&&(g.world.politics?.warYears??0)>0?15:0);}
function sellCargo(g:Game,caravan:Caravan):Game {
 const current=stockAt(g,caravan.destination,caravan.good);
 if(current+caravan.quantity>stockCapacity){const stranded={...caravan,phase:'stranded' as const,daysRemaining:0};return {...g,economy:{...g.economy,caravan:stranded},entries:[log(g,`В ${cities[caravan.destination].name} рынок не принял весь груз каравана; товар ожидает дальнейшего решения.`,caravan.sentBy),...g.entries]};}
 const proceeds=caravan.quantity*tradeSellPriceAt(g,caravan.destination,caravan.good),days=returnDays(g,caravan);
 const next={...caravan,phase:'returning' as const,daysRemaining:days,proceeds};
 return {...g,world:{...g.world,cities:g.world.cities.map(c=>c.id===caravan.destination?{...c,marketStock:{...(c.marketStock??initialStock()),[caravan.good]:current+caravan.quantity}}:c)},economy:{...g.economy,caravan:next},entries:[log(g,`В ${cities[caravan.destination].name} караван продал ${caravan.quantity} ед. «${tradeGoods[caravan.good].name}» за ${proceeds} припасов; возвращение займёт ${days} дней. Деньги поступят только после возвращения.`,caravan.sentBy),...g.entries]};
}
/** Called once for each elapsed day; no time advances while an event is awaiting a decision. */
export function caravanDay(g:Game):Game {
 const caravan=g.economy.caravan;if(!caravan||caravan.phase==='stranded'||!supportedWorld(g.year))return g;
 if(caravan.daysRemaining>1)return {...g,economy:{...g.economy,caravan:{...caravan,daysRemaining:caravan.daysRemaining-1}}};
 if(caravan.phase==='outbound')return sellCargo(g,caravan);
 return {...g,character:{...g.character,wealth:g.character.wealth+caravan.proceeds},economy:{...g.economy,caravan:null},entries:[log(g,`Караван вернулся; роду передано ${caravan.proceeds} припасов. Местоположение главы рода для получения не учитывается.`,caravan.sentBy),...g.entries]};
}
export function strandedError(g:Game,action:'retry'|'recover',quantity?:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Караваны этой эпохи ещё не реализованы.';
 const c=g.economy.caravan;if(!c||c.phase!=='stranded')return 'Нет ожидающего груза.';
 if(personAge(g.character,g.year,g.day)<12)return 'Распорядиться грузом можно с 12 лет.';
 if(action==='retry'&&g.year+Math.floor((g.day-1+route(c.destination,c.origin).days+(interregional(c.origin,c.destination)?15:0))/360)>-1001)return 'Караван не успеет вернуться до конца поддерживаемой эпохи.';
 if(action==='retry'&&stockAt(g,c.destination,c.good)+c.quantity>stockCapacity)return 'Рынок назначения пока не может принять весь груз.';
 if(action==='recover'&&g.world.currentCity!==c.destination)return 'Чтобы забрать груз, прибудьте в поселение назначения.';
 if(action==='recover'){
  const amount=quantity??c.quantity;
  if(!Number.isSafeInteger(amount)||amount<1||amount>c.quantity)return 'Укажите целое количество от 1 до размера оставшегося груза.';
  if(cargoSize(g)+amount>cargoCapacity)return 'В обозе недостаточно места для выбранного количества.';
 }
 return undefined;
}
export function retryCaravanSale(g:Game):{game:Game;error?:string} {
 const error=strandedError(g,'retry');return error?{game:g,error}:{game:sellCargo(g,g.economy.caravan!)};
}
export function recoverCaravan(g:Game,quantity?:number):{game:Game;error?:string} {
 const error=strandedError(g,'recover',quantity);if(error)return {game:g,error};
 const c=g.economy.caravan!,amount=quantity??c.quantity,remaining=c.quantity-amount;
 return {game:{...g,economy:{...g.economy,cargo:{...g.economy.cargo,[c.good]:g.economy.cargo[c.good]+amount},caravan:remaining?{...c,quantity:remaining}:null},entries:[log(g,`В ${cities[c.destination].name} вы забрали непроданный груз каравана: ${tradeGoods[c.good].name}, ${amount} ед.; осталось ${remaining} ед.`,c.sentBy),...g.entries]}};
}
