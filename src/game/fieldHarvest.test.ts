import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {buyAsset} from './economy';
import {decodeSave,encodeSave} from './storage';

function setup(){let g=advance(createGame(),18*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};return buyAsset(g,'field').game;}
test('legacy fields omit harvest history; invalid harvest years are rejected',()=>{
 const g=setup(),old:any=JSON.parse(JSON.stringify(g));delete old.economy.assets[0].lastHarvestYear;
 assert.ok(decodeSave(JSON.stringify({version:1,game:old})));assert.ok(decodeSave(encodeSave(g)));
 for(const invalid of [0,g.year+1,g.year-1,1.5,null,'x']){old.economy.assets[0].lastHarvestYear=invalid;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
 old.economy.assets[0].lastHarvestYear=g.year;assert.ok(decodeSave(JSON.stringify({version:1,game:old})));old.economy.assets[0].kind='herd';assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});

test('harvest adds actual grain, charges energy, records a per-field annual limit',async()=>{
 const {harvestField}=await import('./fieldHarvest');const g=setup(),id=g.economy.assets[0].id,before=JSON.stringify(g);
 const result=harvestField(g,id);assert.equal(result.error,undefined);const next=result.game;
 assert.equal(JSON.stringify(g),before);assert.equal(next.economy.cargo.grain,2);assert.equal(next.character.stats.energy,g.character.stats.energy-10);assert.equal(next.economy.assets[0].lastHarvestYear,g.year);assert.deepEqual(next.entries[0].personIds,[g.family.playerId]);
 assert.ok(harvestField(next,id).error);assert.equal(harvestField(next,id).game,next);
});

test('4: deceased player and zero health cannot harvest',async()=>{
 const {harvestField}=await import('./fieldHarvest');const g=setup(),id=g.economy.assets[0].id;
 for(const state of [{...g,family:{...g.family,playerDeathYear:g.year}},{...g,character:{...g.character,stats:{...g.character.stats,health:0}}}]){assert.ok(harvestField(state,id).error);assert.equal(harvestField(state,id).game,state);}
});

test('5: minimum age is enforced',async()=>{
 const {harvestField}=await import('./fieldHarvest');const g=setup(),id=g.economy.assets[0].id;const young={...g,character:{...g.character,bornYear:g.year-11}};
 assert.ok(harvestField(young,id).error);assert.equal(harvestField(young,id).game,young);
});

test('6: remote fields require player to visit the site',async()=>{
 const {harvestField}=await import('./fieldHarvest');const g=setup(),id=g.economy.assets[0].id;const remote={...g,world:{...g.world,currentCity:'uruk' as const}};
 assert.ok(harvestField(remote,id).error);assert.equal(harvestField(remote,id).game,remote);
});

test('7: pending choices block harvest without modifying the game',async()=>{
 const {harvestField}=await import('./fieldHarvest');const g=setup(),id=g.economy.assets[0].id;const blocked={...g,events:{...g.events,pending:{id:'festival',year:g.year}}};
 assert.ok(harvestField(blocked,id).error);assert.equal(harvestField(blocked,id).game,blocked);
});

test('8: harvesting needs ten energy and never spends supplies',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();const id=g.economy.assets[0].id;const low={...g,character:{...g.character,stats:{...g.character.stats,energy:9}}};assert.ok(harvestField(low,id).error);
 g={...g,character:{...g.character,stats:{...g.character.stats,energy:10}}};const harvested=harvestField(g,id).game;assert.equal(harvested.character.stats.energy,0);assert.equal(harvested.character.wealth,g.character.wealth);
});

test('9: output rises with field improvements and matches the preview',async()=>{
 const {harvestField,fieldHarvestYield}=await import('./fieldHarvest');const {upgradeAsset}=await import('./economy');let g=setup();const id=g.economy.assets[0].id;
 for(let level=0;level<=3;level++){const field=g.economy.assets[0];assert.equal(fieldHarvestYield(field),2+level);assert.equal(harvestField(g,id).game.economy.cargo.grain,2+level);if(level<3)g=upgradeAsset(g,id).game;}
});

test('10: harvest requires space for the complete output, without partial harvest',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {buyGoods}=await import('./trade');let g=setup();const id=g.economy.assets[0].id;g=buyGoods(g,'linen',29).game;assert.ok(harvestField(g,id).error);assert.equal(harvestField(g,id).game,g);
 g=buyGoods(setup(),'linen',28).game;assert.equal(harvestField(g,id).game.economy.cargo.grain,2);
});

test('11: unsupported eras reject harvest without altering saved grain',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();g={...g,year:-1000};const result=harvestField(g,g.economy.assets[0].id);assert.ok(result.error);assert.equal(result.game,g);
});

test('12: missing, ambiguous and non-field assets are rejected',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();const a=g.economy.assets[0];assert.ok(harvestField(g,999).error);
 const duplicate={...g,economy:{...g.economy,assets:[a,a]}};assert.ok(harvestField(duplicate,a.id).error);assert.equal(harvestField(duplicate,a.id).game,duplicate);
 g=buyAsset(g,'herd').game;assert.ok(harvestField(g,g.economy.assets[1].id).error);
});

test('13: two fields have independent yearly limits',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();g=buyAsset(g,'field').game;const [first,second]=g.economy.assets;
 g=harvestField(g,first.id).game;assert.ok(harvestField(g,first.id).error);assert.equal(harvestField(g,second.id).error,undefined);
 g=harvestField(g,second.id).game;assert.equal(g.economy.cargo.grain,4);
});

test('14: annual limit resets at the next year',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();const id=g.economy.assets[0].id;g=harvestField(g,id).game;g=advance(g,360,{events:false});assert.equal(harvestField(g,id).error,undefined);
});

test('15: same-year limit survives save and load',async()=>{
 const {harvestField}=await import('./fieldHarvest');let g=setup();const id=g.economy.assets[0].id;g=harvestField(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.economy.assets[0].lastHarvestYear,g.year);assert.ok(harvestField(g,id).error);
});

test('16: legacy fields without a location remain usable locally without inventing history',async()=>{
 const {harvestField}=await import('./fieldHarvest');const base=setup(),id=base.economy.assets[0].id;const g={...base,economy:{...base.economy,assets:base.economy.assets.map(a=>({...a,cityId:null}))}};
 const result=harvestField(g,id);assert.equal(result.error,undefined);assert.equal(result.game.economy.assets[0].cityId,null);
});

test('17: field yield survives inheritance and retains the same-year limit',async()=>{
 const {harvestField,fieldHarvestYield}=await import('./fieldHarvest');const {adoptChild,heirs,inherit}=await import('./family');let g=setup();const id=g.economy.assets[0].id;
 g=advance(g,7*360,{events:false});g=adoptChild(g).game;const heir=heirs(g)[0].id;const amount=fieldHarvestYield(g.economy.assets[0],g);g=harvestField(g,id).game;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.economy.cargo.grain,amount);assert.equal(g.economy.assets[0].lastHarvestYear,g.year);assert.ok(harvestField(g,id).error);
});

test('18: harvested grain changes cargo-dependent journey quote and travels normally',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {journeyQuote}=await import('./world');const {journey}=await import('./engine');let g=setup(),id=g.economy.assets[0].id;
 g=harvestField(g,id).game;const quote=journeyQuote(g,'uruk');assert.equal(quote.cargo,2);assert.equal(quote.extra.cost,4);
 g=journey(g,'uruk').game;assert.equal(g.world.currentCity,'uruk');assert.equal(g.economy.cargo.grain,2);assert.ok(harvestField(g,id).error);
});

test('19: harvested grain sells for actual local trade price',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {sellGoods,tradeSellPrice}=await import('./trade');let g=setup();g=harvestField(g,g.economy.assets[0].id).game;
 const wealth=g.character.wealth,price=tradeSellPrice(g,'grain');g=sellGoods(g,'grain',2).game;assert.equal(g.character.wealth,wealth+2*price);assert.equal(g.economy.cargo.grain,0);
});

test('20: harvested grain can be eaten through the normal cargo meal action',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {perform}=await import('./engine');let g=setup();g=harvestField(g,g.economy.assets[0].id).game;
 const supplies=g.character.wealth;g=perform(g,'eat_grain').game;assert.equal(g.economy.cargo.grain,1);assert.equal(g.character.wealth,supplies);
});

test('21: manual harvesting does not replace annual passive income',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {nextAssetIncome}=await import('./economy');let g=setup();const forecast=nextAssetIncome(g).total;
 g=harvestField(g,g.economy.assets[0].id).game;const wealth=g.character.wealth;g=advance(g,360,{events:false});assert.equal(g.character.wealth,wealth+forecast);assert.equal(g.economy.cargo.grain,2);
});

test('22: harvest history is found by person and retained in the annual archive',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {newspaperEntries}=await import('./world');const {filterChronicle}=await import('./chronicle');let g=setup();g=harvestField(g,g.economy.assets[0].id).game;
 const found=filterChronicle(g.entries,{query:'',category:'УРОЖАЙ',personId:g.family.playerId,includeDaily:false});assert.equal(found.length,1);
 g=advance(g,360,{events:false});g=decodeSave(encodeSave(g))!;assert.ok(newspaperEntries(g,g.world.newspapers.at(-1)!).some(e=>e.category==='УРОЖАЙ'));
});

test('23: leaving the supported era preserves field harvest and cargo but freezes new use',async()=>{
 const {harvestField,fieldHarvestYield}=await import('./fieldHarvest');let g=setup(),id=g.economy.assets[0].id;g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020}};const amount=fieldHarvestYield(g.economy.assets[0],g);g=harvestField(g,id).game;g=advance(g,1,{events:false});
 assert.equal(g.economy.cargo.grain,amount);assert.equal(g.economy.assets[0].lastHarvestYear,-1001);assert.ok(harvestField(g,id).error);assert.ok(decodeSave(encodeSave(g)));
});

test('25: old checksummed save migrates, harvests, improves and keeps yearly limit',async()=>{
 const {harvestField}=await import('./fieldHarvest');const {upgradeAsset}=await import('./economy');const old:any=JSON.parse(JSON.stringify(setup()));delete old.economy.assets[0].lastHarvestYear;
 let g=decodeSave(encodeSave(old))!;const id=g.economy.assets[0].id;g=harvestField(g,id).game;g=upgradeAsset(g,id).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.economy.assets[0].level,1);assert.equal(g.economy.assets[0].lastHarvestYear,g.year);assert.ok(harvestField(g,id).error);assert.ok(g.entries.some(e=>e.category==='УРОЖАЙ'));
});
