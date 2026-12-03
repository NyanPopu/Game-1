import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {activateHistoricalAdministration} from './historicalAdministration';
import {historicalOfficeWork,joinHistoricalOffice,leaveHistoricalOffice} from './historicalOffice';
import {decodeSave,encodeSave} from './storage';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,character:{...g.character,bornYear:-2625,wealth:100,education:4,stats:{...g.character.stats,energy:100}},family:{...g.family,members:g.family.members.map((p,i)=>({...p,currentCity:i===0?'nekhen' as const:'memphis' as const,deathYear:undefined,character:{...p.character,bornYear:-2630,stats:{...p.character.stats,health:80,happiness:60}}}))}};g=activateHistoricalAdministration(g).game;return joinHistoricalOffice(g).game;}
test('work spends energy, advances knowledge and improves only local living relatives',()=>{
 let g=setup();const before=JSON.stringify(g),local=g.family.members[0],remote=g.family.members[1],r=historicalOfficeWork(g);assert.equal(r.error,undefined);assert.equal(JSON.stringify(g),before);g=r.game;assert.equal(g.character.stats.energy,82);assert.equal(g.character.education,5);assert.equal(g.family.members[0].character.stats.happiness,62);assert.equal(g.family.members[1].character.stats.happiness,60);assert.ok(g.entries.some(e=>e.category==='ОБЩИННАЯ СЛУЖБА'&&e.personIds?.includes(local.id)&&!e.personIds.includes(remote.id)));assert.ok(decodeSave(encodeSave(g)));assert.ok(historicalOfficeWork(g).error);
});
test('yearly limit survives departure, reappointment and save, then resets next year',()=>{
 let g=historicalOfficeWork(setup()).game;g=leaveHistoricalOffice(g).game;g=joinHistoricalOffice(g).game;g=decodeSave(encodeSave(g))!;assert.ok(historicalOfficeWork(g).error);g={...g,day:360};g=advance(g,1,{events:false});assert.equal(historicalOfficeWork(g).error,undefined);
});
test('work rejects death, pending events, location, ended era, energy and ineffective action without mutation',()=>{
 const g=setup(),states=[{...g,family:{...g.family,playerDeathYear:g.year}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,world:{...g.world,currentCity:'memphis' as const}},{...g,year:-2200},{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},{...g,character:{...g.character,education:1000000},family:{...g.family,members:g.family.members.map(p=>({...p,character:{...p.character,stats:{...p.character.stats,happiness:100}}}))}}];for(const state of states){const result=historicalOfficeWork(state);assert.ok(result.error);assert.equal(result.game,state);}
});
test('succession preserves previous work record, chronicle and save',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g=historicalOfficeWork(g).game;g={...g,family:{...g.family,playerDeathYear:g.year},world:{...g.world,cities:g.world.cities}};g=inherit(g,heir).game;assert.equal(g.world.historicalAdministration?.lastOfficeWork?.personId,'p1');assert.ok(g.entries.some(e=>e.text.includes('общинную работу')));assert.ok(decodeSave(encodeSave(g)));
});
test('save validation rejects missing people, future dates and invalid last work shape',()=>{
 const base=historicalOfficeWork(setup()).game;for(const edit of [(w:any)=>w.personId='not-a-person',(w:any)=>w.year=base.year+1,(w:any)=>w.year=0]){const g:any=JSON.parse(JSON.stringify(base));edit(g.world.historicalAdministration.lastOfficeWork);assert.equal(decodeSave(JSON.stringify({version:1,game:g})),null);}const g:any=JSON.parse(JSON.stringify(base));g.world.historicalAdministration.lastOfficeWork=null;assert.equal(decodeSave(JSON.stringify({version:1,game:g})),null);
});
