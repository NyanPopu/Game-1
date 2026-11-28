import type {CityId,Game} from './types';
import {journey,journeyError} from './engine';
import {personAge} from './family';
import {cities,journeyQuote} from './world';

/** Companions cost supplies but do not have separate energy or consent simulation. */
export const companionCost=3;
export const maxCompanions=5;
export function groupTravelError(g:Game,destination:CityId,ids:string[]):string|undefined {
 const error=journeyError(g,destination);if(error)return error;
 if(!Array.isArray(ids)||ids.length>maxCompanions||new Set(ids).size!==ids.length)return `Можно выбрать до ${maxCompanions} разных спутников.`;
 for(const id of ids){
  const person=g.family.members.find(p=>p.id===id);
  if(!person||person.deathYear!==undefined||person.character.stats.health<=0)return 'Спутник должен быть живым родственником.';
  if(person.currentCity==null)return 'Местоположение этого родственника неизвестно.';
  if(person.currentCity!==g.world.currentCity)return 'Спутник должен находиться с вами в текущем поселении.';
  if(personAge(person.character,g.year,g.day)<12){
   const playerParent=person.parentIds.includes(g.family.playerId)&&personAge(g.character,g.year,g.day)>=18;
   const npcParent=g.family.members.some(parent=>ids.includes(parent.id)&&person.parentIds.includes(parent.id)&&parent.deathYear===undefined&&parent.character.stats.health>0&&parent.currentCity===g.world.currentCity&&personAge(parent.character,g.year,g.day)>=18);
   if(!playerParent&&!npcParent)return 'Ребёнка младше 12 лет должен сопровождать взрослый родитель: игрок или выбранный спутник.';
  }
 }
 const total=journeyQuote(g,destination).cost+companionCost*ids.length;
 if(g.character.wealth<total)return `Для совместной поездки нужно ${total} припасов.`;
 return undefined;
}
export const companionTravelError=(g:Game,destination:CityId,id:string)=>groupTravelError(g,destination,[id]);
export function journeyWithGroup(g:Game,destination:CityId,ids:string[]):{game:Game;error?:string} {
 const error=groupTravelError(g,destination,ids);if(error)return {game:g,error};
 if(ids.length===0)return journey(g,destination);
 const selected=g.family.members.filter(p=>ids.includes(p.id));
 const names=selected.map(p=>`${p.character.firstName} ${p.character.lastName}`).join(', ');
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const paid={...g,character:{...g.character,wealth:g.character.wealth-companionCost*ids.length},entries:[{date,category:'ПУТЕШЕСТВИЕ',text:`Вы отправились со спутниками: ${names}; дополнительные расходы: ${companionCost*ids.length} припасов.`,personIds:[g.family.playerId,...ids]},...g.entries]};
 const result=journey(paid,destination,new Set(ids));if(result.error)return {game:g,error:result.error};
 if(result.game.world.currentCity!==destination||result.game.family.playerDeathYear!==null)return result;
 const survivors=result.game.family.members.filter(p=>ids.includes(p.id)&&p.deathYear===undefined&&p.character.stats.health>0);
 if(!survivors.length)return result;
 const survivorIds=new Set(survivors.map(p=>p.id));
 const arrivalDate=`${result.game.day}-й день · ${result.game.year<0?`${Math.abs(result.game.year)} г. до н. э.`:`${result.game.year} г. н. э.`}`;
 return {game:{...result.game,family:{...result.game.family,members:result.game.family.members.map(p=>survivorIds.has(p.id)?{...p,currentCity:destination}:p)},entries:[{date:arrivalDate,category:'ПУТЕШЕСТВИЕ',text:`${survivors.map(p=>`${p.character.firstName} ${p.character.lastName}`).join(', ')} прибыл(а) вместе с вами в поселение ${cities[destination].name}.`,personIds:[g.family.playerId,...survivorIds]},...result.game.entries]}};
}
export const journeyWithCompanion=(g:Game,destination:CityId,id:string)=>journeyWithGroup(g,destination,[id]);
