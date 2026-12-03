import type {CityId,Game,PolityId} from './types';
/** Default blocs are fictional gameplay associations, not historical borders. Susa and Mohenjo-daro use the Mesopotamian bloc as a gameplay approximation. */
export const nativePolity=(city:CityId):PolityId=>(city==='uruk'||city==='ur'||city==='lagash'||city==='susa'||city==='mohenjo')?'mesopotamia':'nile';
export const cityController=(g:Game,city:CityId):PolityId=>g.world.cities.find(c=>c.id===city)?.controller??nativePolity(city);
