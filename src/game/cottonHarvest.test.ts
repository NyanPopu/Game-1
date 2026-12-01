import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyAsset,nextAssetIncome,upgradeAsset} from './economy';
import {cottonHarvestError,harvestCotton} from './cottonHarvest';
import {fieldHarvestYield,harvestField} from './fieldHarvest';
import {harvestConditions} from './harvestConditions';
import {weaveCotton} from './cottonWeaving';
import {buyGoods,sellGoods,tradeSellPriceAt} from './trade';
import {dispatchCaravan} from './caravan';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';
import {newspaperEntries} from './world';
function setup():Game {let g=advance(createGame(),25*360,{events:false});g={...g,year:-2400,character:{...g.character,bornYear:-2425,wealth:2000,stats:{...g.character.stats,energy:100}},world:{...g.world,currentCity:'mohenjo'}};return buyAsset(g,'field').game;}
test('cotton is real cargo, shares annual field limit in both directions and does not mutate input',()=>{
 const g=setup(),before=JSON.stringify(g),yieldAmount=fieldHarvestYield(g.economy.assets[0],g),result=harvestCotton(g,1);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);const n=result.game;assert.equal(n.economy.cargo.cotton,yieldAmount);assert.equal(n.economy.cargo.grain,0);assert.equal(n.character.stats.energy,90);assert.equal(n.character.wealth,g.character.wealth);assert.equal(n.economy.assets[0].lastHarvestYear,g.year);assert.ok(harvestField(n,1).error);assert.ok(harvestCotton(n,1).error);assert.ok(harvestCotton(harvestField(g,1).game,1).error);assert.deepEqual(n.entries[0].personIds,[g.family.playerId]);assert.ok(decodeSave(encodeSave(n)));
});
test('cotton harvest follows existing weather cycle, field levels and cargo capacity',()=>{
 let g=setup();for(const year of [-2990,-2988,-2986,-2984,-2982,-2400]){const a={...g,year,character:{...g.character,bornYear:year-25}};assert.equal(harvestCotton(a,1).game.economy.cargo.cotton,Math.max(1,2+harvestConditions(year,'mohenjo').yieldShift));}
 for(let i=0;i<3;i++)g=upgradeAsset(g,1).game;assert.equal(harvestCotton(g,1).game.economy.cargo.cotton,fieldHarvestYield(g.economy.assets[0],g));const amount=fieldHarvestYield(g.economy.assets[0],g);const full={...g,economy:{...g.economy,cargo:{...g.economy.cargo,linen:31-amount}}};assert.ok(harvestCotton(full,1).error);assert.equal(harvestCotton(full,1).game,full);const fits={...g,economy:{...g.economy,cargo:{...g.economy.cargo,linen:30-amount}}};assert.equal(harvestCotton(fits,1).error,undefined);
});
test('validations and legacy location follow field rules without changing state on failure',()=>{
 const g=setup();const variants:[Game,number][]=[[{...g,year:-1000},1],[{...g,family:{...g.family,playerDeathYear:g.year}},1],[{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},1],[{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},1],[{...g,character:{...g.character,bornYear:g.year-11}},1],[{...g,world:{...g.world,currentCity:'ur'}},1],[{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},1],[{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},1],[g,999],[g,NaN],[{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'herd'}))}},1]];for(const [state,id] of variants){const result=harvestCotton(state,id);assert.ok(result.error);assert.equal(result.game,state);}
 const old={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};assert.equal(harvestCotton(old,1).error,undefined);assert.equal(harvestCotton(old,1).game.economy.assets[0].cityId,null);assert.equal(cottonHarvestError({...g,character:{...g.character,bornYear:g.year-12,bornDay:1}},1),undefined);
});
test('harvest-to-weaving-to-trade chain spends real cotton and survives journey and saves',()=>{
 let g=buyAsset(setup(),'workshop').game;g=harvestCotton(g,1).game;const raw=g.economy.cargo.cotton;g=decodeSave(encodeSave(g))!;g=weaveCotton(g,2).game;assert.equal(g.economy.cargo.cotton,raw-1);assert.equal(g.economy.cargo.cottonCloth,2);g=journey(g,'ur').game;const price=tradeSellPriceAt(g,'ur','cottonCloth'),before=g.character.wealth;g=sellGoods(g,'cottonCloth',2).game;assert.equal(g.character.wealth,before+2*price);assert.ok(g.entries.some(e=>e.category==='УРОЖАЙ'&&e.text.includes('хлопка')));assert.ok(decodeSave(encodeSave(g)));
});
test('fields have independent limits; passive income, archive, inherited limit and later years work',()=>{
 let g=buyAsset(setup(),'field').game;g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===heir?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};const income=nextAssetIncome(g).total;g=harvestCotton(g,1).game;assert.equal(harvestCotton(g,2).error,undefined);const harvested=g.economy.cargo.cotton;const annual=advance(g,360,{events:false});assert.equal(annual.character.wealth,g.character.wealth+income);assert.ok(newspaperEntries(annual,annual.world.newspapers.at(-1)!).some(e=>e.category==='УРОЖАЙ'&&e.text.includes('хлопка')));assert.equal(cottonHarvestError(annual,1),undefined);
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(g.economy.cargo.cotton,harvested);assert.ok(harvestCotton(g,1).error);assert.ok(harvestField(g,1).error);assert.ok(g.entries.some(e=>e.personIds?.includes('p1')&&e.text.includes('урожай хлопка')));
});
test('harvested cotton is usable by caravans and the unsupported era freezes collection without destroying cargo',()=>{
 let g=harvestCotton(setup(),1).game;const sent=dispatchCaravan(g,'ur','cotton',1);assert.equal(sent.error,undefined);let n=advance(sent.game,sent.game.economy.caravan!.daysRemaining,{events:false});assert.equal(n.economy.caravan?.phase,'returning');assert.ok(decodeSave(encodeSave(n)));g={...g,year:-1000};assert.ok(harvestCotton(g,1).error);assert.ok(g.economy.cargo.cotton>0);
});
