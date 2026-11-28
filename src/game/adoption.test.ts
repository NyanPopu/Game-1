import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,descendantHeirs,haveChild,heirs,inherit,marry} from './family';
import {buyAsset} from './economy';
import {familyRelations} from './genealogy';
import {decodeSave,encodeSave} from './storage';
import {relationship} from './social';

test('adoption checks requirements, creates real family and is limited to once a year',()=>{
 let g=createGame();assert.ok(adoptChild(g).error);g=advance(g,25*360,{events:false});
 assert.ok(adoptChild({...g,character:{...g.character,wealth:7}}).error);
 assert.ok(adoptChild({...g,character:{...g.character,stats:{...g.character.stats,energy:7}}}).error);
 const old=g;g=adoptChild(g).game;const child=heirs(g)[0];assert.equal(child.parentage,'adopted');assert.deepEqual(child.parentIds,[g.family.playerId]);
 assert.equal(child.character.origin,'Неизвестно');assert.equal(g.character.wealth,old.character.wealth-8);assert.equal(relationship(g,child.id).score,70);
 assert.equal(old.family.members.some(p=>p.id===child.id),false);assert.ok(adoptChild(g).error);assert.ok(g.entries.some(e=>e.category==='УСЫНОВЛЕНИЕ'));
});
test('adopted descendants inherit with parentage, property, relationships and chronicle intact',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100}};g=buyAsset(g,'field').game;g=adoptChild(g).game;
 const child=heirs(g)[0],founder=g.family.playerId;g=advance(g,100*360,{events:false});assert.ok(g.family.playerDeathYear!==null);
 g=inherit(g,child.id).game;assert.equal(g.family.parentage,'adopted');assert.equal(g.family.parentIds[0],founder);assert.equal(g.economy.assets.length,1);
 assert.equal(familyRelations(g,child.id)?.parents[0].id,founder);assert.equal(relationship(g,founder).score,70);
 const loaded=decodeSave(encodeSave(g))!;assert.equal(loaded.family.parentage,'adopted');assert.ok(loaded.entries.some(e=>e.category==='УСЫНОВЛЕНИЕ'));
});
test('grandchildren can inherit through a deceased child, excluding unrelated people',()=>{
 let g=advance(createGame(),18*360,{events:false});g=marry(g).game;g=haveChild(g).game;const child=heirs(g)[0];
 g=advance(g,28*360,{events:false});const grandchild=g.family.members.find(p=>p.parentIds.includes(child.id));assert.ok(grandchild);
 g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===child.id?{...p,deathYear:g.year}:p)},character:{...g.character,stats:{...g.character.stats,health:1}}};
 g=advance(g,360,{events:false});assert.ok(g.family.playerDeathYear!==null);
 const candidates=descendantHeirs(g);assert.ok(candidates.some(h=>h.person.id===grandchild.id&&h.depth===2));assert.ok(!candidates.some(h=>h.person.id===child.id));
 assert.ok(inherit(g,'p2').error);const founder=g.family.playerId;g=inherit(g,grandchild.id).game;
 assert.equal(g.family.playerId,grandchild.id);assert.ok(g.family.members.some(p=>p.id===founder));assert.ok(g.family.members.some(p=>p.id===child.id));assert.equal(familyRelations(g,grandchild.id)?.parents.some(p=>p.id===child.id),true);
});
test('legacy saves gain biological parentage without inventing adoption',()=>{
 const g=createGame(),old:any=JSON.parse(JSON.stringify(g));delete old.family.parentage;delete old.family.lastAdoptionYear;for(const p of old.family.members)delete p.parentage;
 const restored=decodeSave(JSON.stringify({version:1,game:old}))!;assert.equal(restored.family.parentage,'birth');assert.equal(restored.family.lastAdoptionYear,null);assert.ok(restored.family.members.every(p=>p.parentage==='birth'));
 old.family.parentage='not-a-type';assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});
