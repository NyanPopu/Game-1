import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {npcCareer} from './npcCareer';
import {adoptChild,heirs} from './family';
import {decodeSave,encodeSave} from './storage';
test('NPC education leads to autonomous work and real higher personal income',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=heirs(g)[0].id;
 g=advance(g,17*360,{events:false});g={...g,day:360,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,character:{...p.character,education:8}}:p)}};const before=g.family.members.find(p=>p.id===id)!;const result=advance(g,1,{events:false});const child=result.family.members.find(p=>p.id===id)!;
 assert.equal(child.occupation,'Писец');assert.equal(child.character.wealth,before.character.wealth+4);assert.ok(result.entries.some(e=>e.category==='КАРЬЕРА'&&e.personIds?.includes(id)));assert.equal(decodeSave(encodeSave(result))?.family.members.find(p=>p.id===id)?.occupation,'Писец');
});
test('age, era and unknown careers remain controlled and legacy careers are not downgraded',()=>{
 const g=createGame(),p=g.family.members[0];assert.equal(npcCareer(g,{...p,character:{...p.character,bornYear:g.year-8}}).income,0);assert.equal(npcCareer(g,{...p,character:{...p.character,bornYear:g.year-66}}).occupation,'Старейшина');
 const trained={...p,occupation:'Торговец',character:{...p.character,education:0}};assert.equal(npcCareer(g,trained).occupation,'Торговец');assert.equal(npcCareer(g,{...trained,occupation:'Старый промысел'}).occupation,'Старый промысел');assert.equal(npcCareer(g,{...trained,occupation:'toString'}).occupation,'toString');assert.equal(npcCareer({...g,year:-1000},trained).income,0);
});
