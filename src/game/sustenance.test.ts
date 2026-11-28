import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {buyAsset} from './economy';
import {toggleSustenance,sustenanceYear} from './sustenance';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';
function setup(){const g=advance(createGame(),25*360,{events:false});return {...g,character:{...g.character,wealth:100,stats:{...g.character.stats,energy:100,health:80}}};}
test('annual provisions spend supplies then grain, never use reserve, shortages harm health',()=>{
 let g=toggleSustenance(setup(),true).game;g={...g,character:{...g.character,wealth:2},economy:{...g.economy,reserve:100,cargo:{...g.economy.cargo,grain:1}}};const next=sustenanceYear(g);
 assert.equal(next.character.wealth,0);assert.equal(next.economy.cargo.grain,0);assert.equal(next.economy.reserve,100);assert.equal(next.character.stats.health,77);assert.equal(g.character.wealth,2);assert.ok(next.entries[0].text.includes('Не хватает 1'));
});
test('annual income is available before food, shortage can be fatal before city healing',()=>{
 let g=setup();g=buyAsset(g,'field').game;g=toggleSustenance(g,true).game;g={...g,day:360,character:{...g.character,wealth:1}};const next=advance(g,1,{events:false});assert.equal(next.character.wealth,0);assert.equal(next.character.stats.health,g.character.stats.health);
 let dying=toggleSustenance(setup(),true).game;dying={...dying,day:360,character:{...dying.character,wealth:0,stats:{...dying.character.stats,health:2}},world:{...dying.world,cities:dying.world.cities.map(c=>c.id==='nekhen'?{...c,infrastructure:{...c.infrastructure,healing:3}}:c)}};const result=advance(dying,1,{events:false});assert.notEqual(result.family.playerDeathYear,null);assert.equal(result.character.stats.health,0);
});
test('toggle and legacy saves, unsupported era, and inherited settings',()=>{
 let g=setup();assert.equal(sustenanceYear(g),g);assert.equal(decodeSave(encodeSave(g))?.economy.sustenance,undefined);assert.ok(toggleSustenance({...g,year:-1000},true).error);assert.ok(toggleSustenance({...g,events:{...g.events,pending:{id:'festival',year:g.year}}},true).error);
 g=adoptChild(g).game;const id=heirs(g)[0].id;g=toggleSustenance(g,true).game;g=decodeSave(encodeSave(g))!;assert.equal(g.economy.sustenance,true);g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;assert.equal(g.economy.sustenance,true);assert.ok(decodeSave(encodeSave(g)));const raw:any=JSON.parse(JSON.stringify(g));raw.economy.sustenance='yes';assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
