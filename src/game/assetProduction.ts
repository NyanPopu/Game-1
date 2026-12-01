import type {Asset,Game} from './types';
import {personAge} from './family';
import {ancientEconomy,assets} from './economy';
import {cargoCapacity,cargoSize} from './trade';
import {withAchievements} from './achievements';

/** Simple optional activity, in addition to annual passive income; the workshop consumes clay; livestock inputs are not modelled. */
export const productionEnergy=10;
export const assetProductionYield=(asset:Asset)=>2+asset.level;
export function productionError(g:Game,id:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!ancientEconomy(g.year))return 'Производство в этой эпохе ещё не реализовано.';
 if(personAge(g.character,g.year,g.day)<12)return 'Производство доступно с 12 лет.';
 const matches=g.economy.assets.filter(a=>a.id===id);
 if(matches.length!==1)return matches.length?'Номер имущества неоднозначен.':'Имущество не найдено.';
 const asset=matches[0];if(asset.kind==='field')return 'Для поля используйте сбор урожая.';
 if(asset.kind==='clayPit')return 'Для участка используйте добычу глины.';
 if(asset.cityId!==null&&asset.cityId!==g.world.currentCity)return 'Для работы нужно находиться в поселении имущества.';
 if(asset.lastProductionYear===g.year)return 'В этом году здесь уже производили товары.';
 if(g.character.stats.energy<productionEnergy)return `Для работы нужно ${productionEnergy} сил.`;
 const amount=assetProductionYield(asset);
 if(asset.kind==='workshop'&&g.economy.cargo.clay<1)return 'Нужна 1 единица глины в обозе.';
 if(asset.kind==='workshop'&&cargoSize(g)-1+amount>cargoCapacity)return `После расхода глины в обозе должно быть место для ${amount} ед. керамики.`;
 if(asset.kind==='herd'&&(!Number.isFinite(g.character.wealth)||g.character.wealth+amount>Number.MAX_SAFE_INTEGER))return 'Невозможно безопасно увеличить припасы.';
 return undefined;
}
export function produceFromAsset(g:Game,id:number):{game:Game;error?:string} {
 const error=productionError(g,id);if(error)return {game:g,error};
 const asset=g.economy.assets.find(a=>a.id===id)!;const amount=assetProductionYield(asset);const herd=asset.kind==='herd';
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth+(herd?amount:0),stats:{...g.character.stats,energy:g.character.stats.energy-productionEnergy}},economy:{...g.economy,cargo:herd?g.economy.cargo:{...g.economy.cargo,clay:g.economy.cargo.clay-1,pottery:g.economy.cargo.pottery+amount},assets:g.economy.assets.map(a=>a.id===id?{...a,lastProductionYear:g.year}:a)},entries:[{date,category:'ПРОИЗВОДСТВО',personIds:[g.family.playerId],text:`${assets[asset.kind].name} № ${id}: ${herd?`получено ${amount} припасов`:`изготовлено ${amount} ед. керамики в обоз из 1 ед. глины`}; затрачено ${productionEnergy} сил.`,},...g.entries]}});
}
