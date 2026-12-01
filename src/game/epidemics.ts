import type {CityId,Epidemics,Game} from './types';
import {cities,cityIds,supportedWorld} from './world';
import {personAge} from './family';

/** Fictional, local aggregate illness: no diagnosis, historical claims, or transmission tracing. */
export const initialEpidemics=(year:number):Epidemics=>({startedYear:year,outbreaks:{nekhen:0,memphis:0,uruk:0,ur:0,lagash:0,susa:0,byblos:0,thebes:0,mohenjo:0},lastResponse:{nekhen:null,memphis:null,uruk:null,ur:null,lagash:null,susa:null,byblos:null,thebes:null,mohenjo:null}});
const date=(g:Game)=>`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
const entry=(g:Game,text:string,personIds?:string[],category='ЗДОРОВЬЕ')=>({date:date(g),category,text,...(personIds?{personIds}:{})});
export function epidemicActionError(g:Game,action:'start'|'respond',cityId:CityId):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Модель болезней этой эпохи ещё не реализована.';
 if(!Object.hasOwn(cities,cityId)||g.world.currentCity!==cityId)return 'Действие доступно в текущем поселении.';
 if(action==='start')return g.world.epidemics?'Модель уже включена.':undefined;
 const epidemic=g.world.epidemics;if(!epidemic)return 'Сначала включите модель болезней.';
 if(personAge(g.character,g.year,g.day)<16)return 'Помочь общине можно с 16 лет.';
 if(epidemic.outbreaks[cityId]<=0)return 'В текущем поселении нет вспышки.';
 if(epidemic.lastResponse[cityId]===g.year)return 'В этом году община уже получила такую помощь.';
 if(g.character.wealth<10)return 'Нужно 10 припасов.';
 if(g.character.stats.energy<8)return 'Нужно 8 сил.';
 return undefined;
}
export function activateEpidemics(g:Game):{game:Game;error?:string} {
 const error=epidemicActionError(g,'start',g.world.currentCity);if(error)return {game:g,error};
 return {game:{...g,world:{...g.world,epidemics:initialEpidemics(g.year)},entries:[entry(g,'Включена условная модель болезней; прошлые вспышки не восстанавливаются.'),...g.entries]}};
}
export function respondToEpidemic(g:Game,cityId:CityId):{game:Game;error?:string} {
 const error=epidemicActionError(g,'respond',cityId);if(error)return {game:g,error};
 const e=g.world.epidemics!,remaining=e.outbreaks[cityId]-1;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-10,stats:{...g.character.stats,energy:g.character.stats.energy-8}},world:{...g.world,epidemics:{...e,outbreaks:{...e.outbreaks,[cityId]:remaining},lastResponse:{...e.lastResponse,[cityId]:g.year}}},entries:[entry(g,`Вы поддержали общинную помощь в поселении ${cities[cityId].name}: оставшаяся вспышка сокращена на один годовой шаг. Потрачено 10 припасов и 8 сил.`,[g.family.playerId]),...g.entries]}};
}
/** Annual deterministic outbreaks. Travellers are excluded from the origin's exposure. */
export function epidemicsYear(g:Game,options:{travelling?:boolean;travellers?:ReadonlySet<string>}={}):Game {
 const old=g.world.epidemics;if(!old||!supportedWorld(g.year))return g;
 const outbreaks={...old.outbreaks};let entries=g.entries;
 for(let i=0;i<cityIds.length;i++){
  const id=cityIds[i],previous=outbreaks[id];
  if(previous>0){outbreaks[id]=previous-1;if(previous===1)entries=[entry(g,`Условная вспышка болезни в поселении ${cities[id].name} закончилась.`),...entries];}
  else if((g.seed+i*13)%37===0){outbreaks[id]=2;entries=[entry(g,`В поселении ${cities[id].name} началась условная вспышка болезни. Это игровая модель, а не историческое событие.`),...entries];}
 }
 const citiesNext=g.world.cities.map(city=>{
  if(!outbreaks[city.id])return city;
  const rate=Math.max(.0005,.002-city.infrastructure.healing*.0005);
  const loss=Math.min(Math.max(0,city.population-100),Math.max(1,Math.floor(city.population*rate)));
  entries=[entry(g,`Болезнь в поселении ${cities[city.id].name}: население модели уменьшилось на ${loss}; помощь лекарей уровня ${city.infrastructure.healing} уменьшает ущерб.`),...entries];
  return {...city,population:city.population-loss};
 });
 let character=g.character,playerDeathYear=g.family.playerDeathYear,spouseId=g.family.spouseId;
 const location=g.world.currentCity,local=citiesNext.find(c=>c.id===location)!;
 if(!options.travelling&&outbreaks[location]&&playerDeathYear===null&&character.stats.health>0){
  const damage=Math.min(character.stats.health,Math.max(0,6-local.infrastructure.healing*2));
  if(damage){character={...character,stats:{...character.stats,health:character.stats.health-damage}};entries=[entry(g,`Болезнь в поселении ${cities[location].name}: здоровье персонажа −${damage}.`,[g.family.playerId]),...entries];}
  if(character.stats.health<=0){playerDeathYear=g.year;entries=[entry(g,`${character.firstName} ${character.lastName} умирает во время вспышки болезни. История рода ожидает наследника.`,[g.family.playerId],'НАСЛЕДИЕ'),...entries];}
 }
 const members=g.family.members.map(p=>{
  if(p.deathYear!==undefined||p.character.stats.health<=0||p.currentCity==null||!outbreaks[p.currentCity]||options.travellers?.has(p.id))return p;
  const city=citiesNext.find(c=>c.id===p.currentCity)!;const damage=Math.min(p.character.stats.health,Math.max(1,4-city.infrastructure.healing));
  const health=p.character.stats.health-damage;const name=`${p.character.firstName} ${p.character.lastName}`;
  entries=[entry(g,`${name}: здоровье −${damage} во время вспышки болезни в поселении ${cities[p.currentCity].name}.`,[p.id]),...entries];
  if(!health){if(spouseId===p.id)spouseId=null;entries=[entry(g,`${name} умирает во время вспышки болезни.`,[p.id],'УТРАТА'),...entries];}
  return {...p,...(!health?{deathYear:g.year}:{}),character:{...p.character,stats:{...p.character.stats,health}}};
 });
 return {...g,character,entries,family:{...g.family,members,spouseId,playerDeathYear},world:{...g.world,cities:citiesNext,epidemics:{...old,outbreaks}}};
}
