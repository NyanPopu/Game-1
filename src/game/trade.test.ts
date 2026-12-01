import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advance,createGame,journey} from './engine';
import {adoptChild,heirs,inherit} from './family';
import {buyGoods,cargoSize,sellGoods,tradeBuyPrice,tradeSellPrice} from './trade';
import {decodeSave,encodeSave} from './storage';

const age=(years:number)=>advance(createGame(),years*360,{events:false});
test('goods can be carried to another city and sold at local prices after travel costs',()=>{
 let g=age(18);g={...g,character:{...g.character,wealth:200,stats:{...g.character.stats,energy:100}}};
 assert.equal(tradeBuyPrice(g,'grain'),6);g=buyGoods(g,'grain',5).game;assert.equal(g.character.wealth,170);assert.equal(cargoSize(g),5);
 const trip=journey(g,'uruk');assert.equal(trip.error,undefined);g=trip.game;assert.equal(g.character.wealth,154);assert.equal(g.economy.cargo.grain,5);
 assert.equal(tradeSellPrice(g,'grain'),10);g=sellGoods(g,'grain',5).game;assert.equal(g.character.wealth,204);assert.equal(cargoSize(g),0);
 assert.ok(g.entries.some(e=>e.category==='ТОРГОВЛЯ'));assert.ok(sellGoods(g,'grain').error);
});
test('trades validate capacity, resources, age, period and quantity without changing state',()=>{
 let g=age(18);g={...g,character:{...g.character,wealth:1000}};
 const full=buyGoods(g,'grain',30).game;assert.equal(cargoSize(full),30);assert.ok(buyGoods(full,'linen').error);
 assert.ok(buyGoods(age(5),'grain').error);assert.ok(buyGoods({...g,year:-1000},'grain').error);
 assert.ok(buyGoods({...g,character:{...g.character,wealth:0}},'grain').error);
 assert.ok(buyGoods({...g,events:{...g.events,pending:{id:'x',year:g.year}}},'grain').error);
 assert.ok(buyGoods({...g,family:{...g.family,playerDeathYear:g.year}},'grain').error);
 for(const n of [0,-1,1.5,31,NaN]){const result=buyGoods(g,'grain',n);assert.ok(result.error);assert.equal(result.game,g);}
 assert.ok(buyGoods(g,'toString' as any).error);
 const before=g;g=buyGoods(g,'grain',1).game;g=sellGoods(g,'grain',1).game;assert.ok(g.character.wealth<before.character.wealth);
});
test('cargo survives inheritance and saves; old saves migrate and invalid cargo is rejected',()=>{
 let g=age(25);g={...g,character:{...g.character,wealth:200}};g=buyGoods(g,'linen',5).game;g=adoptChild(g).game;const heir=heirs(g)[0];
 g=advance(g,100*360,{events:false});g=inherit(g,heir.id).game;assert.equal(g.economy.cargo.linen,5);assert.equal(decodeSave(encodeSave(g))?.economy.cargo.linen,5);
 const old:any=JSON.parse(JSON.stringify(g));delete old.economy.cargo;assert.deepEqual(decodeSave(JSON.stringify({version:1,game:old}))?.economy.cargo,{grain:0,linen:0,pottery:0,clay:0,cotton:0,cottonCloth:0,linenCloth:0});
 for(const cargo of [{grain:-1,linen:0,pottery:0},{grain:31,linen:0,pottery:0},{grain:1.5,linen:0,pottery:0},{grain:0,linen:0},{grain:0,linen:0,pottery:0,extra:1}]){old.economy.cargo=cargo;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
});

test('route planning matches actual destination prices and transport costs, not purchase costs',async()=>{
 const {cargoPlan}=await import('./trade');
 let g=age(18);g={...g,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};
 g=buyGoods(g,'grain',5).game;g=buyGoods(g,'linen',3).game;
 const snapshot=JSON.stringify(g),plan=cargoPlan(g,'uruk');
 assert.equal(JSON.stringify(g),snapshot);assert.equal(plan.available,true);assert.equal(plan.revenue,5*10+3*9);assert.equal(plan.travelCost,16);assert.equal(plan.afterTravel,61);
 assert.equal(cargoPlan(g,'nekhen').travelCost,0);
 const trip=journey(g,'uruk');assert.equal(trip.error,undefined);let arrived=trip.game;const wealth=arrived.character.wealth;
 arrived=sellGoods(arrived,'grain',5).game;arrived=sellGoods(arrived,'linen',3).game;
 assert.equal(arrived.character.wealth-wealth,plan.revenue);
});
test('planning does not promise sales when arrival crosses the supported era boundary',async()=>{
 const {cargoPlan}=await import('./trade');let g=age(18);
 g={...g,year:-1001,day:300,character:{...g.character,bornYear:-1020}};
 assert.equal(cargoPlan(g,'nekhen').available,true);assert.equal(cargoPlan(g,'memphis').available,true);assert.equal(cargoPlan(g,'uruk').available,false);
 g={...g,day:360};assert.equal(cargoPlan(g,'memphis').available,false);
 g={...g,year:-1000,day:1};assert.equal(cargoPlan(g,'nekhen').available,false);
});

test('local infrastructure changes goods prices, transaction amounts and destination planning',async()=>{
 const {improveCity}=await import('./cityDevelopment');const {tradeBuyPriceAt,tradeSellPriceAt,cargoPlan}=await import('./trade');
 let g=age(18);g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 const original=g;
 g=improveCity(g,'nekhen','market').game;g=improveCity(g,'nekhen','irrigation').game;
 assert.equal(tradeBuyPriceAt(g,'nekhen','grain'),4);assert.equal(tradeBuyPriceAt(g,'nekhen','linen'),10);
 assert.equal(tradeBuyPriceAt(g,'uruk','grain'),13);assert.equal(tradeBuyPriceAt(original,'nekhen','grain'),6);
 const before=g.character.wealth;g=buyGoods(g,'grain',5).game;assert.equal(g.character.wealth,before-20);
 const expected=tradeSellPriceAt(g,'nekhen','grain')*5;assert.equal(cargoPlan(g,'nekhen').revenue,expected);
 g=sellGoods(g,'grain',5).game;assert.equal(g.character.wealth,before-20+expected);
 const restored=decodeSave(encodeSave(g))!;assert.equal(tradeBuyPriceAt(restored,'nekhen','grain'),4);
 const raw:any=JSON.parse(JSON.stringify(restored));for(const city of raw.world.cities)delete city.infrastructure;
 const old=decodeSave(JSON.stringify({version:1,game:raw}))!;assert.equal(tradeBuyPriceAt(old,'nekhen','grain'),6);
});
test('market and irrigation discounts have a price floor and local trades cannot profit immediately',async()=>{
 const {tradeBuyPriceAt,tradeSellPriceAt}=await import('./trade');let g=age(18);
 g={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='nekhen'?{...c,infrastructure:{...c.infrastructure,market:3,irrigation:3}}:c)},character:{...g.character,wealth:100}};
 assert.equal(tradeBuyPriceAt(g,'nekhen','grain'),2);assert.equal(tradeSellPriceAt(g,'nekhen','grain'),1);
 const wealth=g.character.wealth;g=buyGoods(g,'grain',5).game;g=sellGoods(g,'grain',5).game;assert.equal(g.character.wealth,wealth-5);
});

test('annual goods prices vary deterministically within bounds and survive save/load',async()=>{
 const {annualTradeShift,tradeBuyPriceAt}=await import('./trade');const cities=['nekhen','memphis','uruk'] as const,goods=['grain','linen','pottery'] as const;
 let g=age(18);
 for(const city of cities)for(const good of goods){
  const shifts=Array.from({length:5},(_,n)=>annualTradeShift(g.year+n,city,good));assert.deepEqual([...shifts].sort((a,b)=>a-b),[-2,-1,0,1,2]);
  for(let i=0;i<5;i++)assert.equal(annualTradeShift(g.year+i,city,good),annualTradeShift(g.year+i+5,city,good));
  assert.equal(tradeBuyPriceAt(g,city,good),tradeBuyPriceAt(decodeSave(encodeSave(g))!,city,good));
 }
 assert.notEqual(annualTradeShift(-1,'nekhen','grain'),annualTradeShift(1,'nekhen','grain'));
 const initial=tradeBuyPriceAt(g,'nekhen','grain');g=advance(g,360,{events:false});assert.notEqual(tradeBuyPriceAt(g,'nekhen','grain'),initial);
});
test('cross-year trade forecast uses arrival-year price and matches actual sale',async()=>{
 const {cargoPlan,tradeSellPriceAt}=await import('./trade');let g=age(18);
 g={...g,day:350,character:{...g.character,wealth:500,stats:{...g.character.stats,energy:100}}};g=buyGoods(g,'grain',5).game;
 const plan=cargoPlan(g,'uruk'),current=tradeSellPriceAt(g,'uruk','grain');assert.equal(plan.arrivalYear,g.year+1);
 const future=tradeSellPriceAt(g,'uruk','grain',plan.arrivalYear);assert.notEqual(current,future);assert.equal(plan.revenue,future*5);
 const travelled=journey(g,'uruk');assert.equal(travelled.error,undefined);assert.equal(travelled.game.year,plan.arrivalYear);
 const before=travelled.game.character.wealth,sold=sellGoods(travelled.game,'grain',5);assert.equal(sold.error,undefined);assert.equal(sold.game.character.wealth-before,plan.revenue);
});

test('trade previews agree with execution for arbitrary quantities and reject dead characters',async()=>{
 const {tradeError,buyGoods,sellGoods}=await import('./trade');
 let g=advance(createGame(),20*360,{events:false});g={...g,character:{...g.character,wealth:200}};
 for(const quantity of [0,1,3,17,30,31,1.5,NaN])for(const operation of ['buy','sell'] as const){
  const before=JSON.stringify(g),error=tradeError(g,'grain',quantity,operation),result=operation==='buy'?buyGoods(g,'grain',quantity):sellGoods(g,'grain',quantity);
  assert.equal(result.error,error);assert.equal(JSON.stringify(g),before);
 }
 const bought=buyGoods(g,'grain',3);assert.equal(bought.error,undefined);g=bought.game;assert.equal(sellGoods(g,'grain',3).error,undefined);
 const dead={...g,character:{...g.character,stats:{...g.character.stats,health:0}}};assert.ok(buyGoods(dead,'grain',1).error);
});

test('maximum quantities reflect available supplies, free cargo and actual stock',async()=>{
 const {maxTradeQuantity,tradeBuyPrice,buyGoods,sellGoods,cargoCapacity}=await import('./trade');
 let g=advance(createGame(),20*360,{events:false});g={...g,character:{...g.character,wealth:1000}};
 assert.equal(maxTradeQuantity(g,'grain','buy'),cargoCapacity);g=buyGoods(g,'grain',7).game;
 assert.equal(maxTradeQuantity(g,'grain','sell'),7);assert.equal(maxTradeQuantity(g,'linen','buy'),23);
 g={...g,character:{...g.character,wealth:tradeBuyPrice(g,'linen')*2+1}};assert.equal(maxTradeQuantity(g,'linen','buy'),2);
 g=sellGoods(g,'grain',7).game;assert.equal(maxTradeQuantity(g,'grain','sell'),0);assert.equal(maxTradeQuantity(g,'toString' as any,'buy'),0);
});

test('cargo destination comparison orders available plans without changing game or promising a profit',async()=>{
 const {compareCargoDestinations,cargoPlan}=await import('./trade');let g=age(18);g={...g,character:{...g.character,wealth:500}};g=buyGoods(g,'grain',8).game;
 const before=JSON.stringify(g),plans=compareCargoDestinations(g);assert.equal(JSON.stringify(g),before);assert.equal(plans.length,9);
 for(const p of plans)assert.deepEqual(p,{id:p.id,...cargoPlan(g,p.id)});
 assert.ok(plans.every((p,i)=>i===0||plans[i-1].afterTravel>=p.afterTravel));
 g={...g,year:-1001,day:360};const boundary=compareCargoDestinations(g);assert.equal(boundary[0].id,g.world.currentCity);assert.equal(boundary[0].available,true);assert.ok(boundary.slice(1).every(p=>!p.available));
});

test('selling all cargo is atomic, matches local prices and records one linked event',async()=>{
 const {sellAllCargo,tradeSellPrice}=await import('./trade');let g=age(18);g={...g,character:{...g.character,wealth:1000}};
 assert.ok(sellAllCargo(g).error);g=buyGoods(g,'grain',3).game;g=buyGoods(g,'pottery',7).game;
 const amount=3*tradeSellPrice(g,'grain')+7*tradeSellPrice(g,'pottery'),before=g,blocked={...g,events:{...g.events,pending:{id:'x',year:g.year}}};
 assert.ok(sellAllCargo(blocked).error);assert.equal(sellAllCargo(blocked).game,blocked);
 g=sellAllCargo(g).game;assert.equal(g.character.wealth,before.character.wealth+amount);assert.deepEqual(g.economy.cargo,{grain:0,linen:0,pottery:0,clay:0,cotton:0,cottonCloth:0,linenCloth:0});assert.equal(before.economy.cargo.grain,3);
 assert.equal(g.entries.length,before.entries.length+1);assert.deepEqual(g.entries[0].personIds,[g.family.playerId]);assert.deepEqual(decodeSave(encodeSave(g))?.economy.cargo,g.economy.cargo);
});

test('comparison forecast matches real one-way travel and atomic sale across a year boundary',async()=>{
 const {compareCargoDestinations,sellAllCargo}=await import('./trade');let g=age(18);g={...g,day:350,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};
 g=buyGoods(g,'grain',4).game;g=buyGoods(g,'linen',2).game;const route=compareCargoDestinations(g).find(p=>p.id==='uruk')!,starting=g.character.wealth;
 const trip=journey(g,'uruk');assert.equal(trip.error,undefined);assert.equal(trip.game.world.currentCity,'uruk');assert.equal(trip.game.year,route.arrivalYear);
 const sold=sellAllCargo(trip.game);assert.equal(sold.error,undefined);assert.equal(sold.game.character.wealth-starting,route.afterTravel);
});
