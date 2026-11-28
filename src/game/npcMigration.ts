import type {Game,Person} from './types';
import {personAge} from './family';
import {cities,cityIds,route,supportedWorld} from './world';

/** Annual aggregate movement: no exact departure day, consent negotiation or road encounters. */
export function migrationDecision(g:Game,p:Person):{destination:typeof cityIds[number];cost:number}|null {
 if(!supportedWorld(g.year)||p.deathYear!==undefined||p.character.stats.health<=0||p.currentCity==null||personAge(p.character,g.year,g.day)<18||personAge(p.character,g.year,g.day)>=65)return null;
 const spouseAlive=p.spouseId!==null&&(p.spouseId===g.family.playerId?g.family.playerDeathYear===null:g.family.members.some(other=>other.id===p.spouseId&&other.deathYear===undefined));
 if(spouseAlive)return null;
 // Single adults with dependent children do not leave them behind in this model.
 if(g.family.members.some(child=>child.deathYear===undefined&&child.parentIds.includes(p.id)&&personAge(child.character,g.year,g.day)<18)||(g.family.playerDeathYear===null&&g.family.parentIds.includes(p.id)&&personAge(g.character,g.year,g.day)<18))return null;
 const idHash=Array.from(p.id).reduce((n,c)=>(n*31+c.charCodeAt(0))%997,0);
 const roll=(g.seed+idHash*17)%97;
 if(roll!==0)return null;
 const destinations=cityIds.filter(id=>id!==p.currentCity);
 const destination=destinations[(g.seed+idHash)%destinations.length];
 if((g.world.politics?.warYears??0)>0&&cities[p.currentCity].region!==cities[destination].region)return null;
 const cost=route(p.currentCity,destination).cost;
 return p.character.wealth>=cost?{destination,cost}:null;
}
export function migrateNpcs(g:Game,excludedIds:ReadonlySet<string>=new Set()):Game {
 let entries=g.entries;
 const members=g.family.members.map(p=>{
  const decision=excludedIds.has(p.id)?null:migrationDecision(g,p);if(!decision)return p;
  const from=p.currentCity!;
  entries=[{date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category:'ПЕРЕСЕЛЕНИЕ',personIds:[p.id],text:`${p.character.firstName} ${p.character.lastName} самостоятельно переселяется из ${cities[from].name} в ${cities[decision.destination].name}, затратив ${decision.cost} собственных припасов. Переезд учтён условно в начале года.`},...entries];
  return {...p,currentCity:decision.destination,character:{...p.character,wealth:p.character.wealth-decision.cost}};
 });
 return {...g,entries,family:{...g.family,members}};
}
