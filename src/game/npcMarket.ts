import type {CityId,Game,Person,TradeGood} from './types';
import {personAge} from './family';
import {cities,cityIds,supportedWorld} from './world';
import {initialStock,stockCapacity} from './marketStock';

const wares:Record<string,TradeGood>={'Земледелец':'grain','Ремесленник':'pottery','Торговец':'linen'};
export function toggleNpcMarket(g:Game,enabled:boolean):{game:Game;error?:string} {
 if(typeof enabled!=='boolean')return {game:g,error:'Некорректная настройка рынка NPC.'};
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return {game:g,error:'Сначала выберите живого персонажа.'};
 if(g.events.pending)return {game:g,error:'Сначала примите решение по событию.'};
 if(!supportedWorld(g.year))return {game:g,error:'Рынок NPC этой эпохи ещё не реализован.'};
 if(!!g.economy.npcMarket===enabled)return {game:g,error:'Настройка уже действует.'};
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,economy:{...g.economy,npcMarket:enabled},entries:[{date,category:'ТОРГОВЛЯ',personIds:[g.family.playerId],text:`Годовая торговля NPC ${enabled?'включена':'выключена'}.`},...g.entries]}};
}
/** Aggregate off-screen trading after food, illness, and natural stock adjustment. */
export function npcMarketYear(g:Game,excluded:ReadonlySet<string>=new Set()):Game {
 if(!g.economy.npcMarket||!supportedWorld(g.year))return g;
 const stocks=new Map<CityId,Record<TradeGood,number>>(),actors=new Map<CityId,string[]>();
 const members=g.family.members.map((p:Person)=>{
  const age=personAge(p.character,g.year,g.day),good=Object.hasOwn(wares,p.occupation)?wares[p.occupation]:undefined;
  if(p.deathYear!==undefined||p.character.stats.health<=0||age<12||age>=65||p.currentCity==null||excluded.has(p.id)||!good)return p;
  const city=g.world.cities.find(c=>c.id===p.currentCity)!;const supply=stocks.get(city.id)??{...(city.marketStock??initialStock())};
  if(supply[good]>=stockCapacity)return p;
  supply[good]++;stocks.set(city.id,supply);const ids=actors.get(city.id)??[];ids.push(p.id);actors.set(city.id,ids);
  return {...p,character:{...p.character,wealth:p.character.wealth+1}};
 });
 if(!actors.size)return g;
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 const newEntries=cityIds.filter(id=>actors.has(id)).map(id=>({date,category:'ТОРГОВЛЯ',personIds:actors.get(id)!,text:`Родственники в поселении ${cities[id].name} самостоятельно передали на местный рынок ${actors.get(id)!.length} ед. товаров и получили по одному припасу.`}));
 return {...g,family:{...g.family,members},world:{...g.world,cities:g.world.cities.map(c=>stocks.has(c.id)?{...c,marketStock:stocks.get(c.id)!}:c)},entries:[...newEntries,...g.entries]};
}
