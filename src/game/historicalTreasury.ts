import type {Game} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';
import {administrationNames,historicalStateAt} from './historicalAdministration';

export const treasuryLimit=1_000_000,donationLimit=10_000;
export function historicalDonationError(g:Game,amount:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Казна этой эпохи ещё не реализована.';
 if(personAge(g.character,g.year,g.day)<12)return 'Добровольный взнос доступен с 12 лет.';
 const admin=g.world.historicalAdministration;if(!admin)return 'Сначала включите историческую администрацию.';
 const state=historicalStateAt(g.year,g.world.currentCity);if(!state)return 'В текущем городе и году историческая казна не действует.';
 if(!Number.isSafeInteger(amount)||amount<1||amount>donationLimit)return `Укажите целое количество от 1 до ${donationLimit}.`;
 if(g.character.wealth<amount)return 'Недостаточно личных припасов.';
 if(!Number.isFinite(g.character.wealth)||g.character.wealth-(g.character.wealth-amount)!==amount)return 'Невозможно точно списать указанное количество припасов.';
 if(admin.treasury[state]+amount>treasuryLimit)return `В казне может быть не более ${treasuryLimit} припасов.`;
 return undefined;
}
/** Voluntary contribution is a one-way transfer, independent of the annual levy. */
export function donateHistoricalTreasury(g:Game,amount:number):{game:Game;error?:string} {
 const error=historicalDonationError(g,amount);if(error)return {game:g,error};
 const admin=g.world.historicalAdministration!,state=historicalStateAt(g.year,g.world.currentCity)!;
 const date=`${g.day}-й день · ${Math.abs(g.year)} г. ${g.year<0?'до н. э.':'н. э.'}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-amount},world:{...g.world,historicalAdministration:{...admin,treasury:{...admin.treasury,[state]:admin.treasury[state]+amount}}},entries:[{date,category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',personIds:[g.family.playerId],text:`В ${cities[g.world.currentCity].name} вы добровольно передали ${amount} личных припасов в игровую казну «${administrationNames[state]}». Это пожертвование, не исторический налог.`},...g.entries]}};
}
export function maxHistoricalDonation(g:Game):number {
 const admin=g.world.historicalAdministration,state=historicalStateAt(g.year,g.world.currentCity);if(!admin||!state||!Number.isFinite(g.character.wealth))return 0;
 return Math.max(0,Math.min(donationLimit,Math.floor(g.character.wealth),treasuryLimit-admin.treasury[state]));
}
