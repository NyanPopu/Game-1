import {test} from 'node:test'; import {strict as assert} from 'node:assert'; import {createGame,perform,advance as advanceWithoutEvents,age} from './engine';
test('actions have distinct effects and enforce prerequisites',()=>{const g=createGame(); assert.equal(perform(g,'work').error,'Работа доступна с 12 лет.'); const s=perform(g,'study').game; assert.equal(s.character.education,1); assert.equal(s.character.stats.energy,72); assert.equal(g.character.education,0)});
test('calendar and age advance together',()=>{const g=advance(createGame(),360*12); assert.equal(g.year,-2988); assert.equal(age(g),12); assert.ok(!perform(g,'work').error); assert.equal(g.entries.filter(e=>e.category==='НОВЫЙ ГОД').length,12);assert.ok(g.entries.some(e=>e.category==='НАЧАЛО ИСТОРИИ'))});
test('no year zero',()=>{const g=createGame(); g.year=-1;g.day=360;assert.equal(advance(g,1).year,1)});

function advance(g:import('./types').Game,days:number) {return advanceWithoutEvents(g,days,{events:false});}

test('meal from cargo validates era and event state without spending or mutating on failure',()=>{
 const initial=createGame();const g={...initial,economy:{...initial.economy,cargo:{...initial.economy.cargo,grain:1}}};
 for(const state of [{...g,year:-1000},{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,family:{...g.family,playerDeathYear:g.year}}]){const result=perform(state,'eat_grain');assert.ok(result.error);assert.equal(result.game,state);}
 const max={...g,character:{...g.character,stats:{...g.character.stats,health:100,happiness:100,energy:100}}};const result=perform(max,'eat_grain').game;assert.equal(result.character.stats.health,100);assert.equal(result.character.stats.energy,100);assert.equal(result.economy.cargo.grain,0);assert.deepEqual(result.entries[0].personIds,[g.family.playerId]);
});

test('unknown actions and zero-health actors are rejected without changing the game',()=>{
 const g=createGame();for(const action of ['toString','__proto__','unknown'] as any[]){const result=perform(g,action);assert.ok(result.error);assert.equal(result.game,g);}
 const dead={...g,character:{...g.character,stats:{...g.character.stats,health:0}}};const result=perform(dead,'eat');assert.ok(result.error);assert.equal(result.game,dead);
});
