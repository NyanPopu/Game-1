import type {Game,Person} from './types';
import {personAge} from './family';
import {supportedWorld} from './world';

const ranks:Record<string,number>={'Земледелец':0,'Ремесленник':1,'Торговец':2,'Писец':3};
const careers=['Земледелец','Ремесленник','Торговец','Писец'] as const;
/** Annual abstract NPC work, with no individual workplaces, consumption or job market. */
export function npcCareer(g:Game,p:Person):{occupation:string;income:number;changed:boolean} {
 const age=personAge(p.character,g.year,g.day);
 if(age<12)return {occupation:'Ребёнок',income:0,changed:false};
 if(age>=65)return {occupation:'Старейшина',income:0,changed:false};
 const initial=p.occupation==='Ребёнок'?'Земледелец':p.occupation;
 if(!supportedWorld(g.year))return {occupation:initial,income:1,changed:false};
 const eligible=age<18?0:p.character.education>=8?3:p.character.education>=4?2:p.character.education>=2?1:0;
 // Unknown legacy occupations are preserved rather than fabricated or downgraded.
 const current=Object.hasOwn(ranks,initial)?ranks[initial]:undefined;const rank=current===undefined?undefined:Math.max(current,eligible);
 const occupation=rank===undefined?initial:careers[rank];
 return {occupation,income:rank===undefined?1:1+rank,changed:occupation!==initial};
}
