import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame} from './engine';
import {initialStock,stockAt} from './marketStock';
import {npcMarketYear,toggleNpcMarket} from './npcMarket';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {decodeSave,encodeSave} from './storage';
function setup():Game{const g=advance(createGame(),20*360,{events:false});return {...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};}
test('active autonomous traders update local inventory and earn personal supplies, with preserved chronicle',()=>{
 const g=toggleNpcMarket(setup(),true).game;const before=JSON.stringify(g),p2=g.family.members.find(p=>p.id==='p2')!,p3=g.family.members.find(p=>p.id==='p3')!,next=npcMarketYear(g);
 assert.equal(JSON.stringify(g),before);assert.equal(stockAt(next,'nekhen','grain'),42);assert.equal(next.family.members.find(p=>p.id==='p2')?.character.wealth,p2.character.wealth+1);assert.equal(next.family.members.find(p=>p.id==='p3')?.character.wealth,p3.character.wealth+1);assert.ok(next.entries.some(e=>e.category==='ТОРГОВЛЯ'&&e.personIds?.includes('p2')&&e.personIds.includes('p3')));assert.equal(decodeSave(encodeSave(next))?.world.cities[0].marketStock?.grain,42);
});
test('traders obey stock capacity and skip unknown locations, age, death, unknown jobs and travellers',()=>{
 let g=toggleNpcMarket(setup(),true).game;g={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='nekhen'?{...c,marketStock:{...initialStock(),grain:99}}:c)}};let next=npcMarketYear(g);assert.equal(stockAt(next,'nekhen','grain'),100);assert.equal(next.family.members.find(p=>p.id==='p2')!.character.wealth,g.family.members.find(p=>p.id==='p2')!.character.wealth+1);assert.equal(next.family.members.find(p=>p.id==='p3')!.character.wealth,g.family.members.find(p=>p.id==='p3')!.character.wealth);
 const absent={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,currentCity:null}:p.id==='p3'?{...p,occupation:'toString'}:p)}};assert.equal(npcMarketYear(absent),absent);assert.equal(npcMarketYear(g,new Set(['p2','p3'])),g);
});
test('NPC market integrates after annual natural adjustment and after fatal illness',()=>{
 let g=toggleNpcMarket(setup(),true).game;g={...g,day:360};const before=g.family.members.find(p=>p.id==='p2')!.character.wealth;const next=advance(g,1,{events:false});const sellers=next.entries.find(e=>e.category==='ТОРГОВЛЯ'&&e.text.includes('передали на местный рынок'))!.personIds!.length;assert.equal(stockAt(next,'nekhen','grain'),40+sellers);assert.equal(next.family.members.find(p=>p.id==='p2')!.character.wealth,before+2);
 g=activateEpidemics(g).game;g={...g,seed:1,world:{...g.world,epidemics:{...g.world.epidemics!,outbreaks:{nekhen:2,memphis:0,uruk:0,ur:0,lagash:0,susa:0,byblos:0,thebes:0,mohenjo:0}}},family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,character:{...p.character,stats:{...p.character.stats,health:2}}}:p)}};const sick=epidemicsYear(g);assert.notEqual(sick.family.members.find(p=>p.id==='p2')?.deathYear,undefined);const market=npcMarketYear(sick);assert.equal(market.family.members.find(p=>p.id==='p2')?.character.wealth,sick.family.members.find(p=>p.id==='p2')?.character.wealth);
});
test('off mode and legacy save compatibility; setting is validated and blocked with pending events',()=>{
 const g=setup();assert.equal(npcMarketYear(g),g);assert.equal(decodeSave(encodeSave(g))?.economy.npcMarket,undefined);assert.ok(toggleNpcMarket({...g,events:{...g.events,pending:{id:'festival',year:g.year}}},true).error);assert.ok(toggleNpcMarket({...g,year:-1000},true).error);
 const active=toggleNpcMarket(g,true).game;assert.equal(decodeSave(encodeSave(active))?.economy.npcMarket,true);const invalid:any=JSON.parse(JSON.stringify(g));invalid.economy.npcMarket='yes';assert.equal(decodeSave(JSON.stringify({version:1,game:invalid})),null);
});
