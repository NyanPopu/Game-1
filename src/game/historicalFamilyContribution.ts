import type {Game} from './types';
import {personAge} from './family';
import {supportedWorld} from './world';
import {administrationNames,historicalStateAt} from './historicalAdministration';
import {recordSocialInteraction,relationship} from './social';
import {treasuryLimit} from './historicalTreasury';

export const familyContributionAmount=3,familyContributionEnergy=3,familyContributionRelationship=60;
/** The deterministic acceptance threshold is a game rule, not simulated consent. */
export function familyContributionError(g:Game,id:string):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Казна этой эпохи ещё не реализована.';
 const model=g.world.historicalAdministration;if(!model)return 'Сначала включите историческую администрацию.';
 const state=historicalStateAt(g.year,g.world.currentCity);if(!state)return 'В текущем городе и году историческая казна не действует.';
 const target=g.family.members.find(p=>p.id===id);
 if(!target||target.deathYear!==undefined||target.character.stats.health<=0)return 'Нужен живой родственник.';
 if(target.currentCity!==g.world.currentCity)return 'Нужно точно известное общее место в текущем поселении.';
 if(personAge(g.character,g.year,g.day)<18||personAge(target.character,g.year,g.day)<18)return 'Просьба доступна взрослым от 18 лет.';
 const tie=relationship(g,id);
 if(tie.lastInteraction?.year===g.year&&tie.lastInteraction.day===g.day)return 'Сегодня вы уже общались с этим человеком.';
 if(tie.score<familyContributionRelationship)return 'Для просьбы нужны отношения не ниже 60.';
 if(g.character.stats.energy<familyContributionEnergy)return 'Нужно 3 силы.';
 if(target.character.wealth<familyContributionAmount)return 'У родственника меньше 3 личных припасов.';
 if(target.character.wealth-(target.character.wealth-familyContributionAmount)!==familyContributionAmount)return 'Невозможно точно списать припасы родственника.';
 if(model.treasury[state]+familyContributionAmount>treasuryLimit)return 'В игровой казне недостаточно места для взноса.';
 return undefined;
}
export function askFamilyContribution(g:Game,id:string):{game:Game;error?:string} {
 const error=familyContributionError(g,id);if(error)return {game:g,error};
 const model=g.world.historicalAdministration!,state=historicalStateAt(g.year,g.world.currentCity)!,p=g.family.members.find(x=>x.id===id)!;
 const text=`По вашей просьбе ${p.character.firstName} ${p.character.lastName} передаёт ${familyContributionAmount} личных припаса в игровую казну «${administrationNames[state]}». Это условное согласие по игровым правилам.`;
 const date=`${g.day}-й день · ${Math.abs(g.year)} г. ${g.year<0?'до н. э.':'н. э.'}`;
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-familyContributionEnergy}},family:{...g.family,members:g.family.members.map(person=>person.id===id?{...person,character:{...person.character,wealth:person.character.wealth-familyContributionAmount}}:person)},world:{...g.world,historicalAdministration:{...model,treasury:{...model.treasury,[state]:model.treasury[state]+familyContributionAmount}}},social:recordSocialInteraction(g,id,'ask_help',-5,text),entries:[{date,category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text,personIds:[g.family.playerId,id]},...g.entries]}};
}
