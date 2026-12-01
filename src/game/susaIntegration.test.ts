import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {cities,route} from './world';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {activatePolitics} from './politics';
import {dispatchCaravan} from './caravan';
import {nativePolity} from './jurisdiction';
import {buyGoods,sellGoods,tradeBuyPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';

test('Susa is a separate region with functioning travel, markets, caravans, epidemics and saves',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;
 assert.equal(cities.susa.region,'Элам');assert.equal(nativePolity('susa'),'mesopotamia');assert.match(regionalPeriod(g.year,'susa')!.title,/Элам/);assert.equal(route('ur','susa').days,90);assert.ok(tradeBuyPriceAt(g,'susa','grain')>0);
 g=buyGoods(g,'grain',3).game;let sent=dispatchCaravan(g,'susa','grain',2);assert.equal(sent.error,undefined);g=sent.game;const trip=journey(g,'susa');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'susa');g=sellGoods(g,'grain',1).game;g=epidemicsYear(g);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.currentCity,'susa');assert.ok(restored.world.cities.find(c=>c.id==='susa'));assert.equal(restored.world.epidemics?.outbreaks.susa,g.world.epidemics?.outbreaks.susa);
});
test('a five-city save migrates Susa while retaining epidemic and city data',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='susa'&&c.id!=='byblos'&&c.id!=='thebes'&&c.id!=='mohenjo');old.world.cities.find((c:any)=>c.id==='lagash').population=2222;old.world.epidemics.outbreaks.lagash=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;delete old.world.epidemics.outbreaks.byblos;delete old.world.epidemics.lastResponse.byblos;delete old.world.epidemics.outbreaks.susa;delete old.world.epidemics.lastResponse.susa;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,9);assert.equal(restored.world.cities.find(c=>c.id==='lagash')?.population,2222);assert.equal(restored.world.epidemics?.outbreaks.lagash,2);assert.equal(restored.world.epidemics?.outbreaks.susa,0);assert.ok(decodeSave(encodeSave(restored)));
});
test('incomplete epidemic data in a six-city save is rejected',()=>{
 const g:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));delete g.world.epidemics.lastResponse.susa;assert.equal(decodeSave(JSON.stringify({version:1,game:g})),null);
});
