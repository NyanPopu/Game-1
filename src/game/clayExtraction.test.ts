import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyAsset,nextAssetIncome,upgradeAsset,sellAsset} from './economy';
import {clayExtractionError,extractClay} from './clayExtraction';
import {produceFromAsset,productionError} from './assetProduction';
import {sellGoods,tradeSellPriceAt} from './trade';
import {dispatchCaravan} from './caravan';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
import {newspaperEntries} from './world';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};return buyAsset(g,'clayPit').game;}
test('distinct asset produces real clay, uses energy and is protected from generic pottery production',()=>{
 const g=setup(),before=JSON.stringify(g),r=extractClay(g,1);assert.equal(r.error,undefined);assert.equal(JSON.stringify(g),before);assert.equal(r.game.economy.cargo.clay,2);assert.equal(r.game.economy.cargo.pottery,0);assert.equal(r.game.character.stats.energy,90);assert.equal(r.game.character.wealth,g.character.wealth);assert.equal(r.game.economy.assets[0].lastProductionYear,g.year);assert.ok(extractClay(r.game,1).error);assert.ok(productionError(g,1));assert.equal(produceFromAsset(g,1).game,g);assert.deepEqual(r.game.entries[0].personIds,[g.family.playerId]);assert.ok(decodeSave(encodeSave(r.game)));
});
test('asset upgrades affect output and space; separate deposits and legacy locations have independent limits',()=>{
 for(let level=0;level<=3;level++){let g=setup();for(let i=0;i<level;i++)g=upgradeAsset(g,1).game;assert.equal(extractClay(g,1).game.economy.cargo.clay,2+level);}
 let g=setup();g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:29}}};assert.ok(extractClay(g,1).error);assert.equal(extractClay(g,1).game,g);g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:28}}};assert.equal(extractClay(g,1).error,undefined);
 g=setup();g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};assert.equal(extractClay(g,1).game.economy.assets[0].cityId,null);g=buyAsset(g,'clayPit').game;g=extractClay(g,1).game;assert.equal(extractClay(g,2).error,undefined);
});
test('death, pending events, age, era, location, energy and invalid ids fail atomically',()=>{
 const g=setup(),variants:[Game,number][]=[[{...g,year:-1000},1],[{...g,family:{...g.family,playerDeathYear:g.year}},1],[{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},1],[{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},1],[{...g,character:{...g.character,bornYear:g.year-11}},1],[{...g,world:{...g.world,currentCity:'ur'}},1],[{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},1],[{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},1],[g,999],[g,NaN],[{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'workshop'}))}},1]];for(const [state,id] of variants){const before=JSON.stringify(state),r=extractClay(state,id);assert.ok(r.error);assert.equal(r.game,state);assert.equal(JSON.stringify(state),before);}assert.equal(clayExtractionError({...g,character:{...g.character,bornYear:g.year-12,bornDay:1}},1),undefined);
});
test('clay becomes pottery using an independent workshop and sells after journey',()=>{
 let g=buyAsset(setup(),'workshop').game;g=extractClay(g,1).game;g=decodeSave(encodeSave(g))!;g=produceFromAsset(g,2).game;assert.equal(g.economy.cargo.clay,1);assert.equal(g.economy.cargo.pottery,2);assert.ok(extractClay(g,1).error);assert.ok(produceFromAsset(g,2).error);g=journey(g,'ur').game;const price=tradeSellPriceAt(g,'ur','pottery'),wealth=g.character.wealth;g=sellGoods(g,'pottery',2).game;assert.equal(g.character.wealth,wealth+price*2);assert.ok(decodeSave(encodeSave(g)));
});
test('caravans, passive income, archive and succession preserve the extraction lifecycle',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===heir?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};const income=nextAssetIncome(g).total;g=extractClay(g,1).game;let caravan=dispatchCaravan(g,'ur','clay',1).game;caravan=advance(caravan,caravan.economy.caravan!.daysRemaining,{events:false});assert.equal(caravan.economy.caravan?.phase,'returning');assert.ok(decodeSave(encodeSave(caravan)));const annual=advance(g,360,{events:false});assert.equal(annual.character.wealth,g.character.wealth+income);assert.ok(newspaperEntries(annual,annual.world.newspapers.at(-1)!).some(e=>e.category==='ДОБЫЧА'));assert.equal(clayExtractionError(annual,1),undefined);
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(g.economy.cargo.clay,2);assert.ok(extractClay(g,1).error);assert.ok(g.entries.some(e=>e.personIds?.includes('p1')&&e.category==='ДОБЫЧА'));
});
test('asset sale, frozen era and strict save validation keep old saves and reject forged extraction data',()=>{
 const g=setup();assert.ok(decodeSave(encodeSave(g)));const sold=sellAsset(g,1);assert.equal(sold.error,undefined);assert.equal(sold.game.economy.assets.length,0);let n=extractClay(g,1).game;n={...n,year:-1000};assert.ok(extractClay(n,1).error);assert.equal(n.economy.cargo.clay,2);assert.ok(decodeSave(encodeSave(n)));
 for(const invalid of [0,g.year+1,g.year-1,1.5,null,'x']){const raw:any=JSON.parse(JSON.stringify(g));raw.economy.assets[0].lastProductionYear=invalid;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}const raw:any=JSON.parse(JSON.stringify(g));raw.economy.assets[0].lastHarvestYear=g.year;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);
});
