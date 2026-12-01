import type {Entry,HistoricalStateId} from './types';
import {administrationNames} from './historicalAdministration';
import {chroniclePage} from './chronicle';

export type TreasuryHistoryFilter={personId?:string;category?:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ'|'ОБЩИННАЯ СЛУЖБА';query?:string};
/** Show linked narrative records only; this is not a reconstructed accounting ledger. */
export function historicalTreasuryHistory(entries:readonly Entry[],state:HistoricalStateId,page:number,filter:TreasuryHistoryFilter={}) {
 const marker=`«${administrationNames[state]}»`,query=(filter.query??'').trim().toLocaleLowerCase('ru');
 const linked=entries.filter(e=>(e.category==='ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ'||e.category==='ОБЩИННАЯ СЛУЖБА')&&e.text.includes(marker));
 const matches=linked.filter(e=>(!filter.personId||e.personIds?.includes(filter.personId))&&(!filter.category||e.category===filter.category)&&(!query||`${e.date} ${e.category} ${e.text}`.toLocaleLowerCase('ru').includes(query)));
 // Include IDs from all records for the state, even if the current filter hides them.
 const people=[...new Set(linked.flatMap(e=>e.personIds??[]))];
 return {...chroniclePage(matches,page,25),total:matches.length,people};
}
