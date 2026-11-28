import type {Game} from './types';
import {personAge} from './family';
import {ancientEconomy} from './economy';
import {withAchievements} from './achievements';

export const reserveLimit=1_000_000;
export const reserveTransactionLimit=10_000;
export type ReserveOperation='deposit'|'withdraw';
export function reserveError(g:Game,operation:ReserveOperation,amount:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Управление запасом этой эпохи ещё не реализовано.';
 if(personAge(g.character,g.year,g.day)<12)return 'Управление запасом доступно с 12 лет.';
 if(operation!=='deposit'&&operation!=='withdraw')return 'Неизвестная операция.';
 if(!Number.isSafeInteger(amount)||amount<1||amount>reserveTransactionLimit)return `Укажите целое количество от 1 до ${reserveTransactionLimit}.`;
 if(operation==='deposit'&&g.character.wealth<amount)return 'Недостаточно припасов у персонажа.';
 if(operation==='deposit'&&g.economy.reserve+amount>reserveLimit)return `В запасе может быть не более ${reserveLimit} припасов.`;
 if(operation==='withdraw'&&g.economy.reserve<amount)return 'Недостаточно припасов в запасе.';
 if(operation==='withdraw'&&(!Number.isFinite(g.character.wealth)||g.character.wealth+amount>Number.MAX_SAFE_INTEGER))return 'Невозможно безопасно увеличить припасы персонажа.';
 return undefined;
}
export function depositReserve(g:Game,amount:number):{game:Game;error?:string} {
 const error=reserveError(g,'deposit',amount);if(error)return {game:g,error};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth-amount},economy:{...g.economy,reserve:g.economy.reserve+amount},entries:[{date,category:'ЗАПАС РОДА',text:`В запас рода отложено ${amount} припасов.`,personIds:[g.family.playerId]},...g.entries]}});
}

export function withdrawReserve(g:Game,amount:number):{game:Game;error?:string} {
 const error=reserveError(g,'withdraw',amount);if(error)return {game:g,error};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth+amount},economy:{...g.economy,reserve:g.economy.reserve-amount},entries:[{date,category:'ЗАПАС РОДА',text:`Из запаса рода получено ${amount} припасов.`,personIds:[g.family.playerId]},...g.entries]}});
}
/** Quantity convenience only; eligibility still checked by reserveError. */
export function maxReserveAmount(g:Game,operation:ReserveOperation):number {
 const available=operation==='deposit'?Math.min(g.character.wealth,reserveLimit-g.economy.reserve):Math.min(g.economy.reserve,Number.MAX_SAFE_INTEGER-g.character.wealth);
 return Number.isFinite(available)?Math.max(0,Math.min(reserveTransactionLimit,Math.floor(available))):0;
}
