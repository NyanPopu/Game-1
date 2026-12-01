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
import {lifeEvents} from './lifeEvents';

test('Byblos has its own region, functioning travel, trade, caravan, epidemics and save',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;
 assert.equal(cities.byblos.region,'Левант');assert.equal(nativePolity('byblos'),'nile');assert.match(regionalPeriod(g.year,'byblos')!.title,/Леванта/);assert.equal(route('memphis','byblos').days,90);assert.ok(tradeBuyPriceAt(g,'byblos','grain')>0);
 g=buyGoods(g,'grain',3).game;let sent=dispatchCaravan(g,'byblos','grain',2);assert.equal(sent.error,undefined);g=sent.game;const trip=journey(g,'byblos');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'byblos');assert.equal(lifeEvents.find(e=>e.id==='nile')!.eligible(g),false);assert.equal(lifeEvents.find(e=>e.id==='canal')!.eligible(g),false);g=sellGoods(g,'grain',1).game;g=epidemicsYear(g);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.currentCity,'byblos');assert.ok(restored.world.cities.find(c=>c.id==='byblos'));assert.equal(restored.world.epidemics?.outbreaks.byblos,g.world.epidemics?.outbreaks.byblos);
});
test('a six-city save migrates Byblos while retaining epidemic and city data',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='byblos'&&c.id!=='thebes'&&c.id!=='mohenjo');old.world.cities.find((c:any)=>c.id==='susa').population=2222;old.world.epidemics.outbreaks.susa=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;delete old.world.epidemics.outbreaks.byblos;delete old.world.epidemics.lastResponse.byblos;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,9);assert.equal(restored.world.cities.find(c=>c.id==='susa')?.population,2222);assert.equal(restored.world.epidemics?.outbreaks.susa,2);assert.equal(restored.world.epidemics?.outbreaks.byblos,0);assert.ok(decodeSave(encodeSave(restored)));
});
test('incomplete epidemic data in a seven-city save is rejected',()=>{
 const g:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));delete g.world.epidemics.lastResponse.byblos;assert.equal(decodeSave(JSON.stringify({version:1,game:g})),null);
});
