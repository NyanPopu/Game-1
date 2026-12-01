import {npcCareer} from './npcCareer';
import {proximityError} from './proximity';
import {withAchievements} from './achievements';
import type {Character, CityId, Family, Game, Person} from './types';
import {cities} from './world';
import {link,interact} from './social';

// Calendar uses historical years: there is no year zero.
export function yearsBetween(birth:number, now:number) { return now-birth-(birth<0 && now>0?1:0); }
export function personAge(person:Character,year:number,day:number) {return Math.max(0,yearsBetween(person.bornYear,year)-(day<person.bornDay?1:0));}
function yearsBefore(year:number, amount:number) {let result=year-amount; if(year>0 && result<=0) result--; return result;}
function relative(c:Character,firstName:string,gender:string,bornYear:number):Character {return {...c,firstName,gender,bornYear,bornDay:1,stats:{health:80,happiness:70,intelligence:55,strength:55,energy:80},wealth:4,education:0};}
export function initialFamily(c:Character,city:CityId|null=null):Family {
 return {playerId:'p1',designatedHeirId:null,dynasty:{name:c.lastName,motto:'Пусть живёт наша история',emblem:'☼',founderId:'p1'},marriages:[{spouseIds:['p2','p3'],year:null}],parentage:'birth',parentIds:['p2','p3'],spouseId:null,generation:1,nextId:4,lastBirthYear:null,lastAdoptionYear:null,playerDeathYear:null,members:[
  {id:'p2',currentCity:city,character:relative(c,'Тия','Женский',yearsBefore(c.bornYear,23)),parentage:'birth',parentIds:[],spouseId:'p3',generation:0,relation:70,occupation:'Земледелец'},
  {id:'p3',currentCity:city,character:relative(c,'Хори','Мужской',yearsBefore(c.bornYear,27)),parentage:'birth',parentIds:[],spouseId:'p2',generation:0,relation:70,occupation:'Земледелец'}]};
}
const entry=(g:Game,category:string,text:string,personIds?:string[])=>({personIds,date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category,text});
const canAllocate=(next:number,count:number)=>Number.isSafeInteger(next)&&next>=1&&Number.isSafeInteger(next+count);
const full=(c:Character)=>`${c.firstName} ${c.lastName}`;
function marryRaw(g:Game):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(personAge(g.character,g.year,g.day)<18)return {game:g,error:'Создать семью можно с 18 лет.'};
 if(g.family.spouseId)return {game:g,error:'У персонажа уже есть супруг или супруга.'};
 if(!canAllocate(g.family.nextId,1))return {game:g,error:'Не осталось безопасных номеров для новых людей.'};
 const id=`p${g.family.nextId}`, gender=g.character.gender==='Мужской'?'Женский':'Мужской';
 const spouse:Person={id,currentCity:g.world.currentCity,character:{...relative(g.character,gender==='Женский'?'Неферу':'Мери',gender,yearsBefore(g.year,20)),origin:cities[g.world.currentCity].birthplace},parentage:'birth',parentIds:[],spouseId:g.family.playerId,generation:g.family.generation,relation:65,occupation:'Ремесленник'};
 return {game:{...g, social:link(g.social,g.family.playerId,id,65),family:{...g.family,spouseId:id,nextId:g.family.nextId+1,marriages:[...g.family.marriages,{spouseIds:[g.family.playerId,id],year:g.year}],members:[...g.family.members,spouse]},entries:[entry(g,'СЕМЬЯ',`${full(g.character)} и ${full(spouse.character)} заключили брак.`,[g.family.playerId,id]),...g.entries]}};
}
function haveChildRaw(g:Game):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!g.family.spouseId)return {game:g,error:'Для рождения ребёнка сначала создайте семью.'};
 const spouse=g.family.members.find(p=>p.id===g.family.spouseId&&!p.deathYear);
 if(!spouse)return {game:g,error:'Супруг или супруга умерли.'};
 if(spouse.currentCity!=null&&spouse.currentCity!==g.world.currentCity)return {game:g,error:'Для рождения ребёнка супруги должны находиться в одном поселении.'};
 if(personAge(g.character,g.year,g.day)<18 || personAge(g.character,g.year,g.day)>50 || personAge(spouse.character,g.year,g.day)>50)return {game:g,error:'Рождение ребёнка доступно супругам в возрасте от 18 до 50 лет.'};
 if(g.family.lastBirthYear===g.year)return {game:g,error:'В этом году в семье уже родился ребёнок.'};
 if(!canAllocate(g.family.nextId,1))return {game:g,error:'Не осталось безопасных номеров для новых людей.'};
 const id=`p${g.family.nextId}`, girl=g.family.nextId%2===0; const names=girl?['Исида','Мерит','Небет','Хенут']:['Хори','Птах','Амон','Кем'];
 const child:Person={id,currentCity:g.world.currentCity,character:{...relative(g.character,names[g.family.nextId%names.length],girl?'Женский':'Мужской',g.year),bornDay:g.day,wealth:0,origin:cities[g.world.currentCity].birthplace},parentage:'birth',parentIds:[g.family.playerId,spouse.id],spouseId:null,generation:g.family.generation+1,relation:80,occupation:'Ребёнок'};
 return {game:{...g,social:link(link(g.social,g.family.playerId,id,80),spouse.id,id,80),family:{...g.family,nextId:g.family.nextId+1,lastBirthYear:g.year,members:[...g.family.members,child]},entries:[entry(g,'РОЖДЕНИЕ',`В семье родился ребёнок: ${full(child.character)}.`,[g.family.playerId,spouse.id,id]),...g.entries]}};
}
/** Simplified adoption creates a child with unknown birth parents, not an existing NPC. */
function adoptChildRaw(g:Game):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 const age=personAge(g.character,g.year,g.day);
 if(age<25||age>55)return {game:g,error:'Усыновление доступно персонажу от 25 до 55 лет.'};
 if(g.family.lastAdoptionYear===g.year)return {game:g,error:'В этом году вы уже приняли ребёнка в семью.'};
 if(g.character.wealth<8)return {game:g,error:'Для усыновления нужно 8 припасов.'};
 if(g.character.stats.energy<8)return {game:g,error:'Для усыновления нужно 8 сил.'};
 if(!canAllocate(g.family.nextId,1))return {game:g,error:'Не осталось безопасных номеров для новых людей.'};
 const id=`p${g.family.nextId}`, girl=g.family.nextId%2===0, childAge=1+(g.seed%5);
 const names=girl?['Небет','Мерит','Исида','Тия']:['Кем','Птах','Хори','Амон'];
 const spouse=g.family.members.find(p=>p.id===g.family.spouseId&&p.deathYear===undefined);
 const parentIds=spouse?[g.family.playerId,spouse.id]:[g.family.playerId];
 const child:Person={id,currentCity:g.world.currentCity,character:{...relative(g.character,names[g.family.nextId%names.length],girl?'Женский':'Мужской',yearsBefore(g.year,childAge)),bornDay:1,wealth:0,origin:'Неизвестно'},parentage:'adopted',parentIds,spouseId:null,generation:g.family.generation+1,relation:70,occupation:'Ребёнок'};
 let social=link(g.social,g.family.playerId,id,70);if(spouse)social=link(social,spouse.id,id,70);
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-8,stats:{...g.character.stats,energy:g.character.stats.energy-8}},social,family:{...g.family,nextId:g.family.nextId+1,lastAdoptionYear:g.year,members:[...g.family.members,child]},entries:[entry(g,'УСЫНОВЛЕНИЕ',`В семью принят ребёнок: ${full(child.character)}. Биологические родители не записаны.`,[...parentIds,id]),...g.entries]}};
}
/** Once per year a parent can teach an eligible child, up to the parent's knowledge. */
export function mentorChild(g:Game,id:string):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(personAge(g.character,g.year,g.day)<18)return {game:g,error:'Обучать ребёнка можно с 18 лет.'};
 const child=g.family.members.find(p=>p.id===id);
 if(!child||child.deathYear!==undefined||!child.parentIds.includes(g.family.playerId))return {game:g,error:'Обучать можно только живого собственного или приёмного ребёнка.'};
 const locationError=proximityError(g,child);if(locationError)return {game:g,error:locationError};
 const age=personAge(child.character,g.year,g.day);
 if(age<6||age>17)return {game:g,error:'Обучение доступно детям от 6 до 17 лет.'};
 if(child.lastMentoredYear===g.year)return {game:g,error:'В этом году вы уже обучали этого ребёнка.'};
 if(child.character.education>=g.character.education)return {game:g,error:'Сначала получите больше знаний, чем у ребёнка.'};
 if(g.character.wealth<2)return {game:g,error:'Для обучения нужно 2 припаса.'};
 if(g.character.stats.energy<10)return {game:g,error:'Для обучения нужно 10 сил.'};
 const taught:Person={...child,lastMentoredYear:g.year,character:{...child.character,education:child.character.education+1,stats:{...child.character.stats,intelligence:Math.min(100,child.character.stats.intelligence+2)}}};
 const next:Game={...g,character:{...g.character,wealth:g.character.wealth-2,stats:{...g.character.stats,energy:g.character.stats.energy-10}},family:{...g.family,members:g.family.members.map(p=>p.id===id?taught:p)},entries:[entry(g,'ОБУЧЕНИЕ',`${full(g.character)} обучает ${full(child.character)}: знания ребёнка выросли до ${taught.character.education}.`,[g.family.playerId,id]),...g.entries]};
 return withAchievements({game:next});
}
function spendTimeRaw(g:Game,id:string):{game:Game;error?:string} {return interact(g,id,'talk');}
// Annual simulation deliberately works on one aggregate per person, not per frame.
export function familyYear(g:Game,excludedNpcIds:ReadonlySet<string>=new Set()):Game {
 let entries=g.entries; let spouseId=g.family.spouseId;
 let nextId=g.family.nextId; const marriages=[...g.family.marriages]; let social=g.social;
 const members=g.family.members.map(p=>{if(p.deathYear!==undefined)return p; const a=personAge(p.character,g.year,g.day); const health=Math.max(0,p.character.stats.health-(a>=60?4:a>=45?1:0));
  const career=npcCareer(g,p),occupation=career.occupation;
  const character={...p.character,wealth:p.character.wealth+(a>=85||health===0?0:career.income),stats:{...p.character.stats,health}};
  if(a>=85||health===0){entries=[entry(g,'УТРАТА',`${full(character)} умирает в возрасте ${a} лет.`,[p.id]),...entries];if(p.id===spouseId)spouseId=null; return {...p,character,occupation,deathYear:g.year};}
  if(career.changed)entries=[entry(g,'КАРЬЕРА',`${full(character)} выбирает занятие «${occupation}»; условный годовой доход — ${career.income} припасов.`,[p.id]),...entries];
  return {...p,character,occupation}; });
 // Adult descendants can establish their own households even while not controlled.
 const newMembers:Person[]=[];
 for(const p of members){
  if(p.deathYear!==undefined||p.generation<2||p.parentIds.length===0||p.spouseId||excludedNpcIds.has(p.id)||personAge(p.character,g.year,g.day)<25||personAge(p.character,g.year,g.day)>29)continue;
  if(!canAllocate(nextId,2))continue;
  const spouseId=`p${nextId++}`, childId=`p${nextId++}`;
  const gender=p.character.gender==='Мужской'?'Женский':'Мужской';
  const partner:Person={id:spouseId,currentCity:p.currentCity??null,character:relative(p.character,gender==='Женский'?'Неферу':'Мери',gender,yearsBefore(g.year,23)),parentage:'birth',parentIds:[],spouseId:p.id,generation:p.generation,relation:40,occupation:'Ремесленник'};
  const child:Person={id:childId,currentCity:p.currentCity??null,character:{...relative(p.character,'Мерит','Женский',g.year),origin:p.currentCity?cities[p.currentCity].birthplace:'Неизвестно',wealth:0},parentage:'birth',parentIds:[p.id,spouseId],spouseId:null,generation:p.generation+1,relation:50,occupation:'Ребёнок'};
  p.spouseId=spouseId; newMembers.push(partner,child); social=link(link(link(social,p.id,spouseId,65),p.id,childId,80),spouseId,childId,80); marriages.push({spouseIds:[p.id,spouseId],year:g.year});
  entries=[entry(g,'СЕМЬЯ',`${full(p.character)} создаёт семью. На свет появляется ${full(child.character)}.`,[p.id,spouseId,childId]),...entries];
 }
 members.push(...newMembers);
 const a=personAge(g.character,g.year,g.day); const health=Math.max(0,g.character.stats.health-(a>=60?4:a>=45?1:0)); const character={...g.character,stats:{...g.character.stats,health}};
 const dead=a>=85||health===0; if(dead)entries=[entry(g,'НАСЛЕДИЕ',`${full(character)} умирает в возрасте ${a} лет. История рода ожидает наследника.`,[g.family.playerId]),...entries];
 return {...g,character,entries,social,family:{...g.family,members,spouseId,nextId,marriages,playerDeathYear:dead?g.year:null}};
}
/** Breadth-first traversal keeps nearer living descendants before distant ones. */
export function descendantHeirs(g:Game):{person:Person;depth:number}[] {
 const children=new Map<string,Person[]>();
 for(const person of g.family.members)for(const parent of person.parentIds){const list=children.get(parent)||[];list.push(person);children.set(parent,list);}
 const seen=new Set<string>([g.family.playerId]);const queue:{id:string;depth:number}[]=[{id:g.family.playerId,depth:0}];const result:{person:Person;depth:number}[]=[];
 for(let index=0;index<queue.length;index++){const current=queue[index];for(const person of children.get(current.id)||[]){if(seen.has(person.id))continue;seen.add(person.id);const depth=current.depth+1;queue.push({id:person.id,depth});if(person.deathYear===undefined)result.push({person,depth});}}
 return result;
}
/** Determine ancestry without excluding deceased intermediate generations. */
export function isDescendant(g:Game,id:string):boolean {
 const parents=new Map(g.family.members.map(p=>[p.id,p.parentIds]));
 const seen=new Set<string>(),queue=[id];
 for(let i=0;i<queue.length;i++){const current=queue[i];if(seen.has(current))continue;seen.add(current);for(const parent of parents.get(current)||[]){if(parent===g.family.playerId)return true;queue.push(parent);}}
 return false;
}
/** A nomination is a preference, not automatic succession or a division of property. */
export function designateHeir(g:Game,id:string|null):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'После смерти назначение изменить нельзя; выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(personAge(g.character,g.year,g.day)<18)return {game:g,error:'Назначить наследника можно с 18 лет.'};
 const target=id===null?undefined:descendantHeirs(g).find(h=>h.person.id===id)?.person;
 if(id!==null&&!target)return {game:g,error:'Назначить можно только живого прямого потомка.'};
 if(id===g.family.designatedHeirId)return {game:g,error:id===null?'Наследник не назначен.':'Этот потомок уже назначен.'};
 const text=target?`${full(g.character)} назначает ${full(target.character)} предпочитаемым наследником.`:`${full(g.character)} отменяет назначение наследника.`;
 return {game:{...g,family:{...g.family,designatedHeirId:id},entries:[entry(g,'НАСЛЕДИЕ',text,target?[g.family.playerId,target.id]:[g.family.playerId]),...g.entries]}};
}
export function heirs(g:Game):Person[] {return descendantHeirs(g).map(h=>h.person);}
function inheritRaw(g:Game,id:string):{game:Game;error?:string} {
 if(g.family.playerDeathYear===null)return {game:g,error:'Персонаж ещё жив.'};
 const heir=heirs(g).find(p=>p.id===id); if(!heir)return {game:g,error:'Этот персонаж не может стать наследником.'};
 const old:Person={id:g.family.playerId,currentCity:g.world.currentCity,character:g.character,parentage:g.family.parentage,parentIds:g.family.parentIds,spouseId:g.family.spouseId,generation:g.family.generation,relation:100,occupation:g.economy.career?({farmer:'Земледелец',artisan:'Ремесленник',merchant:'Торговец',scribe:'Писец'} as const)[g.economy.career]:'Глава рода',deathYear:g.family.playerDeathYear};
 const character={...heir.character,wealth:heir.character.wealth+g.character.wealth};
 return {game:{...g,character,world:{...g.world,currentCity:heir.currentCity??g.world.currentCity,...(g.world.politics?{politics:{...g.world.politics,allegiance:null}}:{}),...(g.world.historicalAdministration?.office?{historicalAdministration:{...g.world.historicalAdministration,office:null}}:{})},economy:{...g.economy,career:null,experience:0,lastWorkYear:null,lastWorkDay:null},family:{...g.family,playerId:heir.id,designatedHeirId:null,parentage:heir.parentage,parentIds:heir.parentIds,spouseId:g.family.members.some(p=>p.id===heir.spouseId&&p.deathYear===undefined)?heir.spouseId:null,generation:heir.generation,playerDeathYear:null,lastBirthYear:g.family.members.some(p=>p.parentage==='birth'&&p.parentIds.includes(heir.id)&&p.character.bornYear===g.year)?g.year:null,lastAdoptionYear:null,members:[...g.family.members.filter(p=>p.id!==id),old]},entries:[entry(g,'НАСЛЕДОВАНИЕ',`${full(character)} продолжает историю рода и получает ${g.character.wealth} припасов и ${g.economy.assets.length} объектов имущества.${heir.currentCity?` Место наследника: ${cities[heir.currentCity].name}.`:` Место наследника неизвестно; игра продолжается в ${cities[g.world.currentCity].name}.`} Груз передан без моделирования перевозки.${g.world.historicalAdministration?.office?' Общинная служба прежнего персонажа прекращена и не наследуется.':''}`,[old.id,id]),...g.entries]}};
}

export function marry(g:Game){return withAchievements(marryRaw(g));}

export function haveChild(g:Game){return withAchievements(haveChildRaw(g));}

export function adoptChild(g:Game){return withAchievements(adoptChildRaw(g));}

export function spendTime(g:Game,id:string){return withAchievements(spendTimeRaw(g,id));}

export function inherit(g:Game,id:string){return withAchievements(inheritRaw(g,id));}
