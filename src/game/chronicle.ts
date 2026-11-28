import type {Entry} from './types';

export type ChronicleFilter={query:string;category:string;personId:string;includeDaily:boolean};
export type ChronicleMatch={entry:Entry;archiveId:number};
/** Entries are append-only at the front; archive IDs count backwards and stay stable. */
export function filterChronicle(entries:Entry[],filter:ChronicleFilter):ChronicleMatch[] {
 const query=filter.query.trim().toLocaleLowerCase('ru');
 const results:ChronicleMatch[]=[];
 for(let i=0;i<entries.length;i++){
  const entry=entries[i];
  if(!filter.includeDaily&&entry.category==='НОВЫЙ ДЕНЬ')continue;
  if(filter.category&&entry.category!==filter.category)continue;
  if(filter.personId&&!entry.personIds?.includes(filter.personId))continue;
  if(query&&!`${entry.date} ${entry.category} ${entry.text}`.toLocaleLowerCase('ru').includes(query))continue;
  results.push({entry,archiveId:entries.length-1-i});
 }
 return results;
}
export function chroniclePage<T>(matches:T[],page:number,pageSize=50) {
 const size=Number.isSafeInteger(pageSize)&&pageSize>0?pageSize:50;
 const pages=Math.max(1,Math.ceil(matches.length/size));
 const current=Math.max(0,Math.min(Number.isFinite(page)?Math.floor(page):0,pages-1));
 return {items:matches.slice(current*size,(current+1)*size),current,pages};
}

/** Resolve only explicit links: older entries may have none, and unknown IDs stay visible. */
export function chroniclePeople(entry:Entry, names:ReadonlyMap<string,string>):{id:string;name:string}[] {
 return [...new Set(entry.personIds??[])].map(id=>({id,name:names.get(id)??`Неизвестный человек (${id})`}));
}

/** User-facing pages are one-based, and invalid input never changes the current page. */
export function parseChroniclePage(value:string,pages:number):number|null {
 if(!/^[1-9]\d*$/.test(value.trim()))return null;
 const n=Number(value.trim());
 return Number.isSafeInteger(n)&&Number.isSafeInteger(pages)&&n<=pages?n-1:null;
}

/** Export is plain text, not a loadable save; it preserves filter order and all matches. */
export function chronicleText(matches:ChronicleMatch[]):string {
 return ['DYNASTY — ЛЕТОПИСЬ',`Записей: ${matches.length}`,'',...matches.map(({entry})=>`${entry.date} · ${entry.category}\n${entry.text}`)].join('\n\n')+'\n';
}
