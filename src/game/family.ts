import type {Character, Family, Game, Person} from './types';

// Calendar uses historical years: there is no year zero.
export function yearsBetween(birth:number, now:number) { return now-birth-(birth<0 && now>0?1:0); }
export function personAge(person:Character,year:number,day:number) {return Math.max(0,yearsBetween(person.bornYear,year)-(day<person.bornDay?1:0));}
function yearsBefore(year:number, amount:number) {let result=year-amount; if(year>0 && result<=0) result--; return result;}
function relative(c:Character,firstName:string,gender:string,bornYear:number):Character {return {...c,firstName,gender,bornYear,bornDay:1,stats:{health:80,happiness:70,intelligence:55,strength:55,energy:80},wealth:4,education:0};}
export function initialFamily(c:Character):Family {
 return {playerId:'p1',dynasty:{name:c.lastName,motto:'Пусть живёт наша история',emblem:'☼',founderId:'p1'},marriages:[{spouseIds:['p2','p3'],year:null}],parentIds:['p2','p3'],spouseId:null,generation:1,nextId:4,lastBirthYear:null,playerDeathYear:null,members:[
  {id:'p2',character:relative(c,'Тия','Женский',yearsBefore(c.bornYear,23)),parentIds:[],spouseId:'p3',generation:0,relation:70,occupation:'Земледелец'},
  {id:'p3',character:relative(c,'Хори','Мужской',yearsBefore(c.bornYear,27)),parentIds:[],spouseId:'p2',generation:0,relation:70,occupation:'Земледелец'}]};
}
const entry=(g:Game,category:string,text:string,personIds?:string[])=>({personIds,date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category,text});
const full=(c:Character)=>`${c.firstName} ${c.lastName}`;
export function marry(g:Game):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(personAge(g.character,g.year,g.day)<18)return {game:g,error:'Создать семью можно с 18 лет.'};
 if(g.family.spouseId)return {game:g,error:'У персонажа уже есть супруг или супруга.'};
 const id=`p${g.family.nextId}`, gender=g.character.gender==='Мужской'?'Женский':'Мужской';
 const spouse:Person={id,character:relative(g.character,gender==='Женский'?'Неферу':'Мери',gender,yearsBefore(g.year,20)),parentIds:[],spouseId:g.family.playerId,generation:g.family.generation,relation:65,occupation:'Ремесленник'};
 return {game:{...g, family:{...g.family,spouseId:id,nextId:g.family.nextId+1,marriages:[...g.family.marriages,{spouseIds:[g.family.playerId,id],year:g.year}],members:[...g.family.members,spouse]},entries:[entry(g,'СЕМЬЯ',`${full(g.character)} и ${full(spouse.character)} заключили брак.`,[g.family.playerId,id]),...g.entries]}};
}
export function haveChild(g:Game):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(!g.family.spouseId)return {game:g,error:'Для рождения ребёнка сначала создайте семью.'};
 const spouse=g.family.members.find(p=>p.id===g.family.spouseId&&!p.deathYear);
 if(!spouse)return {game:g,error:'Супруг или супруга умерли.'};
 if(personAge(g.character,g.year,g.day)<18 || personAge(g.character,g.year,g.day)>50 || personAge(spouse.character,g.year,g.day)>50)return {game:g,error:'Рождение ребёнка доступно супругам в возрасте от 18 до 50 лет.'};
 if(g.family.lastBirthYear===g.year)return {game:g,error:'В этом году в семье уже родился ребёнок.'};
 const id=`p${g.family.nextId}`, girl=g.family.nextId%2===0; const names=girl?['Исида','Мерит','Небет','Хенут']:['Хори','Птах','Амон','Кем'];
 const child:Person={id,character:{...relative(g.character,names[g.family.nextId%names.length],girl?'Женский':'Мужской',g.year),bornDay:g.day,wealth:0},parentIds:[g.family.playerId,spouse.id],spouseId:null,generation:g.family.generation+1,relation:80,occupation:'Ребёнок'};
 return {game:{...g,family:{...g.family,nextId:g.family.nextId+1,lastBirthYear:g.year,members:[...g.family.members,child]},entries:[entry(g,'РОЖДЕНИЕ',`В семье родился ребёнок: ${full(child.character)}.`,[g.family.playerId,spouse.id,id]),...g.entries]}};
}
export function spendTime(g:Game,id:string):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 const target=g.family.members.find(p=>p.id===id); if(!target||target.deathYear!==undefined)return {game:g,error:'Этот родственник больше не жив.'};
 if(g.character.stats.energy<5)return {game:g,error:'Недостаточно сил. Сначала отдохните.'};
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-5,happiness:Math.min(100,g.character.stats.happiness+3)}},family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,relation:Math.min(100,p.relation+8)}:p)},entries:[entry(g,'СЕМЬЯ',`Вы провели время с ${full(target.character)}.`,[g.family.playerId,id]),...g.entries]}};
}
// Annual simulation deliberately works on one aggregate per person, not per frame.
export function familyYear(g:Game):Game {
 let entries=g.entries; let spouseId=g.family.spouseId;
 let nextId=g.family.nextId; const marriages=[...g.family.marriages];
 const members=g.family.members.map(p=>{if(p.deathYear!==undefined)return p; const a=personAge(p.character,g.year,g.day); const health=Math.max(0,p.character.stats.health-(a>=60?4:a>=45?1:0));
  const character={...p.character,wealth:p.character.wealth+(a>=12&&a<65?1:0),stats:{...p.character.stats,health}};
  const occupation=a<12?'Ребёнок':a>=65?'Старейшина':p.occupation==='Ребёнок'?'Земледелец':p.occupation;
  if(a>=85||health===0){entries=[entry(g,'УТРАТА',`${full(character)} умирает в возрасте ${a} лет.`,[p.id]),...entries];if(p.id===spouseId)spouseId=null; return {...p,character,occupation,deathYear:g.year};}
  return {...p,character,occupation}; });
 // Adult descendants can establish their own households even while not controlled.
 const newMembers:Person[]=[];
 for(const p of members){
  if(p.deathYear!==undefined||p.generation<2||p.parentIds.length===0||p.spouseId||personAge(p.character,g.year,g.day)!==25)continue;
  const spouseId=`p${nextId++}`, childId=`p${nextId++}`;
  const gender=p.character.gender==='Мужской'?'Женский':'Мужской';
  const partner:Person={id:spouseId,character:relative(p.character,gender==='Женский'?'Неферу':'Мери',gender,yearsBefore(g.year,23)),parentIds:[],spouseId:p.id,generation:p.generation,relation:40,occupation:'Ремесленник'};
  const child:Person={id:childId,character:{...relative(p.character,'Мерит','Женский',g.year),wealth:0},parentIds:[p.id,spouseId],spouseId:null,generation:p.generation+1,relation:50,occupation:'Ребёнок'};
  p.spouseId=spouseId; newMembers.push(partner,child); marriages.push({spouseIds:[p.id,spouseId],year:g.year});
  entries=[entry(g,'СЕМЬЯ',`${full(p.character)} создаёт семью. На свет появляется ${full(child.character)}.`,[p.id,spouseId,childId]),...entries];
 }
 members.push(...newMembers);
 const a=personAge(g.character,g.year,g.day); const health=Math.max(0,g.character.stats.health-(a>=60?4:a>=45?1:0)); const character={...g.character,stats:{...g.character.stats,health}};
 const dead=a>=85||health===0; if(dead)entries=[entry(g,'НАСЛЕДИЕ',`${full(character)} умирает в возрасте ${a} лет. История рода ожидает наследника.`,[g.family.playerId]),...entries];
 return {...g,character,entries,family:{...g.family,members,spouseId,nextId,marriages,playerDeathYear:dead?g.year:null}};
}
export function heirs(g:Game):Person[] {return g.family.members.filter(p=>p.deathYear===undefined&&p.parentIds.includes(g.family.playerId));}
export function inherit(g:Game,id:string):{game:Game;error?:string} {
 if(g.family.playerDeathYear===null)return {game:g,error:'Персонаж ещё жив.'};
 const heir=heirs(g).find(p=>p.id===id); if(!heir)return {game:g,error:'Этот персонаж не может стать наследником.'};
 const old:Person={id:g.family.playerId,character:g.character,parentIds:g.family.parentIds,spouseId:g.family.spouseId,generation:g.family.generation,relation:100,occupation:g.economy.career?({farmer:'Земледелец',artisan:'Ремесленник',merchant:'Торговец',scribe:'Писец'} as const)[g.economy.career]:'Глава рода',deathYear:g.family.playerDeathYear};
 const character={...heir.character,wealth:heir.character.wealth+g.character.wealth};
 return {game:{...g,character,economy:{...g.economy,career:null,experience:0,lastWorkYear:null,lastWorkDay:null},family:{...g.family,playerId:heir.id,parentIds:heir.parentIds,spouseId:g.family.members.some(p=>p.id===heir.spouseId&&p.deathYear===undefined)?heir.spouseId:null,generation:heir.generation,playerDeathYear:null,lastBirthYear:null,members:[...g.family.members.filter(p=>p.id!==id),old]},entries:[entry(g,'НАСЛЕДОВАНИЕ',`${full(character)} продолжает историю рода и получает ${g.character.wealth} припасов и ${g.economy.assets.length} объектов имущества.`,[old.id,id]),...g.entries]}};
}
