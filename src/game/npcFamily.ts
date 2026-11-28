import type {Game,Person} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';
import {link} from './social';

/** Limit live off-screen population; past family members are never removed. */
export const maxLivingNpcsForBirth=60;
/** Couples among NPCs may have a second child when the lower-ID spouse is 32–34. */
export function npcFamilyYear(g:Game,excluded:ReadonlySet<string>=new Set()):Game {
 if(!supportedWorld(g.year))return g;
 const people=new Map(g.family.members.map(p=>[p.id,p]));
 const children:Person[]=[];let nextId=g.family.nextId,social=g.social,entries=g.entries;
 const living=g.family.members.filter(p=>p.deathYear===undefined&&p.character.stats.health>0).length;
 for(const p of g.family.members){
  if(living+children.length>=maxLivingNpcsForBirth)break;
  if(p.deathYear!==undefined||p.character.stats.health<=0||(personAge(p.character,g.year,g.day)<32||personAge(p.character,g.year,g.day)>34)||!p.spouseId||p.id>=p.spouseId)continue;
  const spouse=people.get(p.spouseId);
  if(excluded.has(p.id)||!spouse||excluded.has(spouse.id)||spouse.deathYear!==undefined||spouse.character.stats.health<=0||spouse.spouseId!==p.id||p.currentCity==null||p.currentCity!==spouse.currentCity)continue;
  const spouseAge=personAge(spouse.character,g.year,g.day);if(spouseAge<18||spouseAge>=45)continue;
  const activeChild=Number(g.family.parentIds.includes(p.id)&&g.family.parentIds.includes(spouse.id));
  if(activeChild+g.family.members.filter(c=>c.parentIds.includes(p.id)&&c.parentIds.includes(spouse.id)).length>=2)continue;
  if(!Number.isSafeInteger(nextId)||nextId<1||!Number.isSafeInteger(nextId+1))break;
  const id=`p${nextId++}`,gender=(g.seed+nextId)%2===0?'Женский':'Мужской';
  const child:Person={id,currentCity:p.currentCity,character:{...p.character,firstName:gender==='Женский'?'Мерит':'Пахер',gender,origin:cities[p.currentCity].birthplace,bornYear:g.year,bornDay:g.day,wealth:0,education:0,stats:{health:80,happiness:70,intelligence:55,strength:55,energy:80}},parentage:'birth',parentIds:[p.id,spouse.id],spouseId:null,generation:Math.max(p.generation,spouse.generation)+1,relation:50,occupation:'Ребёнок'};
  children.push(child);social=link(link(social,p.id,id,70),spouse.id,id,70);
  const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
  entries=[{date,category:'РОЖДЕНИЕ',personIds:[p.id,spouse.id,id],text:`У ${p.character.firstName} ${p.character.lastName} и ${spouse.character.firstName} ${spouse.character.lastName} рождается ${child.character.firstName} ${child.character.lastName} в поселении ${cities[p.currentCity].name}.`},...entries];
 }
 if(!children.length)return g;
 return {...g,social,entries,family:{...g.family,nextId,members:[...g.family.members,...children]}};
}
