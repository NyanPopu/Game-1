import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateEpidemics,respondToEpidemic} from './epidemics';
import {maintainIndusDrainage,drainageError} from './indusDrainage';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2400,day:1,character:{...g.character,bornYear:-2425,wealth:100,stats:{...g.character.stats,health:80,energy:100}},world:{...g.world,currentCity:'mohenjo'},family:{...g.family,members:g.family.members.map((p,i)=>({...p,currentCity:i===0?'mohenjo':i===1?'nekhen':null,character:{...p.character,stats:{...p.character.stats,health:90}}}))}};return g;}
test('local cleanup changes real resources and only eligible known local relatives, no epidemics required',()=>{
 const g=setup(),before=JSON.stringify(g),result=maintainIndusDrainage(g);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);const n=result.game;assert.equal(n.character.wealth,92);assert.equal(n.character.stats.energy,92);assert.equal(n.character.stats.health,82);assert.equal(n.family.members[0].character.stats.health,92);assert.equal(n.family.members[1].character.stats.health,90);assert.equal(n.family.members[2].character.stats.health,90);assert.equal(n.world.cities.find(c=>c.id==='mohenjo')?.lastDrainageYear,-2400);assert.ok(n.entries[0].personIds?.includes(n.family.members[0].id));assert.ok(!n.entries[0].personIds?.includes(n.family.members[1].id));assert.ok(n.entries[0].text.includes('Вспышка не сокращена'));assert.ok(decodeSave(encodeSave(n)));assert.ok(maintainIndusDrainage(n).error);
});
test('cleanup shortens outbreak and shares the response limit in either order',()=>{
 let g=activateEpidemics(setup()).game;g={...g,world:{...g.world,epidemics:{...g.world.epidemics!,outbreaks:{...g.world.epidemics!.outbreaks,mohenjo:2}}}};let n=maintainIndusDrainage(g).game;assert.equal(n.world.epidemics?.outbreaks.mohenjo,1);assert.equal(n.world.epidemics?.lastResponse.mohenjo,g.year);assert.ok(respondToEpidemic(n,'mohenjo').error);assert.ok(decodeSave(encodeSave(n)));
 n=respondToEpidemic(g,'mohenjo').game;const action=maintainIndusDrainage(n);assert.equal(action.error,undefined);assert.equal(action.game.world.epidemics?.outbreaks.mohenjo,1);assert.ok(action.game.entries[0].text.includes('Вспышка не сокращена'));assert.ok(decodeSave(encodeSave(action.game)));
});
test('guard dates, death, decision, location, age, funds, exact debit, energy, ineffective work and remote-only family atomically',()=>{
 const g=setup();const full={...g,character:{...g.character,stats:{...g.character.stats,health:100}},family:{...g.family,members:g.family.members.map(p=>({...p,character:{...p.character,stats:{...p.character.stats,health:p.currentCity==='mohenjo'?100:80}}}))}};
 const variants=[{...g,year:-2501},{...g,year:-1699},{...g,year:-2400.5},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,world:{...g.world,currentCity:'nekhen' as const}},{...g,character:{...g.character,bornYear:g.year-15}},{...g,character:{...g.character,wealth:7}},{...g,character:{...g.character,wealth:1e17}},{...g,character:{...g.character,stats:{...g.character.stats,energy:7}}},full];for(const state of variants){const result=maintainIndusDrainage(state);assert.ok(result.error);assert.equal(result.game,state);}
 for(const year of [-2500,-1700])assert.equal(drainageError({...g,year,character:{...g.character,bornYear:year-25}}),undefined);
});
test('city-wide annual limit survives save, succession and year boundary; old saves remain compatible',()=>{
 let g=setup();assert.equal(decodeSave(encodeSave(g))?.world.cities.find(c=>c.id==='mohenjo')?.lastDrainageYear,undefined);g=adoptChild(g).game;const heir=heirs(g)[0].id;g=maintainIndusDrainage(g).game;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.ok(maintainIndusDrainage(g).error);assert.ok(g.entries.some(e=>e.category==='ОБЩИННАЯ РАБОТА'&&e.personIds?.includes('p1')));
 const adult={...g,year:g.year+1,character:{...g.character,bornYear:g.year-25,stats:{...g.character.stats,health:80,energy:100}}};assert.equal(drainageError(adult),undefined);
});
test('save validation rejects malformed, wrong-city and future maintenance years',()=>{
 const g=maintainIndusDrainage(setup()).game;for(const bad of [0,-2501,-1699,g.year+1,1.5,'-2400',null]){const raw:any=JSON.parse(JSON.stringify(g));raw.world.cities.find((c:any)=>c.id==='mohenjo').lastDrainageYear=bad;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}const raw:any=JSON.parse(JSON.stringify(g));raw.world.cities.find((c:any)=>c.id==='nekhen').lastDrainageYear=g.year;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
