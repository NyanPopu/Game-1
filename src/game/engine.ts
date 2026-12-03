import {historicalOfficeYear} from './historicalOffice';
import {historicalAdministrationYear,historicalNpcContributionsYear} from './historicalAdministration';
import {caravanDay} from './caravan';
import {npcMarketYear} from './npcMarket';
import {epidemicsYear} from './epidemics';
import {npcFamilyYear} from './npcFamily';
import {npcSustenanceYear} from './npcSustenance';
import {npcSocialYear} from './npcSocial';
import {sustenanceYear} from './sustenance';
import {politicsYear} from './politics';
import {migrateNpcs} from './npcMigration';
import type {ActionId, Character, Game, Stats} from './types';
import {initialFamily, personAge, familyYear} from './family';
import {initialEconomy, economyYear, work, ancientEconomy} from './economy';
import {initialWorld, worldYear, journeyQuote, cities, cityForOrigin, supportedWorld} from './world';
import type {CityId} from './types';
import {initialEvents,rollLifeEvent,supportedLifeEvents} from './lifeEvents';
import {initialAchievements,reconcileAchievements,withAchievements} from './achievements';
import {initialSocial,socialYear} from './social';
export const locations = ['Нехен, Древний Египет','Мемфис, Древний Египет','Урук, Шумер'];
export function date(year:number, day=1) { return `${day}-й день · ${year < 0 ? `${Math.abs(year)} г. до н. э.` : `${year} г. н. э.`}`; }
export function age(g:Game) { return personAge(g.character,g.year,g.day); }
export function createGame(input:Partial<Character> = {}):Game {
 const character:Character = {firstName:'Амен',lastName:'Хетеп',gender:'Мужской',origin:locations[0],social:'Семья земледельцев',trait:'Любознательный',skin:'Тёплый',hair:'Тёмные',eyes:'Карие',bornYear:-3000,bornDay:1,stats:{health:85,happiness:78,intelligence:64,strength:55,energy:80},wealth:12,education:0,...input};
 const family=initialFamily(character,cityForOrigin(character.origin));
 return {version:1,year:-3000,day:1,character,family,social:initialSocial(family),economy:initialEconomy(),world:initialWorld(-3000,character.origin),events:initialEvents(),achievements:initialAchievements(-3000,initialWorld(-3000,character.origin).currentCity,'p1'),actionsToday:0,seed:1234567,entries:[{date:date(-3000),category:'НАЧАЛО ИСТОРИИ',personIds:['p1'],text:`В поселении ${character.origin.split(',')[0]} рождается ${character.firstName} — первый персонаж новой истории рода ${character.lastName}.`}]};
}
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const actions:Record<ActionId,{text:string; changes:Partial<Stats>; money?:number; education?:number; minAge?:number}>={
 eat_grain:{text:'Вы приготовили трапезу из зерна обоза, израсходовав одну единицу.',changes:{health:2,happiness:2,energy:5}},
 eat:{text:'Вы разделили скромную трапезу с семьёй.',changes:{health:2,happiness:2,energy:5},money:-1},
 sleep:{text:'Вы отдохнули и набрались сил.',changes:{health:1,energy:18}},
 study:{text:'Вы узнаёте больше о мире от старших.',changes:{intelligence:3,energy:-8},education:1},
 walk:{text:'Прогулка вдоль реки подняла вам настроение.',changes:{happiness:5,energy:-5}},
 help:{text:'Вы помогли семье с повседневными делами.',changes:{happiness:2,strength:2,energy:-10}},
 work:{text:'Вы трудились и получили плату за работу.',changes:{strength:1,energy:-15},money:4,minAge:12}
};
function performRaw(g:Game,id:ActionId):{game:Game; error?:string} {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!Object.hasOwn(actions,id))return {game:g,error:'Неизвестное действие.'};
 if(id==='work')return work(g);
 if(id==='eat_grain'&&!ancientEconomy(g.year))return {game:g,error:'Использование товаров этой эпохи ещё не реализовано.'};
 if(id==='eat_grain'&&g.economy.cargo.grain<1)return {game:g,error:'В обозе нет зерна.'};
 const a=actions[id]; if(a.minAge && age(g)<a.minAge) return {game:g,error:`Работа доступна с ${a.minAge} лет.`};
 if(a.money && g.character.wealth+a.money<0)return {game:g,error:'Недостаточно запасов для трапезы.'};
 if((a.changes.energy||0)<0 && g.character.stats.energy<Math.abs(a.changes.energy||0))return {game:g,error:'Недостаточно сил. Сначала отдохните.'};
 const stats={...g.character.stats}; for(const [k,v] of Object.entries(a.changes)) stats[k as keyof Stats]=clamp(stats[k as keyof Stats]+v);
 const character={...g.character,stats,wealth:g.character.wealth+(a.money||0),education:g.character.education+(a.education||0)};
 return {game:{...g,character,economy:id==='eat_grain'?{...g.economy,cargo:{...g.economy.cargo,grain:g.economy.cargo.grain-1}}:g.economy,actionsToday:g.actionsToday+1,entries:[{date:date(g.year,g.day),category:'ВАША ЖИЗНЬ',personIds:[g.family.playerId],text:a.text},...g.entries]}};
}
export function advance(g:Game,days:number,options:{events?:boolean;excludedMigrationIds?:ReadonlySet<string>;travelling?:boolean}={}):Game {
 if(g.events.pending || g.family.playerDeathYear!==null || !Number.isInteger(days) || days<1)return g;
 let state=g;
 for(let i=0;i<days;i++) {
  let day=state.day+1, year=state.year;
  if(day>360){
   day=1; year++; if(year===0)year=1;
   const seed=(state.seed*16807)%2147483647;
   const events=cities[state.world.currentCity].region==='Долина Инда'?['В поселении обсуждают местный урожай.','На рынке появились товары из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','Ремесленники делятся новостями.']:cities[state.world.currentCity].region==='Левант'?['На побережье обсуждают местный урожай.','На рынке появились товары из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','Ремесленники делятся новостями.'] : cities[state.world.currentCity].region==='Элам'?['В Сузах обсуждают местный урожай.','На рынке появились ткани из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','Ремесленники делятся новостями.'] : cities[state.world.currentCity].region==='Египет'?['Разлив Нила обещает плодородный год.','На рынке появились ткани из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','В поселении обсуждают будущий урожай.','Ремесленники делятся новостями с берегов реки.']:['Разливы рек помогают орошать поля Шумера.','На рынке появились ткани из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','В поселении обсуждают будущий урожай.','Ремесленники делятся новостями из соседних городов.'];
   const before=state;
   state={...state,year,day,seed,character:{...state.character,stats:{...state.character.stats,energy:clamp(state.character.stats.energy+10),happiness:clamp(state.character.stats.happiness-1)}},entries:[{date:date(year,day),category:'НОВЫЙ ГОД',text:ancientEconomy(year)?events[seed%events.length]:supportedLifeEvents(year)?'Наступил новый год. Для этого периода доступны отдельные жизненные ситуации и исторические вехи; экономика и симуляция городов ещё не реализованы.':'Наступил новый год. Историческая симуляция этой эпохи ещё не реализована.'},...state.entries]};
   state=reconcileAchievements(sustenanceYear(economyYear(state),options.travelling));
   state=npcSocialYear(socialYear(migrateNpcs(npcSustenanceYear(npcFamilyYear(familyYear(state,options.excludedMigrationIds),options.excludedMigrationIds)),options.excludedMigrationIds)),options.excludedMigrationIds);
   state=reconcileAchievements(caravanDay(npcMarketYear(epidemicsYear(politicsYear(worldYear(before,state)),{travelling:options.travelling,travellers:options.excludedMigrationIds}),options.excludedMigrationIds)));
   state=historicalOfficeYear(historicalNpcContributionsYear(historicalAdministrationYear(state,options.travelling),options.excludedMigrationIds),options.travelling);
   if(state.family.playerDeathYear!==null)break;
   if(options.events!==false)state=rollLifeEvent(state);
   if(state.events.pending)break;
  } else state=caravanDay({...state,day});
 }
 if(days===1 && state.family.playerDeathYear===null) state={...state,character:{...state.character,stats:{...state.character.stats,energy:clamp(state.character.stats.energy+8)}},entries:[{date:date(state.year,state.day),category:'НОВЫЙ ДЕНЬ',text:'Начинается новый день вашей истории.'},...state.entries]};
 return reconcileAchievements({...state,actionsToday:0});
}

/** Travel is resolved on the shared calendar; the journey may end in death before arrival. */
export function journeyError(g:Game,destination:CityId):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Путешествия этой эпохи ещё не реализованы.';
 if(!Object.hasOwn(cities,destination))return 'Неизвестное поселение.';
 if(g.world.currentCity===destination)return 'Вы уже находитесь в этом поселении.';
 if(age(g)<12)return 'Путешествия доступны с 12 лет.';
 const trip=journeyQuote(g,destination);
 if(g.character.wealth<trip.cost)return `Для пути нужно ${trip.cost} припасов.`;
 if(g.character.stats.energy<trip.energy)return `Для пути нужно ${trip.energy} сил.`;
 return undefined;
}
function journeyRaw(g:Game,destination:CityId,companions:ReadonlySet<string>=new Set()):{game:Game;error?:string} {
 const error=journeyError(g,destination);if(error)return {game:g,error};
 const from=g.world.currentCity,trip=journeyQuote(g,destination);
 const departed:Game={...g,character:{...g.character,wealth:g.character.wealth-trip.cost,stats:{...g.character.stats,energy:g.character.stats.energy-trip.energy}},entries:[{date:date(g.year,g.day),category:'ПУТЕШЕСТВИЕ',personIds:[g.family.playerId],text:`Вы отправились из ${cities[from].name} в ${cities[destination].name}. Расходы: ${trip.cost} припасов и ${trip.energy} сил; путь рассчитан на ${trip.days} дней, груз: ${trip.cargo} ед.`},...g.entries]};
 const travelled=advance(departed,trip.days,{events:false,excludedMigrationIds:companions,travelling:true});
 if(travelled.family.playerDeathYear!==null)return {game:travelled};
 return {game:{...travelled,world:{...travelled.world,currentCity:destination},entries:[{date:date(travelled.year,travelled.day),category:'ПУТЕШЕСТВИЕ',personIds:[travelled.family.playerId],text:`Вы прибыли в ${cities[destination].name}.`},...travelled.entries]}};
}

export function perform(g:Game,id:ActionId){return withAchievements(performRaw(g,id));}
export function journey(g:Game,destination:CityId,companions:ReadonlySet<string>=new Set()){return withAchievements(journeyRaw(g,destination,companions));}
