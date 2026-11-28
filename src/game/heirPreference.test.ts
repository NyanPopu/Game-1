import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,designateHeir,heirs,inherit,isDescendant} from './family';
import {buyAsset} from './economy';
import {decodeSave,encodeSave} from './storage';

const advanceSafe=(g:ReturnType<typeof createGame>,days:number)=>advance(g,days,{events:false});
function setup(){let g=advanceSafe(createGame(),25*360);g={...g,character:{...g.character,wealth:200}};g=buyAsset(g,'field').game;g=adoptChild(g).game;return {g,id:heirs(g)[0].id};}
test('nomination can be changed or revoked and validates eligibility',()=>{
 let {g,id}=setup();assert.ok(designateHeir(g,'p2').error);assert.ok(designateHeir(g,'missing').error);
 assert.ok(designateHeir({...g,character:{...g.character,bornYear:g.year-10}},id).error);
 assert.ok(designateHeir({...g,events:{...g.events,pending:{id:'x',year:g.year}}},id).error);
 const before=g;g=designateHeir(g,id).game;assert.equal(g.family.designatedHeirId,id);assert.equal(before.family.designatedHeirId,null);assert.ok(g.entries[0].personIds?.includes(id));
 assert.ok(designateHeir(g,id).error);g=designateHeir(g,null).game;assert.equal(g.family.designatedHeirId,null);assert.ok(designateHeir(g,null).error);
});
test('preference survives save and death, with a free final choice and a clean next generation',()=>{
 let {g,id}=setup();g=designateHeir(g,id).game;g=decodeSave(encodeSave(g))!;assert.equal(g.family.designatedHeirId,id);
 g=advanceSafe(g,100*360);assert.notEqual(g.family.playerDeathYear,null);assert.equal(g.family.designatedHeirId,id);assert.ok(designateHeir(g,null).error);
 const other=heirs(g).find(p=>p.id!==id);assert.ok(other);const chosen=inherit(g,other.id).game;
 assert.equal(chosen.family.playerId,other.id);assert.equal(chosen.family.designatedHeirId,null);assert.equal(chosen.economy.assets.length,1);
 assert.ok(chosen.entries.some(e=>e.text.includes('предпочитаемым наследником')));assert.ok(decodeSave(encodeSave(chosen)));
});
test('dead nominee is retained as historical preference, cannot inherit, and can be replaced by a living grandchild',()=>{
 let {g,id}=setup();g=designateHeir(g,id).game;g=advanceSafe(g,28*360);
 const grandchild=g.family.members.find(p=>p.parentIds.includes(id));assert.ok(grandchild);assert.ok(isDescendant(g,grandchild.id));
 g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,deathYear:g.year}:p)}};
 assert.ok(decodeSave(encodeSave(g)));assert.ok(designateHeir(g,id).error);assert.ok(!heirs(g).some(p=>p.id===id));
 g=designateHeir(g,grandchild.id).game;assert.equal(g.family.designatedHeirId,grandchild.id);assert.ok(decodeSave(encodeSave(g)));
});
test('legacy saves initialise without a preference and invalid nominations are rejected',()=>{
 const {g,id}=setup();const old:any=JSON.parse(JSON.stringify(g));delete old.family.designatedHeirId;
 const loaded=decodeSave(JSON.stringify({version:1,game:old}))!;assert.equal(loaded.family.designatedHeirId,null);
 for(const bad of ['p2','missing',12]){old.family.designatedHeirId=bad;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
 old.family.designatedHeirId=id;assert.ok(decodeSave(JSON.stringify({version:1,game:old})));
});
