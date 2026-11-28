import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame} from './engine';
import {assetIncome,buyAsset,price,saleValue,sellAsset,upgradeAsset,upgradeCost} from './economy';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';

const advanceSafe=(g:ReturnType<typeof createGame>,days:number)=>advance(g,days,{events:false});
function setup(){let g=advanceSafe(createGame(),25*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};return buyAsset(g,'field').game;}

test('upgrades charge resources, raise annual income and affect resale; max level is enforced',()=>{
 let g=setup();const id=g.economy.assets[0].id;const initial=g;
 for(let i=0;i<3;i++){
  const old=g,cost=upgradeCost(g.economy.assets[0]);const result=upgradeAsset(g,id);assert.equal(result.error,undefined);g=result.game;
  assert.equal(g.character.wealth,old.character.wealth-cost);assert.equal(g.character.stats.energy,old.character.stats.energy-10);
  assert.equal(g.economy.assets[0].level,i+1);assert.equal(assetIncome(g,g.economy.assets[0]),3+2*(i+1));
 }
 assert.equal(initial.economy.assets[0].level,0);assert.ok(upgradeAsset(g,id).error);
 const before=g.character.wealth;g=advanceSafe(g,360);assert.equal(g.character.wealth,before+9);
 const expected=Math.floor((price(g,'field')+15+30+45)*.6);assert.equal(saleValue(g,g.economy.assets[0]),expected);
 const sold=sellAsset(g,id);assert.equal(sold.game.character.wealth,g.character.wealth+expected);
});
test('upgrade validates location, funds, energy, life, event and supported era without mutation',()=>{
 const g=setup(),id=g.economy.assets[0].id;
 const cases=[
  {...g,world:{...g.world,currentCity:'uruk' as const}},
  {...g,character:{...g.character,wealth:0}},
  {...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},
  {...g,family:{...g.family,playerDeathYear:g.year}},
  {...g,events:{...g.events,pending:{id:'test',year:g.year}}},
  {...g,year:-1000},
 ];
 for(const state of cases){const result=upgradeAsset(state,id);assert.ok(result.error);assert.equal(result.game,state);}
 assert.ok(upgradeAsset(g,999).error);
});
test('upgrades survive inheritance and save/load; legacy levels migrate and invalid levels are rejected',()=>{
 let g=setup();const id=g.economy.assets[0].id;g=upgradeAsset(g,id).game;g=adoptChild(g).game;const heir=heirs(g)[0];
 g=advanceSafe(g,100*360);assert.notEqual(g.family.playerDeathYear,null);g=inherit(g,heir.id).game;
 assert.equal(g.economy.assets[0].level,1);assert.equal(decodeSave(encodeSave(g))?.economy.assets[0].level,1);
 const old:any=JSON.parse(JSON.stringify(g));delete old.economy.assets[0].level;delete old.economy.assets[0].cityId;
 let restored=decodeSave(JSON.stringify({version:1,game:old}))!;assert.equal(restored.economy.assets[0].level,0);assert.equal(restored.economy.assets[0].cityId,null);
 restored={...restored,character:{...restored.character,wealth:1000,stats:{...restored.character.stats,energy:100}}};assert.equal(upgradeAsset(restored,id).game.economy.assets[0].level,1);
 for(const level of [-1,4,1.5,null,'1']){old.economy.assets[0].level=level;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});

test('property income breakdown matches upgrades and location-specific public markets',async()=>{
 const {assetIncomeParts}=await import('./economy');const {improveCity}=await import('./cityDevelopment');
 let g=advanceSafe(createGame(),18*360);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 g=improveCity(g,'nekhen','market').game;g=buyAsset(g,'field').game;let a=g.economy.assets[0];assert.deepEqual(assetIncomeParts(g,a),{base:3,improvements:0,market:1,total:4});
 g=upgradeAsset(g,a.id).game;a=g.economy.assets[0];assert.deepEqual(assetIncomeParts(g,a),{base:3,improvements:2,market:1,total:6});
 assert.deepEqual(assetIncomeParts(g,{...a,cityId:null}),{base:3,improvements:2,market:0,total:5});
});

test('legacy property can be explicitly registered without fabricating its old location',async()=>{
 const {registerAssetLocation,assetIncomeParts}=await import('./economy');const {improveCity}=await import('./cityDevelopment');
 let g=setup();const id=g.economy.assets[0].id;g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};g=improveCity(g,'nekhen','market').game;
 const before=g,registered=registerAssetLocation(g,id);assert.equal(registered.error,undefined);g=registered.game;
 assert.equal(before.economy.assets[0].cityId,null);assert.equal(g.economy.assets[0].cityId,'nekhen');assert.equal(g.character.wealth,before.character.wealth-5);assert.equal(g.character.stats.energy,before.character.stats.energy-5);
 assert.equal(assetIncomeParts(g,g.economy.assets[0]).market,1);assert.match(g.entries[0].text,/Предыдущее местоположение неизвестно/);assert.ok(registerAssetLocation(g,id).error);
 g=decodeSave(encodeSave(g))!;assert.equal(g.economy.assets[0].cityId,'nekhen');assert.ok(sellAsset({...g,world:{...g.world,currentCity:'uruk'}},id).error);
});
test('registration enforces eligibility and leaves state unchanged on failure',async()=>{
 const {registerAssetLocation}=await import('./economy');const base=setup(),id=base.economy.assets[0].id;const g={...base,economy:{...base.economy,assets:base.economy.assets.map(a=>({...a,cityId:null}))}};
 for(const state of [{...g,character:{...g.character,wealth:4}},{...g,character:{...g.character,stats:{...g.character.stats,energy:4}}},{...g,character:{...g.character,bornYear:g.year-10}},{...g,year:-1000},{...g,family:{...g.family,playerDeathYear:g.year}},{...g,events:{...g.events,pending:{id:'test',year:g.year}}}]){const result=registerAssetLocation(state,id);assert.ok(result.error);assert.equal(result.game,state)}
 assert.ok(registerAssetLocation(g,999).error);assert.ok(registerAssetLocation({...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},id).error);
});

test('legacy registration persists through inheritance and changes only future income',async()=>{
 const {registerAssetLocation,nextAssetIncome}=await import('./economy');const {improveCity}=await import('./cityDevelopment');let g=setup();
 const old:any=JSON.parse(JSON.stringify(g));delete old.economy.assets[0].cityId;g=decodeSave(JSON.stringify({version:1,game:old}))!;
 g=improveCity(g,'nekhen','market').game;const id=g.economy.assets[0].id,prior=g.entries.slice(),base=nextAssetIncome(g).total;
 g=registerAssetLocation(g,id).game;assert.equal(nextAssetIncome(g).total,base+1);assert.deepEqual(g.entries.slice(1),prior);
 g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;
 assert.equal(g.economy.assets[0].cityId,'nekhen');assert.equal(nextAssetIncome(g).total,base+1);assert.ok(g.entries.some(e=>e.text.includes('Предыдущее местоположение неизвестно')));
});
