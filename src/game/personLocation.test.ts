import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {adoptChild,haveChild,heirs,inherit,marry} from './family';
import {decodeSave,encodeSave} from './storage';
import {people} from './genealogy';

test('new parents and children get known present location and do not move with the player',()=>{
 let g=createGame();assert.ok(g.family.members.every(p=>p.currentCity==='nekhen'));g=advance(g,25*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};
 g=marry(g).game;g=haveChild(g).game;g=adoptChild(g).game;const spouse=g.family.members.find(p=>p.id===g.family.spouseId)!,children=heirs(g);
 assert.equal(spouse.currentCity,'nekhen');assert.ok(children.every(p=>p.currentCity==='nekhen'));assert.equal(children.find(p=>p.parentage==='adopted')?.character.origin,'Неизвестно');
 const moved=journey(g,'uruk');assert.equal(moved.error,undefined);g=moved.game;assert.equal(g.world.currentCity,'uruk');assert.ok(children.every(c=>g.family.members.find(p=>p.id===c.id)?.currentCity==='nekhen'));assert.equal(people(g).find(p=>p.id===g.family.playerId)?.currentCity,'uruk');
});
test('succession follows known heir location and retains deceased location',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;g=journey(g,'uruk').game;
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.world.currentCity,'nekhen');assert.equal(g.family.members.find(p=>p.id==='p1')?.currentCity,'uruk');assert.match(g.entries.find(e=>e.category==='НАСЛЕДОВАНИЕ')!.text,/Место наследника: Нехен/);assert.ok(decodeSave(encodeSave(g)));
});
test('old saves retain unknown locations and fallback succession at current location',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;g=journey(g,'uruk').game;
 const old:any=JSON.parse(JSON.stringify(g));for(const p of old.family.members)delete p.currentCity;g=decodeSave(JSON.stringify({version:1,game:old}))!;assert.ok(g.family.members.every(p=>p.currentCity===null));
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.world.currentCity,'uruk');assert.match(g.entries.find(e=>e.category==='НАСЛЕДОВАНИЕ')!.text,/Место наследника неизвестно/);
});
test('invalid location is rejected without guessing or modifying the original',()=>{
 const g=createGame(),old:any=JSON.parse(JSON.stringify(g));for(const value of ['toString','atlantis',12,{}]){old.family.members[0].currentCity=value;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null)}assert.equal(g.family.members[0].currentCity,'nekhen');
});
test('autonomous family formation keeps parent location or unknown instead of inventing geography',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;const child=g.family.members.find(p=>p.id===id)!;
 const years=25-(g.year-child.character.bornYear);g=advance(g,years*360,{events:false});const grandchild=g.family.members.find(p=>p.parentIds.includes(id));assert.ok(grandchild);assert.equal(grandchild.currentCity,'nekhen');
});

test('birth requires known spouses to be together, while unknown legacy location stays compatible',()=>{
 let g=advance(createGame(),20*360,{events:false});g={...g,character:{...g.character,wealth:300,stats:{...g.character.stats,energy:100}}};g=marry(g).game;const spouse=g.family.spouseId!;g=journey(g,'uruk').game;
 const blocked=haveChild(g);assert.ok(blocked.error);assert.equal(blocked.game,g);
 const unknown={...g,family:{...g.family,members:g.family.members.map(p=>p.id===spouse?{...p,currentCity:null}:p)}};assert.equal(haveChild(unknown).error,undefined);
 g=journey(g,'nekhen').game;assert.equal(haveChild(g).error,undefined);const newborn=heirs(haveChild(g).game)[0];assert.equal(newborn.currentCity,'nekhen');
});
