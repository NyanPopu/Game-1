import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import type {AssetKind,Game} from './types';
import {advance,createGame} from './engine';
import {buyAsset} from './economy';
import {decodeSave,encodeSave} from './storage';
import {buyGoods} from './trade';
function setup(kind:AssetKind):Game {let g=advance(createGame(),25*360,{events:false});g={...g,character:{...g.character,wealth:1000,stats:{...g.character.stats,energy:100}}};g=buyAsset(g,kind).game;return kind==='workshop'?buyGoods(g,'clay',3).game:g;}
test('old assets have no invented production history',()=>{
 for(const kind of ['herd','workshop'] as const){const g=setup(kind),old:any=JSON.parse(JSON.stringify(g));delete old.economy.assets[0].lastProductionYear;assert.equal(decodeSave(JSON.stringify({version:1,game:old}))?.economy.assets[0].lastProductionYear,undefined);assert.ok(decodeSave(encodeSave(g)));}
});
test('bad production dates and histories attached to fields are rejected',()=>{
 let g=setup('herd');const old:any=JSON.parse(JSON.stringify(g));for(const year of [0,g.year+1,g.year-1,null,1.5,'x']){old.economy.assets[0].lastProductionYear=year;assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);}
 old.economy.assets[0].lastProductionYear=g.year;assert.ok(decodeSave(JSON.stringify({version:1,game:old})));old.economy.assets[0].kind='field';assert.equal(decodeSave(JSON.stringify({version:1,game:old})),null);
});

test('herd yields real supplies; workshop yields real pottery without mutating original',async()=>{
 const {produceFromAsset}=await import('./assetProduction');
 for(const kind of ['herd','workshop'] as const){const g=setup(kind),snapshot=JSON.stringify(g),id=g.economy.assets[0].id,result=produceFromAsset(g,id);assert.equal(result.error,undefined);assert.equal(JSON.stringify(g),snapshot);const next=result.game;
 assert.equal(next.character.stats.energy,90);assert.equal(next.character.wealth,g.character.wealth+(kind==='herd'?2:0));assert.equal(next.economy.cargo.pottery,kind==='workshop'?2:0);assert.equal(next.economy.cargo.clay,kind==='workshop'?2:0);assert.equal(next.economy.assets[0].lastProductionYear,g.year);assert.ok(produceFromAsset(next,id).error);assert.deepEqual(next.entries[0].personIds,[g.family.playerId]);}
});

for(const kind of ['herd','workshop'] as const){
 const failureCases:[string,(g:Game)=>{game:Game;id:number}][]=[
  ['умерший персонаж',g=>({game:{...g,family:{...g.family,playerDeathYear:g.year}},id:1})],
  ['нулевое здоровье',g=>({game:{...g,character:{...g.character,stats:{...g.character.stats,health:0}}},id:1})],
  ['неразрешённое событие',g=>({game:{...g,events:{...g.events,pending:{id:'festival',year:g.year}}},id:1})],
  ['неподдерживаемая эпоха',g=>({game:{...g,year:-1000},id:1})],
  ['возраст 11 лет',g=>({game:{...g,character:{...g.character,bornYear:g.year-11}},id:1})],
  ['отсутствующее имущество',g=>({game:g,id:999})],
  ['дублирующийся номер',g=>({game:{...g,economy:{...g.economy,assets:[...g.economy.assets,g.economy.assets[0]]}},id:1})],
  ['вместо производства выбрано поле',g=>({game:{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,kind:'field'}))}},id:1})],
  ['имущество в другом городе',g=>({game:{...g,world:{...g.world,currentCity:'uruk'}},id:1})],
  ['операция уже выполнена в году',g=>({game:{...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,lastProductionYear:g.year}))}},id:1})],
  ['нулевые силы',g=>({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:0}}},id:1})],
  ['недостаточно сил',g=>({game:{...g,character:{...g.character,stats:{...g.character.stats,energy:9}}},id:1})],
  ['некорректный идентификатор NaN',g=>({game:g,id:NaN})],
  ['некорректный отрицательный идентификатор',g=>({game:g,id:-1})],
  ['не хватает места или числовой диапазон исчерпан',g=>kind==='workshop'?{game:{...g,economy:{...g.economy,cargo:{...g.economy.cargo,grain:27}}},id:1}:{game:{...g,character:{...g.character,wealth:Number.MAX_SAFE_INTEGER}},id:1}],
 ];
 for(const [name,make] of failureCases)test(`${kind}: блокировка — ${name}`,async()=>{
  const {productionError,produceFromAsset}=await import('./assetProduction');const {game,id}=make(setup(kind));const snapshot=JSON.stringify(game),error=productionError(game,id),result=produceFromAsset(game,id);
  assert.ok(error);assert.equal(result.error,error);assert.equal(result.game,game);assert.equal(JSON.stringify(game),snapshot);
 });
 for(const level of [0,1,2,3])test(`${kind}: продукция соответствует улучшению ${level}`,async()=>{
  const {productionError,produceFromAsset,assetProductionYield}=await import('./assetProduction');const {upgradeAsset}=await import('./economy');let g=setup(kind),id=g.economy.assets[0].id;
  for(let i=0;i<level;i++)g=upgradeAsset(g,id).game;const amount=assetProductionYield(g.economy.assets[0]);assert.equal(amount,2+level);assert.equal(productionError(g,id),undefined);
  const next=produceFromAsset(g,id).game;assert.equal(kind==='herd'?next.character.wealth-g.character.wealth:next.economy.cargo.pottery-g.economy.cargo.pottery,amount);
 });
 test(`${kind}: возраст 12 лет допускается`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g={...g,character:{...g.character,bornYear:g.year-12,bornDay:1}};assert.equal(produceFromAsset(g,1).error,undefined)});
 test(`${kind}: ровно 10 сил достаточно`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g={...g,character:{...g.character,stats:{...g.character.stats,energy:10}}};assert.equal(produceFromAsset(g,1).game.character.stats.energy,0)});
 test(`${kind}: старое неизвестное место остаётся неизвестным`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g={...g,economy:{...g.economy,assets:g.economy.assets.map(a=>({...a,cityId:null}))}};const next=produceFromAsset(g,1);assert.equal(next.error,undefined);assert.equal(next.game.economy.assets[0].cityId,null)});
 test(`${kind}: два объекта имеют независимые ограничения`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g=buyAsset(g,kind).game;g=produceFromAsset(g,1).game;assert.ok(produceFromAsset(g,1).error);assert.equal(produceFromAsset(g,2).error,undefined)});
 test(`${kind}: новый год снимает ограничение`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g=produceFromAsset(g,1).game;g=advance(g,360,{events:false});assert.equal(produceFromAsset(g,1).error,undefined)});
 test(`${kind}: ограничение переживает сохранение`,async()=>{const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g=produceFromAsset(g,1).game;g=decodeSave(encodeSave(g))!;assert.ok(produceFromAsset(g,1).error)});
}

for(const kind of ['herd','workshop'] as const){
 test(`${kind}: output and cooldown pass to a descendant without transferring career`,async()=>{
  const {adoptChild,heirs,inherit}=await import('./family');const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g=adoptChild(g).game;const id=heirs(g)[0].id;
  g={...g,family:{...g.family,members:g.family.members.map(p=>p.id===id?{...p,character:{...p.character,bornYear:g.year-15}}:p)}};
  g=produceFromAsset(g,1).game;const wealth=g.character.wealth,pottery=g.economy.cargo.pottery;g={...g,family:{...g.family,playerDeathYear:g.year}};g=inherit(g,id).game;g=decodeSave(encodeSave(g))!;
  assert.equal(g.character.wealth,wealth);assert.equal(g.economy.cargo.pottery,pottery);assert.equal(g.economy.assets[0].lastProductionYear,g.year);assert.match(produceFromAsset(g,1).error!,/уже производили/);
 });
 test(`${kind}: annual income remains independent of manual production`,async()=>{
  const {nextAssetIncome}=await import('./economy');const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);const forecast=nextAssetIncome(g).total;g=produceFromAsset(g,1).game;const before=g.character.wealth;g=advance(g,360,{events:false});assert.equal(g.character.wealth,before+forecast);
 });
 test(`${kind}: improving after use cannot reset same-year restriction`,async()=>{
  const {produceFromAsset}=await import('./assetProduction');const {upgradeAsset}=await import('./economy');let g=setup(kind);g=produceFromAsset(g,1).game;g=upgradeAsset(g,1).game;assert.equal(g.economy.assets[0].level,1);assert.ok(produceFromAsset(g,1).error);
 });
 test(`${kind}: entries survive annual archive and person filter`,async()=>{
  const {produceFromAsset}=await import('./assetProduction');const {filterChronicle}=await import('./chronicle');const {newspaperEntries}=await import('./world');let g=setup(kind);g=produceFromAsset(g,1).game;
  assert.equal(filterChronicle(g.entries,{query:'',category:'ПРОИЗВОДСТВО',personId:g.family.playerId,includeDaily:false}).length,1);
  g=advance(g,360,{events:false});g=decodeSave(encodeSave(g))!;assert.ok(newspaperEntries(g,g.world.newspapers.at(-1)!).some(e=>e.category==='ПРОИЗВОДСТВО'));
 });
 test(`${kind}: unsupported-era transition retains the output and blocks further work`,async()=>{
  const {produceFromAsset}=await import('./assetProduction');let g=setup(kind);g={...g,year:-1001,day:360,character:{...g.character,bornYear:-1020}};g=produceFromAsset(g,1).game;const pottery=g.economy.cargo.pottery,wealth=g.character.wealth;g=advance(g,1,{events:false});
  assert.equal(g.economy.cargo.pottery,pottery);assert.equal(g.character.wealth,wealth);assert.ok(produceFromAsset(g,1).error);assert.ok(decodeSave(encodeSave(g)));
 });
}
test('workshop pottery affects transport and can be sold at actual destination prices',async()=>{
 const {produceFromAsset}=await import('./assetProduction');const {journey}=await import('./engine');const {journeyQuote}=await import('./world');const {sellGoods,tradeSellPrice}=await import('./trade');
 let g=setup('workshop');g=produceFromAsset(g,1).game;assert.equal(journeyQuote(g,'uruk').cargo,4);g=journey(g,'uruk').game;assert.equal(g.world.currentCity,'uruk');const wealth=g.character.wealth,price=tradeSellPrice(g,'pottery');g=sellGoods(g,'pottery',2).game;assert.equal(g.character.wealth,wealth+price*2);
});
test('herd output is spendable as ordinary supplies and never creates cargo',async()=>{
 const {produceFromAsset}=await import('./assetProduction');const {perform}=await import('./engine');let g=setup('herd');g={...g,character:{...g.character,wealth:0}};g=produceFromAsset(g,1).game;assert.equal(g.character.wealth,2);g=perform(g,'eat').game;assert.equal(g.character.wealth,1);assert.deepEqual(g.economy.cargo,{grain:0,linen:0,pottery:0,clay:0,cotton:0,cottonCloth:0,linenCloth:0});
});
