import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createGame,advance as advanceWithoutEvents,perform} from './engine';
import {marry,haveChild,heirs,inherit,spendTime} from './family';
import {load} from './storage';
import {relationship} from './social';

test('marriage, children and relations enforce rules',()=>{
 let g=createGame(); assert.match(marry(g).error!,/18/); assert.match(haveChild(g).error!,/семью/);
 g=advance(g,18*360); g=marry(g).game; assert.ok(g.family.spouseId); assert.ok(marry(g).error);
 g=haveChild(g).game; assert.equal(heirs(g).length,1); assert.ok(haveChild(g).error);
 const child=heirs(g)[0]; const oldEnergy=g.character.stats.energy; g=spendTime(g,child.id).game;
 assert.equal(g.character.stats.energy,oldEnergy-5); assert.equal(relationship(g,child.id).score,88);
});
test('NPC lives independently and inheritance retains ancestor, family and wealth',()=>{
 let g=advance(createGame(),18*360); g=marry(g).game; g=haveChild(g).game; const childId=heirs(g)[0].id;
 g=advance(g,80*360); assert.notEqual(g.family.playerDeathYear,null); assert.ok(g.family.members.some(p=>p.parentIds.includes(childId)));
 assert.ok(perform(g,'walk').error); const wealth=g.character.wealth; const oldId=g.family.playerId; const before=g.entries.length;
 const next=inherit(g,childId).game; assert.equal(next.family.playerId,childId); assert.equal(next.family.generation,2); assert.ok(next.character.wealth>=wealth);
 assert.equal(next.family.members.find(p=>p.id===oldId)?.deathYear,g.year); assert.equal(next.entries.length,before+1);
 assert.equal(next.family.members.find(p=>p.parentIds.includes(childId))?.generation,3);
 assert.ok(next.family.spouseId); assert.equal(next.family.playerDeathYear,null);
});
test('old saves migrate and malformed saves are rejected',()=>{
 const g=createGame(); const old={...g} as Partial<typeof g>; delete old.family;
 const values:Record<string,string>={'dynasty.save.1':JSON.stringify({version:1,game:old}),'dynasty.save.2':'not json'};
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(key:string)=>values[key]??null},configurable:true});
 assert.equal(load(1)?.family.members.length,2); assert.equal(load(2),null);
});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}
