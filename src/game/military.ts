import {cityController} from './jurisdiction';
import type {Game,Politics,PolityId} from './types';
import {personAge} from './family';
import {supportedWorld} from './world';

/** These values describe imaginary aggregate forces, not historical armies or individual soldiers. */
export const initialForces=():Record<PolityId,number>=>({nile:100,mesopotamia:100});
export const militaryForces=(p:Politics)=>p.forces??initialForces();
export const serviceReward=3;
export const serviceEnergy=15;
export const serviceGain=6;
export function serviceDamage(g:Game){return 2+Math.abs(g.seed)%5;}
export function serviceError(g:Game):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Служба этой эпохи ещё не реализована.';
 const p=g.world.politics;if(!p)return 'Сначала включите модель союзов.';
 if(!p.warYears)return 'Служба доступна только во время конфликта.';
 const age=personAge(g.character,g.year,g.day);
 if(age<18||age>=60)return 'Служба доступна с 18 до 59 лет.';
 const membership=p.allegiance?.personId===g.family.playerId?p.allegiance:null;
 if(!membership)return 'Для службы вступите в союз.';
 const local=cityController(g,g.world.currentCity);
 if(membership.polity!==local)return 'Для службы вернитесь в поселение своего союза.';
 if(p.lastService?.year===g.year&&p.lastService.personId===g.family.playerId)return 'В этом году персонаж уже служил.';
 if(g.character.stats.energy<serviceEnergy)return `Нужно ${serviceEnergy} сил.`;
 if(g.character.stats.health<=serviceDamage(g))return `Для службы требуется здоровье выше ${serviceDamage(g)}; гибель в этом действии не моделируется.`;
 if(p.treasury[membership.polity]<serviceReward)return `В казне нужно ${serviceReward} припаса для выплаты.`;
 if(militaryForces(p)[membership.polity]>=1000)return 'Силы союза достигли предела модели.';
 return undefined;
}
export function serveMilitia(g:Game):{game:Game;error?:string} {
 const error=serviceError(g);if(error)return {game:g,error};
 const p=g.world.politics!,side=p.allegiance!.polity,old=militaryForces(p),gain=Math.min(serviceGain,1000-old[side]),damage=serviceDamage(g);
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth+serviceReward,stats:{...g.character.stats,health:g.character.stats.health-damage,energy:g.character.stats.energy-serviceEnergy}},world:{...g.world,politics:{...p,forces:{...old,[side]:old[side]+gain},lastService:{personId:g.family.playerId,year:g.year},treasury:{...p.treasury,[side]:p.treasury[side]-serviceReward}}},entries:[{date,category:'СЛУЖБА',personIds:[g.family.playerId],text:`Вы служили в ополчении: силы союза +${gain}, здоровье −${damage}, силы персонажа −${serviceEnergy}, выплата из казны ${serviceReward} припаса.`},...g.entries]}};
}
/** Simultaneous attrition keeps the outcome independent of calculation order. */
export function militaryAttrition(p:Politics):Record<PolityId,number> {
 const f=militaryForces(p);
 return {nile:Math.max(0,f.nile-(2+Math.floor(f.mesopotamia/50))),mesopotamia:Math.max(0,f.mesopotamia-(2+Math.floor(f.nile/50)))};
}
