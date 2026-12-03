import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration} from './historicalAdministration';
import {donateHistoricalTreasury} from './historicalTreasury';
import {historicalTreasuryHistory} from './historicalTreasuryHistory';
import {decodeSave,encodeSave} from './storage';

test('history selects only explicit narrative links for the chosen state, with stable page boundaries',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,character:{...g.character,bornYear:-2625,wealth:1000}};g=activateHistoricalAdministration(g).game;for(let i=0;i<28;i++)g=donateHistoricalTreasury(g,1).game;
 const input=JSON.stringify(g.entries),first=historicalTreasuryHistory(g.entries,'egyptOld',0),second=historicalTreasuryHistory(g.entries,'egyptOld',1);assert.equal(JSON.stringify(g.entries),input);assert.equal(first.total,28);assert.equal(first.items.length,25);assert.equal(first.pages,2);assert.equal(second.items.length,3);assert.equal(historicalTreasuryHistory(g.entries,'akkad',0).total,0);assert.equal(historicalTreasuryHistory(g.entries,'egyptOld',999).current,1);g=decodeSave(encodeSave(g))!;assert.equal(historicalTreasuryHistory(g.entries,'egyptOld',1).total,28);
});
test('history includes service salary but ignores unrelated categories and partial name matches',()=>{
 const entries=[{date:'1',category:'ОБЩИННАЯ СЛУЖБА',text:'Выплачено из казны «Аккадское государство».'},{date:'2',category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text:'Взнос в «Аккадское государство».'},{date:'3',category:'ПОЛИТИКА',text:'Модель «Аккадское государство».'},{date:'4',category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text:'Аккадское государство без ссылки.'}];const got=historicalTreasuryHistory(entries,'akkad',0);assert.equal(got.total,2);assert.deepEqual(got.items.map(e=>e.date),['1','2']);
});
test('participant, category and case-insensitive text filters intersect without inferring links',()=>{
 const entries=[
  {date:'1',category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text:'Взнос в «Аккадское государство»',personIds:['p1','p2']},
  {date:'2',category:'ОБЩИННАЯ СЛУЖБА',text:'Платёж «Аккадское государство»',personIds:['p2']},
  {date:'3',category:'ОБЩИННАЯ СЛУЖБА',text:'Взнос «Аккадское государство» от p2'},
  {date:'4',category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',text:'Взнос «Египет: Древнее царство»',personIds:['p3']},
 ];
 const found=historicalTreasuryHistory(entries,'akkad',99,{personId:'p2',category:'ИСТОРИЧЕСКАЯ АДМИНИСТРАЦИЯ',query:'  ВЗНОС  '});assert.equal(found.total,1);assert.equal(found.current,0);assert.equal(found.items[0].date,'1');assert.deepEqual(found.people,['p1','p2']);
 assert.equal(historicalTreasuryHistory(entries,'akkad',0,{personId:'p2',query:'от p2'}).total,0);
 assert.equal(historicalTreasuryHistory(entries,'akkad',0,{category:'ОБЩИННАЯ СЛУЖБА'}).total,2);
 assert.equal(historicalTreasuryHistory(entries,'akkad',0,{query:'2'}).total,2);
 assert.equal(historicalTreasuryHistory(entries,'egyptOld',0,{personId:'p2'}).total,0);
});
test('filters paginate matched records, retain distinct unknown participants and do not mutate input',()=>{
 const entries=Array.from({length:60},(_,i)=>({date:String(i),category:'ОБЩИННАЯ СЛУЖБА',text:'«Аккадское государство»',personIds:[i%2?'missing':'p1','p1']}));const before=JSON.stringify(entries);
 const result=historicalTreasuryHistory(entries,'akkad',1,{personId:'missing'});assert.equal(result.total,30);assert.equal(result.pages,2);assert.equal(result.items.length,5);assert.deepEqual(result.people,['p1','missing']);assert.equal(JSON.stringify(entries),before);
});
