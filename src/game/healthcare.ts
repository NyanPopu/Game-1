import {proximityError} from './proximity';
import type {Game,CityId} from './types';
import {cities,supportedWorld} from './world';
import {withAchievements} from './achievements';
import {personAge} from './family';

/** A simple game abstraction, not a historical or medical treatment model. */
export const treatmentCost=6;
export const relativeCareEnergy=8;
export function relativeCareRecovery(g:Game,id:string):number {
 const relative=g.family.members.find(p=>p.id===id);
 const level=g.world.cities.find(c=>c.id===g.world.currentCity)?.infrastructure.healing??0;
 return relative&&level>0?Math.max(0,Math.min(100-relative.character.stats.health,8+2*level)):0;
}
export function treatmentRecovery(g:Game,cityId:CityId):number {
 const level=g.world.cities.find(c=>c.id===cityId)?.infrastructure.healing??0;
 return level>0?Math.min(100-g.character.stats.health,8+2*level):0;
}
export function treatmentError(g:Game,cityId:CityId):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Лечение умершего персонажа невозможно.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Лечение этой эпохи ещё не реализовано.';
 if(!Object.hasOwn(cities,cityId)||g.world.currentCity!==cityId)return 'Лечение доступно только в текущем поселении.';
 if(!g.world.cities.find(c=>c.id===cityId)?.infrastructure.healing)return 'Сначала поддержите местный проект помощи лекарей.';
 const last=g.world.lastTreatment;
 if(last?.personId===g.family.playerId&&last.year===g.year&&last.day===g.day)return 'Сегодня этот персонаж уже обращался к лекарям.';
 if(g.character.stats.health>=100)return 'Здоровье уже восстановлено полностью.';
 if(g.character.wealth<treatmentCost)return `Для лечения нужно ${treatmentCost} припасов.`;
 return undefined;
}
export function seekTreatment(g:Game,cityId:CityId):{game:Game;error?:string} {
 const error=treatmentError(g,cityId);if(error)return {game:g,error};
 const gain=treatmentRecovery(g,cityId);
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const entry={date,category:'ЗДОРОВЬЕ',personIds:[g.family.playerId],text:`В ${cities[cityId].name} вы обратились к лекарям: восстановлено ${gain} здоровья, потрачено ${treatmentCost} припасов.`};
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth-treatmentCost,stats:{...g.character.stats,health:g.character.stats.health+gain}},world:{...g.world,lastTreatment:{personId:g.family.playerId,year:g.year,day:g.day}},entries:[entry,...g.entries]}});
}

/** Care is arranged locally; unknown legacy locations remain accessible. */
export function relativeCareError(g:Game,id:string):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Помощь лекарей этой эпохи ещё не реализована.';
 if(personAge(g.character,g.year,g.day)<16)return 'Организовать помощь можно с 16 лет.';
 const relative=g.family.members.find(p=>p.id===id);
 if(!relative||relative.deathYear!==undefined||relative.character.stats.health<=0)return 'Помочь можно только живому родственнику.';
 const locationError=proximityError(g,relative);if(locationError)return locationError;
 if(!g.world.cities.find(c=>c.id===g.world.currentCity)?.infrastructure.healing)return 'Сначала поддержите проект помощи лекарей в текущем поселении.';
 if(relative.lastCareYear===g.year)return 'В этом году помощь этому человеку уже организована.';
 if(relative.character.stats.health>=100)return 'Здоровье этого человека уже восстановлено полностью.';
 if(g.character.wealth<treatmentCost)return `Для помощи нужно ${treatmentCost} припасов.`;
 if(g.character.stats.energy<relativeCareEnergy)return `Для организации помощи нужно ${relativeCareEnergy} сил.`;
 return undefined;
}
export function careForRelative(g:Game,id:string):{game:Game;error?:string} {
 const error=relativeCareError(g,id);if(error)return {game:g,error};
 const person=g.family.members.find(p=>p.id===id)!;
 const gain=relativeCareRecovery(g,id);
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const entry={date,category:'ЗДОРОВЬЕ',personIds:[g.family.playerId,id],text:`Вы организовали помощь лекарей для ${person.character.firstName} ${person.character.lastName}: восстановлено ${gain} здоровья, потрачено ${treatmentCost} припасов.`};
 return withAchievements({game:{...g,character:{...g.character,wealth:g.character.wealth-treatmentCost,stats:{...g.character.stats,energy:g.character.stats.energy-relativeCareEnergy}},family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,lastCareYear:g.year,character:{...p.character,stats:{...p.character.stats,health:p.character.stats.health+gain}}}:p)},entries:[entry,...g.entries]}});
}
