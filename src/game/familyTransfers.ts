import {proximityError} from './proximity';
import type {Game} from './types';
import {descendantHeirs,personAge} from './family';
import {recordSocialInteraction,relationship} from './social';

/** Voluntary gift to a descendant, not a will or a division of the estate. */
export function descendantTransferError(g:Game,id:string,amount:number):string|undefined {
 if(g.family.playerDeathYear!==null||g.character.stats.health<=0)return 'Сначала выберите живого персонажа.';
 if(g.events.pending)return 'Сначала примите решение по событию.';
 if(personAge(g.character,g.year,g.day)<18)return 'Передача доступна с 18 лет.';
 const person=descendantHeirs(g).find(x=>x.person.id===id)?.person;
 if(!person||person.character.stats.health<=0)return 'Передать припасы можно только живому прямому потомку.';
 const locationError=proximityError(g,person);if(locationError)return locationError;
 if(!Number.isSafeInteger(amount)||amount<1||amount>100)return 'Укажите целое количество от 1 до 100.';
 if(g.character.wealth<amount)return 'Недостаточно припасов.';
 if(g.character.stats.energy<2)return 'Нужно 2 силы.';
 const tie=relationship(g,id);
 if(tie.lastInteraction?.year===g.year&&tie.lastInteraction.day===g.day)return 'Сегодня вы уже общались с этим человеком.';
 if(tie.score<20)return 'Отношения слишком плохие: сначала попробуйте помириться.';
 return undefined;
}
export function transferToDescendant(g:Game,id:string,amount:number):{game:Game;error?:string} {
 const error=descendantTransferError(g,id,amount);if(error)return {game:g,error};
 const p=g.family.members.find(p=>p.id===id)!;
 const text=`Вы передали ${amount} припасов потомку ${p.character.firstName} ${p.character.lastName}. Это подарок, не раздел наследства.`;
 const date=`${g.day}-й день · ${g.year<0?`${Math.abs(g.year)} г. до н. э.`:`${g.year} г. н. э.`}`;
 return {game:{...g,character:{...g.character,wealth:g.character.wealth-amount,stats:{...g.character.stats,energy:g.character.stats.energy-2}},family:{...g.family,members:g.family.members.map(person=>person.id===id?{...person,character:{...person.character,wealth:person.character.wealth+amount}}:person)},social:recordSocialInteraction(g,id,'gift',5,text),entries:[{date,category:'НАСЛЕДИЕ',text,personIds:[g.family.playerId,id]},...g.entries]}};
}
