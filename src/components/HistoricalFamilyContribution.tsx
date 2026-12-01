import {useState} from 'react';
import type {Game} from '../game/types';
import {askFamilyContribution,familyContributionError} from '../game/historicalFamilyContribution';
export function HistoricalFamilyContribution({game,onAction}:{game:Game;onAction:(r:{game:Game;error?:string})=>void}){
 const [selected,setSelected]=useState('');
 const people=game.family.members.filter(p=>p.deathYear===undefined&&p.character.stats.health>0&&p.currentCity===game.world.currentCity);
 const id=people.some(p=>p.id===selected)?selected:people[0]?.id??'',error=id?familyContributionError(game,id):'В этом поселении нет живых родственников с известным местом.';
 return <div className="city-project"><p>Можно попросить местного совершеннолетнего родственника перечислить 3 его припаса в казну. При отношениях от 60 он соглашается по игровому правилу: ваши силы −3, отношения −5. Это не симуляция самостоятельного решения NPC; общение расходует обычный дневной лимит на этого человека.</p><label>Родственник <select aria-label="Родственник" value={id} onChange={e=>setSelected(e.target.value)} disabled={!people.length}>{people.length?people.map(p=><option key={p.id} value={p.id}>{p.character.firstName} {p.character.lastName} · {p.id}</option>):<option value="">Нет местных родственников</option>}</select></label><button disabled={!!error} onClick={()=>{if(confirm('Попросить родственника передать 3 его припаса в казну? Отношения снизятся на 5.'))onAction(askFamilyContribution(game,id));}}>Попросить взнос родственника</button>{error&&<small>{error}</small>}</div>;
}
