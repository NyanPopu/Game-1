import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {cityForOrigin,route} from './world';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {activatePolitics} from './politics';
import {activateHistoricalAdministration,historicalStateAt,historicalProject} from './historicalAdministration';
import {dispatchCaravan} from './caravan';
import {nativePolity} from './jurisdiction';
import {buyGoods,sellGoods,tradeBuyPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';
import {lifeEvents} from './lifeEvents';

test('Thebes supports travel, trade, administration, disease, caravan and saved state',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;assert.equal(cityForOrigin('Фивы, Древний Египет'),'thebes');assert.equal(nativePolity('thebes'),'nile');assert.equal(route('nekhen','thebes').days,30);assert.ok(regionalPeriod(g.year,'thebes'));assert.ok(tradeBuyPriceAt(g,'thebes','grain')>0);
 g=buyGoods(g,'grain',3).game;let sent=dispatchCaravan(g,'thebes','grain',2);assert.equal(sent.error,undefined);g=sent.game;const trip=journey(g,'thebes');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'thebes');assert.ok(g.achievements.visited.includes('thebes'));assert.ok(lifeEvents.find(e=>e.id==='nile')!.eligible(g));g=sellGoods(g,'grain',1).game;g=epidemicsYear(g);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.world.currentCity,'thebes');assert.equal(restored.world.epidemics?.outbreaks.thebes,g.world.epidemics?.outbreaks.thebes);
});
test('Thebes works with Egyptian administration and actual projects',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,year:-2000,character:{...g.character,bornYear:-2025,wealth:100,stats:{...g.character.stats,energy:100}},world:{...g.world,currentCity:'thebes' as const}};g=activateHistoricalAdministration(g).game;assert.equal(historicalStateAt(g.year,'thebes'),'egyptMiddle');g={...g,world:{...g.world,historicalAdministration:{...g.world.historicalAdministration!,treasury:{...g.world.historicalAdministration!.treasury,egyptMiddle:30}}}};const result=historicalProject(g,'irrigation');assert.equal(result.error,undefined);assert.equal(result.game.world.historicalAdministration?.treasury.egyptMiddle,6);assert.equal(result.game.world.cities.find(c=>c.id==='thebes')?.infrastructure.irrigation,1);assert.ok(decodeSave(encodeSave(result.game)));
});
test('seven-city saves migrate Thebes without damaging existing records',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='thebes'&&c.id!=='mohenjo');old.world.cities.find((c:any)=>c.id==='byblos').population=2222;old.world.epidemics.outbreaks.byblos=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;delete old.world.epidemics.outbreaks.thebes;delete old.world.epidemics.lastResponse.thebes;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,9);assert.equal(restored.world.cities.find(c=>c.id==='byblos')?.population,2222);assert.equal(restored.world.epidemics?.outbreaks.byblos,2);assert.equal(restored.world.epidemics?.outbreaks.thebes,0);assert.equal(restored.world.epidemics?.lastResponse.thebes,null);assert.ok(decodeSave(encodeSave(restored)));
});
test('missing epidemic data for new city is rejected in an eight-city save',()=>{const raw:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));delete raw.world.epidemics.outbreaks.thebes;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);});

test('family can travel to Thebes and is affected by a local epidemic there',async()=>{
 const {journeyWithCompanion}=await import('./companionTravel');let g=advance(createGame(),20*360,{events:false});g={...g,seed:1,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100,health:80}}};g=activateEpidemics(g).game;const trip=journeyWithCompanion(g,'thebes','p2');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.family.members.find(p=>p.id==='p2')?.currentCity,'thebes');
 g={...g,world:{...g.world,epidemics:{...g.world.epidemics!,outbreaks:{...g.world.epidemics!.outbreaks,thebes:2}}}};const parent=g.family.members.find(p=>p.id==='p2')!.character.stats.health;g=epidemicsYear(g);assert.equal(g.character.stats.health,74);assert.equal(g.family.members.find(p=>p.id==='p2')?.character.stats.health,parent-4);assert.equal(g.world.epidemics?.outbreaks.thebes,1);const restored=decodeSave(encodeSave(g));assert.ok(restored);assert.equal(restored.family.members.find(p=>p.id==='p2')?.currentCity,'thebes');
});
