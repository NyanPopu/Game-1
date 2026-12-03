import {cityController,nativePolity} from './jurisdiction';
import {initialForces,militaryForces,militaryAttrition} from './military';
import type {CityId,Game,Politics,PolityId} from './types';
import {cities,supportedWorld} from './world';
import {personAge} from './family';

/** Fictional regional blocs model gameplay, not historical states, borders or actual wars. */
export const polityNames:Record<PolityId,string>={nile:'Союз общин Нила',mesopotamia:'Союз общин Междуречья'};
export const polityOf=nativePolity;
export const initialPolitics=(year:number):Politics=>({forces:initialForces(),startedYear:year,relation:45,warYears:0,treasury:{nile:50,mesopotamia:50},allegiance:null,lastActionYear:null});
const date=(g:Game)=>`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
const write=(g:Game,text:string,personIds?:string[])=>({date:date(g),category:'ПОЛИТИКА',text,...(personIds?{personIds}:{})});
export function politicsActionError(g:Game,action:'start'|'join'|'leave'|'mediate'|'aid'|'prepare'):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Политическая модель этой эпохи ещё не реализована.';
 if(action==='start')return g.world.politics?'Модель уже включена.':undefined;
 const p=g.world.politics;if(!p)return 'Сначала включите модель союзов.';
 if(action==='prepare'){
  if(personAge(g.character,g.year,g.day)<16)return 'Помощь поселению доступна с 16 лет.';
  if(p.warYears<2)return 'Подготовка доступна во время конфликта, если впереди ещё есть военный год.';
  if(!supportedWorld(g.year+1))return 'Следующий год выходит за пределы этой модели.';
  if(g.world.cities.find(c=>c.id===g.world.currentCity)?.defenseYear===g.year+1)return 'К следующему году поселение уже подготовлено.';
  if(g.character.wealth<6)return 'Нужно 6 припасов.';
  if(g.character.stats.energy<15)return 'Нужно 15 сил.';
  return undefined;
 }
 if(personAge(g.character,g.year,g.day)<18)return 'Участие доступно с 18 лет.';
 const current=p.allegiance?.personId===g.family.playerId?p.allegiance:null;
 if(action==='join'&&current)return 'Вы уже состоите в союзе.';
 if(action==='leave'&&!current)return 'Вы не состоите в союзе.';
 if(action==='join'||action==='leave')return undefined;
 if(!current)return 'Для этого действия вступите в союз.';
 if(current.polity!==cityController(g,g.world.currentCity))return 'Для этого действия посетите поселение своего союза.';
 if(p.lastActionYear===g.year)return 'В этом году вы уже участвовали в делах союза.';
 if(g.character.stats.energy<8)return 'Нужно 8 сил.';
 if(action==='mediate'){
  if(!p.warYears&&p.relation>=100)return 'Отношения уже достигли максимума.';
  if(g.character.wealth<10)return 'Для переговоров нужно 10 припасов.';
 }else if(action==='aid'){
  if(p.treasury[current.polity]<25)return 'В казне союза нужно 25 припасов.';
  if(g.world.cities.find(c=>c.id===g.world.currentCity)!.population>=100000)return 'Население достигло предела модели.';
 }
 return undefined;
}
export function activatePolitics(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'start');if(error)return {game:g,error};
 return {game:{...g,world:{...g.world,politics:initialPolitics(g.year)},entries:[write(g,'Включена условная модель двух региональных союзов. Прежние войны и казна не реконструируются.'),...g.entries]}};
}
export function joinPolity(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'join');if(error)return {game:g,error};
 const polity=cityController(g,g.world.currentCity),politics={...g.world.politics!,allegiance:{personId:g.family.playerId,polity}};
 return {game:{...g,world:{...g.world,politics},entries:[write(g,`Вы присоединились к союзу «${polityNames[polity]}». Ежегодный взнос — до 2 имеющихся припасов.`,[g.family.playerId]),...g.entries]}};
}
export function leavePolity(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'leave');if(error)return {game:g,error};
 return {game:{...g,world:{...g.world,politics:{...g.world.politics!,allegiance:null}},entries:[write(g,'Вы покинули союз; будущий ежегодный взнос отменён.',[g.family.playerId]),...g.entries]}};
}
export function mediatePolities(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'mediate');if(error)return {game:g,error};
 const p=g.world.politics!,relation=Math.min(100,p.relation+20),ended=p.warYears>0&&relation>=60;
 const politics={...p,relation,warYears:ended?0:p.warYears,lastActionYear:g.year};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-10,stats:{...g.character.stats,energy:g.character.stats.energy-8}},world:{...g.world,politics},entries:[write(g,`Вы поддержали переговоры: отношения союзов ${p.relation} → ${relation}.${ended?' Заключён мир.':''} Потрачено 10 припасов и 8 сил.`,[g.family.playerId]),...g.entries]}};
}
export function fundRelief(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'aid');if(error)return {game:g,error};
 const p=g.world.politics!,side=p.allegiance!.polity,cityId=g.world.currentCity;
 const city=g.world.cities.find(c=>c.id===cityId)!,gain=Math.min(20,100000-city.population);
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-8}},world:{...g.world,politics:{...p,lastActionYear:g.year,treasury:{...p.treasury,[side]:p.treasury[side]-25}},cities:g.world.cities.map(c=>c.id===cityId?{...c,population:c.population+gain}:c)},entries:[write(g,`Из казны союза выделено 25 припасов на помощь поселению ${cities[cityId].name}; население модели увеличилось на ${gain}.`,[g.family.playerId]),...g.entries]}};
}
export function prepareDefense(g:Game):{game:Game;error?:string} {
 const error=politicsActionError(g,'prepare');if(error)return {game:g,error};
 const city=g.world.currentCity,year=g.year+1;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-6,stats:{...g.character.stats,energy:g.character.stats.energy-15}},world:{...g.world,cities:g.world.cities.map(c=>c.id===city?{...c,defenseYear:year}:c)},entries:[write(g,`Вы помогли подготовить ${cities[city].name} к следующему году: если конфликт продолжится, потери населения будут примерно вдвое меньше с округлением по игровой модели. Потрачено 6 припасов и 15 сил.`,[g.family.playerId]),...g.entries]}};
}
/** One annual state transition. Wars are fictional, capped at three annual damage ticks. */
export function politicsYear(g:Game):Game {
 const old=g.world.politics;if(!old||!supportedWorld(g.year))return g;
 let p:Politics={...old,treasury:{nile:Math.min(1000000,old.treasury.nile+3),mesopotamia:Math.min(1000000,old.treasury.mesopotamia+3)}};
 let entries=g.entries;let character=g.character;
 if(p.allegiance&&p.allegiance.personId===g.family.playerId&&g.family.playerDeathYear===null){const tax=Math.min(2,Math.max(0,Math.floor(character.wealth)));character={...character,wealth:character.wealth-tax};p={...p,treasury:{...p.treasury,[p.allegiance.polity]:Math.min(1000000,p.treasury[p.allegiance.polity]+tax)}};if(tax)entries=[write(g,`Ежегодный взнос в союз: ${tax} припасов.`,[g.family.playerId]),...entries];}
 let states=g.world.cities;
 if(p.warYears>0){
  if(p.warYears===1){
   const f=militaryForces(p),difference=f.nile-f.mesopotamia;
   const winner:PolityId|null=Math.abs(difference)>=10?(difference>0?'nile':'mesopotamia'):null;
   const priority:CityId[]=winner==='nile'?['uruk','ur','lagash','susa','mohenjo','memphis','nekhen','byblos','thebes']:['memphis','nekhen','byblos','thebes','uruk','ur','lagash','susa','mohenjo'];
   const target=winner?(priority.find(id=>nativePolity(id)===winner&&cityController(g,id)!==winner)??priority.find(id=>cityController(g,id)!==winner)):undefined;
   if(target&&winner){states=states.map(c=>c.id===target?{...c,controller:winner}:c);entries=[write(g,`По итогам условного конфликта контроль над поселением ${cities[target].name} переходит к союзу «${polityNames[winner]}». Это игровая, не историческая граница.`),...entries];}
   p={...p,warYears:0,relation:Math.max(p.relation,35)};
   entries=[write(g,`Условный конфликт региональных союзов закончился перемирием.${winner?` Преимущество: ${polityNames[winner]}.`:' Решительного преимущества нет; контроль не изменился.'}`),...entries];
  } else p={...p,warYears:p.warYears-1};
 } else if(g.seed%23===0&&p.relation<70){p={...p,warYears:3,relation:Math.max(0,p.relation-15)};entries=[write(g,'Между условными региональными союзами начался конфликт. Это игровое событие, а не историческое утверждение.'),...entries];}
 const affected=p.warYears>0;
 if(affected){
  const forces=militaryAttrition(p);p={...p,forces};
  let losses=0;states=states.map(c=>{const side=cityController(g,c.id),opponent=side==='nile'?'mesopotamia':'nile';
   const rate=forces[side]===forces[opponent]?.005:forces[side]>forces[opponent]?.0025:.0075;
   const loss=Math.min(Math.max(0,c.population-100),Math.max(1,Math.floor(c.population*rate*(c.defenseYear===g.year?.5:1))));losses+=loss;return {...c,population:c.population-loss};});
  entries=[write(g,`Конфликт сократил модельное население поселений на ${losses}; условные силы Нила: ${forces.nile}, Междуречья: ${forces.mesopotamia}. Торговля и межрегиональные поездки дороже.`),...entries];
 }
 if(!affected){
  const oldForces=militaryForces(p),forces={...oldForces},treasury={...p.treasury};
  for(const side of ['nile','mesopotamia'] as const)if(forces[side]<100&&treasury[side]>=1){forces[side]=Math.min(100,forces[side]+2);treasury[side]--;}
  p={...p,forces,treasury};
 }
 return {...g,character,entries,world:{...g.world,cities:states,politics:p}};
}
