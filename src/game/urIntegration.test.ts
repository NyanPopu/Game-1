import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {cities,cityIds} from './world';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {activatePolitics} from './politics';
import {nativePolity} from './jurisdiction';
import {buyGoods,sellGoods,tradeBuyPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';

test('Ur participates in travel, economy, politics, epidemics and saves',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;
 assert.ok(cityIds.includes('ur'));assert.equal(nativePolity('ur'),'mesopotamia');assert.ok(regionalPeriod(g.year,'ur'));assert.ok(tradeBuyPriceAt(g,'ur','grain')>0);
 g=buyGoods(g,'grain',2).game;const trip=journey(g,'ur');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'ur');assert.equal(g.world.cities.find(c=>c.id==='ur')?.population!>0,true);assert.ok(g.achievements.visited.includes('ur'));g=sellGoods(g,'grain',2).game;g=epidemicsYear(g);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.currentCity,'ur');assert.equal(restored.world.epidemics?.outbreaks.ur,g.world.epidemics?.outbreaks.ur);assert.equal(cities.ur.region,'Месопотамия');
});
test('legacy three-city saves with epidemics gain Ur without rewriting old values',()=>{
 const g=activateEpidemics(createGame()).game;const old:any=JSON.parse(JSON.stringify(g));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='ur'&&c.id!=='lagash'&&c.id!=='susa'&&c.id!=='byblos'&&c.id!=='thebes'&&c.id!=='mohenjo');old.world.epidemics.outbreaks.nekhen=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;delete old.world.epidemics.outbreaks.byblos;delete old.world.epidemics.lastResponse.byblos;delete old.world.epidemics.outbreaks.susa;delete old.world.epidemics.lastResponse.susa;delete old.world.epidemics.outbreaks.lagash;delete old.world.epidemics.lastResponse.lagash;delete old.world.epidemics.outbreaks.ur;delete old.world.epidemics.lastResponse.ur;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,9);assert.equal(restored.world.epidemics?.outbreaks.nekhen,2);assert.equal(restored.world.epidemics?.outbreaks.ur,0);assert.equal(restored.world.epidemics?.lastResponse.ur,null);assert.ok(decodeSave(encodeSave(restored)));
});
test('a six-city save with missing epidemic state is rejected rather than repaired',()=>{
 const g:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));delete g.world.epidemics.outbreaks.ur;assert.equal(decodeSave(JSON.stringify({version:1,game:g})),null);
});
