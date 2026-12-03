import type {Game} from './types';
import {personAge} from './family';

export const drainageCost=8,drainageEnergy=8,drainageHealth=2;
/** A constrained game action, not a reconstruction of ancient health or public administration. */
export function drainageError(g:Game):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(g.world.currentCity!=='mohenjo')return 'Работа доступна только в Мохенджо-Даро.';
 if(g.year< -2500||g.year> -1700||!Number.isInteger(g.year))return 'Игровое действие доступно только в условном городском периоде 2500–1700 гг. до н. э.';
 if(personAge(g.character,g.year,g.day)<16)return 'Участвовать можно с 16 лет.';
 const city=g.world.cities.find(c=>c.id==='mohenjo');if(!city)return 'Поселение не найдено.';
 if(city.lastDrainageYear===g.year)return 'Община уже выполнила эту работу в этом году.';
 if(g.character.wealth<drainageCost||!Number.isFinite(g.character.wealth)||g.character.wealth-(g.character.wealth-drainageCost)!==drainageCost)return 'Нужно 8 точно списываемых личных припасов.';
 if(g.character.stats.energy<drainageEnergy)return 'Нужно 8 сил.';
 const epidemic=g.world.epidemics,canShorten=!!epidemic&&epidemic.outbreaks.mohenjo>0&&epidemic.lastResponse.mohenjo!==g.year;
 const familyBenefit=g.family.members.some(p=>p.currentCity==='mohenjo'&&p.deathYear===undefined&&p.character.stats.health>0&&p.character.stats.health<100);
 if(g.character.stats.health>=100&&!familyBenefit&&!canShorten)return 'Сейчас действие не даст игрового эффекта: здоровье местных полное, а сократить вспышку нельзя.';
 return undefined;
}
export function maintainIndusDrainage(g:Game):{game:Game;error?:string} {
 const error=drainageError(g);if(error)return {game:g,error};
 const e=g.world.epidemics,shorten=!!e&&e.outbreaks.mohenjo>0&&e.lastResponse.mohenjo!==g.year;
 const gain=Math.min(drainageHealth,100-g.character.stats.health),affected:string[]=[];
 const members=g.family.members.map(p=>{
  if(p.currentCity!=='mohenjo'||p.deathYear!==undefined||p.character.stats.health<=0||p.character.stats.health>=100)return p;
  affected.push(p.id);return {...p,character:{...p.character,stats:{...p.character.stats,health:Math.min(100,p.character.stats.health+drainageHealth)}}};
 });
 const text=`Вы участвовали в условной работе по водоотведению в Мохенджо-Даро: −${drainageCost} припасов, −${drainageEnergy} сил, здоровье персонажа +${gain}, здоровье ${affected.length} местных родственников +до ${drainageHealth}.${shorten?' Вспышка сокращена на один игровой шаг; годовой лимит помощи общине использован.':' Вспышка не сокращена.'} Эффекты — игровая абстракция, не медицинская инструкция.`;
 const date=`${g.day}-й день · ${Math.abs(g.year)} г. до н. э.`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-drainageCost,stats:{...g.character.stats,energy:g.character.stats.energy-drainageEnergy,health:g.character.stats.health+gain}},family:{...g.family,members},world:{...g.world,cities:g.world.cities.map(c=>c.id==='mohenjo'?{...c,lastDrainageYear:g.year}:c),...(shorten&&e?{epidemics:{...e,outbreaks:{...e.outbreaks,mohenjo:e.outbreaks.mohenjo-1},lastResponse:{...e.lastResponse,mohenjo:g.year}}}:{})},entries:[{date,category:'ОБЩИННАЯ РАБОТА',text,personIds:[g.family.playerId,...affected]},...g.entries]}};
}
