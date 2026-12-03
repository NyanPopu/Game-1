import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyAsset,upgradeAsset,nextAssetIncome} from './economy';
import {harvestFlax,harvestCotton,flaxHarvestError} from './cottonHarvest';
import {harvestField,fieldHarvestYield} from './fieldHarvest';
import {weaveLinen} from './cottonWeaving';
import {sellGoods,tradeSellPriceAt} from './trade';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
import {newspaperEntries} from './world';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};return buyAsset(g,'field').game;}
test('flax is real cargo; field limit is shared with grain and cotton',()=>{
 const g=setup(),before=JSON.stringify(g),amount=fieldHarvestYield(g.economy.assets[0],g),r=harvestFlax(g,1);assert.equal(r.error,undefined);assert.equal(JSON.stringify(g),before);assert.equal(r.game.economy.cargo.linen,amount);assert.equal(r.game.economy.cargo.cotton,0);assert.equal(r.game.economy.cargo.grain,0);assert.equal(r.game.character.stats.energy,90);assert.equal(r.game.character.wealth,g.character.wealth);assert.ok(harvestCotton(r.game,1).error);assert.ok(harvestField(r.game,1).error);assert.ok(harvestFlax(harvestField(g,1).game,1).error);assert.ok(harvestFlax(harvestCotton(g,1).game,1).error);assert.deepEqual(r.game.entries[0].personIds,[g.family.playerId]);assert.ok(decodeSave(encodeSave(r.game)));
});
test('levels, weather, cargo space, unknown location and separate field limits',()=>{
 let g=setup();for(const year of [-2990,-2988,-2986,-2984,-2982,-2400]){const a={...g,year,character:{...g.character,bornYear:year-25}};assert.equal(harvestFlax(a,1).game.economy.cargo.linen,fieldHarvestYield(a.economy.assets[0],a));}for(let i=0;i<3;i++)g=upgradeAsset(g,1).game;const amount=fieldHarvestYield(g.economy.assets[0],g);const bad={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:31-amount}}};assert.ok(harvestFlax(bad,1).error);assert.equal(harvestFlax(bad,1).game,bad);const good={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:30-amount}}};assert.equal(harvestFlax(good,1).error,undefined);
 g=setup();g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};assert.equal(harvestFlax(g,1).game.economy.assets[0].cityId,null);g=buyAsset(g,'field').game;g=harvestFlax(g,1).game;assert.equal(harvestCotton(g,2).error,undefined);
});
test('guards malformed targets, dead characters, pending events, age, era, place and energy',()=>{
 const g=setup();const variants:[Game,number][]=[[{...g,year:-1000},1],[{...g,family:{...g.family,playerDeathYear:g.year}},1],[{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},1],[{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},1],[{...g,character:{...g.character,bornYear:g.year-11}},1],[{...g,world:{...g.world,currentCity:'ur'}},1],[{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},1],[{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},1],[g,999],[g,NaN],[{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'herd'}))}},1]];for(const [state,id] of variants){const result=harvestFlax(state,id);assert.ok(result.error);assert.equal(result.game,state);}assert.equal(flaxHarvestError({...g,character:{...g.character,bornYear:g.year-12,bornDay:1}},1),undefined);
});
test('flax to woven cloth to trade; history, annual income and inheritance persist',()=>{
 let g=buyAsset(setup(),'workshop').game;g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===heir?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};const income=nextAssetIncome(g).total;g=harvestFlax(g,1).game;const raw=g.economy.cargo.linen;g=decodeSave(encodeSave(g))!;g=weaveLinen(g,2).game;assert.equal(g.economy.cargo.linen,raw-1);assert.equal(g.economy.cargo.linenCloth,2);
 let annual=advance(g,360,{events:false});assert.equal(annual.character.wealth,g.character.wealth+income);assert.ok(newspaperEntries(annual,annual.world.newspapers.at(-1)!).some(e=>e.category==='УРОЖАЙ'&&e.text.includes('льна')));assert.equal(flaxHarvestError(annual,1),undefined);
 let trading=journey(g,'ur').game;const price=tradeSellPriceAt(trading,'ur','linenCloth'),funds=trading.character.wealth;trading=sellGoods(trading,'linenCloth',2).game;assert.equal(trading.character.wealth,funds+price*2);assert.ok(decodeSave(encodeSave(trading)));
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.equal(g.economy.cargo.linenCloth,2);assert.ok(harvestFlax(g,1).error);assert.ok(weaveLinen(g,2).error);assert.ok(g.entries.some(e=>e.personIds?.includes('p1')&&e.text.includes('урожай льна')));
});
