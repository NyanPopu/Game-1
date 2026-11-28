import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,descendantHeirs} from './family';
import {filterFamily} from './familyDirectory';

test('directory combines literal search, life status and direct descendants without altering family',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;
 const child=descendantHeirs(g)[0].person;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id==='p2'?{...p,deathYear:g.year}:p)}};
 const ids=new Set(descendantHeirs(g).map(h=>h.person.id)),before=JSON.stringify(g);
 assert.equal(filterFamily(g.family.members,'','all',ids).length,g.family.members.length);
 assert.deepEqual(filterFamily(g.family.members,'','deceased',ids).map(p=>p.id),['p2']);
 assert.deepEqual(filterFamily(g.family.members,'','descendants',ids).map(p=>p.id),[child.id]);
 assert.deepEqual(filterFamily(g.family.members,`  ${child.character.firstName.toUpperCase()}  `,'descendants',ids).map(p=>p.id),[child.id]);
 assert.deepEqual(filterFamily(g.family.members,child.id,'living',ids).map(p=>p.id),[child.id]);
 assert.equal(filterFamily(g.family.members,'.*','all',ids).length,0);assert.equal(JSON.stringify(g),before);
});

test('directory pagination covers all entries exactly once and clamps a stale page',async()=>{
 const {familyDirectoryPage}=await import('./familyDirectory');const template=createGame().family.members[0];const people=Array.from({length:53},(_,i)=>({...template,id:`p${i}`}));
 const result=[0,1,2].flatMap(page=>familyDirectoryPage(people,page).items);assert.deepEqual(result.map(p=>p.id),people.map(p=>p.id));
 assert.equal(familyDirectoryPage(people,99).current,2);assert.equal(familyDirectoryPage(people.slice(0,1),2).current,0);assert.equal(familyDirectoryPage([],4).pages,1);assert.equal(familyDirectoryPage(people,NaN,0).items.length,18);
});

test('filter views stay accurate through gifts, nomination, inheritance and save/load',async()=>{
 const {designateHeir,inherit}=await import('./family');const {transferToDescendant}=await import('./familyTransfers');const {decodeSave,encodeSave}=await import('./storage');
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};g=adoptChild(g).game;const id=descendantHeirs(g)[0].person.id;
 g=designateHeir(g,id).game;g=transferToDescendant(g,id,9).game;g=decodeSave(encodeSave(g))!;
 const find=()=>filterFamily(g.family.members,id,'descendants',new Set(descendantHeirs(g).map(h=>h.person.id)));
 assert.equal(find()[0].character.wealth,9);assert.equal(g.family.designatedHeirId,id);
 const beforeCount=g.family.members.length;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.family.members.length,beforeCount);assert.equal(g.family.playerId,id);assert.equal(find().length,0);
 assert.ok(filterFamily(g.family.members,'p1','deceased',new Set()).some(p=>p.id==='p1'));
 assert.ok(g.entries.some(e=>e.personIds?.includes(id)&&e.text.includes('9 припасов')));
});
test('large directories preserve order and can show all matching people without changing them',async()=>{
 const {familyDirectoryPage}=await import('./familyDirectory');const template=createGame().family.members[0];
 const people=Array.from({length:12000},(_,i)=>({...template,id:`p${i+100}`,character:{...template.character,firstName:i%2?'Неферу':'Мерит'}}));
 const snapshot=JSON.stringify(people);const found=filterFamily(people,'неферу','all',new Set());assert.equal(found.length,6000);
 const seen=[];for(let page=0;page<familyDirectoryPage(found,0).pages;page++)seen.push(...familyDirectoryPage(found,page).items.map(p=>p.id));
 assert.deepEqual(seen,found.map(p=>p.id));assert.equal(JSON.stringify(people),snapshot);
});
