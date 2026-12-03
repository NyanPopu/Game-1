import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activateHistoricalAdministration,historicalProject} from './historicalAdministration';
import {askFamilyContribution} from './historicalFamilyContribution';
import {donateHistoricalTreasury} from './historicalTreasury';
import {relationship,interact} from './social';
import {decodeSave,encodeSave} from './storage';
function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,year:-2600,day:1,character:{...g.character,bornYear:-2625,wealth:100,stats:{...g.character.stats,health:80,energy:100}},family:{...g.family,members:g.family.members.map((p,i)=>({...p,currentCity:i===0?'nekhen' as const:null,deathYear:undefined,character:{...p.character,bornYear:-2630,wealth:10,stats:{...p.character.stats,health:80}}}))},social:{...g.social,ties:g.social.ties.map(t=>({...t,score:80,lastInteraction:null}))}};return activateHistoricalAdministration(g).game;}
test('request moves NPC funds to treasury, records social cost and history, and finances real project',()=>{
 let g=setup();const id=g.family.members[0].id,before=JSON.stringify(g),result=askFamilyContribution(g,id);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);g=result.game;assert.equal(g.family.members.find(p=>p.id===id)?.character.wealth,7);assert.equal(g.character.wealth,100);assert.equal(g.character.stats.energy,97);assert.equal(g.world.historicalAdministration?.treasury.egyptOld,3);assert.equal(relationship(g,id).score,75);assert.equal(relationship(g,id).lastInteraction?.day,g.day);assert.ok(g.entries.some(e=>e.personIds?.includes(id)&&e.personIds.includes(g.family.playerId)&&e.text.includes('передаёт 3')));assert.ok(askFamilyContribution(g,id).error);assert.ok(interact(g,id,'talk').error);assert.ok(decodeSave(encodeSave(g)));
 g=donateHistoricalTreasury(g,21).game;g=historicalProject(g,'irrigation').game;assert.equal(g.world.historicalAdministration?.treasury.egyptOld,0);assert.equal(g.world.cities.find(c=>c.id==='nekhen')?.infrastructure.irrigation,1);
});
test('day limit and relationship threshold constrain repeated requests',()=>{
 let g=setup();const id=g.family.members[0].id;g=askFamilyContribution(g,id).game;g={...g,day:2,social:{...g.social,ties:g.social.ties.map(t=>t.a===g.family.playerId&&t.b===id?{...t,score:59}:t)}};const denied=askFamilyContribution(g,id);assert.ok(denied.error);assert.equal(denied.game,g);g={...g,social:{...g.social,ties:g.social.ties.map(t=>t.a===g.family.playerId&&t.b===id?{...t,score:60}:t)}};assert.equal(askFamilyContribution(g,id).error,undefined);
});
test('requests reject dead, unknown, remote, minors, insufficient funds, energy, inactive city and full treasury',()=>{
 const g=setup(),id=g.family.members[0].id,change=(fn:(p:any)=>void)=>{const next:any=JSON.parse(JSON.stringify(g));fn(next.family.members[0]);return next;};
 const cases=[change(p=>p.deathYear=g.year),change(p=>p.character.stats.health=0),change(p=>p.currentCity=null),change(p=>p.currentCity='memphis'),change(p=>p.character.bornYear=g.year-17),change(p=>p.character.wealth=2),change(p=>p.character.wealth=1e16),{...g,year:-2200},{...g,character:{...g.character,bornYear:g.year-17}},{...g,character:{...g.character,stats:{...g.character.stats,energy:2}}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptOld:999998}}}}];
 for(const state of cases){const result=askFamilyContribution(state,id);assert.ok(result.error);assert.equal(result.game,state);}assert.ok(askFamilyContribution(g,'missing').error);
});
test('request does not alter balances of other states or bypass pending interaction after save',()=>{
 let g=setup();const id=g.family.members[0].id;g=askFamilyContribution(g,id).game;const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.historicalAdministration?.treasury.akkad,0);assert.equal(restored.world.historicalAdministration?.treasury.egyptOld,3);assert.ok(askFamilyContribution(restored,id).error);assert.equal(restored.social.ties.find(t=>t.a==='p1'&&t.b===id)?.memories[0].action,'ask_help');
});
