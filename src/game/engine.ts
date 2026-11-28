import type {ActionId, Character, Game, Stats} from './types';
import {initialFamily, personAge, familyYear} from './family';
import {initialEconomy, economyYear, work, ancientEconomy} from './economy';
export const locations = ['Нехен, Древний Египет','Мемфис, Древний Египет','Урук, Шумер'];
export function date(year:number, day=1) { return `${day}-й день · ${year < 0 ? `${Math.abs(year)} г. до н. э.` : `${year} г. н. э.`}`; }
export function age(g:Game) { return personAge(g.character,g.year,g.day); }
export function createGame(input:Partial<Character> = {}):Game {
 const character:Character = {firstName:'Амен',lastName:'Хетеп',gender:'Мужской',origin:locations[0],social:'Семья земледельцев',trait:'Любознательный',skin:'Тёплый',hair:'Тёмные',eyes:'Карие',bornYear:-3000,bornDay:1,stats:{health:85,happiness:78,intelligence:64,strength:55,energy:80},wealth:12,education:0,...input};
 return {version:1,year:-3000,day:1,character,family:initialFamily(character),economy:initialEconomy(),actionsToday:0,seed:1234567,entries:[{date:date(-3000),category:'НАЧАЛО ИСТОРИИ',personIds:['p1'],text:`В поселении ${character.origin.split(',')[0]} рождается ${character.firstName} — первый персонаж новой истории рода ${character.lastName}.`}]};
}
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const actions:Record<ActionId,{text:string; changes:Partial<Stats>; money?:number; education?:number; minAge?:number}>={
 eat:{text:'Вы разделили скромную трапезу с семьёй.',changes:{health:2,happiness:2,energy:5},money:-1},
 sleep:{text:'Вы отдохнули и набрались сил.',changes:{health:1,energy:18}},
 study:{text:'Вы узнаёте больше о мире от старших.',changes:{intelligence:3,energy:-8},education:1},
 walk:{text:'Прогулка вдоль реки подняла вам настроение.',changes:{happiness:5,energy:-5}},
 help:{text:'Вы помогли семье с повседневными делами.',changes:{happiness:2,strength:2,energy:-10}},
 work:{text:'Вы трудились и получили плату за работу.',changes:{strength:1,energy:-15},money:4,minAge:12}
};
export function perform(g:Game,id:ActionId):{game:Game; error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(id==='work')return work(g);
 const a=actions[id]; if(a.minAge && age(g)<a.minAge) return {game:g,error:`Работа доступна с ${a.minAge} лет.`};
 if(a.money && g.character.wealth+a.money<0)return {game:g,error:'Недостаточно запасов для трапезы.'};
 if((a.changes.energy||0)<0 && g.character.stats.energy<Math.abs(a.changes.energy||0))return {game:g,error:'Недостаточно сил. Сначала отдохните.'};
 const stats={...g.character.stats}; for(const [k,v] of Object.entries(a.changes)) stats[k as keyof Stats]=clamp(stats[k as keyof Stats]+v);
 const character={...g.character,stats,wealth:g.character.wealth+(a.money||0),education:g.character.education+(a.education||0)};
 return {game:{...g,character,actionsToday:g.actionsToday+1,entries:[{date:date(g.year,g.day),category:'ВАША ЖИЗНЬ',personIds:[g.family.playerId],text:a.text},...g.entries]}};
}
export function advance(g:Game,days:number):Game {
 if(g.family.playerDeathYear!==null || !Number.isInteger(days) || days<1)return g;
 let state=g;
 for(let i=0;i<days;i++) {
  let day=state.day+1, year=state.year;
  if(day>360){
   day=1; year++; if(year===0)year=1;
   const seed=(state.seed*16807)%2147483647;
   const events=state.character.origin.includes('Египет')?['Разлив Нила обещает плодородный год.','На рынке появились ткани из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','В поселении обсуждают будущий урожай.','Ремесленники делятся новостями с берегов реки.']:['Разливы рек помогают орошать поля Шумера.','На рынке появились ткани из дальних земель.','Семья собралась вместе, чтобы встретить новый год.','В поселении обсуждают будущий урожай.','Ремесленники делятся новостями из соседних городов.'];
   state={...state,year,day,seed,character:{...state.character,stats:{...state.character.stats,energy:clamp(state.character.stats.energy+10),happiness:clamp(state.character.stats.happiness-1)}},entries:[{date:date(year,day),category:'НОВЫЙ ГОД',text:ancientEconomy(year)?events[seed%events.length]:'Наступил новый год. Историческая симуляция этой эпохи ещё не реализована.'},...state.entries]};
   state=economyYear(state);
   state=familyYear(state);
   if(state.family.playerDeathYear!==null)break;
  } else state={...state,day};
 }
 if(days===1 && state.family.playerDeathYear===null) state={...state,character:{...state.character,stats:{...state.character.stats,energy:clamp(state.character.stats.energy+8)}},entries:[{date:date(state.year,state.day),category:'НОВЫЙ ДЕНЬ',text:'Начинается новый день вашей истории.'},...state.entries]};
 return {...state,actionsToday:0};
}
