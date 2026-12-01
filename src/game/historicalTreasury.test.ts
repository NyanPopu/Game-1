import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration,historicalProject,historicalRelief} from './historicalAdministration';
import {joinHistoricalOffice,historicalOfficeYear} from './historicalOffice';
import {donateHistoricalTreasury,maxHistoricalDonation} from './historicalTreasury';
import {decodeSave,encodeSave} from './storage';
import {HistoricalTreasuryPanel} from '../components/HistoricalTreasuryPanel';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,day:1,character:{...g.character,bornYear:-2625,wealth:100,education:4,stats:{...g.character.stats,energy:100}}};return activateHistoricalAdministration(g).game;}
test('donation transfers actual personal funds to current state and supports existing projects and salary',()=>{
 const g=setup(),before=JSON.stringify(g);const donated=donateHistoricalTreasury(g,30);assert.equal(donated.error,undefined);assert.equal(JSON.stringify(g),before);let next=donated.game;assert.equal(next.character.wealth,70);assert.equal(next.world.historicalAdministration?.treasury.egyptOld,30);assert.equal(next.world.historicalAdministration?.treasury.akkad,0);assert.ok(next.entries.some(e=>e.personIds?.includes(g.family.playerId)&&e.text.includes('добровольно')));next=historicalProject(next,'irrigation').game;assert.equal(next.world.historicalAdministration?.treasury.egyptOld,6);next=joinHistoricalOffice(next).game;next=historicalOfficeYear(next);assert.equal(next.world.historicalAdministration?.treasury.egyptOld,3);assert.equal(next.character.wealth,73);assert.ok(decodeSave(encodeSave(next)));
});
test('invalid amounts, age, death, events, periods, balance and exact accounting are guarded atomically',()=>{
 const g=setup();for(const amount of [0,-1,1.5,NaN,Infinity,10001,101]){const result=donateHistoricalTreasury(g,amount);assert.ok(result.error);assert.equal(result.game,g);}
 const variants=[{...g,year:-1000},{...g,year:-2200},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,character:{...g.character,bornYear:g.year-11}},{...g,character:{...g.character,wealth:1e16}},{...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:1000000}}}}];for(const state of variants){const result=donateHistoricalTreasury(state,1);assert.ok(result.error);assert.equal(result.game,state);}
});
test('maximum respects personal funds, account capacity and transaction cap',()=>{
 let g=setup();assert.equal(maxHistoricalDonation(g),100);g={...g,character:{...g.character,wealth:30000},world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:999995}}}};assert.equal(maxHistoricalDonation(g),5);g=donateHistoricalTreasury(g,5).game;assert.equal(maxHistoricalDonation(g),0);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,1000000);
});
test('donations do not consume annual aid limit and balances stay separate over historical periods',()=>{
 let g=donateHistoricalTreasury(setup(),20).game;assert.equal(g.world.historicalAdministration?.lastAidYear,null);g=historicalRelief(g).game;assert.equal(g.world.historicalAdministration?.treasury.egyptOld,10);g={...g,year:-2000};assert.equal(g.world.historicalAdministration?.treasury.egyptMiddle,0);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,10);g=donateHistoricalTreasury(g,5).game;assert.equal(g.world.historicalAdministration?.treasury.egyptMiddle,5);assert.ok(decodeSave(encodeSave(g)));
});
test('treasury panel labels dormant accounts and one-way transfer',()=>{
 const g=donateHistoricalTreasury(setup(),15).game;const html=renderToStaticMarkup(createElement(HistoricalTreasuryPanel,{game:g,onAction:()=>{}}));assert.match(html,/Все исторические казны/);assert.match(html,/Древнее царство: 15 припасов/);assert.match(html,/забрать пожертвование обратно нельзя/);assert.match(html,/Передать в казну/);
});
