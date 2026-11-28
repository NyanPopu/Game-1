import type {Game, Marriage, Person} from './types';
import {careers} from './economy';

/** Active character lives outside members; this view avoids duplicating mutable state. */
export function people(game:Game):Person[] {
 const f=game.family;
 return [...f.members,{id:f.playerId,currentCity:game.world.currentCity,character:game.character,parentage:f.parentage,parentIds:f.parentIds,spouseId:f.spouseId,generation:f.generation,relation:100,occupation:game.economy.career?careers[game.economy.career].name:'Глава рода',...(f.playerDeathYear!==null?{deathYear:f.playerDeathYear}:{})}];
}
export function inferMarriages(game:Game):Marriage[] {
 const found=new Map<string,Marriage>();
 const add=(a:string,b:string)=>{if(!a||!b||a===b)return;const key=[a,b].sort().join('|');if(!found.has(key))found.set(key,{spouseIds:[a,b],year:null});};
 for(const p of people(game)){if(p.spouseId)add(p.id,p.spouseId);if(p.parentIds.length===2)add(p.parentIds[0],p.parentIds[1]);}
 return [...found.values()];
}
export function updateDynasty(game:Game, name:string, motto:string, emblem:string):{game:Game;error?:string} {
 const n=name.trim(), m=motto.trim();
 if(!n||n.length>40||m.length>100)return {game,error:'Укажите название рода (до 40 символов) и девиз (до 100 символов).'};
 if(!['☼','✦','❖','♜','✿'].includes(emblem))return {game,error:'Выберите доступный символ герба.'};
 return {game:{...game,family:{...game.family,dynasty:{...game.family.dynasty,name:n,motto:m,emblem}}}};
}
export function familyRelations(game:Game,id:string) {
 const all=people(game), person=all.find(p=>p.id===id); if(!person)return null;
 const index=new Map(all.map(p=>[p.id,p]));
 const parents=person.parentIds.map(i=>index.get(i)).filter((p):p is Person=>!!p);
 const children=all.filter(p=>p.parentIds.includes(id));
 const spouses=game.family.marriages.filter(m=>m.spouseIds.includes(id)).map(m=>({person:index.get(m.spouseIds.find(i=>i!==id)!),year:m.year})).filter((s):s is {person:Person;year:number|null}=>!!s.person);
 return {person,parents,children,spouses,events:game.entries.filter(e=>e.personIds?.includes(id))};
}
