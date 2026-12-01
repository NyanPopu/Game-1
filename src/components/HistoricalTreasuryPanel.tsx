import {useState} from 'react';
import type {Game,HistoricalStateId} from '../game/types';
import {administrationNames,historicalStateAt} from '../game/historicalAdministration';
import {donateHistoricalTreasury,historicalDonationError,maxHistoricalDonation} from '../game/historicalTreasury';
import {HistoricalTreasuryHistory} from './HistoricalTreasuryHistory';
export function HistoricalTreasuryPanel({game,onAction}:{game:Game;onAction:(r:{game:Game;error?:string})=>void}){
 const [amount,setAmount]=useState('1'),admin=game.world.historicalAdministration!;
 const state=historicalStateAt(game.year,game.world.currentCity),value=/^[1-9]\d*$/.test(amount)?Number(amount):NaN;
 const error=historicalDonationError(game,value),max=maxHistoricalDonation(game);
 return <div className="city-project"><details><summary>Все исторические казны</summary><p>Это отдельные игровые счета. Доступна для расходов только казна текущего сценария; средства между периодами не переводятся и в промежутках сохраняются без расходов.</p><ul>{(Object.keys(administrationNames) as HistoricalStateId[]).map(id=><li key={id}>{administrationNames[id]}: {admin.treasury[id]} припасов{id===state?' · действует здесь сейчас':''}</li>)}</ul></details><HistoricalTreasuryHistory game={game}/><p>С 12 лет можно добровольно передать личные припасы в действующую казну. Перевод односторонний: забрать пожертвование обратно нельзя, а счёт не является семейным запасом. Годовой взнос и лимит помощи это не заменяет.</p><label>Добровольный взнос в казну <input type="number" min="1" max="10000" step="1" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button disabled={max<1} onClick={()=>setAmount(String(max))}>Максимум взноса</button><button disabled={!!error} onClick={()=>{if(confirm(`Передать ${value} личных припасов в казну? Вернуть их напрямую нельзя.`))onAction(donateHistoricalTreasury(game,value));}}>Передать в казну</button>{error&&<small>{error}</small>}</div>;
}
