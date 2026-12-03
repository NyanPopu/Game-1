import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {activatePolitics} from './politics';
import {dispatchCaravan} from './caravan';
import {nativePolity} from './jurisdiction';
import {buyGoods,sellGoods,tradeBuyPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';

test('Lagash supports travel, markets, caravan, politics, epidemic and roundtrip save',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;assert.equal(nativePolity('lagash'),'mesopotamia');assert.ok(regionalPeriod(g.year,'lagash'));assert.ok(tradeBuyPriceAt(g,'lagash','grain')>0);
 g=buyGoods(g,'grain',3).game;let sent=dispatchCaravan(g,'lagash','grain',2);assert.equal(sent.error,undefined);g=sent.game;let travel=journey(g,'lagash');assert.equal(travel.error,undefined);g=travel.game;assert.equal(g.world.currentCity,'lagash');assert.ok(g.achievements.visited.includes('lagash'));g=sellGoods(g,'grain',1).game;g=epidemicsYear(g);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.currentCity,'lagash');assert.equal(restored.world.epidemics?.outbreaks.lagash,g.world.epidemics?.outbreaks.lagash);assert.ok(restored.world.cities.find(c=>c.id==='lagash'));
});
test('four-city saves are migrated without losing city state or epidemic history',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='lagash'&&c.id!=='susa'&&c.id!=='byblos'&&c.id!=='thebes'&&c.id!=='mohenjo');old.world.cities.find((c:any)=>c.id==='ur').population=1234;old.world.epidemics.outbreaks.ur=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;delete old.world.epidemics.outbreaks.byblos;delete old.world.epidemics.lastResponse.byblos;delete old.world.epidemics.outbreaks.susa;delete old.world.epidemics.lastResponse.susa;delete old.world.epidemics.outbreaks.lagash;delete old.world.epidemics.lastResponse.lagash;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,9);assert.equal(restored.world.cities.find(c=>c.id==='ur')?.population,1234);assert.equal(restored.world.epidemics?.outbreaks.ur,2);assert.equal(restored.world.epidemics?.outbreaks.lagash,0);assert.ok(decodeSave(encodeSave(restored)));
});
test('invalid legacy city sets and incomplete legacy epidemic records are rejected',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='lagash'&&c.id!=='susa'&&c.id!=='byblos'&&c.id!=='thebes'&&c.id!=='mohenjo');delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;delete old.world.epidemics.outbreaks.byblos;delete old.world.epidemics.lastResponse.byblos;delete old.world.epidemics.outbreaks.susa;delete old.world.epidemics.lastResponse.susa;delete old.world.epidemics.outbreaks.lagash;delete old.world.epidemics.lastResponse.lagash;delete old.world.epidemics.outbreaks.ur;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
 old.world.cities[3]=old.world.cities[0];assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});
