import type {AchievementId, Achievements, CityId, Game} from './types';

type Definition={id:AchievementId;title:string;description:string;achieved:(g:Game)=>boolean;progress?:(g:Game)=>string};
export function dynastyYears(g:Game){const start=g.achievements.foundedYear;return Math.max(0,g.year-start-(start<0&&g.year>0?1:0));}
export const achievementDefinitions:Definition[]=[
 {id:'founder',title:'Начало рода',description:'Основать династию.',achieved:()=>true},
 {id:'career',title:'Своё дело',description:'Выбрать профессию.',achieved:g=>g.economy.career!==null},
 {id:'marriage',title:'Семейный союз',description:'Заключить брак после начала истории.',achieved:g=>g.family.marriages.some(m=>!m.spouseIds.includes('p2')||!m.spouseIds.includes('p3'))},
 {id:'child',title:'Следующее поколение',description:'Принять ребёнка в род: по рождению или усыновлению.',achieved:g=>g.family.generation>=2||g.family.members.some(p=>p.generation>=2&&p.parentIds.length>0)},
 {id:'property',title:'Первое достояние',description:'Приобрести имущество.',achieved:g=>g.economy.assets.length>0},
 {id:'city_project',title:'На благо города',description:'Вложиться в общественный проект.',achieved:g=>g.world.cities.some(c=>Object.values(c.infrastructure).some(level=>level>0))},
 {id:'wealth',title:'Запасливый род',description:'Накопить 200 припасов у действующего персонажа.',achieved:g=>g.character.wealth>=200,progress:g=>`${Math.min(g.character.wealth,200)} / 200 припасов`},
 {id:'explorer',title:'Три поселения',description:'Посетить Нехен, Мемфис и Урук.',achieved:g=>['nekhen','memphis','uruk'].every(id=>g.achievements.visited.includes(id as CityId)),progress:g=>`${['nekhen','memphis','uruk'].filter(id=>g.achievements.visited.includes(id as CityId)).length} / 3 поселений`},
 {id:'millennium',title:'Тысяча лет',description:'Сохранить род на протяжении 1000 лет.',achieved:g=>dynastyYears(g)>=1000,progress:g=>`${Math.min(dynastyYears(g),1000)} / 1000 лет`},
 {id:'generations',title:'Пятьдесят поколений',description:'Продолжить игру за персонажа 50-го поколения.',achieved:g=>g.family.generation>=50,progress:g=>`${Math.min(g.family.generation,50)} / 50 поколений`}
];
export function initialAchievements(foundedYear:number,city:CityId,founderId:string):Achievements {
 return {foundedYear,visited:[city],unlocked:[{id:'founder',year:foundedYear,personId:founderId}]};
}
/** Immutable, idempotent evaluation. Migration records only what can be inferred, without inventing dates. */
export function reconcileAchievements(g:Game,migration=false):Game {
 const visited=g.achievements.visited.includes(g.world.currentCity)?g.achievements.visited:[...g.achievements.visited,g.world.currentCity];
 let state:Game=visited===g.achievements.visited?g:{...g,achievements:{...g.achievements,visited}};
 const have=new Set(state.achievements.unlocked.map(a=>a.id));
 const unlocked=achievementDefinitions.filter(def=>!have.has(def.id)&&def.achieved(state));
 if(!unlocked.length)return state;
 const records=unlocked.map(def=>({id:def.id,year:migration?null:state.year,personId:migration?null:state.family.playerId}));
 const entries=migration?state.entries:[...unlocked.map(def=>({date:`${state.day}-й день · ${state.year<0?`${Math.abs(state.year)} г. до н. э.`:`${state.year} г. н. э.`}`,category:'ДОСТИЖЕНИЕ',text:`Достижение рода: «${def.title}».`,personIds:[state.family.playerId]})),...state.entries];
 return {...state,achievements:{...state.achievements,unlocked:[...state.achievements.unlocked,...records]},entries};
}
export function withAchievements(result:{game:Game;error?:string}):{game:Game;error?:string} {
 return result.error?result:{...result,game:reconcileAchievements(result.game)};
}
