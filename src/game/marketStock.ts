import type {CityId,CityState,Game,TradeGood} from './types';

export const stockCapacity=100;
export const initialStock=():Record<TradeGood,number>=>({grain:40,linen:40,pottery:40,clay:40,cotton:40,cottonCloth:40,linenCloth:40});
/** Stock is an abstract local availability indicator, not a real merchant's inventory. */
export const stockAt=(g:Game,city:CityId,good:TradeGood)=>g.world.cities.find(c=>c.id===city)?.marketStock?.[good]??40;
export const stockPriceShift=(stock:number)=>stock<=10?2:stock<=20?1:stock>=70?-1:0;
/** Each recorded stock moves toward 40 once per supported year; unknown past is never reconstructed. */
export function replenishStock(city:CityState):CityState {
 if(!city.marketStock)return city;
 const next={...city.marketStock};
 for(const id of Object.keys(next) as TradeGood[]){const delta=40-next[id];next[id]+=Math.sign(delta)*Math.min(3,Math.abs(delta));}
 return {...city,marketStock:next};
}
