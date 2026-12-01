import type {CityId,Game,TradeGood} from './types';
import {personAge} from './family';
import {ancientEconomy} from './economy';
import {cities,cityIds} from './world';
import {cargoCapacity,cargoSize,tradeGoods} from './trade';

export const warehouseCapacity=100,warehouseEnergy=2;
export const emptyWarehouse=():Record<TradeGood,number>=>Object.fromEntries(Object.keys(tradeGoods).map(id=>[id,0])) as Record<TradeGood,number>;
export function warehouseSize(goods:Record<TradeGood,number>):number{return Object.values(goods).reduce((sum,n)=>sum+n,0);}
/** Reject unknown cities, missing/extra goods and malformed quantities; no historical reconstruction. */
export function validWarehouses(value:unknown):boolean {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([id,goods])=>{
  if(!Object.hasOwn(cities,id)||!goods||typeof goods!=='object'||Array.isArray(goods))return false;
  const quantities=goods as Record<string,unknown>,keys=Object.keys(tradeGoods);
  return Object.keys(quantities).length===keys.length&&keys.every(k=>Object.hasOwn(quantities,k)&&Number.isSafeInteger(quantities[k])&&(quantities[k] as number)>=0)&&keys.reduce((sum,k)=>sum+(quantities[k] as number),0)<=warehouseCapacity;
 });
}
export type WarehouseDirection='deposit'|'withdraw';
export function warehouseError(g:Game,city:CityId,good:TradeGood,quantity:number,direction:WarehouseDirection):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Склады этой эпохи ещё не реализованы.';
 if(!Object.hasOwn(cities,city)||city!==g.world.currentCity)return 'Для операции нужно находиться в поселении склада.';
 if(personAge(g.character,g.year,g.day)<12)return 'Работа со складом доступна с 12 лет.';
 if(!Object.hasOwn(tradeGoods,good))return 'Неизвестный товар.';
 if(direction!=='deposit'&&direction!=='withdraw')return 'Неизвестная операция.';
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>cargoCapacity)return 'Укажите целое количество от 1 до 30.';
 if(g.character.stats.energy<warehouseEnergy)return `Нужно ${warehouseEnergy} силы.`;
 const stored=g.economy.warehouses?.[city]??emptyWarehouse();
 if(direction==='deposit'&&g.economy.cargo[good]<quantity)return 'В обозе недостаточно этого товара.';
 if(direction==='deposit'&&warehouseSize(stored)+quantity>warehouseCapacity)return 'На местном складе недостаточно места.';
 if(direction==='withdraw'&&stored[good]<quantity)return 'На местном складе недостаточно этого товара.';
 if(direction==='withdraw'&&cargoSize(g)+quantity>cargoCapacity)return 'В обозе недостаточно места.';
 return undefined;
}
export function moveWarehouseGoods(g:Game,city:CityId,good:TradeGood,quantity:number,direction:WarehouseDirection):{game:Game;error?:string} {
 const error=warehouseError(g,city,good,quantity,direction);if(error)return {game:g,error};
 const current=g.economy.warehouses?.[city]??emptyWarehouse(),delta=direction==='deposit'?quantity:-quantity;
 const next={...current,[good]:current[good]+delta};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const text=`${direction==='deposit'?'Оставлено на складе':'Получено со склада'} в поселении ${cities[city].name}: ${tradeGoods[good].name}, ${quantity} ед.; затрачено ${warehouseEnergy} силы. Это местный игровой склад.`;
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-warehouseEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,[good]:g.economy.cargo[good]-delta},warehouses:{...g.economy.warehouses,[city]:next}},entries:[{date,category:'СКЛАД',text,personIds:[g.family.playerId]},...g.entries]}};
}
/** Overview never creates accounts or makes remote inventory available to current actions. */
export function occupiedWarehouses(g:Game):CityId[]{return cityIds.filter(id=>{const stock=g.economy.warehouses?.[id];return !!stock&&warehouseSize(stock)>0;});}
