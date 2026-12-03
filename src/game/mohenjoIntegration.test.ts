import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {cities,cityForOrigin,cityIds,route} from './world';
import {activateEpidemics,epidemicsYear} from './epidemics';
import {activatePolitics} from './politics';
import {dispatchCaravan} from './caravan';
import {nativePolity} from './jurisdiction';
import {buyGoods,sellGoods,tradeBuyPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {regionalPeriod} from './historicalPeriods';
import {lifeEvents} from './lifeEvents';
import {politiesAt} from './historicalPolities';
import {historicalStateAt} from './historicalAdministration';
import {journeyWithCompanion} from './companionTravel';

test('Indus city integrates travel, companion, caravan, market and epidemics',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,seed:1,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100,health:80}}};g=activatePolitics(g).game;g=activateEpidemics(g).game;
 assert.equal(cityForOrigin('Мохенджо-Даро, долина Инда'),'mohenjo');assert.equal(cities.mohenjo.region,'Долина Инда');assert.equal(nativePolity('mohenjo'),'mesopotamia');assert.equal(route('nekhen','mohenjo').days,90);assert.ok(tradeBuyPriceAt(g,'mohenjo','grain')>0);assert.equal(historicalStateAt(g.year,'mohenjo'),null);
 g=buyGoods(g,'grain',3).game;const sent=dispatchCaravan(g,'mohenjo','grain',2);assert.equal(sent.error,undefined);g=sent.game;const trip=journeyWithCompanion(g,'mohenjo','p2');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.world.currentCity,'mohenjo');assert.equal(g.family.members.find(p=>p.id==='p2')?.currentCity,'mohenjo');assert.ok(g.achievements.visited.includes('mohenjo'));assert.equal(lifeEvents.find(e=>e.id==='nile')!.eligible(g),false);assert.equal(sellGoods(g,'grain',1).error,undefined);
 g={...g,world:{...g.world,epidemics:{...g.world.epidemics!,outbreaks:{...g.world.epidemics!.outbreaks,mohenjo:2}}}};g=epidemicsYear(g);assert.equal(g.world.epidemics?.outbreaks.mohenjo,1);assert.ok(decodeSave(encodeSave(g)));
});
test('reference and local event distinguish urban period from an always playable abstract settlement',()=>{
 const g=advance(createGame(),20*360,{events:false});const city={...g,world:{...g.world,currentCity:'mohenjo' as const}};assert.match(regionalPeriod(-3000,'mohenjo')!.description,/условно/);assert.match(regionalPeriod(-2500,'mohenjo')!.title,/цивилизация Инда/);assert.match(regionalPeriod(-1700,'mohenjo')!.title,/цивилизация Инда/);assert.match(regionalPeriod(-1699,'mohenjo')!.title,/После/);assert.equal(regionalPeriod(-1000,'mohenjo'),null);const event=lifeEvents.find(e=>e.id==='indus_craft')!;for(const y of [-2501,-1699])assert.equal(event.eligible({...city,year:y,character:{...city.character,bornYear:y-20}}),false);for(const y of [-2500,-1700])assert.equal(event.eligible({...city,year:y,character:{...city.character,bornYear:y-20}}),true);assert.ok(politiesAt(-2500).some(p=>p.id==='indus'));assert.ok(politiesAt(-1700).some(p=>p.id==='indus'));assert.ok(!politiesAt(-2501).some(p=>p.id==='indus'));assert.ok(!politiesAt(-1699).some(p=>p.id==='indus'));
});
test('exact eight-city legacy migrates city and disease fields without reconstructing past; invalid shapes rejected',()=>{
 const old:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));old.world.cities=old.world.cities.filter((c:any)=>c.id!=='mohenjo');old.world.cities.find((c:any)=>c.id==='thebes').population=2222;old.world.epidemics.outbreaks.thebes=2;delete old.world.epidemics.outbreaks.mohenjo;delete old.world.epidemics.lastResponse.mohenjo;
 const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.world.cities.length,cityIds.length);assert.equal(restored.world.cities.find(c=>c.id==='thebes')?.population,2222);assert.equal(restored.world.epidemics?.outbreaks.thebes,2);assert.equal(restored.world.epidemics?.outbreaks.mohenjo,0);assert.equal(restored.world.epidemics?.lastResponse.mohenjo,null);assert.ok(decodeSave(encodeSave(restored)));
 const broken=JSON.parse(JSON.stringify(old));delete broken.world.epidemics.outbreaks.thebes;assert.equal(decodeSave(JSON.stringify({version:1,game:broken})),null);const nine:any=JSON.parse(JSON.stringify(activateEpidemics(createGame()).game));delete nine.world.epidemics.outbreaks.mohenjo;assert.equal(decodeSave(JSON.stringify({version:1,game:nine})),null);
});
test('single travel into the Indus settlement is playable and retains state',()=>{let g=advance(createGame(),20*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};const result=journey(g,'mohenjo');assert.equal(result.error,undefined);assert.equal(result.game.world.currentCity,'mohenjo');assert.ok(decodeSave(encodeSave(result.game)));});
test('caravan reaches Indus market, returns revenue, and remains loadable throughout',()=>{
 let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=buyGoods(g,'grain',5).game;const sent=dispatchCaravan(g,'mohenjo','grain',5);assert.equal(sent.error,undefined);g=sent.game;assert.ok(decodeSave(encodeSave(g)));const before=g.character.wealth;g=advance(g,g.economy.caravan!.daysRemaining,{events:false});assert.equal(g.economy.caravan?.phase,'returning');const proceeds=g.economy.caravan!.proceeds;assert.ok(proceeds>0);g=decodeSave(encodeSave(g))!;g=advance(g,g.economy.caravan!.daysRemaining,{events:false});assert.equal(g.economy.caravan,null);assert.equal(g.character.wealth,before+proceeds);assert.ok(decodeSave(encodeSave(g)));
});
test('Indus reference milestone occurs once, is archived and persists across save',async()=>{
 const {historicalTimeline,newspaperEntries}=await import('./world');let g=advance(createGame(),20*360,{events:false});g={...g,year:-2501,day:360,character:{...g.character,bornYear:-2521}};g=advance(g,1,{events:false});assert.equal(g.entries.filter(e=>e.category==='ИСТОРИЧЕСКОЕ СОБЫТИЕ'&&e.text.includes('Городская цивилизация Инда')).length,1);assert.ok(historicalTimeline(-2500).some(e=>e.title==='Городская цивилизация Инда'));g=decodeSave(encodeSave(g))!;g=advance(g,360,{events:false});assert.equal(g.entries.filter(e=>e.text.includes('Городская цивилизация Инда')).length,1);assert.ok(g.world.newspapers.flatMap(p=>newspaperEntries(g,p)).some(e=>e.text.includes('Городская цивилизация Инда')));assert.ok(decodeSave(encodeSave(g)));
});
