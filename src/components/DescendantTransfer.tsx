import {useState} from 'react';
import type {Game} from '../game/types';
import {descendantTransferError,transferToDescendant} from '../game/familyTransfers';

export function DescendantTransfer({game,id,onAction}:{game:Game;id:string;onAction:(r:{game:Game;error?:string})=>void}) {
 const [value,setValue]=useState('3');
 const amount=/^[1-9]\d*$/.test(value)?Number(value):NaN;
 const error=descendantTransferError(game,id,amount);
 return <div className="descendant-transfer"><label>Подарок потомку: <input type="number" min="1" max="100" step="1" value={value} onChange={e=>setValue(e.target.value)}/> припасов</label><button className="relative-button" disabled={!!error} onClick={()=>{if(confirm(`Передать ${amount} припасов этому потомку? Это подарок, а не раздел наследства.`))onAction(transferToDescendant(game,id,amount))}}>Передать · −2 силы · отношения +5</button>{error&&<p>{error}</p>}<small>Раз в день на человека; нужно находиться в одном поселении, если место потомка известно. Невыбранный наследник сохранит свой подарок.</small></div>;
}
