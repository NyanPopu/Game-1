import {withAchievements} from './achievements';
import type {CityId, Game, ImprovementId} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';

export const improvements:Record<ImprovementId,{name:string;cost:number;description:string}>={
 irrigation:{name:'Орошение',cost:24,description:'Каждый уровень увеличивает годовой прирост населения на 0,05 процентного пункта и снижает цену покупки зерна на 1 припас (минимум 2).'},
 market:{name:'Рынок',cost:36,description:'Каждый уровень снижает цены имущества на 2% от базовой цены, цены покупки товаров на 1 припас (минимум 2) и добавляет 1 припас годового дохода каждому объекту имущества в городе.'},
 shrine:{name:'Святилище',cost:30,description:'Каждый уровень повышает счастье находящегося здесь персонажа на 1 в начале года.'},
 healing:{name:'Помощь лекарей',cost:32,description:'Общинная поддержка лекарей: каждый уровень восстанавливает 2 здоровья находящемуся здесь живому персонажу после годового старения. Не предотвращает смерть и не действует за пределами поселения.'}
};
export const improvementIds:ImprovementId[]=['irrigation','market','shrine','healing'];
export function improvementCost(g:Game,cityId:CityId,id:ImprovementId):number {
 const city=g.world.cities.find(c=>c.id===cityId);
 if(!city||!Object.hasOwn(improvements,id))return 0;
 return improvements[id].cost*(city.infrastructure[id]+1);
}
/** Donations fund public infrastructure and do not grant ownership of the city. */
function improveCityRaw(g:Game,cityId:CityId,id:ImprovementId):{game:Game;error?:string} {
 if(g.family.playerDeathYear!==null)return {game:g,error:'Сначала выберите наследника.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Развитие городов этой эпохи ещё не реализовано.'};
 if(!Object.hasOwn(cities,cityId)||!Object.hasOwn(improvements,id))return {game:g,error:'Неизвестный проект.'};
 if(g.world.currentCity!==cityId)return {game:g,error:'Чтобы вложиться в город, сначала прибудьте туда.'};
 if(personAge(g.character,g.year,g.day)<16)return {game:g,error:'Городские проекты доступны с 16 лет.'};
 const city=g.world.cities.find(c=>c.id===cityId); if(!city)return {game:g,error:'Город не найден.'};
 const oldLevel=city.infrastructure[id]; if(oldLevel>=3)return {game:g,error:'Достигнут максимальный уровень проекта.'};
 const cost=improvementCost(g,cityId,id);
 if(g.character.wealth<cost)return {game:g,error:`Для проекта нужно ${cost} припасов.`};
 if(g.character.stats.energy<10)return {game:g,error:'Для проекта нужно 10 сил.'};
 const nextLevel=oldLevel+1;
 const nextCity={...city,infrastructure:{...city.infrastructure,[id]:nextLevel}};
 const text=`В ${cities[cityId].name} завершён проект «${improvements[id].name}», уровень ${nextLevel}. Вложено ${cost} припасов.`;
 const entry={date:`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`,category:'ГОРОДСКОЙ ПРОЕКТ',text,personIds:[g.family.playerId]};
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-cost,stats:{...g.character.stats,energy:g.character.stats.energy-10}},world:{...g.world,cities:g.world.cities.map(c=>c.id===cityId?nextCity:c)},entries:[entry,...g.entries]}};
}

export function improveCity(g:Game,cityId:CityId,id:ImprovementId){return withAchievements(improveCityRaw(g,cityId,id));}
