import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {Game} from './types';
import {advance,createGame,journey} from './engine';
import {buyAsset,nextAssetIncome,upgradeAsset} from './economy';
import {linenWeavingError,weaveLinen,weaveCotton} from './cottonWeaving';
import {produceFromAsset} from './assetProduction';
import {buyGoods,sellGoods,tradeSellPriceAt} from './trade';
import {initialStock,stockAt} from './marketStock';
import {dispatchCaravan,recoverCaravan} from './caravan';
import {adoptChild,heirs,inherit} from './family';
import {decodeSave,encodeSave} from './storage';
import {newspaperEntries} from './world';
function setup():Game{let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:2000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,'workshop').game;g=buyGoods(g,'linen',3).game;g=buyGoods(g,'cotton',1).game;return buyGoods(g,'clay',1).game;}
test('weaving spends flax and energy and adds actual cloth while sharing workshop limits',()=>{
 const g=setup(),before=JSON.stringify(g),result=weaveLinen(g,1);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),before);const n=result.game;assert.equal(n.economy.cargo.linen,2);assert.equal(n.economy.cargo.linenCloth,2);assert.equal(n.economy.cargo.cotton,1);assert.equal(n.economy.cargo.clay,1);assert.equal(n.character.stats.energy,90);assert.equal(n.economy.assets[0].lastProductionYear,g.year);assert.ok(produceFromAsset(n,1).error);assert.ok(weaveCotton(n,1).error);assert.ok(weaveLinen(weaveCotton(g,1).game,1).error);assert.ok(weaveLinen(produceFromAsset(g,1).game,1).error);assert.deepEqual(n.entries[0].personIds,[g.family.playerId]);assert.ok(decodeSave(encodeSave(n)));
});
test('level, available space, legacy location and separate workshops',()=>{
 for(let level=0;level<=3;level++){let g=setup();for(let i=0;i<level;i++)g=upgradeAsset(g,1).game;assert.equal(weaveLinen(g,1).game.economy.cargo.linenCloth,2+level);}
 let g=setup();g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:24}}};assert.equal(weaveLinen(g,1).error,undefined);g={...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:25}}};assert.ok(weaveLinen(g,1).error);
 g=setup();g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};assert.equal(weaveLinen(g,1).error,undefined);assert.equal(weaveLinen(g,1).game.economy.assets[0].cityId,null);g=buyAsset(g,'workshop').game;g=weaveLinen(g,1).game;assert.equal(weaveCotton(g,2).error,undefined);
});
test('ineligible states reject work atomically',()=>{
 const g=setup();const variants:[Game,number][]=[[{...g,year:-1000},1],[{...g,family:{...g.family,playerDeathYear:g.year}},1],[{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},1],[{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},1],[{...g,character:{...g.character,bornYear:g.year-11}},1],[{...g,world:{...g.world,currentCity:'ur'}},1],[{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},1],[{...g,economy:{...g.economy,cargo:{...g.economy.cargo,linen:0}}},1],[{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},1],[g,999],[g,NaN],[{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'field'}))}},1]];for(const [state,id] of variants){const before=JSON.stringify(state),result=weaveLinen(state,id);assert.ok(result.error);assert.equal(result.game,state);assert.equal(JSON.stringify(state),before);}assert.equal(linenWeavingError({...g,character:{...g.character,bornYear:g.year-12,bornDay:1}},1),undefined);
});
test('cloth is sold at actual destination prices and caravan handles a full market without duplication',()=>{
 let g=weaveLinen(setup(),1).game;const shipped={...g,world:{...g.world,cities:g.world.cities.map(c=>c.id==='ur'?{...c,marketStock:{...initialStock(),linenCloth:99}}:c)}};const dispatched=dispatchCaravan(shipped,'ur','linenCloth',2);assert.equal(dispatched.error,undefined);let caravan=advance(dispatched.game,dispatched.game.economy.caravan!.daysRemaining,{events:false});assert.equal(caravan.economy.caravan?.phase,'stranded');caravan=journey(caravan,'ur').game;caravan=recoverCaravan(caravan,1).game;assert.equal(caravan.economy.caravan?.quantity,1);assert.equal(caravan.economy.cargo.linenCloth,1);assert.equal(stockAt(caravan,'ur','linenCloth'),99);assert.ok(decodeSave(encodeSave(caravan)));
 g=journey(g,'ur').game;const price=tradeSellPriceAt(g,'ur','linenCloth'),before=g.character.wealth;g=sellGoods(g,'linenCloth',2).game;assert.equal(g.character.wealth,before+2*price);assert.equal(g.economy.cargo.linenCloth,0);assert.ok(decodeSave(encodeSave(g)));
});
test('income, archive, cooldown and inheritance stay intact',()=>{
 let g=setup();g=adoptChild(g).game;const heir=heirs(g)[0].id;g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===heir?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};const income=nextAssetIncome(g).total;g=weaveLinen(g,1).game;let next=advance(g,360,{events:false});assert.equal(next.character.wealth,g.character.wealth+income);assert.ok(newspaperEntries(next,next.world.newspapers.at(-1)!).some(e=>e.category==='ПРОИЗВОДСТВО'&&e.text.includes('льняной')));assert.equal(linenWeavingError(next,1),undefined);
 g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,heir).game;g=decodeSave(encodeSave(g))!;assert.ok(g);assert.equal(g.economy.cargo.linenCloth,2);assert.match(linenWeavingError(g,1)!,/уже производили/);assert.match(produceFromAsset(g,1).error!,/уже производили/);assert.ok(g.entries.some(e=>e.personIds?.includes('p1')&&e.text.includes('льняной')));
});
test('legacy six-good saves migrate without losing cargo, market stock or active caravan; corrupt shapes fail',()=>{
 const g=setup(),sent=dispatchCaravan(g,'ur','linen',1).game,old:any=JSON.parse(JSON.stringify(sent));delete old.economy.cargo.linenCloth;for(const city of old.world.cities)if(city.marketStock)delete city.marketStock.linenCloth;const restored=decodeSave(JSON.stringify({version:1,game:old}));assert.ok(restored);assert.equal(restored.economy.cargo.linen,2);assert.equal(restored.economy.cargo.linenCloth,0);assert.equal(restored.economy.caravan?.good,'linen');assert.equal(restored.world.cities.find(c=>c.id==='nekhen')?.marketStock?.linen,37);assert.equal(restored.world.cities.find(c=>c.id==='nekhen')?.marketStock?.linenCloth,40);assert.ok(decodeSave(encodeSave(restored)));
 for(const edit of [(v:any)=>v.economy.cargo.linenCloth=-1,(v:any)=>v.economy.cargo.linenCloth=1.5,(v:any)=>v.economy.cargo.extra=0,(v:any)=>{delete v.economy.cargo.linen;v.economy.cargo.extra=0},(v:any)=>v.world.cities.find((c:any)=>c.marketStock).marketStock.linenCloth=101,(v:any)=>{const stock=v.world.cities.find((c:any)=>c.marketStock).marketStock;delete stock.linen;stock.extra=0}]){const broken:any=JSON.parse(JSON.stringify(g));edit(broken);assert.equal(decodeSave(JSON.stringify({version:1,game:broken})),null);}
});
