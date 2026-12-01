import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {activateHistoricalAdministration} from './historicalAdministration';
import {historicalOfficeYear,joinHistoricalOffice,leaveHistoricalOffice} from './historicalOffice';
import {decodeSave,encodeSave} from './storage';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,day:1,character:{...g.character,bornYear:-2625,wealth:100,education:4,stats:{...g.character.stats,energy:100}}};g=activateHistoricalAdministration(g).game;return {...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:10}}}};}
test('appointment and salary use actual treasury and do not mutate input',()=>{
 const g=setup(),before=JSON.stringify(g),result=joinHistoricalOffice(g);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);let hired=result.game;assert.equal(hired.character.stats.energy,92);assert.equal(hired.world.historicalAdministration?.office?.personId,hired.family.playerId);assert.equal(hired.world.historicalAdministration?.office?.state,'egyptOld');assert.ok(joinHistoricalOffice(hired).error);assert.ok(decodeSave(encodeSave(hired)));
 const previous=hired.character.wealth;hired=historicalOfficeYear(hired);assert.equal(hired.character.wealth,previous+3);assert.equal(hired.world.historicalAdministration?.treasury.egyptOld,7);assert.ok(hired.entries.some(e=>e.category==='ОБЩИННАЯ СЛУЖБА'&&e.text.includes('выплачено')));const left=leaveHistoricalOffice(hired);assert.equal(left.error,undefined);assert.equal(left.game.world.historicalAdministration?.office,null);assert.ok(leaveHistoricalOffice(left.game).error);
});
test('salary is paid after player contributions; travel, another city and empty treasury block salary',()=>{
 let g=joinHistoricalOffice(setup()).game;assert.equal(historicalOfficeYear(g,true),g);assert.equal(historicalOfficeYear({...g,world:{...g.world,currentCity:'memphis'}}).character.wealth,g.character.wealth);const poor={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:2}}}};assert.equal(historicalOfficeYear(poor),poor);
 g={...g,day:360};const wealth=g.character.wealth;g=advance(g,1,{events:false});assert.equal(g.character.wealth,wealth-2+3);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,9);assert.ok(decodeSave(encodeSave(g)));
});
test('office ends at scenario boundary and death, and is not inherited',()=>{
 let g=joinHistoricalOffice(setup()).game;g={...g,year:-2201,day:360,character:{...g.character,bornYear:-2230}};g=advance(g,1,{events:false});assert.equal(g.world.historicalAdministration?.office,null);assert.ok(g.entries.some(e=>e.text.includes('служба')&&e.text.includes('завершена')));
 let a=joinHistoricalOffice(setup()).game;a=adoptChild(a).game;const heir=heirs(a)[0].id;a={...a,family:{...a.family,playerDeathYear:a.year}};assert.equal(historicalOfficeYear(a).world.historicalAdministration?.office,null);a=inherit(a,heir).game;assert.equal(a.world.historicalAdministration?.office,null);assert.ok(a.entries.some(e=>e.category==='НАСЛЕДОВАНИЕ'&&e.text.includes('Общинная служба')));assert.ok(decodeSave(encodeSave(a)));
});
test('office rejects unavailable, underage, uneducated, exhausted and pending states atomically',()=>{
 let g=setup();const variants=[{...g,character:{...g.character,bornYear:g.year-17}},{...g,character:{...g.character,education:3}},{...g,character:{...g.character,stats:{...g.character.stats,energy:7}}},{...g,year:-2200},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,family:{...g.family,playerDeathYear:g.year}}];for(const value of variants){const result=joinHistoricalOffice(value);assert.ok(result.error);assert.equal(result.game,value);}
});
test('legacy saves remain compatible and forged office references are rejected',()=>{
 const old=setup();assert.equal(decodeSave(encodeSave(old))?.world.historicalAdministration?.office,undefined);const g=joinHistoricalOffice(old).game;
 for(const change of [(o:any)=>o.personId='missing',(o:any)=>o.cityId='toString',(o:any)=>o.appointedYear=g.year+1,(o:any)=>o.state='ur3',(o:any)=>{o.cityId='susa';o.state=null}]){const raw:any=JSON.parse(JSON.stringify(g));change(raw.world.historicalAdministration.office);assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});
test('unrepresentable salary is not taken from treasury',()=>{
 let g=joinHistoricalOffice(setup()).game;g={...g,character:{...g.character,wealth:1e16}};assert.ok(decodeSave(encodeSave(g)));assert.equal(historicalOfficeYear(g),g);
});
