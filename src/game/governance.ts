import type {CityId,CityPolicy,Game} from './types';
import {personAge} from './family';
import {cities,supportedWorld} from './world';

/** Game abstraction of influence on local priorities, not a simulation of government or rulers. */
export const cityPolicies:Record<CityPolicy,{name:string;description:string}>={
 balanced:{name:'Без приоритета',description:'Без изменения цен и прироста населения.'},
 harvest:{name:'Поддержать зерно',description:'Покупка зерна −1 припас, других товаров +1; прирост населения +0,02 процентного пункта в год.'},
 commerce:{name:'Поддержать обмен',description:'Покупка зерна +1 припас, других товаров −1; прирост населения +0,02 процентного пункта в год.'}
};
export function policyError(g:Game,cityId:CityId,policy:CityPolicy):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(!supportedWorld(g.year))return 'Местное управление этой эпохи ещё не реализовано.';
 if(!Object.hasOwn(cities,cityId)||!Object.hasOwn(cityPolicies,policy))return 'Неизвестный город или приоритет.';
 if(g.world.currentCity!==cityId)return 'Для участия посетите поселение.';
 if(personAge(g.character,g.year,g.day)<18)return 'Участвовать можно с 18 лет.';
 const city=g.world.cities.find(c=>c.id===cityId);if(!city)return 'Город не найден.';
 if((city.policy??'balanced')===policy)return 'Этот приоритет уже действует.';
 if(city.lastPolicyYear===g.year)return 'Приоритет поселения уже менялся в этом году.';
 if(g.character.wealth<12)return 'Нужно 12 припасов.';
 if(g.character.stats.energy<8)return 'Нужно 8 сил.';
 return undefined;
}
export function setCityPolicy(g:Game,cityId:CityId,policy:CityPolicy):{game:Game;error?:string} {
 const error=policyError(g,cityId,policy);if(error)return {game:g,error};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-12,stats:{...g.character.stats,energy:g.character.stats.energy-8}},world:{...g.world,cities:g.world.cities.map(c=>c.id===cityId?{...c,policy,lastPolicyYear:g.year}:c)},entries:[{date,category:'ОБЩИНА',personIds:[g.family.playerId],text:`В ${cities[cityId].name} вы поддержали новый приоритет: «${cityPolicies[policy].name}». Потрачено 12 припасов и 8 сил.`,},...g.entries]}};
}
