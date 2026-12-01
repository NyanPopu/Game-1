import type {CityId} from './types';
import {cities,supportedWorld} from './world';

/** A partial reference, not a claim about control of a selected city. Years are approximate. */
export type HistoricalRuler={id:string;name:string;from:number;to:number;region:'Египет'|'Месопотамия'|'Элам';description:string;source:string};
export const historicalRulers:readonly HistoricalRuler[]=[
 {id:'sargon',name:'Саргон Аккадский',from:-2334,to:-2279,region:'Месопотамия',description:'Основатель аккадской династии. Расширение его власти происходило постепенно; даты и территория приблизительны.',source:'https://www.britannica.com/biography/Sargon'},
 {id:'ur-nammu',name:'Ур-Намму',from:-2112,to:-2095,region:'Месопотамия',description:'Основатель III династии Ура.',source:'https://www.britannica.com/place/Nippur'},
 {id:'shulgi',name:'Шульги',from:-2094,to:-2047,region:'Месопотамия',description:'Царь III династии Ура; датировка приблизительна.',source:'https://www.britannica.com/biography/Shulgi'},
 {id:'thutmose3',name:'Тутмос III',from:-1479,to:-1425,region:'Египет',description:'Египетский правитель; в начале его царствования Хатшепсут была регентом и затем соправителем.',source:'https://kids.britannica.com/scholars/article/ancient-Egypt/390192'},
 {id:'hatshepsut',name:'Хатшепсут',from:-1479,to:-1458,region:'Египет',description:'Указан приблизительный интервал регентства и совместного правления с Тутмосом III; это не дата её коронации.',source:'https://kids.britannica.com/scholars/article/ancient-Egypt/390192'},
 {id:'ramesses2',name:'Рамсес II',from:-1279,to:-1213,region:'Египет',description:'Египетский правитель эпохи Нового царства.',source:'https://kids.britannica.com/scholars/article/ancient-Egypt/390192'},
 {id:'untash',name:'Унташ-Галь',from:-1265,to:-1245,region:'Элам',description:'Эламский правитель среднеэламского периода; его датировка приблизительна.',source:'https://www.britannica.com/biography/Untash-Gal'}
];
/** Multiple concurrent rulers are possible; an empty result means not researched, not anarchy. */
export function rulersAt(year:number,city:CityId):readonly HistoricalRuler[] {
 if(!Number.isInteger(year)||!supportedWorld(year)||!Object.hasOwn(cities,city))return [];
 return historicalRulers.filter(r=>r.region===cities[city].region&&r.from<=year&&year<=r.to);
}
