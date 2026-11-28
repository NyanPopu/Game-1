import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame} from './engine';
import {adoptChild,heirs,marry} from './family';
import {npcSustenanceYear,toggleNpcSustenance} from './npcSustenance';
import {decodeSave,encodeSave} from './storage';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};return adoptChild(g).game;}
test('parent feeds young local child, without consuming reserve or mutating old state',()=>{
 let g=toggleNpcSustenance(setup(),true).game;const child=heirs(g)[0],before=JSON.stringify(g);const next=npcSustenanceYear(g);assert.equal(JSON.stringify(g),before);assert.equal(next.character.wealth,g.character.wealth-1);assert.equal(next.economy.reserve,g.economy.reserve);assert.equal(next.family.members.find(p=>p.id===child.id)!.character.stats.health,child.character.stats.health);assert.ok(next.entries.some(e=>e.category==='ПИТАНИЕ'&&e.personIds?.includes(child.id)&&e.personIds.includes(g.family.playerId)));assert.ok(decodeSave(encodeSave(next)));
});
test('distant or unknown children do not receive automatic supplies; shortages cause real death',()=>{
 let g=toggleNpcSustenance(setup(),true).game;const id=heirs(g)[0].id;
 for(const city of [null,'uruk'] as const){const state={...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,currentCity:city,character:{...p.character,stats:{...p.character.stats,health:3}}}:p)}};const result=npcSustenanceYear(state);const child=result.family.members.find(p=>p.id===id)!;assert.equal(child.character.stats.health,0);assert.equal(child.deathYear,state.year);assert.equal(result.character.wealth,state.character.wealth);assert.ok(result.entries.some(e=>e.category==='УТРАТА'&&e.personIds?.includes(id)));assert.ok(decodeSave(encodeSave(result)));}
});
test('NPC parent contributes to nearby child, and death of a spouse clears active marriage',()=>{
 let g=setup();g=marry(g).game;const spouse=g.family.spouseId!,id=heirs(g)[0].id;g=toggleNpcSustenance(g,true).game;
 g={...g,character:{...g.character,wealth:0},family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,parentIds:[g.family.playerId,spouse]}:p.id===spouse?{...p,character:{...p.character,wealth:2}}:p)}};
 const result=npcSustenanceYear(g);assert.equal(result.family.members.find(p=>p.id===id)?.character.stats.health,g.family.members.find(p=>p.id===id)?.character.stats.health);assert.equal(result.family.members.find(p=>p.id===spouse)?.character.wealth,0);
 const dying={...g,family:{...g.family,members:g.family.members.map(p=>p.id===spouse?{...p,character:{...p.character,wealth:0,stats:{...p.character.stats,health:3}}}:p)}};const next=npcSustenanceYear(dying);assert.equal(next.family.spouseId,null);assert.equal(next.family.members.find(p=>p.id===spouse)?.deathYear,g.year);
});
test('annual tick applies NPC provisioning after income; mode freezes outside the era and invalid saves fail',()=>{
 let g=toggleNpcSustenance(setup(),true).game;const id=heirs(g)[0].id;g={...g,day:360};const next=advance(g,1,{events:false});assert.ok(next.entries.some(e=>e.category==='ПИТАНИЕ'&&e.personIds?.includes(id)));assert.equal(decodeSave(encodeSave(next))?.economy.npcSustenance,true);
 const late={...g,year:-1000};assert.equal(npcSustenanceYear(late),late);assert.ok(toggleNpcSustenance({...g,events:{...g.events,pending:{id:'festival',year:g.year}}},false).error);const raw:any=JSON.parse(JSON.stringify(g));raw.economy.npcSustenance='yes';assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
