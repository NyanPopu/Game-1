import type {CityId,Game,PolityId} from './types';
/** Default blocs are fictional gameplay associations, not historical borders. */
export const nativePolity=(city:CityId):PolityId=>city==='uruk'?'mesopotamia':'nile';
export const cityController=(g:Game,city:CityId):PolityId=>g.world.cities.find(c=>c.id===city)?.controller??nativePolity(city);
