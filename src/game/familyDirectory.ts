import type {Person} from './types';
export type FamilyStatus='all'|'living'|'deceased'|'descendants';
/** Filter a view only; order, history and family graph remain unchanged. */
export function filterFamily(members:Person[],query:string,status:FamilyStatus,descendantIds:ReadonlySet<string>):Person[] {
 const text=query.trim().toLocaleLowerCase('ru');
 return members.filter(p=>{
  if(status==='living'&&p.deathYear!==undefined)return false;
  if(status==='deceased'&&p.deathYear===undefined)return false;
  if(status==='descendants'&&!descendantIds.has(p.id))return false;
  return !text||`${p.character.firstName} ${p.character.lastName} ${p.id}`.toLocaleLowerCase('ru').includes(text);
 });
}

export function familyDirectoryPage(members:Person[],page:number,pageSize=18) {
 const size=Number.isSafeInteger(pageSize)&&pageSize>0?pageSize:18;
 const pages=Math.max(1,Math.ceil(members.length/size));
 const current=Math.max(0,Math.min(Number.isFinite(page)?Math.floor(page):0,pages-1));
 return {items:members.slice(current*size,(current+1)*size),current,pages};
}
