import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {migrationDecision,migrateNpcs} from './npcMigration';
import {decodeSave,encodeSave} from './storage';

test('eligible single adult autonomously migrates at the annual tick, spends own supplies and leaves a record',()=>{
 let g=advance(createGame(),35*360,{events:false});g={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,spouseId:null,character:{...p.character,wealth:100}}:p)}};
 const p=g.family.members.find(p=>p.id==='p2')!;let seed=1;while(seed<10000&&!migrationDecision({...g,seed},p))seed++;assert.ok(seed<10000);
 const before={...g,seed};const decision=migrationDecision(before,p)!;const moved=migrateNpcs(before);const person=moved.family.members.find(p=>p.id==='p2')!;
 assert.equal(person.currentCity,decision.destination);assert.equal(person.character.wealth,p.character.wealth-decision.cost);assert.equal(g.world.currentCity,moved.world.currentCity);assert.ok(moved.entries[0].personIds?.includes(p.id));assert.equal(decodeSave(encodeSave(moved))?.family.members.find(p=>p.id==='p2')?.currentCity,decision.destination);
 assert.equal(migrationDecision(before,{...p,currentCity:null}),null);assert.equal(migrationDecision(before,{...p,spouseId:'p3'}),null);assert.equal(migrationDecision(before,{...p,character:{...p.character,wealth:0}}),null);assert.equal(migrationDecision({...before,year:-1000},p),null);
});

test('annual simulation performs a decision, but a travelling companion cannot migrate independently en route',async()=>{
 const {journeyWithGroup}=await import('./companionTravel');let g=advance(createGame(),35*360,{events:false});g={...g,day:360,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}},family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,spouseId:null,character:{...p.character,wealth:100}}:p)}};
 const p=g.family.members.find(p=>p.id==='p2')!;let seed=1;while(seed<10000&&!migrationDecision({...g,year:g.year+1,day:1,seed:(seed*16807)%2147483647},p))seed++;assert.ok(seed<10000);
 g={...g,seed};const annual=advance(g,1,{events:false});assert.ok(annual.entries.some(e=>e.category==='ПЕРЕСЕЛЕНИЕ'&&e.personIds?.includes('p2')));
 const group=journeyWithGroup(g,'uruk',['p2']).game;assert.equal(group.family.members.find(p=>p.id==='p2')?.currentCity,'uruk');assert.equal(group.entries.some(e=>e.category==='ПЕРЕСЕЛЕНИЕ'&&e.personIds?.includes('p2')),false);
});

test('a parent does not abandon the active young player, while a widowed NPC can decide to move',()=>{
 let g=advance(createGame(),5*360,{events:false});let p=g.family.members.find(p=>p.id==='p2')!;
 p={...p,character:{...p.character,wealth:100}};g={...g,family:{...g.family,members:g.family.members.map(x=>x.id==='p3'?{...x,deathYear:g.year}:x.id==='p2'?p:x)}};
 let seed=1;while(seed<10000&&!migrationDecision({...g,seed,family:{...g.family,parentIds:[]}},p))seed++;assert.ok(seed<10000);
 assert.equal(migrationDecision({...g,seed},p),null);assert.ok(migrationDecision({...g,seed,family:{...g.family,parentIds:[]}},p));
});
