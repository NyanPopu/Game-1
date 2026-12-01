import type {Game} from './types';
import {supportedWorld} from './world';
export const annualFoodNeed=4;
export function toggleSustenance(g:Game,enabled:boolean):{game:Game;error?:string} {
 if(typeof enabled!=='boolean')return {game:g,error:'Некорректная настройка питания.'};
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Питание этой эпохи ещё не реализовано.'};
 if(!!g.economy.sustenance===enabled)return {game:g,error:'Настройка уже действует.'};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,economy:{...g.economy,sustenance:enabled},entries:[{date,category:'ПИТАНИЕ',personIds:[g.family.playerId],text:`Годовое питание персонажа ${enabled?'включено':'выключено'}.`},...g.entries]}};
}
/** Optional local grain access for the active person; does not enable annual food itself. */
export function toggleWarehouseSustenance(g:Game,enabled:boolean):{game:Game;error?:string} {
 if(typeof enabled!=='boolean')return {game:g,error:'Некорректная настройка питания.'};
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Питание этой эпохи ещё не реализовано.'};
 if(!!g.economy.warehouseSustenance===enabled)return {game:g,error:'Настройка уже действует.'};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,economy:{...g.economy,warehouseSustenance:enabled},entries:[{date,category:'ПИТАНИЕ',personIds:[g.family.playerId],text:`Использование местного складского зерна для годового питания ${enabled?'включено':'выключено'}.`,},...g.entries]}};
}
/** Personal annual consumption after property income, before ageing and public healthcare. */
export function sustenanceYear(g:Game,travelling=false):Game {
 if(!g.economy.sustenance||!supportedWorld(g.year)||g.family.playerDeathYear!==null||g.character.stats.health<=0)return g;
 const wealth=Math.min(annualFoodNeed,Math.max(0,Math.floor(g.character.wealth)));
 const grain=Math.min(annualFoodNeed-wealth,g.economy.cargo.grain);
 const city=g.world.currentCity,stored=g.economy.warehouses?.[city];
 const warehouseGrain=g.economy.warehouseSustenance&&!travelling&&stored?Math.min(annualFoodNeed-wealth-grain,stored.grain):0;
 const missing=annualFoodNeed-wealth-grain-warehouseGrain,damage=missing*3;
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const text=`Годовое питание: использовано ${wealth} припасов и ${grain} зерна обоза${g.economy.warehouseSustenance?`, ${warehouseGrain} зерна местного склада${travelling?' (в пути склад недоступен)':''}`:''}.${missing?` Не хватает ${missing}; здоровье снижено на ${Math.min(g.character.stats.health,damage)}.`:' Потребность покрыта.'}`;
 return {...g,character:{...g.character,wealth:g.character.wealth-wealth,stats:{...g.character.stats,health:Math.max(0,g.character.stats.health-damage)}},economy:{...g.economy,cargo:{...g.economy.cargo,grain:g.economy.cargo.grain-grain},...(warehouseGrain&&stored?{warehouses:{...g.economy.warehouses,[city]:{...stored,grain:stored.grain-warehouseGrain}}}:{})},entries:[{date,category:'ПИТАНИЕ',text,personIds:[g.family.playerId]},...g.entries]};
}
