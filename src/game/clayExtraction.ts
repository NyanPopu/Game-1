import type {Game} from './types';
import {personAge} from './family';
import {ancientEconomy} from './economy';
import {assetProductionYield,productionEnergy} from './assetProduction';
import {cargoCapacity,cargoSize} from './trade';
import {withAchievements} from './achievements';

/** Annual manual extraction at a distinct asset; quantities and access are gameplay abstractions. */
export function clayExtractionError(g:Game,id:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Добыча в этой эпохе ещё не реализована.';
 if(personAge(g.character,g.year,g.day)<12)return 'Добыча доступна с 12 лет.';
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return matches.length?'Номер имущества неоднозначен.':'Участок не найден.';
 const asset=matches[0];if(asset.kind!=='clayPit')return 'Для добычи нужен участок глины.';
 if(asset.cityId!==null&&asset.cityId!==g.world.currentCity)return 'Для добычи нужно находиться в поселении участка.';
 if(asset.lastProductionYear===g.year)return 'В этом году здесь уже добывали глину.';
 if(g.character.stats.energy<productionEnergy)return `Для работы нужно ${productionEnergy} сил.`;
 const amount=assetProductionYield(asset);
 if(cargoSize(g)+amount>cargoCapacity)return `В обозе нужно ${amount} свободных мест.`;
 return undefined;
}
export function extractClay(g:Game,id:number):{game:Game;error?:string} {
 const error=clayExtractionError(g,id);if(error)return {game:g,error};
 const asset=g.economy.assets.find(a=>a.id===id)!,amount=assetProductionYield(asset);
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-productionEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,clay:g.economy.cargo.clay+amount},assets:g.economy.assets.map(a=>a.id===id?{...a,lastProductionYear:g.year}:a)},entries:[{date,category:'ДОБЫЧА',personIds:[g.family.playerId],text:`Участок добычи глины № ${id}: добыто ${amount} ед. глины в обоз; затрачено ${productionEnergy} сил. Это условная игровая добыча.`,},...g.entries]}});
}
