import {test} from 'node:test';
import type {Game} from './types';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {activatePolitics,joinPolity,politicsYear} from './politics';
import {militaryForces,serviceDamage,serveMilitia} from './military';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100,health:80}}};g=joinPolity(activatePolitics(g).game).game;return {...g,world:{...g.world,politics:{...g.world.politics!,warYears:3}}};}
test('militia service charges health and energy, pays from treasury, strengthens one side and is once per person/year',()=>{
 const g=setup(),p=g.world.politics!,damage=serviceDamage(g),before=JSON.stringify(g);const result=serveMilitia(g);assert.equal(result.error,undefined);const next=result.game;
 assert.equal(JSON.stringify(g),before);assert.equal(next.character.stats.health,g.character.stats.health-damage);assert.equal(next.character.stats.energy,85);assert.equal(next.character.wealth,g.character.wealth+3);assert.equal(next.world.politics!.treasury.nile,p.treasury.nile-3);assert.equal(militaryForces(next.world.politics!).nile,militaryForces(p).nile+6);assert.ok(serveMilitia(next).error);assert.equal(serveMilitia(next).game,next);assert.deepEqual(decodeSave(encodeSave(next))?.world.politics?.lastService,{personId:g.family.playerId,year:g.year});
});
test('war has simultaneous attrition and strength affects city losses',()=>{
 let g=setup();const baseline=politicsYear(g);const served=serveMilitia(g).game;const changed=politicsYear(served);assert.ok(changed.world.cities[0].population>baseline.world.cities[0].population);assert.ok(changed.world.cities[2].population<baseline.world.cities[2].population);assert.ok(militaryForces(changed.world.politics!).nile<106);assert.ok(changed.entries.some(e=>e.text.includes('условные силы')));
});
test('service blocks invalid age, distance, peace, health, money and energy without mutations',()=>{
 const g=setup();const states=[{...g,year:-1000},{...g,world:{...g.world,currentCity:'uruk' as const}},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,character:{...g.character,bornYear:g.year-17}},{...g,character:{...g.character,stats:{...g.character.stats,energy:14}}},{...g,character:{...g.character,stats:{...g.character.stats,health:serviceDamage(g)}}},{...g,world:{...g.world,politics:{...g.world.politics!,warYears:0}}},{...g,world:{...g.world,politics:{...g.world.politics!,treasury:{nile:2,mesopotamia:50}}}}];for(const state of states){const result=serveMilitia(state);assert.ok(result.error);assert.equal(result.game,state);}
});
test('old political saves gain no fabricated history, and invalid force or service records are rejected',()=>{
 const g=setup(),raw:any=JSON.parse(JSON.stringify(g));delete raw.world.politics.forces;const old=decodeSave(JSON.stringify({version:1,game:raw}))!;assert.deepEqual(militaryForces(old.world.politics!),{nile:100,mesopotamia:100});assert.equal(old.world.politics?.lastService,undefined);assert.equal(serveMilitia(old).error,undefined);
 for(const mutate of [(p:any)=>p.forces={nile:-1,mesopotamia:100},(p:any)=>p.forces={nile:1001,mesopotamia:100},(p:any)=>p.lastService={personId:'missing',year:g.year},(p:any)=>p.lastService={personId:g.family.playerId,year:g.year+1}]){const data:any=JSON.parse(JSON.stringify(g));mutate(data.world.politics);assert.equal(decodeSave(JSON.stringify({version:1,game:data})),null);}
});
test('a different heir retains forces and can serve separately in the same year',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g=serveMilitia(g).game;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;assert.equal(g.world.politics?.lastService?.personId,'p1');assert.ok(decodeSave(encodeSave(g)));
 // Adopted heir is too young; set a valid adult age to isolate the per-person limit.
 g={...g,character:{...g.character,bornYear:g.year-20,stats:{...g.character.stats,energy:100,health:80}},world:{...g.world,politics:{...g.world.politics!,allegiance:{personId:heir,polity:'nile'}}}};assert.equal(serveMilitia(g).error,undefined);
});
