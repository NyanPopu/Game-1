import type {CityId} from './types';
import {supportedWorld} from './world';

/** A deterministic gameplay cycle, not reconstructed historical floods or a weather forecast. */
export function harvestConditions(year:number,city:CityId):{name:string;yieldShift:number;grainPriceShift:number} {
 if(!supportedWorld(year))return {name:'Не моделируется',yieldShift:0,grainPriceShift:0};
 const offset:Record<CityId,number>={nekhen:0,memphis:2,uruk:4,ur:6,lagash:8,susa:10,byblos:3,thebes:5,mohenjo:7};
 const phase=((year+2982+offset[city])%11+11)%11;
 if(phase===1||phase===2)return {name:'Неблагоприятные условия',yieldShift:-1,grainPriceShift:1};
 if(phase===6||phase===7)return {name:'Благоприятные условия',yieldShift:1,grainPriceShift:-1};
 return {name:'Обычные условия',yieldShift:0,grainPriceShift:0};
}
