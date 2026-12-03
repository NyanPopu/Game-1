import type {Game} from './types';
import {personAge} from './family';
import {ancientEconomy} from './economy';
import {assetProductionYield,productionEnergy} from './assetProduction';
import {cargoCapacity,cargoSize} from './trade';
import {withAchievements} from './achievements';

type Fibre='cotton'|'linen';
const recipes={cotton:{output:'cottonCloth',material:'хлопка',cloth:'хлопковой'},linen:{output:'linenCloth',material:'льна',cloth:'льняной'}} as const;
/** Abstract conversion, not a reconstruction of quantities or technology at each city. */
function textileError(g:Game,id:number,fibre:Fibre):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Производство в этой эпохе ещё не реализовано.';
 if(personAge(g.character,g.year,g.day)<12)return 'Производство доступно с 12 лет.';
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return matches.length?'Номер имущества неоднозначен.':'Имущество не найдено.';
 const asset=matches[0];if(asset.kind!=='workshop')return 'Для ткани нужна мастерская.';
 if(asset.cityId!==null&&asset.cityId!==g.world.currentCity)return 'Для работы нужно находиться в поселении имущества.';
 if(asset.lastProductionYear===g.year)return 'В этом году здесь уже производили товары.';
 if(g.character.stats.energy<productionEnergy)return `Для работы нужно ${productionEnergy} сил.`;
 if(g.economy.cargo[fibre]<1)return `Нужна 1 единица ${recipes[fibre].material} в обозе.`;
 const amount=assetProductionYield(asset);
 if(cargoSize(g)-1+amount>cargoCapacity)return `После расхода ${recipes[fibre].material} в обозе должно быть место для ${amount} ед. ткани.`;
 return undefined;
}
function weave(g:Game,id:number,fibre:Fibre):{game:Game;error?:string} {
 const error=textileError(g,id,fibre);if(error)return {game:g,error};
 const asset=g.economy.assets.find(a=>a.id===id)!,amount=assetProductionYield(asset),recipe=recipes[fibre];
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-productionEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,[fibre]:g.economy.cargo[fibre]-1,[recipe.output]:g.economy.cargo[recipe.output]+amount},assets:g.economy.assets.map(a=>a.id===id?{...a,lastProductionYear:g.year}:a)},entries:[{date,category:'ПРОИЗВОДСТВО',personIds:[g.family.playerId],text:`Мастерская № ${id}: из 1 ед. ${recipe.material} изготовлено ${amount} ед. ${recipe.cloth} ткани в обоз; затрачено ${productionEnergy} сил. Это условные игровые количества.`,},...g.entries]}});
}
export const weavingError=(g:Game,id:number)=>textileError(g,id,'cotton');
export const weaveCotton=(g:Game,id:number)=>weave(g,id,'cotton');
export const linenWeavingError=(g:Game,id:number)=>textileError(g,id,'linen');
export const weaveLinen=(g:Game,id:number)=>weave(g,id,'linen');
