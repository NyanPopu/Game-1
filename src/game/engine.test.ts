import {test} from 'node:test'; import {strict as assert} from 'node:assert'; import {createGame,perform,advance,age} from './engine';
test('actions have distinct effects and enforce prerequisites',()=>{const g=createGame(); assert.equal(perform(g,'work').error,'Работа доступна с 12 лет.'); const s=perform(g,'study').game; assert.equal(s.character.education,1); assert.equal(s.character.stats.energy,72); assert.equal(g.character.education,0)});
test('calendar and age advance together',()=>{const g=advance(createGame(),360*12); assert.equal(g.year,-2988); assert.equal(age(g),12); assert.ok(!perform(g,'work').error); assert.equal(g.entries.length,13)});
test('no year zero',()=>{const g=createGame(); g.year=-1;g.day=360;assert.equal(advance(g,1).year,1)});
