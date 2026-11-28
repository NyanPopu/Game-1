import type {Asset,Game} from './types';
import {personAge} from './family';
import {harvestConditions} from './harvestConditions';
import {ancientEconomy,assets} from './economy';
import {cargoCapacity,cargoSize} from './trade';
import {withAchievements} from './achievements';

export const harvestEnergy=10;
/** Additional manual output; independent of annual passive property income. */
export const fieldHarvestYield=(a:Asset,g?:Game)=>Math.max(1,2+a.level+(g?harvestConditions(g.year,a.cityId??g.world.currentCity).yieldShift:0));
export function fieldHarvestError(g:Game,id:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Сбор урожая этой эпохи ещё не реализован.';
 if(personAge(g.character,g.year,g.day)<12)return 'Сбор урожая доступен с 12 лет.';
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return matches.length?'Номер имущества неоднозначен.':'Поле не найдено.';
 const field=matches[0];if(field.kind!=='field')return 'Собирать урожай можно только с поля.';
 if(field.cityId!==null&&field.cityId!==g.world.currentCity)return 'Для сбора урожая нужно находиться в поселении поля.';
 if(field.lastHarvestYear===g.year)return 'В этом году урожай с этого поля уже собран.';
 if(g.character.stats.energy<harvestEnergy)return `Для сбора урожая нужно ${harvestEnergy} сил.`;
 if(cargoSize(g)+fieldHarvestYield(field,g)>cargoCapacity)return `В обозе нужно ${fieldHarvestYield(field,g)} свободных мест.`;
 return undefined;
}
export function harvestField(g:Game,id:number):{game:Game;error?:string} {
 const error=fieldHarvestError(g,id);if(error)return {game:g,error};
 const field=g.economy.assets.find(a=>a.id===id)!;const amount=fieldHarvestYield(field,g);
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-harvestEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,grain:g.economy.cargo.grain+amount},assets:g.economy.assets.map(a=>a.id===id?{...a,lastHarvestYear:g.year}:a)},entries:[{date,category:'УРОЖАЙ',personIds:[g.family.playerId],text:`Собран урожай: ${assets.field.name} № ${id}, ${amount} ед. зерна в обоз; затрачено ${harvestEnergy} сил.`,},...g.entries]}});
}
