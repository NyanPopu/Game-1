import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {descendantTransferError,transferToDescendant} from './familyTransfers';
import {relationship,interact} from './social';
import {decodeSave,encodeSave} from './storage';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;return {g,id:heirs(g)[0].id};}
test('descendant receives real gift, social memory and daily cooldown',()=>{
 const {g,id}=setup(),before=JSON.stringify(g),score=relationship(g,id).score;const result=transferToDescendant(g,id,20);assert.equal(result.error,undefined);const next=result.game;
 assert.equal(JSON.stringify(g),before);assert.equal(next.character.wealth,g.character.wealth-20);assert.equal(next.character.stats.energy,g.character.stats.energy-2);assert.equal(next.family.members.find(p=>p.id===id)!.character.wealth,20);
 assert.equal(relationship(next,id).score,score+5);assert.equal(relationship(next,id).memories[0].action,'gift');assert.deepEqual(next.entries[0].personIds,[g.family.playerId,id]);assert.ok(interact(next,id,'talk').error);assert.ok(transferToDescendant(next,id,1).error);
 assert.deepEqual(decodeSave(encodeSave(next))!.family.members.find(p=>p.id===id)!.character.wealth,20);
});
test('invalid transfer and unavailable recipient leave original unchanged',()=>{
 const {g,id}=setup();for(const n of [0,-1,1.5,101,NaN,Infinity,Number.MAX_SAFE_INTEGER]){const r=transferToDescendant(g,id,n);assert.ok(r.error);assert.equal(r.game,g);}
 const cases=[{...g,character:{...g.character,wealth:2}},{...g,character:{...g.character,bornYear:g.year-10}},{...g,character:{...g.character,stats:{...g.character.stats,energy:1}}},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,events:{...g.events,pending:{id:'x',year:g.year}}},{...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,deathYear:g.year}:p)}}];
 for(const state of cases){const result=transferToDescendant(state,id,3);assert.ok(result.error);assert.equal(result.game,state);assert.equal(result.error,descendantTransferError(state,id,3));}
 assert.ok(transferToDescendant(g,'p2',3).error);assert.ok(transferToDescendant(g,'missing',3).error);
});
test('gift stays with recipient whether or not they become heir',()=>{
 let {g,id}=setup();g=transferToDescendant(g,id,20).game;g=advance(g,360,{events:false});g=adoptChild(g).game;const other=heirs(g).find(p=>p.id!==id)!.id;
 const household=g.character.wealth;g={...g,family:{...g.family,playerDeathYear:g.year}};
 const chosen=inherit(g,id).game;assert.equal(chosen.character.wealth,household+g.family.members.find(p=>p.id===id)!.character.wealth);
 const alternate=inherit(g,other).game;assert.equal(alternate.family.members.find(p=>p.id===id)!.character.wealth,g.family.members.find(p=>p.id===id)!.character.wealth);assert.equal(alternate.family.playerId,other);
});

test('transfer shares cooldown with social gifts and stops at conflict; resets next day',()=>{
 const {g,id}=setup();const talked=interact(g,id,'talk').game;assert.ok(transferToDescendant(talked,id,3).error);
 const tomorrow=advance(talked,1,{events:false});assert.equal(transferToDescendant(tomorrow,id,3).error,undefined);
 const pair=relationship(g,id);const conflicting={...g,social:{ties:g.social.ties.map(t=>t.a===pair.a&&t.b===pair.b?{...t,score:19}:t)}};
 assert.ok(transferToDescendant(conflicting,id,3).error);assert.equal(transferToDescendant(conflicting,id,3).game,conflicting);
});
test('grandchild can receive a gift through a deceased child without allocating new IDs',()=>{
 let {g,id}=setup();g=advance(g,28*360,{events:false});const grandchild=g.family.members.find(p=>p.parentIds.includes(id)&&p.deathYear===undefined);assert.ok(grandchild);
 g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}},family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,deathYear:g.year}:p)}};
 const nextId=g.family.nextId,before=grandchild.character.wealth;const result=transferToDescendant(g,grandchild.id,10);assert.equal(result.error,undefined);assert.equal(result.game.family.nextId,nextId);assert.equal(result.game.family.members.find(p=>p.id===grandchild.id)!.character.wealth,before+10);
});
