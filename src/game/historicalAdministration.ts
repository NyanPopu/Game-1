import type {CityId,Game,HistoricalAdministration,HistoricalStateId,ImprovementId} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';
import {improvements,improvementCost} from './cityDevelopment';
import {withAchievements} from './achievements';

/** Coarse scenario windows, not a reconstruction of exact city control or dated laws. */
export const administrationNames:Record<HistoricalStateId,string>={akkad:'Аккадское государство',ur3:'Государство III династии Ура',egyptOld:'Египет: Древнее царство',egyptMiddle:'Египет: Среднее царство',egyptNew:'Египет: Новое царство',elamMiddle:'Элам: среднеэламский период'};
export function historicalStateAt(year:number,city:CityId):HistoricalStateId|null {
 if(!Number.isInteger(year))return null;
 if(city==='susa')return year>=-1250&&year<=-1120?'elamMiddle':null;
 if(city==='nekhen'||city==='memphis'||city==='thebes'){
  if(year>=-2700&&year<=-2201)return 'egyptOld';
  if(year>=-2055&&year<=-1651)return 'egyptMiddle';
  if(year>=-1550&&year<=-1070)return 'egyptNew';
  return null;
 }
 if(!['uruk','ur','lagash'].includes(city))return null;
 if(year>=-2334&&year<=-2154)return 'akkad';
 if(year>=-2112&&year<=-2004)return 'ur3';
 return null;
}
const stamp=(g:Game)=>`${g.day}-й день · ${Math.abs(g.year)} г. ${g.year<0?'до н. э.':'н. э.'}`;
const record=(g:Game,text:string,personIds?:string[])=>({date:stamp(g),category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text,...(personIds?{personIds}:{})});
export function historicalAdministrationError(g:Game,action:'start'|'aid'):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Для этого времени модель не реализована.';
 if(action==='start')return g.world.historicalAdministration?'Модель уже включена.':undefined;
 const model=g.world.historicalAdministration;if(!model)return 'Сначала включите модель.';
 const state=historicalStateAt(g.year,g.world.currentCity);if(!state)return 'Для текущего города и года историческая администрация не моделируется.';
 if(personAge(g.character,g.year,g.day)<18)return 'Распорядиться городской помощью можно с 18 лет.';
 if(model.lastAidYear===g.year)return 'В этом году казна уже использована на помощь или проект.';
 if(model.treasury[state]<10)return 'Для помощи нужно 10 припасов в игровой казне этого государства.';
 if(g.character.stats.energy<8)return 'Для помощи нужно 8 сил.';
 if(g.world.cities.find(c=>c.id===g.world.currentCity)!.population>=100000)return 'Население поселения достигло предела модели.';
 return undefined;
}
export function activateHistoricalAdministration(g:Game):{game:Game;error?:string} {
 const error=historicalAdministrationError(g,'start');if(error)return {game:g,error};
 const model:HistoricalAdministration={startedYear:g.year,treasury:{akkad:0,ur3:0,egyptOld:0,egyptMiddle:0,egyptNew:0,elamMiddle:0},lastAidYear:null};
 return {game:{...g,world:{...g.world,historicalAdministration:model},entries:[record(g,'Включена условная историческая администрация; прошлые взносы, казна и изменения задним числом не восстанавливаются.'),...g.entries]}};
}
/** Annual contribution occurs after other annual systems; travellers and the dead are excluded. */
export function historicalAdministrationYear(g:Game,travelling=false):Game {
 const model=g.world.historicalAdministration;if(!model||!supportedWorld(g.year)||travelling||g.family.playerDeathYear!==null||g.character.stats.health<=0||personAge(g.character,g.year,g.day)<12)return g;
 const state=historicalStateAt(g.year,g.world.currentCity);if(!state)return g;
 const amount=Math.min(2,Math.max(0,Math.floor(g.character.wealth)),1000000-model.treasury[state]);if(!amount||!Number.isFinite(g.character.wealth)||g.character.wealth-(g.character.wealth-amount)!==amount)return g;
 return {...g,character:{...g.character,wealth:g.character.wealth-amount},world:{...g.world,historicalAdministration:{...model,treasury:{...model.treasury,[state]:model.treasury[state]+amount}}},entries:[record(g,`Условный годовой взнос в игровую казну «${administrationNames[state]}»: ${amount} припасов. Это не историческая ставка налога.`,[g.family.playerId]),...g.entries]};
}
export function historicalRelief(g:Game):{game:Game;error?:string} {
 const error=historicalAdministrationError(g,'aid');if(error)return {game:g,error};
 const state=historicalStateAt(g.year,g.world.currentCity)!,city=g.world.currentCity,model=g.world.historicalAdministration!,gain=Math.min(10,100000-g.world.cities.find(c=>c.id===city)!.population);
 return {game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-8}},world:{...g.world,cities:g.world.cities.map(c=>c.id===city?{...c,population:c.population+gain}:c),historicalAdministration:{...model,lastAidYear:g.year,treasury:{...model.treasury,[state]:model.treasury[state]-10}}},entries:[record(g,`Общине ${cities[city].name} выделено 10 из игровой казны «${administrationNames[state]}»: модельное население +${gain}, силы −8.`,[g.family.playerId]),...g.entries]}};
}

/** Public projects share the annual administration action with relief. */
export function historicalProjectError(g:Game,id:ImprovementId):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Для этого времени модель не реализована.';
 const model=g.world.historicalAdministration;if(!model)return 'Сначала включите модель.';
 const state=historicalStateAt(g.year,g.world.currentCity);if(!state)return 'Для текущего города и года историческая администрация не моделируется.';
 if(!Object.hasOwn(improvements,id))return 'Неизвестный проект.';
 if(personAge(g.character,g.year,g.day)<18)return 'Распорядиться городской казной можно с 18 лет.';
 if(model.lastAidYear===g.year)return 'В этом году казна уже использована на помощь или проект.';
 const city=g.world.cities.find(c=>c.id===g.world.currentCity);if(!city)return 'Город не найден.';
 if(city.infrastructure[id]>=3)return 'Достигнут максимальный уровень проекта.';
 const cost=improvementCost(g,city.id,id);
 if(model.treasury[state]<cost)return `В игровой казне нужно ${cost} припасов.`;
 if(g.character.stats.energy<10)return 'Для проекта нужно 10 сил.';
 return undefined;
}
export function historicalProject(g:Game,id:ImprovementId):{game:Game;error?:string} {
 const error=historicalProjectError(g,id);if(error)return {game:g,error};
 const state=historicalStateAt(g.year,g.world.currentCity)!,city=g.world.currentCity,model=g.world.historicalAdministration!,old=g.world.cities.find(c=>c.id===city)!,level=old.infrastructure[id]+1,cost=improvementCost(g,city,id);
 return withAchievements({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:g.character.stats.energy-10}},world:{...g.world,cities:g.world.cities.map(c=>c.id===city?{...c,infrastructure:{...c.infrastructure,[id]:level}}:c),historicalAdministration:{...model,lastAidYear:g.year,treasury:{...model.treasury,[state]:model.treasury[state]-cost}}},entries:[record(g,`В ${cities[city].name} игровая казна «${administrationNames[state]}» оплатила проект «${improvements[id].name}», уровень ${level}: ${cost} припасов и 10 сил персонажа.`,[g.family.playerId]),...g.entries]}});
}

/** Optional aggregate contributions: after food, illness and NPC market income. */
export function toggleHistoricalNpcContributions(g:Game,enabled:boolean):{game:Game;error?:string} {
 if(typeof enabled!=='boolean')return {game:g,error:'Некорректная настройка.'};
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Для этого времени модель не реализована.'};
 const model=g.world.historicalAdministration;if(!model)return {game:g,error:'Сначала включите модель.'};
 if(!!model.npcContributions===enabled)return {game:g,error:'Настройка уже действует.'};
 return {game:{...g,world:{...g.world,historicalAdministration:{...model,npcContributions:enabled}},entries:[record(g,`Условные взносы родственников-NPC ${enabled?'включены':'выключены'}; ставки не исторические.`,[g.family.playerId]),...g.entries]}};
}
export function historicalNpcContributionsYear(g:Game,excluded:ReadonlySet<string>=new Set()):Game {
 const model=g.world.historicalAdministration;if(!model?.npcContributions||!supportedWorld(g.year)||g.family.playerDeathYear!==null)return g;
 const treasury={...model.treasury},actors=new Map<HistoricalStateId,string[]>();
 const members=g.family.members.map(p=>{
  if(p.deathYear!==undefined||p.character.stats.health<=0||p.currentCity==null||excluded.has(p.id)||p.character.wealth<1||!Number.isFinite(p.character.wealth)||p.character.wealth-(p.character.wealth-1)!==1||personAge(p.character,g.year,g.day)<18)return p;
  const state=historicalStateAt(g.year,p.currentCity);if(!state||treasury[state]>=1000000)return p;
  treasury[state]++;const ids=actors.get(state)??[];ids.push(p.id);actors.set(state,ids);
  return {...p,character:{...p.character,wealth:p.character.wealth-1}};
 });
 if(!actors.size)return g;
 const entries=[...actors].map(([state,ids])=>record(g,`Родственники-NPC внесли ${ids.length} припасов в игровую казну «${administrationNames[state]}» — по одному с человека. Ставка условна.`,ids));
 return {...g,family:{...g.family,members},world:{...g.world,historicalAdministration:{...model,treasury}},entries:[...entries,...g.entries]};
}
