import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {setCityPolicy} from './governance';
import {tradeBuyPriceAt,cargoPlan} from './trade';
import {decodeSave,encodeSave} from './storage';
import {worldYear} from './world';

function setup(){const g=advance(createGame(),20*360,{events:false});return {...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100}}};}
test('local priorities change prices, cost resources, persist, and are limited per year and city',()=>{
 const g=setup(),result=setCityPolicy(g,'nekhen','harvest');assert.equal(result.error,undefined);const n=result.game;
 assert.equal(n.character.wealth,g.character.wealth-12);assert.equal(n.character.stats.energy,g.character.stats.energy-8);assert.equal(tradeBuyPriceAt(n,'nekhen','grain'),tradeBuyPriceAt(g,'nekhen','grain')-1);assert.equal(tradeBuyPriceAt(n,'nekhen','linen'),tradeBuyPriceAt(g,'nekhen','linen')+1);assert.equal(tradeBuyPriceAt(n,'uruk','grain'),tradeBuyPriceAt(g,'uruk','grain'));
 assert.ok(setCityPolicy(n,'nekhen','commerce').error);assert.equal(decodeSave(encodeSave(n))?.world.cities[0].policy,'harvest');assert.equal(cargoPlan(n,'nekhen').available,true);
 const next=advance(n,360,{events:false});assert.equal(setCityPolicy(next,'nekhen','commerce').error,undefined);
});
test('policy validation, old saves and growth effects',()=>{
 const g=setup();for(const bad of [{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},{...g,character:{...g.character,wealth:0}},{...g,character:{...g.character,stats:{...g.character.stats,energy:0}}},{...g,year:-1000}])assert.ok(setCityPolicy(bad,'nekhen','commerce').error);
 assert.ok(setCityPolicy(g,'uruk','commerce').error);assert.ok(setCityPolicy(g,'nekhen','invalid' as any).error);
 const raw:any=JSON.parse(JSON.stringify(g));assert.ok(decodeSave(JSON.stringify({version:1,game:raw})));raw.world.cities[0].policy='invalid';assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);raw.world.cities[0].policy='harvest';raw.world.cities[0].lastPolicyYear=g.year+1;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
 const big={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='nekhen'?{...c,population:10000}:c)}};const changed=setCityPolicy(big,'nekhen','harvest').game;assert.ok(worldYear(big,changed).world.cities[0].population>worldYear(big,big).world.cities[0].population);
});
