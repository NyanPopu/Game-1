import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {buyAsset} from './economy';
import {buyGoods,sellGoods,sellAllCargo,cargoSize,cargoPlan,tradeBuyPrice,tradeSellPrice} from './trade';
import {produceFromAsset} from './assetProduction';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';

function setup(){let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};return buyAsset(g,'workshop').game;}
test('old cargo migrates to zero clay without changing existing goods; bad shapes are rejected',()=>{
 const g=setup(),old:any=JSON.parse(JSON.stringify(g));old.economy.cargo={grain:2,linen:3,pottery:4};
 for(const raw of [JSON.stringify({version:1,game:old}),encodeSave(old)])assert.deepEqual(decodeSave(raw)?.economy.cargo,{grain:2,linen:3,pottery:4,clay:0,cotton:0,cottonCloth:0,linenCloth:0});
 for(const bad of [{grain:0,linen:0,pottery:0,clay:-1},{grain:0,linen:0,pottery:0,clay:1.5},{grain:0,linen:0,extra:0},{grain:0,linen:0,pottery:0,clay:0,extra:0}]){old.economy.cargo=bad;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});
test('workshop consumes actual clay and requires space after input is consumed',()=>{
 let g=setup();const id=g.economy.assets[0].id;assert.ok(produceFromAsset(g,id).error);assert.equal(produceFromAsset(g,id).game,g);
 g=buyGoods(g,'clay',1).game;g=buyGoods(g,'grain',28).game;assert.equal(cargoSize(g),29);const result=produceFromAsset(g,id);assert.equal(result.error,undefined);assert.equal(cargoSize(result.game),30);assert.equal(result.game.economy.cargo.clay,0);assert.equal(result.game.economy.cargo.pottery,2);assert.equal(g.economy.cargo.clay,1);
 const blocked=buyGoods(g,'grain',1).game;assert.equal(cargoSize(blocked),30);assert.ok(produceFromAsset(blocked,id).error);assert.equal(produceFromAsset(blocked,id).game,blocked);
});
test('clay trades at local prices and is included in forecasts and bulk sales',()=>{
 let g=setup();const buy=tradeBuyPrice(g,'clay'),before=g.character.wealth;g=buyGoods(g,'clay',3).game;assert.equal(g.character.wealth,before-3*buy);assert.equal(g.economy.cargo.clay,3);
 const sell=tradeSellPrice(g,'clay');assert.equal(cargoPlan(g,g.world.currentCity).revenue,3*sell);const after=sellGoods(g,'clay',1).game;assert.equal(after.character.wealth,g.character.wealth+sell);
 const total=after.character.wealth;const sold=sellAllCargo(after).game;assert.equal(sold.character.wealth,total+2*sell);assert.equal(sold.economy.cargo.clay,0);
});
test('clay can be transported and inherited alongside finished pottery',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g=buyGoods(g,'clay',3).game;g=produceFromAsset(g,g.economy.assets[0].id).game;
 const moved=journey(g,'uruk');assert.equal(moved.error,undefined);g=moved.game;assert.equal(g.economy.cargo.clay,2);assert.equal(g.economy.cargo.pottery,2);
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.equal(g.economy.cargo.clay,2);assert.equal(g.economy.cargo.pottery,2);
});
