import type {Game} from './types';
import {fieldHarvestError,fieldHarvestYield,harvestEnergy} from './fieldHarvest';
import {withAchievements} from './achievements';

/** Alternative manual crops on a field share the existing annual harvest limit. */
export const cottonHarvestError=fieldHarvestError;
export const flaxHarvestError=fieldHarvestError;
function harvestFibre(g:Game,id:number,crop:'cotton'|'linen'):{game:Game;error?:string} {
 const error=fieldHarvestError(g,id);if(error)return {game:g,error};
 const field=g.economy.assets.find(a=>a.id===id)!,amount=fieldHarvestYield(field,g),name=crop==='cotton'?'хлопка':'льна';
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-harvestEnergy}},economy:{...g.economy,cargo:{...g.economy.cargo,[crop]:g.economy.cargo[crop]+amount},assets:g.economy.assets.map(a=>a.id===id?{...a,lastHarvestYear:g.year}:a)},entries:[{date,category:'УРОЖАЙ',personIds:[g.family.playerId],text:`Собран условный урожай ${name} с поля № ${id}: ${amount} ед. в обоз; затрачено ${harvestEnergy} сил. Доступность культуры в каждом городе и году — игровое допущение.`,},...g.entries]}});
}
export const harvestCotton=(g:Game,id:number)=>harvestFibre(g,id,'cotton');
export const harvestFlax=(g:Game,id:number)=>harvestFibre(g,id,'linen');
