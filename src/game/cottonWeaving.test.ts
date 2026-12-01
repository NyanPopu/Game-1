import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyAsset,upgradeAsset,nextAssetIncome} from './economy';
import {buyGoods,sellGoods,tradeSellPriceAt} from './trade';
import {weaveCotton,weavingError} from './cottonWeaving';
import {produceFromAsset} from './assetProduction';
import {dispatchCaravan} from './caravan';
import {decodeSave,encodeSave} from './storage';
import {adoptChild,heirs,inherit} from './family';
import {newspaperEntries} from './world';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,world:{...g.world,currentCity:'mohenjo'},character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'workshop').game;g=buyGoods(g,'cotton',3).game;return buyGoods(g,'clay',1).game;}
test('weaving consumes cotton and creates tradable cloth, sharing workshop annual production limit',()=>{
 const g=setup(),snapshot=JSON.stringify(g),result=weaveCotton(g,1);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),snapshot);let n=result.game;assert.equal(n.economy.cargo.cotton,2);assert.equal(n.economy.cargo.cottonCloth,2);assert.equal(n.economy.cargo.clay,1);assert.equal(n.character.stats.energy,90);assert.equal(n.economy.assets[0].lastProductionYear,g.year);assert.ok(produceFromAsset(n,1).error);assert.ok(weaveCotton(n,1).error);assert.ok(n.entries[0].personIds?.includes(g.family.playerId));assert.ok(decodeSave(encodeSave(n)));
 n=produceFromAsset(g,1).game;assert.ok(weaveCotton(n,1).error);
});
test('level, output capacity after input and location rules are enforced',()=>{
 for(let level=0;level<=3;level++){let g=setup();for(let i=0;i<level;i++)g=upgradeAsset(g,1).game;const result=weaveCotton(g,1);assert.equal(result.error,undefined);assert.equal(result.game.economy.cargo.cottonCloth,2+level);}
 let g=setup();g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:25}}};assert.equal(weaveCotton(g,1).error,undefined);g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:26}}};assert.ok(weaveCotton(g,1).error);
 g=setup();g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};assert.equal(weaveCotton(g,1).error,undefined);assert.equal(weaveCotton(g,1).game.economy.assets[0].cityId,null);
});
test('weaving guards invalid characters, events, city, era, raw materials, identity and resources atomically',()=>{
 const g=setup(),variants:[Game,number][]=[[{...g,year:-1000},1],[{...g,family:{...g.family,playerDeathYear:g.year}},1],[{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},1],[{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},1],[{...g,character:{...g.character,bornYear:g.year-11}},1],[{...g,world:{...g.world,currentCity:'ur'}},1],[{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},1],[{...g,economy:{...g.economy,cargo:{...g.economy.cargo,cotton:0}}},1],[{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},1],[g,999],[g,NaN],[{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'herd'}))}},1]];
 for(const [state,id] of variants){const before=JSON.stringify(state),result=weaveCotton(state,id);assert.ok(result.error);assert.equal(result.game,state);assert.equal(JSON.stringify(state),before);}assert.equal(weavingError({...g,character:{...g.character,bornYear:g.year-12,bornDay:1}},1),undefined);
});
test('cloth travels, trades, can be sent by caravan and shared annual income remains independent',()=>{
 let g=setup();const income=nextAssetIncome(g).total;g=weaveCotton(g,1).game;g=decodeSave(encodeSave(g))!;let send=dispatchCaravan(g,'ur','cottonCloth',1);assert.equal(send.error,undefined);let caravan=advance(send.game,send.game.economy.caravan!.daysRemaining,{events:false});assert.equal(caravan.economy.caravan?.phase,'returning');assert.ok(decodeSave(encodeSave(caravan)));caravan=advance(caravan,caravan.economy.caravan!.daysRemaining,{events:false});assert.equal(caravan.economy.caravan,null);assert.ok(decodeSave(encodeSave(caravan)));
 g=journey(g,'ur').game;const price=tradeSellPriceAt(g,'ur','cottonCloth'),wealth=g.character.wealth;g=sellGoods(g,'cottonCloth',2).game;assert.equal(g.character.wealth,wealth+2*price);assert.ok(g.entries.some(e=>e.text.includes('Хлопковая ткань')));
 let n=weaveCotton(setup(),1).game;const funds=n.character.wealth;n=advance(n,360,{events:false});assert.equal(n.character.wealth,funds+income);assert.ok(newspaperEntries(n,n.world.newspapers.at(-1)!).some(e=>e.category==='ПРОИЗВОДСТВО'&&e.text.includes('ткани')));assert.equal(weavingError(n,1),undefined);
});
test('cloth and shared cooldown survive inheritance and saving',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===heir?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};g=weaveCotton(g,1).game;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(g.economy.cargo.cottonCloth,2);assert.match(weavingError(g,1)!,/уже производили/);assert.match(produceFromAsset(g,1).error!,/уже производили/);assert.ok(g.entries.some(e=>e.personIds?.includes('p1')&&e.text.includes('ткани')));
});
test('exact five-good cargo and stock migrate; corrupted variants remain rejected',()=>{
 const g=setup(),old:any=JSON.parse(JSON.stringify(g));delete old.economy.cargo.cottonCloth;delete old.economy.cargo.linenCloth;for(const city of old.world.cities)if(city.marketStock){delete city.marketStock.cottonCloth;delete city.marketStock.linenCloth;}const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.economy.cargo.cotton,3);assert.equal(restored.economy.cargo.cottonCloth,0);assert.equal(restored.world.cities.find(c=>c.id==='mohenjo')?.marketStock?.cotton,37);assert.equal(restored.world.cities.find(c=>c.id==='mohenjo')?.marketStock?.cottonCloth,40);assert.ok(decodeSave(encodeSave(restored)));
 for(const edit of [(v:any)=>v.economy.cargo.cottonCloth=-1,(v:any)=>v.economy.cargo.cottonCloth=1.5,(v:any)=>v.economy.cargo.extra=0,(v:any)=>{delete v.economy.cargo.cotton;v.economy.cargo.extra=0},(v:any)=>v.world.cities.find((c:any)=>c.marketStock).marketStock.cottonCloth=101,(v:any)=>{const stock=v.world.cities.find((c:any)=>c.marketStock).marketStock;delete stock.cotton;stock.extra=0}]){const broken:any=JSON.parse(JSON.stringify(g));edit(broken);assert.equal(decodeSave(JSON.stringify({version:1,game:broken})),null);}
});
test('cloth stock can block cargo sale or strand a caravan without losing output',async()=>{
 const {initialStock,stockAt}=await import('./marketStock');const {sellAllCargo}=await import('./trade');const {recoverCaravan}=await import('./caravan');let g=weaveCotton(setup(),1).game;g={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='mohenjo'?{...c,marketStock:{...c.marketStock!,cottonCloth:99}}:c)}};const blocked=sellAllCargo(g);assert.ok(blocked.error);assert.equal(blocked.game,g);
 g={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='ur'?{...c,marketStock:{...initialStock(),cottonCloth:99}}:c)}};const dispatched=dispatchCaravan(g,'ur','cottonCloth',2);assert.equal(dispatched.error,undefined);g=advance(dispatched.game,dispatched.game.economy.caravan!.daysRemaining,{events:false});assert.equal(g.economy.caravan?.phase,'stranded');g=journey(g,'ur').game;g=recoverCaravan(g,1).game;assert.equal(g.economy.caravan?.quantity,1);assert.equal(g.economy.cargo.cottonCloth,1);g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(stockAt(g,'ur','cottonCloth'),99);
});
test('boundary freezes cloth production and commerce without discarding goods',()=>{
 let g=setup();g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020}};g=weaveCotton(g,1).game;assert.equal(g.economy.cargo.cottonCloth,2);g=advance(g,1,{events:false});assert.equal(g.year,-1000);assert.equal(g.economy.cargo.cottonCloth,2);assert.ok(weaveCotton(g,1).error);assert.ok(sellGoods(g,'cottonCloth',1).error);assert.ok(decodeSave(encodeSave(g)));
});
