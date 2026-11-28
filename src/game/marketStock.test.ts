import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyGoods,sellGoods,sellAllCargo,maxTradeQuantity,tradeBuyPriceAt,cargoPlan} from './trade';
import {initialStock,stockAt} from './marketStock';
import {decodeSave,encodeSave} from './storage';
function setup():Game{let g=advance(createGame(),20*360,{events:false});return {...g,character:{...g.character,wealth:5000,stats:{...g.character.stats,energy:100}}};}
function stock(g:Game,city:'nekhen'|'uruk',value:number):Game{return {...g,world:{...g.world,cities:g.world.cities.map(c=>c.id===city?{...c,marketStock:{...initialStock(),grain:value}}:c)}};}
test('purchases and sales mutate only local stock and shift later prices, without mutation',()=>{
 let g=setup();const before=JSON.stringify(g),oldPrice=tradeBuyPriceAt(g,'nekhen','grain');const buy=buyGoods(g,'grain',30);assert.equal(buy.error,undefined);g=buy.game;assert.equal(JSON.stringify(setup()),before);assert.equal(stockAt(g,'nekhen','grain'),10);assert.equal(stockAt(g,'uruk','grain'),40);assert.equal(tradeBuyPriceAt(g,'nekhen','grain'),oldPrice+2);
 const result=sellGoods(g,'grain',10);assert.equal(result.error,undefined);assert.equal(stockAt(result.game,'nekhen','grain'),20);assert.equal(result.game.character.wealth-g.character.wealth,10*Math.floor((oldPrice+2)*.8));assert.equal(tradeBuyPriceAt(result.game,'nekhen','grain'),oldPrice+1);assert.equal(decodeSave(encodeSave(result.game))?.world.cities[0].marketStock?.grain,20);
});
test('buy and sell respect finite market inventory and all-cargo sales remain atomic',()=>{
 let g=stock(setup(),'nekhen',2);assert.equal(maxTradeQuantity(g,'grain','buy'),2);assert.ok(buyGoods(g,'grain',3).error);g=buyGoods(g,'grain',2).game;assert.equal(stockAt(g,'nekhen','grain'),0);assert.ok(buyGoods(g,'grain',1).error);
 g=stock(g,'nekhen',99);assert.equal(maxTradeQuantity(g,'grain','sell'),1);assert.ok(sellGoods(g,'grain',2).error);const all=sellAllCargo(g);assert.ok(all.error);assert.equal(all.game,g);assert.equal(sellGoods(g,'grain',1).game.world.cities[0].marketStock?.grain,100);
});
test('recorded stocks recover toward equilibrium only during supported years',()=>{
 let g=stock(setup(),'nekhen',10);g={...g,day:360};const next=advance(g,1,{events:false});assert.equal(stockAt(next,'nekhen','grain'),13);assert.equal(stockAt(next,'uruk','grain'),40);const high=advance({...stock(g,'nekhen',99),day:360},1,{events:false});assert.equal(stockAt(high,'nekhen','grain'),96);
 const late={...stock(g,'nekhen',10),year:-1001,day:360,character:{...g.character,bornYear:-1020}};assert.equal(stockAt(advance(late,1,{events:false}),'nekhen','grain'),10);
});
test('destination forecast considers market capacity, and cargo sales move stock at destination',()=>{
 let g=setup();g=buyGoods(g,'grain',10).game;g=stock(g,'uruk',95);assert.equal(cargoPlan(g,'uruk').capacityAvailable,false);assert.equal(cargoPlan(g,'uruk').available,false);g=journey(g,'uruk').game;assert.ok(sellAllCargo(g).error);g=sellGoods(g,'grain',5).game;assert.equal(stockAt(g,'uruk','grain'),100);
});
test('legacy inventories remain unrecorded until needed, malformed market stocks are rejected',()=>{
 const g=setup();const old=decodeSave(encodeSave(g))!;assert.equal(old.world.cities[0].marketStock,undefined);assert.equal(stockAt(old,'nekhen','grain'),40);
 for(const invalid of [{grain:1},{...initialStock(),grain:101},{...initialStock(),grain:-1},{...initialStock(),grain:1.5},{...initialStock(),clay:'4'}]){const raw:any=JSON.parse(JSON.stringify(g));raw.world.cities[0].marketStock=invalid;assert.equal(decodeSave(JSON.stringify({version:1,game:raw})),null);}
});
